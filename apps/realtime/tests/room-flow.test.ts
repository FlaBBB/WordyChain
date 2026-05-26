import { describe, expect, it } from "vitest";
import { createRoomStore, toRoomSnapshot } from "../src/rooms/roomStore";

describe("room store", () => {
  it("creates a host room and rejects duplicate nicknames", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    const created = store.createRoom({ clientId: "c1", nickname: "Host" });

    expect(created.room.code).toBe("ABC123");
    expect(created.room.hostId).toBe("c1");
    expect(created.room.players).toEqual([
      { id: "c1", nickname: "Host", status: "connected", isHost: true }
    ]);

    const duplicate = store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "host" });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.code).toBe("duplicate-nickname");
  });

  it("locks settings after match start", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    store.createRoom({ clientId: "c1", nickname: "Host" });
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });

    const started = store.startMatch({ roomCode: "ABC123", clientId: "c1" });
    expect(started.ok).toBe(true);

    const changed = store.updateSettings({ roomCode: "ABC123", clientId: "c1", settings: { mode: "hard" } });
    expect(changed.ok).toBe(false);
    if (!changed.ok) expect(changed.code).toBe("settings-locked");
  });

  it("requires host privileges and at least two players to start", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    store.createRoom({ clientId: "c1", nickname: "Host" });

    const guestStart = store.startMatch({ roomCode: "ABC123", clientId: "c2" });
    expect(guestStart.ok).toBe(false);
    if (!guestStart.ok) expect(guestStart.code).toBe("not-host");

    const hostStart = store.startMatch({ roomCode: "ABC123", clientId: "c1" });
    expect(hostStart.ok).toBe(false);
    if (!hostStart.ok) expect(hostStart.code).toBe("not-enough-players");
  });

  it("lets the host kick a lobby guest", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    store.createRoom({ clientId: "c1", nickname: "Host" });
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });

    const kicked = store.kickPlayer({ roomCode: "ABC123", clientId: "c1", playerId: "c2" });

    expect(kicked.ok).toBe(true);
    if (!kicked.ok) throw new Error("guest should be kicked");
    expect(kicked.room.players.map((player) => player.id)).toEqual(["c1"]);
  });

  it("maps playing rooms to snapshots with the current turn id", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    store.createRoom({ clientId: "c1", nickname: "Host" });
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });

    const started = store.startMatch({ roomCode: "ABC123", clientId: "c1" });
    expect(started.ok).toBe(true);
    if (!started.ok) throw new Error("match should start");

    const snapshot = toRoomSnapshot(started.room);
    expect(snapshot.phase).toBe("playing");
    expect(snapshot.currentTurn).toMatchObject({
      turnId: 1,
      playerId: "c1",
      previousWord: "biru"
    });
    expect(snapshot.usedWords).toEqual(["biru"]);
  });
});
