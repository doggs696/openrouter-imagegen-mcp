import { describe, it, expect, vi } from "vitest";
import { Cache } from "../../src/api/cache.js";

describe("Cache", () => {
  it("returns fetched value on cache miss", async () => {
    const cache = new Cache<string>(5000);
    const result = await cache.getOrFetch("key", async () => "value");
    expect(result).toBe("value");
  });

  it("returns cached value on cache hit", async () => {
    const cache = new Cache<string>(5000);
    const fetcher = vi.fn(async () => "value");
    await cache.getOrFetch("key", fetcher);
    await cache.getOrFetch("key", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("re-fetches after TTL expires", async () => {
    const cache = new Cache<string>(10);
    const fetcher = vi.fn(async () => "value");
    await cache.getOrFetch("key", fetcher);
    await new Promise((r) => setTimeout(r, 20));
    await cache.getOrFetch("key", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("invalidate forces re-fetch", async () => {
    const cache = new Cache<string>(5000);
    const fetcher = vi.fn(async () => "value");
    await cache.getOrFetch("key", fetcher);
    cache.invalidate("key");
    await cache.getOrFetch("key", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
