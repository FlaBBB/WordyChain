import { describe, expect, it } from "vitest";
import { createMatch, failCurrentTurn, submitWord } from "../src/index";
import type { MatchState } from "../src/index";

const accepts = (word: string) => ["biru", "uang", "angpau", "gula"].includes(word);
const settings = { mode: "medium", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 } as const;
const failCurrent = (match: MatchState, now = match.currentTurn.endsAt, random = () => 0) =>
  failCurrentTurn(match, {
    expectedTurn: {
      turnId: match.currentTurn.turnId,
      playerId: match.currentTurn.playerId,
      endsAt: match.currentTurn.endsAt
    },
    now,
    random
  });

describe("game core", () => {
  it("uses accepted words as the next suffix source", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const afterP1 = submitWord(match, {
      playerId: match.currentTurn.playerId,
      word: "uang",
      now: 2_000,
      accepts,
      random: () => 0
    });

    expect(afterP1.state.previousWord).toBe("uang");
    expect(afterP1.state.usedWords).toContain("uang");
    expect(afterP1.events.some((event) => event.type === "word.accepted")).toBe(true);
  });

  it("uses injected random for deterministic next suffix after accepted word", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = submitWord(match, {
      playerId: match.currentTurn.playerId,
      word: "uang",
      now: 2_000,
      accepts,
      random: () => 0.99
    });

    expect(result.state.currentTurn.requiredSuffix).toBe("ang");
    expect(result.events[0]).toMatchObject({ type: "word.accepted", nextSuffix: "ang" });
  });

  it("falls back to a playable starter suffix when the weighted choice has no continuation", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings: { mode: "easy", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
      starterWord: "biru",
      now: 1_000,
      random: () => 0.99,
      hasValidContinuation: (prefix) => prefix === "u"
    });

    expect(match.currentTurn.requiredSuffix).toBe("u");
  });

  it("consumes round lives on invalid word", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings: { mode: "easy", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = submitWord(match, {
      playerId: match.currentTurn.playerId,
      word: "salah",
      now: 2_000,
      accepts,
      random: () => 0
    });

    expect(result.state.currentTurn.roundLivesRemaining).toBe(4);
    expect(result.events[0]).toMatchObject({ type: "word.rejected" });
  });

  it("uses injected random when a failed turn advances play", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = failCurrent(match, match.currentTurn.endsAt, () => 0.99);

    expect(result.state.currentTurn.playerId).toBe("p2");
    expect(result.state.currentTurn.requiredSuffix).toBe("iru");
  });

  it("falls back to a playable suffix when a timed-out turn advances play", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings: { mode: "easy", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = failCurrentTurn(match, {
      expectedTurn: {
        turnId: match.currentTurn.turnId,
        playerId: match.currentTurn.playerId,
        endsAt: match.currentTurn.endsAt
      },
      now: match.currentTurn.endsAt,
      random: () => 0.99,
      hasValidContinuation: (prefix) => prefix === "u"
    });

    expect(result.state.currentTurn.requiredSuffix).toBe("u");
  });

  it("starts at turn id 1 and increments on accepted words", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = submitWord(match, {
      playerId: match.currentTurn.playerId,
      word: "uang",
      now: 2_000,
      accepts,
      random: () => 0
    });

    expect(match.currentTurn.turnId).toBe(1);
    expect(result.state.currentTurn.turnId).toBe(2);
  });

  it("reports zero remaining round lives before advancing when the last invalid submission is consumed", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const nearlyExhausted = {
      ...match,
      currentTurn: { ...match.currentTurn, roundLivesRemaining: 1 }
    };

    const result = submitWord(nearlyExhausted, {
      playerId: nearlyExhausted.currentTurn.playerId,
      word: "salah",
      now: 2_000,
      accepts,
      random: () => 0
    });

    expect(result.state.currentTurn.roundLivesRemaining).toBe(5);
    expect(result.events[0]).toMatchObject({ type: "word.rejected", roundLivesRemaining: 0 });
  });

  it("loses a global life and advances to a fresh starter suffix when invalid submissions exhaust the turn", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const nearlyExhausted = {
      ...match,
      previousWord: "uang",
      usedWords: ["biru", "uang"],
      currentTurn: { ...match.currentTurn, previousWord: "uang", requiredSuffix: "ang", roundLivesRemaining: 1 }
    };

    const result = submitWord(nearlyExhausted, {
      playerId: nearlyExhausted.currentTurn.playerId,
      word: "salah",
      now: 2_000,
      accepts,
      random: () => 0.99,
      hasValidContinuation: (prefix) => prefix === "u"
    });

    expect(result.state.players[0]).toMatchObject({ id: "p1", globalLives: 2, eliminated: false });
    expect(result.state.currentTurn.playerId).toBe("p2");
    expect(result.state.currentTurn.previousWord).toBe("biru");
    expect(result.state.currentTurn.requiredSuffix).toBe("u");
    expect(result.events).toContainEqual({ type: "life.lost", playerId: "p1", globalLives: 2 });
  });

  it("rejects exhausted turns without making round lives negative", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const exhausted = {
      ...match,
      currentTurn: { ...match.currentTurn, roundLivesRemaining: 0 }
    };

    const result = submitWord(exhausted, {
      playerId: exhausted.currentTurn.playerId,
      word: "salah",
      now: 2_000,
      accepts,
      random: () => 0
    });

    expect(result.state.currentTurn.roundLivesRemaining).toBe(0);
    expect(result.events[0]).toMatchObject({
      type: "word.rejected",
      reason: "turn-exhausted",
      roundLivesRemaining: 0
    });
  });

  it("loses the final global life and eliminates the player at zero", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const nearlyEliminated = {
      ...match,
      players: match.players.map((player) => (player.id === "p1" ? { ...player, globalLives: 1 } : player))
    };

    const result = failCurrent(nearlyEliminated);

    expect(result.state.players[0]).toMatchObject({ id: "p1", globalLives: 0, eliminated: true });
    expect(result.events).toContainEqual({ type: "life.lost", playerId: "p1", globalLives: 0 });
    expect(result.events).toContainEqual({ type: "player.eliminated", playerId: "p1" });
  });

  it("detects the winner when only one player remains", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const nearlyFinished = {
      ...match,
      players: match.players.map((player) => (player.id === "p1" ? { ...player, globalLives: 1 } : player))
    };

    const result = failCurrent(nearlyFinished);

    expect(result.state.winnerId).toBe("p2");
    expect(result.events).toContainEqual({ type: "match.finished", winnerId: "p2" });
  });

  it("does nothing when failing a turn after the match already finished", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const finished = failCurrent({
      ...match,
      players: match.players.map((player) => (player.id === "p1" ? { ...player, globalLives: 1 } : player))
    }).state;

    const result = failCurrent(finished, finished.currentTurn.endsAt, () => 0.99);

    expect(result.state).toEqual(finished);
    expect(result.events).toEqual([]);
  });

  it("ignores timer failure before the current turn expires", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = failCurrentTurn(match, {
      expectedTurn: {
        turnId: match.currentTurn.turnId,
        playerId: match.currentTurn.playerId,
        endsAt: match.currentTurn.endsAt
      },
      now: match.currentTurn.endsAt - 1,
      random: () => 0
    });

    expect(result.state).toEqual(match);
    expect(result.events).toEqual([]);
  });

  it("ignores timer failure with the wrong expected player", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = failCurrentTurn(match, {
      expectedTurn: {
        turnId: match.currentTurn.turnId,
        playerId: "p2",
        endsAt: match.currentTurn.endsAt
      },
      now: match.currentTurn.endsAt,
      random: () => 0
    });

    expect(result.state).toEqual(match);
    expect(result.events).toEqual([]);
  });

  it("does not duplicate life loss or elimination for an already eliminated current player", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const alreadyEliminated = {
      ...match,
      players: match.players.map((player) => (player.id === "p1" ? { ...player, globalLives: 0, eliminated: true } : player))
    };

    const result = failCurrent(alreadyEliminated);

    expect(result.state.players[0]).toMatchObject({ id: "p1", globalLives: 0, eliminated: true });
    expect(result.events).toEqual([]);
    expect(result.state.currentTurn.playerId).toBe("p2");
  });

  it("skips eliminated players when advancing after a failed turn", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const withEliminatedNextPlayer = {
      ...match,
      players: match.players.map((player) => (player.id === "p2" ? { ...player, globalLives: 0, eliminated: true } : player))
    };

    const result = failCurrent(withEliminatedNextPlayer);

    expect(result.state.currentTurn.playerId).toBe("p3");
    expect(result.state.turnIndex).toBe(2);
  });

  it("ignores a stale duplicate timer after the turn has advanced", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const initialTurn = {
      turnId: match.currentTurn.turnId,
      playerId: match.currentTurn.playerId,
      endsAt: match.currentTurn.endsAt
    };
    const first = failCurrentTurn(match, {
      expectedTurn: initialTurn,
      now: initialTurn.endsAt,
      random: () => 0
    });
    const nextPlayerBeforeDuplicate = first.state.players.find((player) => player.id === first.state.currentTurn.playerId);

    const duplicate = failCurrentTurn(first.state, {
      expectedTurn: initialTurn,
      now: initialTurn.endsAt,
      random: () => 0.99
    });

    const nextPlayerAfterDuplicate = duplicate.state.players.find((player) => player.id === first.state.currentTurn.playerId);
    expect(duplicate.events).toEqual([]);
    expect(duplicate.state.currentTurn).toEqual(first.state.currentTurn);
    expect(nextPlayerAfterDuplicate?.globalLives).toBe(nextPlayerBeforeDuplicate?.globalLives);
  });

  it("ignores a stale timer when player and end time collide with a later turn", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings,
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });
    const initialTurn = {
      turnId: match.currentTurn.turnId,
      playerId: match.currentTurn.playerId,
      endsAt: match.currentTurn.endsAt
    };
    const first = submitWord(match, {
      playerId: "p1",
      word: "uang",
      now: 1_000,
      accepts,
      random: () => 0
    });
    const second = submitWord(first.state, {
      playerId: "p2",
      word: "gula",
      now: 1_000,
      accepts,
      random: () => 0
    });
    const collidedLaterTurn = second.state;
    const currentPlayerBefore = collidedLaterTurn.players.find(
      (player) => player.id === collidedLaterTurn.currentTurn.playerId
    );

    expect(collidedLaterTurn.currentTurn.playerId).toBe(initialTurn.playerId);
    expect(collidedLaterTurn.currentTurn.endsAt).toBe(initialTurn.endsAt);
    expect(collidedLaterTurn.currentTurn.turnId).not.toBe(initialTurn.turnId);

    const result = failCurrentTurn(collidedLaterTurn, {
      expectedTurn: initialTurn,
      now: initialTurn.endsAt,
      random: () => 0
    });
    const currentPlayerAfter = result.state.players.find((player) => player.id === collidedLaterTurn.currentTurn.playerId);

    expect(result.events).toEqual([]);
    expect(result.state.currentTurn).toEqual(collidedLaterTurn.currentTurn);
    expect(currentPlayerAfter?.globalLives).toBe(currentPlayerBefore?.globalLives);
  });
});
