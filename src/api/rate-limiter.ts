import { logger } from "../utils/logger.js";

export class RateLimiter {
  private remaining: number | null = null;
  private resetAt: number | null = null;

  updateFromHeaders(headers: Headers): void {
    const remaining = headers.get("x-ratelimit-remaining");
    const reset = headers.get("x-ratelimit-reset");

    if (remaining !== null) {
      const val = parseInt(remaining, 10);
      if (!isNaN(val) && val >= 0) this.remaining = val;
    }
    if (reset !== null) {
      const val = parseInt(reset, 10);
      if (!isNaN(val) && val > 0) this.resetAt = Date.now() + val * 1000;
    }
  }

  async acquire(): Promise<void> {
    if (this.remaining !== null && this.remaining <= 0 && this.resetAt) {
      const waitMs = Math.max(0, this.resetAt - Date.now());
      if (waitMs > 0) {
        logger.info(`Rate limit reached, waiting ${waitMs}ms`);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  getRetryAfterMs(headers: Headers): number {
    const retryAfter = headers.get("retry-after");
    if (retryAfter) {
      const seconds = parseFloat(retryAfter);
      if (!isNaN(seconds)) return seconds * 1000;
    }
    return 1000;
  }
}
