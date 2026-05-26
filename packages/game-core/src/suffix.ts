import type { GameMode, RandomFn } from "./types";

const ranges: Record<GameMode, [number, number]> = {
  easy: [1, 2],
  medium: [1, 3],
  hard: [2, 5]
};

export function getAllowedSuffixLengths(mode: GameMode, word: string): number[] {
  const [min, max] = ranges[mode];
  const cappedMax = Math.min(max, word.length);
  const lengths: number[] = [];

  for (let length = min; length <= cappedMax; length += 1) {
    lengths.push(length);
  }

  return lengths;
}

export function chooseSuffixLength(input: {
  mode: GameMode;
  word: string;
  turnNumber: number;
  random: RandomFn;
}): number {
  const lengths = getAllowedSuffixLengths(input.mode, input.word);
  if (lengths.length === 0) return input.word.length;

  const progress = Math.min(input.turnNumber / 20, 1);
  const weights = lengths.map((_, index) => {
    const shortBias = lengths.length - index;
    const longBias = index + 1;
    return shortBias * (1 - progress) + longBias * progress;
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = input.random() * total;

  for (let index = 0; index < lengths.length; index += 1) {
    roll -= weights[index] ?? 0;
    if (roll <= 0) return lengths[index] ?? lengths[0] ?? input.word.length;
  }

  return lengths[lengths.length - 1] ?? input.word.length;
}

export function getRequiredSuffix(word: string, length: number): string {
  return word.slice(Math.max(0, word.length - length));
}
