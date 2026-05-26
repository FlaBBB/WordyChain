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

  it("rejects a client joining a second room and resolves its room lookup unambiguously", () => {
    let nextCode = "ROOMA";
    const store = createRoomStore({ now: () => 1_000, randomCode: () => nextCode, random: () => 0 });
    const first = store.createRoom({ clientId: "c1", nickname: "Host A" });

    nextCode = "ROOMB";
    const second = store.createRoom({ clientId: "c2", nickname: "Host B" });

    const joined = store.joinRoom({ roomCode: second.room.code, clientId: "c1", nickname: "Guest A" });
    expect(joined.ok).toBe(false);
    if (!joined.ok) {
      expect(joined.code).toBe("client-already-in-room");
      expect(joined.message).toBe("Client sudah berada di room lain.");
    }

    expect(store.getRoomForClient("c1")?.code).toBe(first.room.code);
    expect(store.getRoomForClient("c2")?.code).toBe(second.room.code);
  });

  it("rejects creating a second room for the same client", () => {
    let nextCode = "ROOMA";
    const store = createRoomStore({ now: () => 1_000, randomCode: () => nextCode, random: () => 0 });
    store.createRoom({ clientId: "c1", nickname: "Host A" });

    nextCode = "ROOMB";

    expect(() => store.createRoom({ clientId: "c1", nickname: "Host B" })).toThrowErrorMatchingInlineSnapshot(`
      [Error: Client sudah berada di room lain.]
    `);
  });

  it("leaves only the caller's actual room", () => {
    let nextCode = "ROOMA";
    const store = createRoomStore({ now: () => 1_000, randomCode: () => nextCode, random: () => 0 });
    const first = store.createRoom({ clientId: "c1", nickname: "Host A" });
    store.joinRoom({ roomCode: first.room.code, clientId: "c3", nickname: "Guest A" });

    nextCode = "ROOMB";
    const second = store.createRoom({ clientId: "c2", nickname: "Host B" });
    store.joinRoom({ roomCode: second.room.code, clientId: "c4", nickname: "Guest B" });

    const left = store.leaveRoom({ clientId: "c4" });
    expect(left.ok).toBe(true);
    if (!left.ok) throw new Error("guest should leave their room");

    expect(left.room.code).toBe(second.room.code);
    expect(store.getRoom(first.room.code)?.players).toEqual([
      { id: "c1", nickname: "Host A", status: "connected", isHost: true },
      { id: "c3", nickname: "Guest A", status: "connected", isHost: false }
    ]);
    expect(store.getRoom(second.room.code)?.players).toEqual([
      { id: "c2", nickname: "Host B", status: "connected", isHost: true },
      { id: "c4", nickname: "Guest B", status: "disconnected", isHost: false }
    ]);
  });
});
