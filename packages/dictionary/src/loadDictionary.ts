import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { normalizeWord } from "./normalize";
import { createDictionaryValidator } from "./validator";

function parseWordFile(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

export async function loadDictionaryFromDirectory(root: string) {
  const acceptedDir = join(root, "accepted");
  const acceptedFiles = await readdir(acceptedDir);
  const acceptedWords: string[] = [];

  for (const file of acceptedFiles.filter((name) => name.endsWith(".txt")).sort()) {
    acceptedWords.push(...parseWordFile(await readFile(join(acceptedDir, file), "utf8")));
  }

  const blockedWords = parseWordFile(await readFile(join(root, "blocked.txt"), "utf8"));
  const validator = createDictionaryValidator({ acceptedWords, blockedWords });
  const uniqueAcceptedWords = new Set(acceptedWords.map(normalizeWord).filter(Boolean));
  const estimatedBytes = Array.from(uniqueAcceptedWords).join("").length * 2;

  return {
    validator,
    metrics: {
      acceptedCount: validator.acceptedCount,
      blockedCount: validator.blockedCount,
      estimatedBytes
    }
  };
}
