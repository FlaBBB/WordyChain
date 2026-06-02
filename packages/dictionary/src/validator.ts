import { normalizeWord } from "./normalize";

export type DictionaryRejectReason = "empty" | "unknown-word" | "blocked-word";

export type DictionaryValidationResult =
  | { ok: true; word: string }
  | { ok: false; reason: DictionaryRejectReason; word: string };

export interface DictionaryValidator {
  readonly acceptedCount: number;
  readonly blockedCount: number;
  validateWord(input: string): DictionaryValidationResult;
  has(word: string): boolean;
  hasPrefixMatch(prefix: string, excludedWords?: Iterable<string>): boolean;
}

export function createDictionaryValidator(input: {
  acceptedWords: Iterable<string>;
  blockedWords: Iterable<string>;
}): DictionaryValidator {
  const accepted = new Set(Array.from(input.acceptedWords, normalizeWord).filter(Boolean));
  const blocked = new Set(Array.from(input.blockedWords, normalizeWord).filter(Boolean));
  const playableAccepted = Array.from(accepted).filter((word) => !blocked.has(word));

  return {
    acceptedCount: accepted.size,
    blockedCount: blocked.size,
    has(word: string) {
      const normalized = normalizeWord(word);
      return accepted.has(normalized) && !blocked.has(normalized);
    },
    hasPrefixMatch(prefix: string, excludedWords?: Iterable<string>) {
      const normalizedPrefix = normalizeWord(prefix);
      if (!normalizedPrefix) return false;

      const excluded = new Set(Array.from(excludedWords ?? [], normalizeWord).filter(Boolean));
      return playableAccepted.some((word) => word.startsWith(normalizedPrefix) && !excluded.has(word));
    },
    validateWord(word: string): DictionaryValidationResult {
      const normalized = normalizeWord(word);

      if (!normalized) return { ok: false, reason: "empty", word: normalized };
      if (blocked.has(normalized)) return { ok: false, reason: "blocked-word", word: normalized };
      if (!accepted.has(normalized)) return { ok: false, reason: "unknown-word", word: normalized };

      return { ok: true, word: normalized };
    }
  };
}
