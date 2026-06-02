import { describe, expect, it } from "vitest";
import { getAllowedSuffixLengths, getRequiredSuffix } from "../src/index";

describe("suffix rules", () => {
  it("uses 1 to 2 chars for easy", () => {
    expect(getAllowedSuffixLengths("easy", "hitam")).toEqual([1, 2]);
  });

  it("uses 2 to 5 chars for hard and clamps by word length", () => {
    expect(getAllowedSuffixLengths("hard", "biru")).toEqual([2, 3, 4]);
  });

  it("returns suffix from accepted word", () => {
    expect(getRequiredSuffix("uang", 3)).toBe("ang");
  });
});
