export const STYLE_PRESETS: Record<string, string> = {
  photo:
    "Professional photograph, photorealistic, natural lighting, high resolution, DSLR.",
  illustration:
    "Digital illustration, clean lines, vibrant colors, professional artwork.",
  watercolor:
    "Watercolor painting, soft washes, visible paper texture, organic blending.",
  "pixel-art":
    "Pixel art, retro 16-bit style, crisp pixels, limited color palette, no anti-aliasing.",
  "3d-render":
    "3D render, physically based rendering, studio lighting, octane render quality.",
  anime:
    "Anime style, cel-shaded, expressive eyes, clean linework, Japanese animation aesthetic.",
  sketch:
    "Pencil sketch, graphite on paper, hatching and cross-hatching, hand-drawn, monochrome.",
  "oil-painting":
    "Oil painting, visible brushstrokes, rich impasto texture, classical fine art technique.",
};

export const STYLE_NAMES = Object.keys(STYLE_PRESETS) as [string, ...string[]];

export function applyStyle(prompt: string, style?: string): string {
  if (!style || !STYLE_PRESETS[style]) return prompt;
  return `${STYLE_PRESETS[style]} ${prompt}`;
}
