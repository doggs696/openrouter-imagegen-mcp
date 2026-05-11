import { QUALITY_MAP } from "./quality-map.js";

export function resolveModelId(
  model: string | undefined,
  quality: string | undefined,
  defaultModel: string,
): string {
  if (model) return model;
  if (quality) return QUALITY_MAP[quality] ?? defaultModel;
  return defaultModel;
}
