import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ModelRegistry } from "../models/registry.js";
import { textBlock } from "../image/format.js";
import { withErrorHandler } from "./error-handler.js";

export function registerListImageModels(server: McpServer, registry: ModelRegistry): void {
  server.tool(
    "list_image_models",
    "List available image generation models from OpenRouter with pricing and capabilities.",
    {
      query: z
        .string()
        .optional()
        .describe("Filter models by substring match on model ID or name"),
    },
    async ({ query }) =>
      withErrorHandler(async () => {
        let models = await registry.getImageModels();

        if (query) {
          const q = query.toLowerCase();
          models = models.filter(
            (m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q),
          );
        }

        if (models.length === 0) {
          return { content: [textBlock(query ? `No image models matching "${query}".` : "No image models found.")] };
        }

        const lines = models.map((m) => {
          const type = m.imageOnly ? "image-only" : "multimodal";
          return `${m.id}\n  Name: ${m.name}\n  Type: ${type}\n  Pricing: ${m.pricing}`;
        });

        return {
          content: [textBlock(`Found ${models.length} image generation model(s):\n\n${lines.join("\n\n")}`)],
        };
      }),
  );
}
