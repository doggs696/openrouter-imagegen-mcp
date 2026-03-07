import { describe, it, expect } from "vitest";
import { extractImages } from "../../src/image/extract.js";
import type { ResponseMessage } from "../../src/types.js";

const FAKE_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("extractImages", () => {
  it("extracts from message.images array", () => {
    const msg: ResponseMessage = {
      role: "assistant",
      images: [
        { type: "image_url", image_url: { url: `data:image/png;base64,${FAKE_BASE64}` } },
      ],
    };
    const result = extractImages(msg);
    expect(result).toHaveLength(1);
    expect(result[0].mimeType).toBe("image/png");
    expect(result[0].base64).toBe(FAKE_BASE64);
  });

  it("extracts from message.content array", () => {
    const msg: ResponseMessage = {
      role: "assistant",
      content: [
        { type: "text", text: "Here is your image" },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${FAKE_BASE64}` } },
      ] as ResponseMessage["content"],
    };
    const result = extractImages(msg);
    expect(result).toHaveLength(1);
    expect(result[0].mimeType).toBe("image/jpeg");
  });

  it("extracts from both locations", () => {
    const msg: ResponseMessage = {
      role: "assistant",
      content: [
        { type: "image_url", image_url: { url: `data:image/png;base64,${FAKE_BASE64}` } },
      ] as ResponseMessage["content"],
      images: [
        { type: "image_url", image_url: { url: `data:image/png;base64,${FAKE_BASE64}` } },
      ],
    };
    const result = extractImages(msg);
    expect(result).toHaveLength(2);
  });

  it("returns empty array for no images", () => {
    const msg: ResponseMessage = {
      role: "assistant",
      content: "Just text, no images",
    };
    const result = extractImages(msg);
    expect(result).toHaveLength(0);
  });

  it("handles raw base64 without data URL prefix", () => {
    const longBase64 = "A".repeat(200);
    const msg: ResponseMessage = {
      role: "assistant",
      images: [{ image_url: { url: longBase64 } }],
    };
    const result = extractImages(msg);
    expect(result).toHaveLength(1);
    expect(result[0].mimeType).toBe("image/png");
  });
});
