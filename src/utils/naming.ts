import { extname, join, normalize } from "node:path";
import { ValidationError } from "./errors.js";

const TRAVERSAL_RE = /(^|[\\/])\.\.[\\/]/;

/**
 * Turn a prompt into a filesystem-safe slug.
 * Lowercase, strip non-alphanumeric (keep spaces), take first N words, join with hyphens, cap length.
 */
export function slugifyPrompt(prompt: string, maxWords = 5): string {
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, maxWords)
    .join("-")
    .slice(0, 60);
}

/** Generate a filename like `a-cat-sitting-20260307-143022.png` */
export function generateFilename(prompt: string, ext = ".png"): string {
  const slug = slugifyPrompt(prompt);
  const now = new Date();
  const ts = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    "-",
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");
  return `${slug}-${ts}${ext}`;
}

/**
 * Reject paths containing `..` segments, which could escape the intended directory.
 */
function assertNoTraversal(path: string): void {
  const normalized = normalize(path);
  if (TRAVERSAL_RE.test(normalized) || normalized === "..") {
    throw new ValidationError(
      "Path contains '..' traversal. Use an absolute path instead.",
    );
  }
}

/**
 * If `outputPath` is undefined, return undefined.
 * If it looks like a directory (no extension, or ends with `/` or `\`), append an auto-generated filename.
 * Otherwise return as-is.
 * Rejects paths that traverse above their parent directory.
 */
export function resolveOutputPath(
  outputPath: string | undefined,
  prompt: string,
): string | undefined {
  if (!outputPath) return undefined;

  const isDir =
    outputPath.endsWith("/") ||
    outputPath.endsWith("\\") ||
    extname(outputPath) === "";

  assertNoTraversal(outputPath);

  const finalPath = isDir ? join(outputPath, generateFilename(prompt)) : outputPath;

  return finalPath;
}
