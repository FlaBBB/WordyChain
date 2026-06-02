import type { GameMode, RoomSettings } from "@wordychainid/shared";

export interface GamePlayer {
  id: string;
  nickname: string;
  globalLives: number;
  eliminated: boolean;
}

export interface MatchTurn {
  turnId: number;
  playerId: string;
  requiredSuffix: string;
  previousWord: string;
  roundLivesRemaining: number;
  endsAt: number;
}

export interface MatchTurnIdentity {
  turnId: number;
  playerId: string;
  endsAt: number;
}

export interface MatchState {
  settings: RoomSettings;
  players: GamePlayer[];
  starterWord: string;
  usedWords: string[];
  previousWord: string;
  currentTurn: MatchTurn;
  turnIndex: number;
  winnerId?: string;
}

export type GameEvent =
  | { type: "word.accepted"; playerId: string; word: string; nextSuffix: string }
  | {
      type: "word.rejected";
      playerId: string;
      word: string;
      reason: WordRejectedReason;
      roundLivesRemaining: number;
    }
  | { type: "life.lost"; playerId: string; globalLives: number }
  | { type: "player.eliminated"; playerId: string }
  | { type: "match.finished"; winnerId: string };

export type WordRejectedReason =
  | "not-your-turn"
  | "wrong-prefix"
  | "repeated-word"
  | "unknown-word"
  | "turn-exhausted";

export type RandomFn = () => number;
export type WordAcceptsFn = (word: string) => boolean;
export type WordContinuationFn = (prefix: string, usedWords: readonly string[]) => boolean;
export interface FailCurrentTurnInput {
  expectedTurn: MatchTurnIdentity;
  now: number;
  random: RandomFn;
  hasValidContinuation?: WordContinuationFn;
}
export type { GameMode, RoomSettings };
