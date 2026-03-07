import type { OpenRouterClient } from "../api/client.js";
import { McpImageError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyToolResult = any;

const CREDITS_TTL_MS = 30_000;
let cachedBalance: { remaining: number; expiresAt: number } | null = null;

async function getCachedBalance(client: OpenRouterClient): Promise<number | null> {
  if (cachedBalance && Date.now() < cachedBalance.expiresAt) {
    return cachedBalance.remaining;
  }
  try {
    const { data } = await client.getCredits();
    const remaining = data.total_credits - data.total_usage;
    cachedBalance = { remaining, expiresAt: Date.now() + CREDITS_TTL_MS };
    return remaining;
  } catch {
    return null;
  }
}

export async function withErrorHandler(
  fn: () => Promise<AnyToolResult>,
  client?: OpenRouterClient,
): Promise<AnyToolResult> {
  try {
    const result = await fn();

    if (client) {
      const remaining = await getCachedBalance(client);
      if (remaining !== null) {
        result.content.push({
          type: "text" as const,
          text: `Remaining balance: $${remaining.toFixed(4)}`,
        });
      }
    }

    return result;
  } catch (err) {
    if (err instanceof McpImageError) {
      return {
        content: [{ type: "text" as const, text: `Error: ${err.message}` }],
        isError: true,
      };
    }
    logger.error("Unexpected error:", String(err));
    return {
      content: [{ type: "text" as const, text: `Internal error: ${err instanceof Error ? err.message : String(err)}` }],
      isError: true,
    };
  }
}
