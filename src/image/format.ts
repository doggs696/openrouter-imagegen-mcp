import type { ExtractedImage } from "../types.js";

export interface McpImageBlock {
  type: "image";
  data: string;
  mimeType: string;
}

export interface McpTextBlock {
  type: "text";
  text: string;
}

export type McpContentBlock = McpImageBlock | McpTextBlock;

export function toMcpImageBlocks(images: ExtractedImage[]): McpImageBlock[] {
  return images.map((img) => ({
    type: "image" as const,
    data: img.base64,
    mimeType: img.mimeType,
  }));
}

export function textBlock(text: string): McpTextBlock {
  return { type: "text", text };
}
