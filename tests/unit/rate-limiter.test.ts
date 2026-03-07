import { describe, it, expect } from "vitest";
import { RateLimiter } from "../../src/api/rate-limiter.js";

describe("RateLimiter", () => {
  it("acquires immediately when no limits tracked", async () => {
    const rl = new RateLimiter();
    const start = Date.now();
    await rl.acquire();
    expect(Date.now() - start).toBeLessThan(50);
  });

  it("parses retry-after header", () => {
    const rl = new RateLimiter();
    const headers = new Headers({ "retry-after": "2.5" });
    expect(rl.getRetryAfterMs(headers)).toBe(2500);
  });

  it("returns default retry when no header", () => {
    const rl = new RateLimiter();
    const headers = new Headers();
    expect(rl.getRetryAfterMs(headers)).toBe(1000);
  });

  it("updates remaining from headers", async () => {
    const rl = new RateLimiter();
    const headers = new Headers({
      "x-ratelimit-remaining": "5",
      "x-ratelimit-reset": "1",
    });
    rl.updateFromHeaders(headers);
    // Should acquire immediately since remaining > 0
    const start = Date.now();
    await rl.acquire();
    expect(Date.now() - start).toBeLessThan(50);
  });
});
