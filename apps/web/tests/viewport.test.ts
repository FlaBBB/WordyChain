import { describe, expect, it } from "vitest";
import { isSupportedDesktopViewport } from "../src/lib/viewport";

describe("isSupportedDesktopViewport", () => {
  it("returns true for the minimum supported desktop viewport", () => {
    expect(isSupportedDesktopViewport(1024, 768)).toBe(true);
  });

  it("returns false when width is below the minimum", () => {
    expect(isSupportedDesktopViewport(1023, 768)).toBe(false);
  });

  it("returns false when height is below the minimum", () => {
    expect(isSupportedDesktopViewport(1024, 767)).toBe(false);
  });
});
