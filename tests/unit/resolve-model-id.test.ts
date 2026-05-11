import { describe, it, expect } from "vitest";
import { resolveModelId } from "../../src/tools/resolve-model-id.js";

describe("resolveModelId", () => {
  const DEFAULT = "my-org/custom-default-model";

  it("returns explicit model when provided", () => {
    expect(resolveModelId("openai/gpt-5-image", "fast", DEFAULT)).toBe("openai/gpt-5-image");
  });

  it("returns explicit model even when quality is undefined", () => {
    expect(resolveModelId("openai/gpt-5-image", undefined, DEFAULT)).toBe("openai/gpt-5-image");
  });

  it("returns quality-mapped model when only quality is provided", () => {
    expect(resolveModelId(undefined, "fast", DEFAULT)).toBe("google/gemini-2.5-flash-image");
    expect(resolveModelId(undefined, "balanced", DEFAULT)).toBe("google/gemini-3-pro-image-preview");
    expect(resolveModelId(undefined, "quality", DEFAULT)).toBe("openai/gpt-5-image");
  });

  it("returns defaultModel when both model and quality are undefined", () => {
    expect(resolveModelId(undefined, undefined, DEFAULT)).toBe(DEFAULT);
  });

  it("falls back to defaultModel for unknown quality key", () => {
    expect(resolveModelId(undefined, "nonexistent" as never, DEFAULT)).toBe(DEFAULT);
  });

  it("model takes priority over quality", () => {
    expect(resolveModelId("custom/model", "quality", DEFAULT)).toBe("custom/model");
  });

  it("quality takes priority over defaultModel", () => {
    expect(resolveModelId(undefined, "fast", DEFAULT)).toBe("google/gemini-2.5-flash-image");
  });
});
