import { describe, it, expect } from "vitest";
import { slugifyPrompt, generateFilename, resolveOutputPath } from "../../src/utils/naming.js";

describe("slugifyPrompt", () => {
  it("lowercases and joins words with hyphens", () => {
    expect(slugifyPrompt("A Cat On A Wall")).toBe("a-cat-on-a-wall");
  });

  it("strips non-alphanumeric characters", () => {
    expect(slugifyPrompt("hello!! @world #2024")).toBe("hello-world-2024");
  });

  it("limits to maxWords", () => {
    expect(slugifyPrompt("one two three four five six seven", 3)).toBe("one-two-three");
  });

  it("caps at 60 characters", () => {
    const long = Array.from({ length: 20 }, () => "longword").join(" ");
    expect(slugifyPrompt(long, 20).length).toBeLessThanOrEqual(60);
  });

  it("handles empty-ish prompts", () => {
    expect(slugifyPrompt("!!!")).toBe("");
  });

  it("trims whitespace", () => {
    expect(slugifyPrompt("  spaced  out  ")).toBe("spaced-out");
  });
});

describe("generateFilename", () => {
  it("includes slug and timestamp", () => {
    const name = generateFilename("a cool cat");
    expect(name).toMatch(/^a-cool-cat-\d{8}-\d{6}\.png$/);
  });

  it("respects custom extension", () => {
    const name = generateFilename("test", ".jpg");
    expect(name).toMatch(/\.jpg$/);
  });
});

describe("resolveOutputPath", () => {
  it("returns undefined when outputPath is undefined", () => {
    expect(resolveOutputPath(undefined, "test")).toBeUndefined();
  });

  it("returns as-is when outputPath has a file extension", () => {
    expect(resolveOutputPath("/tmp/my-image.png", "test")).toBe("/tmp/my-image.png");
  });

  it("appends generated filename when path ends with /", () => {
    const result = resolveOutputPath("/tmp/images/", "a red car");
    // Normalize to forward slashes for cross-platform testing
    const normalized = result!.replace(/\\/g, "/");
    expect(normalized).toMatch(/\/tmp\/images\/a-red-car-\d{8}-\d{6}\.png$/);
  });

  it("appends generated filename when path ends with backslash", () => {
    const result = resolveOutputPath("C:\\images\\", "a red car");
    // node path.join normalizes separators
    expect(result).toContain("a-red-car-");
  });

  it("appends generated filename when path has no extension", () => {
    const result = resolveOutputPath("/tmp/output", "sunset photo");
    expect(result).toMatch(/sunset-photo-\d{8}-\d{6}\.png/);
  });

  it("rejects path traversal via ../ in file path", () => {
    expect(() => resolveOutputPath("../../etc/passwd.png", "test")).toThrow(
      "traversal",
    );
  });

  it("rejects path traversal via ../ in directory path", () => {
    expect(() => resolveOutputPath("../../../tmp/", "test")).toThrow(
      "traversal",
    );
  });

  it("allows absolute paths without traversal", () => {
    const result = resolveOutputPath("/home/user/images/cat.png", "test");
    expect(result).toBe("/home/user/images/cat.png");
  });
});
