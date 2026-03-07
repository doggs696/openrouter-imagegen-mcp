import type { ChatCompletionRequest, ChatCompletionResponse, ModelInfo } from "../types.js";
import { AuthenticationError, ApiError, RateLimitError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { RateLimiter } from "./rate-limiter.js";

const BASE_URL = "https://openrouter.ai/api/v1";
const MAX_RETRIES = 3;
const IMAGE_TIMEOUT_MS = 120_000;

export class OpenRouterClient {
  private rateLimiter = new RateLimiter();

  constructor(private apiKey: string) {}

  async chatCompletion(body: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    return this.fetchWithRetry<ChatCompletionResponse>(
      `${BASE_URL}/chat/completions`,
      {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ ...body, stream: false }),
        signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      },
    );
  }

  async listModels(): Promise<{ data: ModelInfo[] }> {
    return this.fetchWithRetry<{ data: ModelInfo[] }>(`${BASE_URL}/models`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(30_000),
    });
  }

  async getCredits(): Promise<{ data: { total_credits: number; total_usage: number } }> {
    return this.fetchWithRetry(`${BASE_URL}/credits`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      "X-OpenRouter-Title": "openrouter-image-mcp",
    };
  }

  private async fetchWithRetry<T>(url: string, init: RequestInit): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      await this.rateLimiter.acquire();

      let response: Response;
      try {
        response = await fetch(url, init);
      } catch (err) {
        lastError = err as Error;
        logger.warn(`Fetch error (attempt ${attempt + 1}): ${lastError.message}`);
        await this.backoff(attempt);
        continue;
      }

      this.rateLimiter.updateFromHeaders(response.headers);

      if (response.ok) {
        return (await response.json()) as T;
      }

      if (response.status === 401) {
        throw new AuthenticationError();
      }

      if (response.status === 429) {
        const retryMs = this.rateLimiter.getRetryAfterMs(response.headers);
        if (attempt < MAX_RETRIES - 1) {
          logger.info(`Rate limited, retrying in ${retryMs}ms`);
          await new Promise((r) => setTimeout(r, retryMs));
          continue;
        }
        throw new RateLimitError(retryMs);
      }

      if (response.status >= 500 && attempt < MAX_RETRIES - 1) {
        logger.warn(`Server error ${response.status}, retrying...`);
        await this.backoff(attempt);
        continue;
      }

      const errorText = await response.text().catch(() => "Unknown error");
      const safeText = errorText.slice(0, 200);
      throw new ApiError(response.status, `OpenRouter API error (${response.status}): ${safeText}`);
    }

    throw lastError ?? new ApiError(0, "All retry attempts failed");
  }

  private backoff(attempt: number): Promise<void> {
    const ms = Math.min(1000 * 2 ** attempt, 10_000);
    return new Promise((r) => setTimeout(r, ms));
  }
}
