import { z } from "zod";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, extname } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { OpenRouterClient } from "../api/client.js";
import type { ModelRegistry } from "../models/registry.js";
import { validateModel } from "../models/validation.js";
import { extractImages } from "../image/extract.js";
import { toMcpImageBlocks, textBlock, type McpContentBlock } from "../image/format.js";
import { ImageExtractionError } from "../utils/errors.js";
import { Semaphore } from "../utils/concurrency.js";
import { withErrorHandler } from "./error-handler.js";
import { QUALITY_MAP } from "./quality-map.js";
import { STYLE_NAMES, applyStyle } from "../style/presets.js";
import { resolveOutputPath } from "../utils/naming.js";
import type { ChatCompletionRequest, ImageConfig } from "../types.js";

export function registerGenerateImage(
  server: McpServer,
  client: OpenRouterClient,
  registry: ModelRegistry,
  defaultModel: string,
  maxConcurrency: number,
): void {
  server.tool(
    "generate_image",
    "Generate an image from a text prompt via OpenRouter. Supports quality presets (fast/balanced/quality) or explicit model IDs. For best results, expand brief prompts with details about composition, lighting, color palette, and mood before calling — unless the user explicitly asked for a simple/minimal prompt.",
    {
      prompt: z.string().min(1).max(4000).describe("What to generate"),
      output_path: z
        .string()
        .optional()
        .describe(
          "Optional path to save the PNG. Can be a full file path or a directory (auto-names the file)",
        ),
      quality: z
        .enum(["fast", "balanced", "quality"])
        .optional()
        .default("balanced")
        .describe("Quality preset: fast (cheap/quick), balanced (default), quality (best output)"),
      model: z
        .string()
        .optional()
        .describe("Explicit OpenRouter model ID — overrides quality preset"),
      style: z
        .enum(STYLE_NAMES)
        .optional()
        .describe("Visual style preset to prepend to the prompt"),
      count: z
        .number()
        .int()
        .min(1)
        .max(4)
        .optional()
        .default(1)
        .describe(
          "Number of image variations to generate (1-4). Ask the user how many they want before generating.",
        ),
      aspect_ratio: z
        .enum(["1:1", "2:3", "3:2", "16:9", "9:16", "4:3", "3:4"])
        .optional()
        .describe("Output aspect ratio"),
      image_size: z
        .enum(["0.5K", "1K", "2K", "4K"])
        .optional()
        .describe("Output image size"),
    },
    async ({ prompt, output_path, quality, model, style, count, aspect_ratio, image_size }) =>
      withErrorHandler(async () => {
        const resolvedPath = resolveOutputPath(output_path, prompt);
        const styledPrompt = applyStyle(prompt, style);
        const modelId = model ?? QUALITY_MAP[quality ?? "balanced"] ?? defaultModel;
        const modelInfo = await validateModel(modelId, registry);

        const hasImageConfig = !!(aspect_ratio || image_size);
        const imageConfig: ImageConfig | undefined = hasImageConfig
          ? {
              ...(aspect_ratio && { aspect_ratio }),
              ...(image_size && { image_size }),
            }
          : undefined;

        const n = count ?? 1;

        const generateOne = async () => {
          const body: ChatCompletionRequest = {
            model: modelInfo.id,
            messages: [{ role: "user", content: styledPrompt }],
            modalities: modelInfo.imageOnly ? ["image"] : ["image", "text"],
            ...(!modelInfo.imageOnly && { max_tokens: 4096 }),
          };
          if (imageConfig) {
            body.image_config = imageConfig;
          }

          const response = await client.chatCompletion(body);
          const choice = response.choices?.[0]?.message;
          if (!choice) {
            throw new ImageExtractionError("No choices in response");
          }

          const images = extractImages(choice);
          if (images.length === 0) {
            throw new ImageExtractionError(
              "No image data in API response",
            );
          }
          return images;
        };

        if (n === 1) {
          const images = await generateOne();
          const buf = images[0] ? Buffer.from(images[0].base64, "base64") : null;

          if (resolvedPath && buf) {
            await mkdir(dirname(resolvedPath), { recursive: true });
            await writeFile(resolvedPath, buf);
          }

          const sizeKb = buf ? (buf.length / 1024).toFixed(1) : "0";

          return {
            content: [
              textBlock(
                [
                  `Model: ${modelInfo.id}`,
                  `Prompt: ${prompt}`,
                  style ? `Style: ${style}` : null,
                  resolvedPath ? `Saved to: ${resolvedPath}` : null,
                  `Size: ${sizeKb} KB`,
                  `Images: ${images.length}`,
                ]
                  .filter(Boolean)
                  .join("\n"),
              ),
              ...toMcpImageBlocks(images),
            ],
          };
        }

        // Multiple variations
        const sem = new Semaphore(maxConcurrency);
        const results = await Promise.allSettled(
          Array.from({ length: n }, async (_, i) => {
            const release = await sem.acquire();
            try {
              const images = await generateOne();

              if (resolvedPath && images[0]) {
                const ext = extname(resolvedPath) || ".png";
                const base = resolvedPath.slice(0, -ext.length);
                const varPath = `${base}-${i + 1}${ext}`;
                await mkdir(dirname(varPath), { recursive: true });
                await writeFile(varPath, Buffer.from(images[0].base64, "base64"));
              }

              return images;
            } finally {
              release();
            }
          }),
        );

        const allContent: McpContentBlock[] = [
          textBlock(
            [
              `Model: ${modelInfo.id}`,
              `Prompt: ${prompt}`,
              style ? `Style: ${style}` : null,
              `Variations: ${n}`,
              resolvedPath ? `Saved to: ${resolvedPath.replace(/(\.\w+)$/, "-{1..N}$1")}` : null,
            ]
              .filter(Boolean)
              .join("\n"),
          ),
        ];

        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          if (r.status === "fulfilled") {
            allContent.push(textBlock(`--- Variation ${i + 1} ---`));
            allContent.push(...toMcpImageBlocks(r.value));
          } else {
            allContent.push(
              textBlock(`--- Variation ${i + 1}: ERROR ---\n${r.reason?.message ?? String(r.reason)}`),
            );
          }
        }

        return { content: allContent };
      }, client),
  );
}
