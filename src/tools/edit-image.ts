import { z } from "zod";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { OpenRouterClient } from "../api/client.js";
import type { ModelRegistry } from "../models/registry.js";
import { validateModel } from "../models/validation.js";
import { resolveImageInput } from "../image/input.js";
import { extractImages } from "../image/extract.js";
import { toMcpImageBlocks, textBlock } from "../image/format.js";
import { ImageExtractionError } from "../utils/errors.js";
import { withErrorHandler } from "./error-handler.js";
import { STYLE_NAMES, applyStyle } from "../style/presets.js";
import { resolveOutputPath } from "../utils/naming.js";
import type { ChatCompletionRequest, ContentPart } from "../types.js";

export function registerEditImage(
  server: McpServer,
  client: OpenRouterClient,
  registry: ModelRegistry,
  defaultModel: string,
): void {
  server.tool(
    "edit_image",
    "Edit or transform existing images using a text prompt and reference images. Supports local file paths, URLs, and data URIs. For best results, expand brief prompts with details about composition, lighting, color palette, and mood before calling — unless the user explicitly asked for a simple/minimal prompt.",
    {
      prompt: z.string().min(1).max(4000).describe("What to do with the image(s)"),
      images: z
        .array(z.string())
        .min(1)
        .max(12)
        .describe("Reference images: local file paths, HTTP URLs, or data URIs"),
      output_path: z
        .string()
        .optional()
        .describe(
          "Optional path to save the result. Can be a full file path or a directory (auto-names the file)",
        ),
      model: z
        .string()
        .optional()
        .describe("Model ID (defaults to Gemini 3 Pro Image Preview)"),
      style: z
        .enum(STYLE_NAMES)
        .optional()
        .describe("Visual style preset to prepend to the prompt"),
      aspect_ratio: z
        .enum(["1:1", "2:3", "3:2", "16:9", "9:16", "4:3", "3:4"])
        .optional()
        .describe("Output aspect ratio"),
      image_size: z
        .enum(["0.5K", "1K", "2K", "4K"])
        .optional()
        .describe("Output image size"),
    },
    async ({ prompt, images, output_path, model, style, aspect_ratio, image_size }) =>
      withErrorHandler(async () => {
        const resolvedPath = resolveOutputPath(output_path, prompt);
        const styledPrompt = applyStyle(prompt, style);
        const modelId = model ?? defaultModel;
        const modelInfo = await validateModel(modelId, registry);

        const imageParts = await Promise.all(images.map(resolveImageInput));

        const content: ContentPart[] = [
          { type: "text", text: styledPrompt },
          ...imageParts,
        ];

        const body: ChatCompletionRequest = {
          model: modelInfo.id,
          messages: [{ role: "user", content }],
          modalities: modelInfo.imageOnly ? ["image"] : ["image", "text"],
          ...(!modelInfo.imageOnly && { max_tokens: 4096 }),
        };
        if (aspect_ratio || image_size) {
          body.image_config = {
            ...(aspect_ratio && { aspect_ratio }),
            ...(image_size && { image_size }),
          };
        }

        const response = await client.chatCompletion(body);
        const choice = response.choices?.[0]?.message;
        if (!choice) {
          throw new ImageExtractionError("No choices in response");
        }

        const resultImages = extractImages(choice);
        if (resultImages.length === 0) {
          throw new ImageExtractionError(
            "No image data in API response",
          );
        }

        if (resolvedPath && resultImages[0]) {
          await mkdir(dirname(resolvedPath), { recursive: true });
          await writeFile(resolvedPath, Buffer.from(resultImages[0].base64, "base64"));
        }

        return {
          content: [
            textBlock(
              [
                `Model: ${modelInfo.id}`,
                `Prompt: ${prompt}`,
                style ? `Style: ${style}` : null,
                `Input images: ${images.length}`,
                resolvedPath ? `Saved to: ${resolvedPath}` : null,
              ]
                .filter(Boolean)
                .join("\n"),
            ),
            ...toMcpImageBlocks(resultImages),
          ],
        };
      }, client),
  );
}
