import type { ResponseMessage, ExtractedImage } from "../types.js";

export function extractImages(message: ResponseMessage): ExtractedImage[] {
  const images: ExtractedImage[] = [];

  // Format 1: message.images[] array
  if (message.images?.length) {
    for (const img of message.images) {
      const url = img.image_url?.url ?? "";
      const parsed = parseDataUrl(url);
      if (parsed) images.push(parsed);
    }
  }

  // Format 2: message.content[] array with image_url parts
  if (Array.isArray(message.content)) {
    for (const part of message.content) {
      if (part.type === "image_url" && "image_url" in part) {
        const p = part as unknown as { image_url?: { url?: string } };
        const url = typeof p.image_url?.url === "string" ? p.image_url.url : "";
        const parsed = parseDataUrl(url);
        if (parsed) images.push(parsed);
      }
    }
  }

  return images;
}

function parseDataUrl(url: string): ExtractedImage | null {
  if (!url) return null;

  const match = url.match(/^data:([^;]+);base64,(.+)$/s);
  if (match) {
    return { base64: match[2], mimeType: match[1] };
  }

  // If it looks like raw base64 (no data URL prefix), assume PNG
  if (/^[A-Za-z0-9+/]+=*$/.test(url) && url.length > 100) {
    return { base64: url, mimeType: "image/png" };
  }

  return null;
}
