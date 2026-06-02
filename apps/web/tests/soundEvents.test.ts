import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomSnapshot } from "@wordychainid/shared";
import { loadMutedPreference, saveMutedPreference } from "../src/lib/audio/soundPreferences";
import { getSoundCuesForTransition } from "../src/lib/audio/soundEvents";

function room(overrides: Partial<RoomSnapshot> = {}): RoomSnapshot {
  return {
    code: "ABC123",
    phase: "lobby",
    serverNow: 1_000,
    hostId: "p1",
    settings: {
      mode: "easy",
      maxPlayers: 8,
      globalLives: 3,
      turnTimerSeconds: 15
    },
    players: [
      {
        id: "p1",
        nickname: "Raka",
        status: "connected",
        globalLives: 3,
        isHost: true
      }
    ],
    messages: [],
    usedWords: [],
    ...overrides
  };
}

describe("soundPreferences", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      clear: () => values.clear(),
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value)
    });
  });

  it("defaults to false when localStorage is unavailable", () => {
    vi.unstubAllGlobals();
    expect(loadMutedPreference()).toBe(false);
  });

  it("persists muted preference when localStorage exists", () => {
    localStorage.clear();
    saveMutedPreference(true);
    expect(loadMutedPreference()).toBe(true);
  });
});

describe("getSoundCuesForTransition", () => {
  it("maps lobby to playing as match start", () => {
    expect(getSoundCuesForTransition(room(), room({ phase: "playing" }))).toContain("match-start");
  });

  it("maps new success and warning messages to word cues", () => {
    const previousRoom = room();
    const nextRoom = room({
      messages: [
        { id: "1", at: 1, kind: "success", text: "angpau diterima." },
        { id: "2", at: 2, kind: "warning", text: "salah ditolak." }
      ]
    });

    expect(getSoundCuesForTransition(previousRoom, nextRoom)).toEqual(["word-accepted", "word-rejected"]);
  });

  it("maps life loss, elimination, and winner cues", () => {
    const previousRoom = room();
    const nextRoom = room({
      winnerId: "p1",
      messages: [
        { id: "1", at: 1, kind: "warning", text: "p2 kehilangan satu nyawa." },
        { id: "2", at: 2, kind: "error", text: "p2 tereliminasi." }
      ]
    });

    expect(getSoundCuesForTransition(previousRoom, nextRoom)).toEqual(["life-lost", "player-eliminated", "winner"]);
  });
});
