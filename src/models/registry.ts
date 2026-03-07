import type { OpenRouterClient } from "../api/client.js";
import type { Cache } from "../api/cache.js";
import type { ImageModel, ModelInfo } from "../types.js";

const CACHE_KEY = "image-models";

export class ModelRegistry {
  private modelIndex = new Map<string, ImageModel>();

  constructor(
    private client: OpenRouterClient,
    private cache: Cache<ImageModel[]>,
  ) {}

  async getImageModels(): Promise<ImageModel[]> {
    return this.cache.getOrFetch(CACHE_KEY, async () => {
      const response = await this.client.listModels();
      const models = response.data
        .filter(
          (m) =>
            (m.architecture?.output_modalities?.includes("image") ||
            m.id.includes("image")) &&
            m.id !== "openrouter/auto",
        )
        .map((m) => toImageModel(m));

      // Rebuild index for O(1) lookups
      this.modelIndex.clear();
      for (const model of models) {
        this.modelIndex.set(model.id, model);
      }

      return models;
    });
  }

  async getModel(id: string): Promise<ImageModel | undefined> {
    // Ensure models are loaded (cache hit is fast)
    await this.getImageModels();
    return this.modelIndex.get(id);
  }
}

function toImageModel(m: ModelInfo): ImageModel {
  const outputMods = m.architecture?.output_modalities ?? [];
  const hasText = outputMods.includes("text");
  const hasImage = outputMods.includes("image");
  const imageOnly = hasImage && !hasText;

  let pricing = "unknown";
  if (m.pricing?.image) {
    pricing = `$${m.pricing.image}/image-tok`;
  } else if (m.pricing?.completion) {
    pricing = `$${m.pricing.completion}/tok`;
  }

  return {
    id: m.id,
    name: m.name,
    imageOnly,
    pricing,
  };
}
