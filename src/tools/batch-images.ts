import { z } from "zod";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { OpenRouterClient } from "../api/client.js";
import type { ModelRegistry } from "../models/registry.js";
import { validateModel } from "../models/validation.js";
import { resolveImageInput } from "../image/input.js";
import { extractImages } from "../image/extract.js";
import { toMcpImageBlocks, textBlock, type McpContentBlock } from "../image/format.js";
import { Semaphore } from "../utils/concurrency.js";
import { withErrorHandler } from "./error-handler.js";
import { QUALITY_MAP } from "./quality-map.js";
import { STYLE_NAMES, applyStyle } from "../style/presets.js";
import { resolveOutputPath } from "../utils/naming.js";
import type { ChatCompletionRequest, ContentPart, ImageUrlPart } from "../types.js";
import { ValidationError } from "../utils/errors.js";

/** Cap total image data loaded per batch call to prevent memory exhaustion. */
const MAX_BATCH_IMAGE_BYTES = 200 * 1024 * 1024; // 200 MB

class MemoryBudget {
  private used = 0;

  /** Add bytes. Throws if cumulative total exceeds the cap. */
  add(bytes: number): void {
    this.used += bytes;
    if (this.used > MAX_BATCH_IMAGE_BYTES) {
      throw new ValidationError(
        `Batch image data exceeds ${MAX_BATCH_IMAGE_BYTES / 1024 / 1024}MB limit. Reduce the number or size of images.`,
      );
    }
  }
}

export function registerBatchImages(
  server: McpServer,
  client: OpenRouterClient,
  registry: ModelRegistry,
  defaultModel: string,
  defaultConcurrency: number,
): void {
  server.tool(
    "batch_images",
    "Generate or edit multiple images in a single call with concurrency control. Each task can be a generation (prompt only) or edit (prompt + reference images).",
    {
      tasks: z
        .array(
          z.object({
            prompt: z.string().min(1).max(4000).describe("What to generate or edit"),
            images: z
              .array(z.string())
              .optional()
              .describe("Reference images for editing (file paths, URLs, data URIs)"),
            output_path: z
              .string()
              .optional()
              .describe("Optional save path (file or directory)"),
            model: z.string().optional().describe("Model override"),
            quality: z
              .enum(["fast", "balanced", "quality"])
              .optional()
              .describe("Quality preset (ignored if model is set)"),
            style: z
              .enum(STYLE_NAMES)
              .optional()
              .describe("Visual style preset"),
            aspect_ratio: z
              .enum(["1:1", "2:3", "3:2", "16:9", "9:16", "4:3", "3:4"])
              .optional()
              .describe("Output aspect ratio"),
            image_size: z
              .enum(["0.5K", "1K", "2K", "4K"])
              .optional()
              .describe("Output image size"),
          }),
        )
        .min(1)
        .max(20)
        .describe("Array of image tasks"),
      concurrency: z
        .number()
        .int()
        .min(1)
        .max(10)
        .optional()
        .describe("Max concurrent API calls (default: 3)"),
    },
    async ({ tasks, concurrency }) =>
      withErrorHandler(async () => {
        const sem = new Semaphore(concurrency ?? defaultConcurrency);
        const imageCache = new Map<string, Promise<ImageUrlPart>>();
        const budget = new MemoryBudget();
        const results = await Promise.allSettled(
          tasks.map((task, i) => runTask(task, i, sem, client, registry, defaultModel, imageCache, budget)),
        );

        const content: McpContentBlock[] = [];
        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          if (r.status === "fulfilled") {
            content.push(textBlock(`--- Task ${i + 1}: OK ---`));
            content.push(...r.value);
          } else {
            content.push(textBlock(`--- Task ${i + 1}: ERROR ---\n${r.reason?.message ?? String(r.reason)}`));
          }
        }

        const succeeded = results.filter((r) => r.status === "fulfilled").length;
        content.unshift(textBlock(`Batch complete: ${succeeded}/${tasks.length} succeeded`));

        return { content };
      }, client),
  );
}

interface TaskInput {
  prompt: string;
  images?: string[];
  output_path?: string;
  model?: string;
  quality?: string;
  style?: string;
  aspect_ratio?: string;
  image_size?: string;
}

function resolveImageCached(
  source: string,
  cache: Map<string, Promise<ImageUrlPart>>,
  budget: MemoryBudget,
): Promise<ImageUrlPart> {
  const cached = cache.get(source);
  if (cached) return cached;
  const promise = resolveImageInput(source).then((part) => {
    // Track memory for data URIs (local file loads produce these)
    const url = part.image_url.url;
    if (url.startsWith("data:")) {
      const commaIdx = url.indexOf(",");
      if (commaIdx > 0) {
        budget.add(Math.ceil((url.length - commaIdx - 1) * 0.75));
      }
    }
    return part;
  });
  cache.set(source, promise);
  return promise;
}

async function runTask(
  task: TaskInput,
  _index: number,
  sem: Semaphore,
  client: OpenRouterClient,
  registry: ModelRegistry,
  defaultModel: string,
  imageCache: Map<string, Promise<ImageUrlPart>>,
  budget: MemoryBudget,
): Promise<McpContentBlock[]> {
  const release = await sem.acquire();
  try {
    const resolvedPath = resolveOutputPath(task.output_path, task.prompt);
    const styledPrompt = applyStyle(task.prompt, task.style);
    const modelId = task.model ?? (task.quality ? QUALITY_MAP[task.quality] : null) ?? defaultModel;
    const modelInfo = await validateModel(modelId, registry);

    let contentParts: string | ContentPart[];
    if (task.images?.length) {
      const imageParts = await Promise.all(
        task.images.map((src) => resolveImageCached(src, imageCache, budget)),
      );
      contentParts = [{ type: "text", text: styledPrompt }, ...imageParts];
    } else {
      contentParts = styledPrompt;
    }

    const body: ChatCompletionRequest = {
      model: modelInfo.id,
      messages: [{ role: "user", content: contentParts }],
      modalities: modelInfo.imageOnly ? ["image"] : ["image", "text"],
      ...(!modelInfo.imageOnly && { max_tokens: 4096 }),
    };
    if (task.aspect_ratio || task.image_size) {
      body.image_config = {
        ...(task.aspect_ratio && { aspect_ratio: task.aspect_ratio }),
        ...(task.image_size && { image_size: task.image_size }),
      };
    }

    const response = await client.chatCompletion(body);
    const choice = response.choices?.[0]?.message;
    const images = choice ? extractImages(choice) : [];

    if (resolvedPath && images[0]) {
      await mkdir(dirname(resolvedPath), { recursive: true });
      await writeFile(resolvedPath, Buffer.from(images[0].base64, "base64"));
    }

    const blocks: McpContentBlock[] = [
      textBlock(
        [
          `Model: ${modelInfo.id}`,
          `Prompt: ${task.prompt.slice(0, 100)}`,
          task.style ? `Style: ${task.style}` : null,
          resolvedPath ? `Saved to: ${resolvedPath}` : null,
        ]
          .filter(Boolean)
          .join(" | "),
      ),
      ...toMcpImageBlocks(images),
    ];
    return blocks;
  } finally {
    release();
  }
}
