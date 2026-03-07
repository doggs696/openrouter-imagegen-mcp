import { describe, it, expect } from "vitest";
import { applyStyle, STYLE_PRESETS, STYLE_NAMES } from "../../src/style/presets.js";

describe("STYLE_PRESETS", () => {
  it("has entries for all STYLE_NAMES", () => {
    for (const name of STYLE_NAMES) {
      expect(STYLE_PRESETS[name]).toBeDefined();
      expect(typeof STYLE_PRESETS[name]).toBe("string");
    }
  });
});

describe("applyStyle", () => {
  it("prepends style prefix for a valid style", () => {
    const result = applyStyle("a cat sitting on a wall", "watercolor");
    expect(result).toMatch(/^Watercolor painting/);
    expect(result).toContain("a cat sitting on a wall");
  });

  it("returns prompt unchanged when style is undefined", () => {
    expect(applyStyle("hello world")).toBe("hello world");
  });

  it("returns prompt unchanged for an unknown style", () => {
    expect(applyStyle("hello world", "nonexistent")).toBe("hello world");
  });

  it("returns prompt unchanged when style is empty string", () => {
    expect(applyStyle("hello world", "")).toBe("hello world");
  });

  it("works with all defined presets", () => {
    for (const name of STYLE_NAMES) {
      const result = applyStyle("test", name);
      expect(result).not.toBe("test");
      expect(result).toContain("test");
    }
  });
});
