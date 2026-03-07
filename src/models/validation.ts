import type { ModelRegistry } from "./registry.js";
import { ModelNotFoundError } from "../utils/errors.js";
import type { ImageModel } from "../types.js";

export async function validateModel(
  modelId: string,
  registry: ModelRegistry,
): Promise<ImageModel> {
  // O(1) exact match via Map index
  const exact = await registry.getModel(modelId);
  if (exact) return exact;

  const models = await registry.getImageModels();

  // Partial match: user input is a suffix/substring of a model ID
  // Only match in this direction (user shorthand → full ID), not the reverse
  const partial = models.find((m) => m.id.includes(modelId));
  if (partial) return partial;

  // Fuzzy match with Jaccard similarity
  const suggestions = findSimilar(modelId, models, 3);
  throw new ModelNotFoundError(modelId, suggestions);
}

function tokenize(id: string): Set<string> {
  return new Set(id.toLowerCase().split(/[/\-_.]+/));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function findSimilar(
  query: string,
  models: ImageModel[],
  maxResults: number,
): string[] {
  const queryTokens = tokenize(query);

  return models
    .map((m) => ({ id: m.id, score: jaccard(queryTokens, tokenize(m.id)) }))
    .filter((m) => m.score > 0.1)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map((m) => m.id);
}
