import { describe, it, expect, vi } from "vitest";
import { resolveImageInput } from "../../src/image/input.js";

vi.mock("node:fs/promises", () => ({
  stat: vi.fn(async (path: string) => {
    if (path.includes("big")) {
      return { size: 5 * 1024 * 1024 }; // 5MB
    }
    return { size: 100 }; // small file
  }),
  readFile: vi.fn(async (path: string) => {
    if (path.includes("big")) {
      return Buffer.alloc(5 * 1024 * 1024); // 5MB
    }
    if (path.includes("bad")) {
      throw new Error("ENOENT");
    }
    return Buffer.from("fake-png-data");
  }),
}));

describe("resolveImageInput", () => {
  it("passes through data URLs", async () => {
    const result = await resolveImageInput("data:image/png;base64,abc123");
    expect(result.type).toBe("image_url");
    expect(result.image_url.url).toBe("data:image/png;base64,abc123");
  });

  it("passes through HTTP URLs", async () => {
    const result = await resolveImageInput("https://example.com/img.png");
    expect(result.image_url.url).toBe("https://example.com/img.png");
  });

  it("reads local PNG file and encodes to base64", async () => {
    const result = await resolveImageInput("/path/to/image.png");
    expect(result.image_url.url).toMatch(/^data:image\/png;base64,/);
  });

  it("reads local JPEG file", async () => {
    const result = await resolveImageInput("/path/to/photo.jpg");
    expect(result.image_url.url).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("rejects unsupported formats", async () => {
    await expect(resolveImageInput("/path/to/file.bmp")).rejects.toThrow(
      "Unsupported image format",
    );
  });

  it("rejects files over 4.5MB", async () => {
    await expect(resolveImageInput("/path/to/big.png")).rejects.toThrow(
      "too large",
    );
  });

  it("rejects URLs pointing to localhost", async () => {
    await expect(resolveImageInput("http://localhost:8080/img.png")).rejects.toThrow(
      "private or internal",
    );
  });

  it("rejects URLs pointing to private IPs", async () => {
    await expect(resolveImageInput("http://192.168.1.1/img.png")).rejects.toThrow(
      "private or internal",
    );
    await expect(resolveImageInput("http://10.0.0.1/img.png")).rejects.toThrow(
      "private or internal",
    );
    await expect(resolveImageInput("http://169.254.169.254/latest/meta-data/")).rejects.toThrow(
      "private or internal",
    );
  });

  it("allows public URLs", async () => {
    const result = await resolveImageInput("https://cdn.example.com/photo.jpg");
    expect(result.image_url.url).toBe("https://cdn.example.com/photo.jpg");
  });

  it("rejects file paths with .. traversal", async () => {
    await expect(resolveImageInput("../../etc/secret.png")).rejects.toThrow(
      "traversal",
    );
  });
});
