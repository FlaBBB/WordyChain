import { describe, expect, it } from "vitest";
import { createDictionaryValidator, normalizeWord } from "../src/index";

describe("normalizeWord", () => {
  it("lowercases and trims Indonesian words", () => {
    expect(normalizeWord("  BIRU ")).toBe("biru");
  });

  it("removes combining marks", () => {
    expect(normalizeWord("ékor")).toBe("ekor");
  });
});

describe("dictionary validator", () => {
  const validator = createDictionaryValidator({
    acceptedWords: ["biru", "uang", "angpau", "jakarta"],
    blockedWords: ["angpau"]
  });

  it("accepts known words", () => {
    expect(validator.validateWord("Biru")).toEqual({ ok: true, word: "biru" });
  });

  it("rejects unknown words", () => {
    expect(validator.validateWord("xyz")).toEqual({ ok: false, reason: "unknown-word", word: "xyz" });
  });

  it("rejects blocked words", () => {
    expect(validator.validateWord("angpau")).toEqual({ ok: false, reason: "blocked-word", word: "angpau" });
  });
});
