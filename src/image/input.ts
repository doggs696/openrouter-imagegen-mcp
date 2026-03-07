import { readFile, stat } from "node:fs/promises";
import { extname, normalize } from "node:path";
import { ValidationError } from "../utils/errors.js";
import type { ImageUrlPart } from "../types.js";

const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

const MAX_FILE_SIZE = 4.5 * 1024 * 1024; // 4.5MB

/**
 * Hostnames and IP patterns that should never be fetched via image URLs.
 * Blocks cloud metadata endpoints, loopback, link-local, and RFC 1918 ranges.
 */
const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\.\d+\.\d+\.\d+$/,
  /^10\.\d+\.\d+\.\d+$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/,
  /^192\.168\.\d+\.\d+$/,
  /^169\.254\.\d+\.\d+$/,          // link-local / cloud metadata
  /^0\.0\.0\.0$/,
  /^\[::1?\]$/,                     // IPv6 loopback
  /^metadata\.google\.internal$/i,
  /\.internal$/i,
  /\.local$/i,
];

function validateUrl(source: string): void {
  let parsed: URL;
  try {
    parsed = new URL(source);
  } catch {
    throw new ValidationError(`Invalid URL: ${source.slice(0, 100)}`);
  }

  const hostname = parsed.hostname;
  for (const pattern of BLOCKED_HOST_PATTERNS) {
    if (pattern.test(hostname)) {
      throw new ValidationError(
        "URL points to a private or internal address. Only public URLs are allowed.",
      );
    }
  }
}

const TRAVERSAL_RE = /(^|[\\/])\.\.[\\/]/;

function assertNoTraversal(filePath: string): void {
  const normalized = normalize(filePath);
  if (TRAVERSAL_RE.test(normalized) || normalized === "..") {
    throw new ValidationError(
      "File path contains '..' traversal. Use an absolute path instead.",
    );
  }
}

export async function resolveImageInput(source: string): Promise<ImageUrlPart> {
  // Data URL — pass through
  if (source.startsWith("data:")) {
    return { type: "image_url", image_url: { url: source } };
  }

  // HTTP URL — validate against SSRF, then pass through
  if (source.startsWith("http://") || source.startsWith("https://")) {
    validateUrl(source);
    return { type: "image_url", image_url: { url: source } };
  }

  // Local file path
  return resolveLocalFile(source);
}

async function resolveLocalFile(filePath: string): Promise<ImageUrlPart> {
  assertNoTraversal(filePath);

  const ext = extname(filePath).toLowerCase();
  const mimeType = MIME_MAP[ext];
  if (!mimeType) {
    throw new ValidationError(
      `Unsupported image format "${ext}". Supported: ${Object.keys(MIME_MAP).join(", ")}`,
    );
  }

  const fileInfo = await stat(filePath);
  if (fileInfo.size > MAX_FILE_SIZE) {
    throw new ValidationError(
      `File too large (${(fileInfo.size / 1024 / 1024).toFixed(1)}MB). Max: 4.5MB`,
    );
  }

  const buffer = await readFile(filePath);
  const base64 = buffer.toString("base64");
  return {
    type: "image_url",
    image_url: { url: `data:${mimeType};base64,${base64}` },
  };
}
