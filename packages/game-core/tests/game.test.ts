import { describe, expect, it } from "vitest";
import { createMatch, failCurrentTurn, submitWord } from "../src/index";

const accepts = (word: string) => ["biru", "uang", "angpau"].includes(word);

describe("game core", () => {
  it("uses accepted words as the next suffix source", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings: { mode: "medium", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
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
      settings: { mode: "medium", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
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
      settings: { mode: "medium", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = failCurrentTurn(match, 2_000, () => 0.99);

    expect(result.state.currentTurn.playerId).toBe("p2");
    expect(result.state.currentTurn.requiredSuffix).toBe("iru");
  });
});
