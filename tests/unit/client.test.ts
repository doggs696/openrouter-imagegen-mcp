import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { OpenRouterClient } from "../../src/api/client.js";

describe("OpenRouterClient", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function mockFetch(response: Partial<Response> & { json?: () => Promise<unknown> }) {
    const fn = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({}),
      text: async () => "",
      ...response,
    })) as unknown as typeof fetch;
    globalThis.fetch = fn;
    return fn;
  }

  it("sends correct headers for chat completion", async () => {
    const fetchFn = mockFetch({
      json: async () => ({ choices: [] }),
    });

    const client = new OpenRouterClient("sk-test-key");
    await client.chatCompletion({
      model: "test/model",
      messages: [{ role: "user", content: "hello" }],
    });

    const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/chat/completions");
    const headers = init.headers as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer sk-test-key");
    expect(headers["Content-Type"]).toBe("application/json");
  });

  it("sets stream: false and includes model in body", async () => {
    const fetchFn = mockFetch({
      json: async () => ({ choices: [] }),
    });

    const client = new OpenRouterClient("sk-test");
    await client.chatCompletion({
      model: "test/model",
      messages: [{ role: "user", content: "hi" }],
      modalities: ["image", "text"],
    });

    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(body.stream).toBe(false);
    expect(body.model).toBe("test/model");
    expect(body.modalities).toEqual(["image", "text"]);
  });

  it("throws AuthenticationError on 401", async () => {
    mockFetch({ ok: false, status: 401 });

    const client = new OpenRouterClient("bad-key");
    await expect(
      client.chatCompletion({ model: "m", messages: [] }),
    ).rejects.toThrow("OPENROUTER_API_KEY");
  });

  it("retries on 500 errors", async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      calls++;
      if (calls < 3) {
        return { ok: false, status: 502, headers: new Headers(), text: async () => "bad gateway" } as Response;
      }
      return { ok: true, status: 200, headers: new Headers(), json: async () => ({ data: [] }) } as unknown as Response;
    }) as unknown as typeof fetch;

    const client = new OpenRouterClient("sk-test");
    const result = await client.listModels();
    expect(result).toEqual({ data: [] });
    expect(calls).toBe(3);
  });
});
