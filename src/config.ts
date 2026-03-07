import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf-8"));

export interface Config {
  apiKey: string;
  defaultModel: string;
  maxBatchConcurrency: number;
  cacheTtlMs: number;
  logLevel: "debug" | "info" | "warn" | "error";
}

export function loadConfig(): Config {
  const { values } = parseArgs({
    options: {
      "api-key": { type: "string" },
      "default-model": { type: "string" },
      "batch-concurrency": { type: "string" },
      "cache-ttl": { type: "string" },
      "log-level": { type: "string" },
      version: { type: "boolean", short: "v" },
      help: { type: "boolean", short: "h" },
    },
    strict: false,
  });

  if (values.version) {
    process.stderr.write(`openrouter-image-mcp v${pkg.version}\n`);
    process.exit(0);
  }

  if (values.help) {
    process.stderr.write(
      `openrouter-image-mcp — MCP server for image generation via OpenRouter

Options:
  --api-key <key>            OpenRouter API key (or OPENROUTER_API_KEY env var)
  --default-model <id>       Default model (default: google/gemini-3-pro-image-preview)
  --batch-concurrency <n>    Max concurrent batch requests (default: 3)
  --cache-ttl <ms>           Model list cache TTL in ms (default: 300000)
  --log-level <level>        Log level: debug, info, warn, error (default: warn)
  -v, --version              Show version
  -h, --help                 Show this help
`,
    );
    process.exit(0);
  }

  const apiKey =
    (values["api-key"] as string | undefined) ??
    process.env.OPENROUTER_API_KEY ??
    "";

  if (!apiKey) {
    process.stderr.write(
      "Error: OPENROUTER_API_KEY is required. Set it via env var or --api-key flag.\n",
    );
    process.exit(1);
  }

  const logLevel =
    (values["log-level"] as string | undefined) ??
    process.env.OPENROUTER_IMG_LOG_LEVEL ??
    "warn";

  const rawConcurrency = parseInt(
    (values["batch-concurrency"] as string | undefined) ??
      process.env.OPENROUTER_IMG_BATCH_CONCURRENCY ??
      "3",
    10,
  );

  const rawCacheTtl = parseInt(
    (values["cache-ttl"] as string | undefined) ??
      process.env.OPENROUTER_IMG_CACHE_TTL ??
      "300000",
    10,
  );

  return {
    apiKey,
    defaultModel:
      (values["default-model"] as string | undefined) ??
      process.env.OPENROUTER_IMG_DEFAULT_MODEL ??
      "google/gemini-3-pro-image-preview",
    maxBatchConcurrency: Math.min(Math.max(1, isNaN(rawConcurrency) ? 3 : rawConcurrency), 10),
    cacheTtlMs: Math.max(0, isNaN(rawCacheTtl) ? 300_000 : rawCacheTtl),
    logLevel: (["debug", "info", "warn", "error"].includes(logLevel)
      ? logLevel
      : "warn") as Config["logLevel"],
  };
}
