import { describe, expect, it } from "vitest";
import { createMatch, failCurrentTurn, submitWord } from "../src/index";

const accepts = (word: string) => ["biru", "uang", "angpau"].includes(word);
const settings = { mode: "medium", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 } as const;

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

    const result = failCurrentTurn(match, 2_000, () => 0.99);

    expect(result.state.currentTurn.playerId).toBe("p2");
    expect(result.state.currentTurn.requiredSuffix).toBe("iru");
  });

  it("keeps invalid submissions at zero when the last round life is consumed", () => {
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

    expect(result.state.currentTurn.roundLivesRemaining).toBe(0);
    expect(result.events[0]).toMatchObject({ type: "word.rejected", roundLivesRemaining: 0 });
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

    const result = failCurrentTurn(nearlyEliminated, 2_000, () => 0);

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

    const result = failCurrentTurn(nearlyFinished, 2_000, () => 0);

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
    const finished = failCurrentTurn(
      {
        ...match,
        players: match.players.map((player) => (player.id === "p1" ? { ...player, globalLives: 1 } : player))
      },
      2_000,
      () => 0
    ).state;

    const result = failCurrentTurn(finished, 3_000, () => 0.99);

    expect(result.state).toEqual(finished);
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

    const result = failCurrentTurn(alreadyEliminated, 2_000, () => 0);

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

    const result = failCurrentTurn(withEliminatedNextPlayer, 2_000, () => 0);

    expect(result.state.currentTurn.playerId).toBe("p3");
    expect(result.state.turnIndex).toBe(2);
  });
});
