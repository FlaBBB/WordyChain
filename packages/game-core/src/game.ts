import { ROUND_LIVES } from "@wordychainid/shared";
import { chooseSuffixLength, getRequiredSuffix } from "./suffix";
import type {
  FailCurrentTurnInput,
  GameEvent,
  MatchState,
  RandomFn,
  RoomSettings,
  WordContinuationFn,
  WordAcceptsFn,
  WordRejectedReason
} from "./types";

interface CreateMatchInput {
  players: Array<{ id: string; nickname: string }>;
  settings: RoomSettings;
  starterWord: string;
  now: number;
  random: RandomFn;
  hasValidContinuation?: WordContinuationFn;
}

function nextAlivePlayerIndex(state: MatchState, fromIndex: number): number {
  for (let offset = 1; offset <= state.players.length; offset += 1) {
    const index = (fromIndex + offset) % state.players.length;
    if (!state.players[index]?.eliminated) return index;
  }

  return fromIndex;
}

function activePlayers(state: MatchState) {
  return state.players.filter((player) => !player.eliminated);
}

function finishIfOnlyOnePlayerRemains(state: MatchState, events: GameEvent[]): boolean {
  const remaining = activePlayers(state);
  if (remaining.length !== 1) return false;

  const winnerId = remaining[0]?.id ?? "";
  state.winnerId = winnerId;
  events.push({ type: "match.finished", winnerId });
  return true;
}

function buildTurn(
  state: MatchState,
  playerIndex: number,
  word: string,
  now: number,
  random: RandomFn,
  turnId: number,
  hasValidContinuation?: WordContinuationFn
) {
  const length = chooseSuffixLength({
    mode: state.settings.mode,
    word,
    turnNumber: state.usedWords.length,
    random,
    ...(hasValidContinuation ? { hasValidContinuation } : {}),
    usedWords: state.usedWords
  });

  return {
    turnId,
    playerId: state.players[playerIndex]?.id ?? state.players[0]?.id ?? "",
    requiredSuffix: getRequiredSuffix(word, length),
    previousWord: word,
    roundLivesRemaining: ROUND_LIVES,
    endsAt: now + state.settings.turnTimerSeconds * 1000
  };
}

function applyCurrentTurnFailure(state: MatchState, events: GameEvent[]): number {
  const playerIndex = state.players.findIndex((player) => player.id === state.currentTurn.playerId);
  const player = state.players[playerIndex];

  if (!player) return playerIndex;

  if (!player.eliminated && player.globalLives > 0) {
    player.globalLives = Math.max(0, player.globalLives - 1);
    events.push({ type: "life.lost", playerId: player.id, globalLives: player.globalLives });

    if (player.globalLives === 0) {
      player.eliminated = true;
      events.push({ type: "player.eliminated", playerId: player.id });
    }
  }

  return playerIndex;
}

function advanceAfterFailedTurn(
  state: MatchState,
  events: GameEvent[],
  input: {
    playerIndex: number;
    sourceWord: string;
    now: number;
    random: RandomFn;
    hasValidContinuation?: WordContinuationFn;
  }
): void {
  const nextIndex = nextAlivePlayerIndex(state, input.playerIndex);
  state.previousWord = input.sourceWord;
  state.turnIndex = nextIndex;
  state.currentTurn = buildTurn(
    state,
    nextIndex,
    input.sourceWord,
    input.now,
    input.random,
    state.currentTurn.turnId + 1,
    input.hasValidContinuation
  );
}

export function createMatch(input: CreateMatchInput): MatchState {
  const players = input.players.map((player) => ({
    ...player,
    globalLives: input.settings.globalLives,
    eliminated: false
  }));
  const state: MatchState = {
    settings: input.settings,
    players,
    starterWord: input.starterWord,
    usedWords: [input.starterWord],
    previousWord: input.starterWord,
    turnIndex: 0,
    currentTurn: {
      turnId: 1,
      playerId: players[0]?.id ?? "",
      requiredSuffix: "",
      previousWord: input.starterWord,
      roundLivesRemaining: ROUND_LIVES,
      endsAt: input.now + input.settings.turnTimerSeconds * 1000
    }
  };

  state.currentTurn = buildTurn(state, 0, input.starterWord, input.now, input.random, 1, input.hasValidContinuation);
  return state;
}

