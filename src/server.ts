import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { Config } from "./config.js";
import { OpenRouterClient } from "./api/client.js";
import { Cache } from "./api/cache.js";
import { ModelRegistry } from "./models/registry.js";
import { registerListImageModels } from "./tools/list-image-models.js";
import { registerGenerateImage } from "./tools/generate-image.js";
import { registerEditImage } from "./tools/edit-image.js";
import { registerBatchImages } from "./tools/batch-images.js";
import { registerCheckBalance } from "./tools/check-balance.js";
import { logger } from "./utils/logger.js";
import type { ImageModel } from "./types.js";

const PREFETCH_TIMEOUT_MS = 5_000;

export async function createServer(config: Config): Promise<McpServer> {
  const server = new McpServer({
    name: "openrouter-image-mcp",
    version: "0.1.0",
  });

  const client = new OpenRouterClient(config.apiKey);
  const cache = new Cache<ImageModel[]>(config.cacheTtlMs);
  const registry = new ModelRegistry(client, cache);

  // Prefetch model list so it's warm on first tool call (non-blocking with timeout)
  try {
    await Promise.race([
      registry.getImageModels(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("prefetch timeout")), PREFETCH_TIMEOUT_MS),
      ),
    ]);
  } catch {
    logger.warn("Model prefetch failed or timed out — models will load lazily on first tool call");
  }

  registerListImageModels(server, registry);
  registerGenerateImage(server, client, registry, config.defaultModel, config.maxBatchConcurrency);
  registerEditImage(server, client, registry, config.defaultModel);
  registerBatchImages(server, client, registry, config.defaultModel, config.maxBatchConcurrency);
  registerCheckBalance(server, client);

  return server;
}

export async function startServer(server: McpServer): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
