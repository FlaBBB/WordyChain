import { describe, expect, it } from "vitest";
import { isBlockedMobileDevice, isSupportedDesktopViewport } from "../src/lib/viewport";

describe("isSupportedDesktopViewport", () => {
  it("returns true for the minimum supported desktop viewport", () => {
    expect(isSupportedDesktopViewport(1024, 480)).toBe(true);
  });

  it("returns false when width is below the minimum", () => {
    expect(isSupportedDesktopViewport(1023, 480)).toBe(false);
  });

  it("returns false when height is below the minimum", () => {
    expect(isSupportedDesktopViewport(1024, 479)).toBe(false);
  });
});

describe("isBlockedMobileDevice", () => {
  it("returns true for a coarse-pointer mobile device", () => {
    expect(
      isBlockedMobileDevice({
        hasCoarsePointer: true,
        hasHover: false,
        maxTouchPoints: 5,
        userAgent:
          "Mozilla/5.0 (Linux; Android 14; Pixel 5) AppleWebKit/537.36 Chrome/136.0.0.0 Mobile Safari/537.36"
      })
    ).toBe(true);
  });

  it("returns false for a desktop browser", () => {
    expect(
      isBlockedMobileDevice({
        hasCoarsePointer: false,
        hasHover: true,
        maxTouchPoints: 0,
        userAgent:
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36"
      })
    ).toBe(false);
  });
});
