import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { createDictionaryValidator, loadDictionaryFromDirectory, normalizeWord } from "../src/index";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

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

  it("has returns false for blocked words even when accepted", () => {
    expect(validator.has("angpau")).toBe(false);
  });

  it("can detect accepted continuations by prefix while excluding used words", () => {
    expect(validator.hasPrefixMatch("u")).toBe(true);
    expect(validator.hasPrefixMatch("ang")).toBe(false);
    expect(validator.hasPrefixMatch("ja", ["jakarta"])).toBe(false);
  });
});

describe("loadDictionaryFromDirectory", () => {
  it("loads text dictionaries and reports normalized unique accepted metrics", async () => {
    const root = await mkdtemp(join(tmpdir(), "wordychainid-dictionary-"));

    try {
      await mkdir(join(root, "accepted"));
      await writeFile(
        join(root, "accepted", "standard.txt"),
        ["# comment", "", " BIRU ", "ékor", "ekor", "angpau"].join("\n"),
        "utf8"
      );
      await writeFile(join(root, "accepted", "ignored.csv"), "csvword\n", "utf8");
      await writeFile(join(root, "blocked.txt"), ["# blocked comment", "", "angpau"].join("\n"), "utf8");

      const dictionary = await loadDictionaryFromDirectory(root);

      expect(dictionary.validator.has("biru")).toBe(true);
      expect(dictionary.validator.has("ekor")).toBe(true);
      expect(dictionary.validator.has("csvword")).toBe(false);
      expect(dictionary.validator.has("angpau")).toBe(false);
      expect(dictionary.metrics).toEqual({
        acceptedCount: 3,
        blockedCount: 1,
        estimatedBytes: "biruekorangpau".length * 2
      });
    } finally {
      await rm(root, { force: true, recursive: true });
    }
  });

  it("loads expanded bundled Indonesian words", async () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const root = resolve(here, "../../../data/dictionary");
    const dictionary = await loadDictionaryFromDirectory(root);

    expect(dictionary.validator.has("rumah")).toBe(true);
    expect(dictionary.validator.has("bekerja")).toBe(true);
    expect(dictionary.validator.has("yogyakarta")).toBe(true);
    expect(dictionary.validator.has("anjay")).toBe(true);
    expect(dictionary.metrics.acceptedCount).toBeGreaterThan(100);
  });
});
