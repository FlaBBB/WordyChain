import { describe, expect, it } from "vitest";
import { ClientCommandSchema, ServerEventSchema } from "../src/index";

describe("shared protocol schemas", () => {
  it("accepts a create-room command", () => {
    const parsed = ClientCommandSchema.parse({
      type: "room.create",
      requestId: "req-1",
      nickname: "Andi"
    });

    expect(parsed.type).toBe("room.create");
  });

  it("accepts a draft update command", () => {
    const parsed = ClientCommandSchema.parse({
      type: "game.updateDraft",
      requestId: "req-1",
      word: "uang"
    });

    expect(parsed.type).toBe("game.updateDraft");
  });

  it("rejects a command with an unknown type", () => {
    expect(() =>
      ClientCommandSchema.parse({ type: "room.unknown", requestId: "req-1" })
    ).toThrow();
  });

  it("rejects a join command with a malformed room code", () => {
    expect(() =>
      ClientCommandSchema.parse({
        type: "room.join",
        requestId: "req-1",
        roomCode: "ABC",
        nickname: "Andi"
      })
    ).toThrow();
  });

  it("accepts a state snapshot event", () => {
    const parsed = ServerEventSchema.parse({
      type: "room.snapshot",
      room: {
        code: "ABCD12",
        phase: "lobby",
        serverNow: 1_000,
        hostId: "p1",
        settings: {
          mode: "easy",
          maxPlayers: 8,
          globalLives: 3,
          turnTimerSeconds: 15
        },
        players: [],
        messages: []
      }
    });

    expect(parsed.type).toBe("room.snapshot");
  });

  it("accepts a playing state snapshot with a current turn id", () => {
    const parsed = ServerEventSchema.parse({
      type: "room.snapshot",
      room: {
        code: "ABCD12",
        phase: "playing",
        serverNow: 1_000,
        hostId: "p1",
        settings: {
          mode: "easy",
          maxPlayers: 8,
          globalLives: 3,
          turnTimerSeconds: 15
        },
        players: [],
        messages: [],
        currentTurn: {
          turnId: 1,
          playerId: "p1",
          requiredSuffix: "ru",
          previousWord: "biru",
          roundLivesRemaining: 5,
          endsAt: 16_000
        },
        currentDraft: {
          playerId: "p1",
          word: "uang"
        },
        usedWords: ["biru"]
      }
    });

    expect(parsed.type).toBe("room.snapshot");
  });

  it("rejects a playing state snapshot without a current turn id", () => {
    expect(() =>
      ServerEventSchema.parse({
        type: "room.snapshot",
        room: {
          code: "ABCD12",
          phase: "playing",
          serverNow: 1_000,
          hostId: "p1",
          settings: {
            mode: "easy",
            maxPlayers: 8,
            globalLives: 3,
            turnTimerSeconds: 15
          },
          players: [],
          messages: [],
          currentTurn: {
            playerId: "p1",
            requiredSuffix: "ru",
            previousWord: "biru",
            roundLivesRemaining: 5,
            endsAt: 16_000
          }
        }
      })
    ).toThrow();
  });

  it("rejects a state snapshot with a malformed room code", () => {
    expect(() =>
      ServerEventSchema.parse({
        type: "room.snapshot",
        room: {
          code: "ABC",
          phase: "lobby",
          serverNow: 1_000,
          hostId: "p1",
          settings: {
            mode: "easy",
            maxPlayers: 8,
            globalLives: 3,
            turnTimerSeconds: 15
          },
          players: [],
          messages: []
        }
      })
    ).toThrow();
  });
});
