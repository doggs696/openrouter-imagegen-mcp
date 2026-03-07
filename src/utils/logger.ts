const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 } as const;
type LogLevel = keyof typeof LEVELS;

let currentLevel: LogLevel = "warn";

export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}

const BASE64_RE = /[A-Za-z0-9+/=]{100,}/g;
const API_KEY_RE = /sk-or-[A-Za-z0-9_-]{20,}/g;

function redact(msg: string): string {
  BASE64_RE.lastIndex = 0;
  API_KEY_RE.lastIndex = 0;
  return msg
    .replace(API_KEY_RE, "[REDACTED_API_KEY]")
    .replace(BASE64_RE, (match) => `[base64:${match.length}chars]`);
}

function log(level: LogLevel, ...args: unknown[]): void {
  if (LEVELS[level] < LEVELS[currentLevel]) return;
  const prefix = `[${level.toUpperCase()}]`;
  const parts = args.map((a) =>
    typeof a === "string" ? redact(a) : typeof a === "object" ? JSON.stringify(a) : String(a),
  );
  process.stderr.write(`${prefix} ${parts.join(" ")}\n`);
}

export const logger = {
  debug: (...args: unknown[]) => log("debug", ...args),
  info: (...args: unknown[]) => log("info", ...args),
  warn: (...args: unknown[]) => log("warn", ...args),
  error: (...args: unknown[]) => log("error", ...args),
};
