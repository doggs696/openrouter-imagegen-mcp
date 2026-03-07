import { describe, it, expect, vi } from "vitest";
import { validateModel } from "../../src/models/validation.js";
import type { ModelRegistry } from "../../src/models/registry.js";
import type { ImageModel } from "../../src/types.js";

const mockModels: ImageModel[] = [
  { id: "google/gemini-3-pro-image-preview", name: "Gemini 3 Pro Image", imageOnly: false, pricing: "$0.00012/tok" },
  { id: "black-forest-labs/flux.2-pro", name: "FLUX.2 Pro", imageOnly: true, pricing: "$0.03/MP" },
  { id: "black-forest-labs/flux.2-klein-4b", name: "FLUX.2 Klein", imageOnly: true, pricing: "$0.014/MP" },
  { id: "openai/gpt-5-image", name: "GPT-5 Image", imageOnly: false, pricing: "$40/M tok" },
  { id: "sourceful/riverflow-v2-pro", name: "Riverflow Pro", imageOnly: true, pricing: "$0.15/img" },
];

function mockRegistry(): ModelRegistry {
  return {
    getImageModels: vi.fn(async () => mockModels),
    getModel: vi.fn(),
  } as unknown as ModelRegistry;
}

describe("validateModel", () => {
  it("returns exact match", async () => {
    const result = await validateModel("black-forest-labs/flux.2-pro", mockRegistry());
    expect(result.id).toBe("black-forest-labs/flux.2-pro");
  });

  it("returns partial match", async () => {
    const result = await validateModel("flux.2-pro", mockRegistry());
    expect(result.id).toBe("black-forest-labs/flux.2-pro");
  });

  it("throws with suggestions for unknown model", async () => {
    await expect(validateModel("google/gemini-pro", mockRegistry())).rejects.toThrow(
      "Did you mean",
    );
  });

  it("throws for completely unrelated model", async () => {
    await expect(validateModel("anthropic/claude-4", mockRegistry())).rejects.toThrow(
      "not found",
    );
  });

  it("returns suggestions that include similar models", async () => {
    try {
      await validateModel("flux", mockRegistry());
    } catch (err: unknown) {
      const error = err as { suggestions: string[] };
      expect(error.suggestions.length).toBeGreaterThan(0);
      expect(error.suggestions.some((s: string) => s.includes("flux"))).toBe(true);
    }
  });
});