export function submitWord(
  state: MatchState,
  input: {
    playerId: string;
    word: string;
    now: number;
    accepts: WordAcceptsFn;
    random: RandomFn;
    hasValidContinuation?: WordContinuationFn;
  }
): { state: MatchState; events: GameEvent[] } {
  const nextState: MatchState = structuredClone(state);

  if (nextState.winnerId || input.playerId !== nextState.currentTurn.playerId) {
    return {
      state: nextState,
      events: [
        {
          type: "word.rejected",
          playerId: input.playerId,
          word: input.word,
          reason: "not-your-turn",
          roundLivesRemaining: nextState.currentTurn.roundLivesRemaining
        }
      ]
    };
  }

  const word = input.word.trim().toLowerCase();

  if (nextState.currentTurn.roundLivesRemaining <= 0) {
    return {
      state: {
        ...nextState,
        currentTurn: { ...nextState.currentTurn, roundLivesRemaining: 0 }
      },
      events: [
        {
          type: "word.rejected",
          playerId: input.playerId,
          word,
          reason: "turn-exhausted",
          roundLivesRemaining: 0
        }
      ]
    };
  }

  let reason: WordRejectedReason | undefined;

  if (!word.startsWith(nextState.currentTurn.requiredSuffix)) reason = "wrong-prefix";
  else if (nextState.usedWords.includes(word)) reason = "repeated-word";
  else if (!input.accepts(word)) reason = "unknown-word";

  if (reason) {
    nextState.currentTurn.roundLivesRemaining = Math.max(0, nextState.currentTurn.roundLivesRemaining - 1);
    const events: GameEvent[] = [
      {
        type: "word.rejected",
        playerId: input.playerId,
        word,
        reason,
        roundLivesRemaining: nextState.currentTurn.roundLivesRemaining
      }
    ];

    if (nextState.currentTurn.roundLivesRemaining === 0) {
      const playerIndex = applyCurrentTurnFailure(nextState, events);
      if (!finishIfOnlyOnePlayerRemains(nextState, events)) {
        advanceAfterFailedTurn(nextState, events, {
          playerIndex,
          sourceWord: nextState.starterWord,
          now: input.now,
          random: input.random,
          ...(input.hasValidContinuation ? { hasValidContinuation: input.hasValidContinuation } : {})
        });
      }
    }

    return {
      state: nextState,
      events
    };
  }

  nextState.usedWords.push(word);
  nextState.previousWord = word;
  const currentPlayerIndex = nextState.players.findIndex((player) => player.id === input.playerId);
  const nextIndex = nextAlivePlayerIndex(nextState, currentPlayerIndex);
  nextState.turnIndex = nextIndex;
  nextState.currentTurn = buildTurn(
    nextState,
    nextIndex,
    word,
    input.now,
    input.random,
    state.currentTurn.turnId + 1,
    input.hasValidContinuation
  );

  return {
    state: nextState,
    events: [{ type: "word.accepted", playerId: input.playerId, word, nextSuffix: nextState.currentTurn.requiredSuffix }]
  };
}

export function failCurrentTurn(
  state: MatchState,
  input: FailCurrentTurnInput
): { state: MatchState; events: GameEvent[] } {
  if (state.winnerId) return { state, events: [] };
  if (input.expectedTurn.turnId !== state.currentTurn.turnId) return { state, events: [] };
  if (input.expectedTurn.playerId !== state.currentTurn.playerId) return { state, events: [] };
  if (input.expectedTurn.endsAt !== state.currentTurn.endsAt) return { state, events: [] };
  if (input.now < state.currentTurn.endsAt) return { state, events: [] };

  const nextState: MatchState = structuredClone(state);
  const events: GameEvent[] = [];
  const playerIndex = applyCurrentTurnFailure(nextState, events);

  if (finishIfOnlyOnePlayerRemains(nextState, events)) {
    return { state: nextState, events };
  }

  advanceAfterFailedTurn(nextState, events, {
    playerIndex,
    sourceWord: nextState.previousWord,
    now: input.now,
    random: input.random,
    ...(input.hasValidContinuation ? { hasValidContinuation: input.hasValidContinuation } : {})
  });

  return { state: nextState, events };
}
