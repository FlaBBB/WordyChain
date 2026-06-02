import { describe, expect, it } from "vitest";
import { createRoomStore, toRoomSnapshot, type RoomResult } from "../src/rooms/roomStore";

function requireRoom(result: RoomResult) {
  if (!result.ok) throw new Error(result.message);
  return result.room;
}

describe("room store", () => {
  it("creates a host room and rejects duplicate nicknames", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    const created = requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));

    expect(created.code).toBe("ABC123");
    expect(created.hostId).toBe("c1");
    expect(created.players).toEqual([{ id: "c1", nickname: "Host", status: "connected", isHost: true }]);

    const duplicate = store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "host" });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.code).toBe("duplicate-nickname");
  });

  it("locks settings after match start", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });

    const started = store.startMatch({ roomCode: "ABC123", clientId: "c1" });
    expect(started.ok).toBe(true);

    const changed = store.updateSettings({ roomCode: "ABC123", clientId: "c1", settings: { mode: "hard" } });
    expect(changed.ok).toBe(false);
    if (!changed.ok) expect(changed.code).toBe("settings-locked");
  });

  it("requires host privileges and at least two players to start", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));

    const guestStart = store.startMatch({ roomCode: "ABC123", clientId: "c2" });
    expect(guestStart.ok).toBe(false);
    if (!guestStart.ok) expect(guestStart.code).toBe("not-in-room");

    const hostStart = store.startMatch({ roomCode: "ABC123", clientId: "c1" });
    expect(hostStart.ok).toBe(false);
    if (!hostStart.ok) expect(hostStart.code).toBe("not-enough-players");
  });

  it("lets the host kick a lobby guest", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });

    const kicked = store.kickPlayer({ roomCode: "ABC123", clientId: "c1", playerId: "c2" });

    expect(kicked.ok).toBe(true);
    if (!kicked.ok) throw new Error("guest should be kicked");
    expect(kicked.room.players.map((player) => player.id)).toEqual(["c1"]);
  });

  it("maps playing rooms to snapshots with the current turn id", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });

    const started = store.startMatch({ roomCode: "ABC123", clientId: "c1" });
    expect(started.ok).toBe(true);
    if (!started.ok) throw new Error("match should start");

    const snapshot = toRoomSnapshot(started.room, 2_000);
    expect(snapshot.phase).toBe("playing");
    expect(snapshot.serverNow).toBe(2_000);
    expect(snapshot.currentTurn).toMatchObject({
      turnId: 1,
      playerId: "c1",
      previousWord: "biru"
    });
    expect(snapshot.usedWords).toEqual(["biru"]);
  });

  it("publishes only the active player's draft and clears it when the turn advances", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123", random: () => 0 });
    requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });
    const started = store.startMatch({ roomCode: "ABC123", clientId: "c1" });
    expect(started.ok).toBe(true);
    if (!started.ok) throw new Error("match should start");

    const ignored = store.updateDraft({ roomCode: "ABC123", clientId: "c2", word: "salah" });
    expect(ignored.ok).toBe(false);
    if (!ignored.ok) expect(ignored.code).toBe("not-current-turn");

    const drafted = store.updateDraft({ roomCode: "ABC123", clientId: "c1", word: "uang" });
    expect(drafted.ok).toBe(true);
    if (!drafted.ok) throw new Error("draft should update");
    expect(toRoomSnapshot(drafted.room, 2_000).currentDraft).toEqual({ playerId: "c1", word: "uang" });

    const submitted = store.submitWord({
      roomCode: "ABC123",
      clientId: "c1",
      word: "uang",
      accepts: (word) => word === "uang"
    });
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) throw new Error("word should submit");
    expect(toRoomSnapshot(submitted.room, 3_000).currentDraft).toBeUndefined();
  });

  it("rejects a client joining a second room and resolves its room lookup unambiguously", () => {
    let nextCode = "ROOMA";
    const store = createRoomStore({ now: () => 1_000, randomCode: () => nextCode, random: () => 0 });
    const first = requireRoom(store.createRoom({ clientId: "c1", nickname: "Host A" }));

    nextCode = "ROOMB";
    const second = requireRoom(store.createRoom({ clientId: "c2", nickname: "Host B" }));

    const joined = store.joinRoom({ roomCode: second.code, clientId: "c1", nickname: "Guest A" });
    expect(joined.ok).toBe(false);
    if (!joined.ok) {
      expect(joined.code).toBe("client-already-in-room");
      expect(joined.message).toBe("Client sudah berada di room lain.");
    }

    expect(store.getRoomForClient("c1")?.code).toBe(first.code);
    expect(store.getRoomForClient("c2")?.code).toBe(second.code);
  });

  it("rejects creating a second room for the same client", () => {
    let nextCode = "ROOMA";
    const store = createRoomStore({ now: () => 1_000, randomCode: () => nextCode, random: () => 0 });
    requireRoom(store.createRoom({ clientId: "c1", nickname: "Host A" }));

    nextCode = "ROOMB";
    const second = store.createRoom({ clientId: "c1", nickname: "Host B" });

    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.code).toBe("client-already-in-room");
      expect(second.message).toBe("Client sudah berada di room lain.");
    }
  });

  it("returns an error when room code allocation is exhausted", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ROOMA", random: () => 0 });
    requireRoom(store.createRoom({ clientId: "c1", nickname: "Host A" }));

    const created = store.createRoom({ clientId: "c2", nickname: "Host B" });
    expect(created.ok).toBe(false);
    if (!created.ok) {
      expect(created.code).toBe("room-code-exhausted");
      expect(created.message).toBe("Tidak dapat membuat kode room unik.");
    }
  });

  it("leaves only the caller's actual room", () => {
    let nextCode = "ROOMA";
    const store = createRoomStore({ now: () => 1_000, randomCode: () => nextCode, random: () => 0 });
    const first = requireRoom(store.createRoom({ clientId: "c1", nickname: "Host A" }));
    store.joinRoom({ roomCode: first.code, clientId: "c3", nickname: "Guest A" });

    nextCode = "ROOMB";
    const second = requireRoom(store.createRoom({ clientId: "c2", nickname: "Host B" }));
    store.joinRoom({ roomCode: second.code, clientId: "c4", nickname: "Guest B" });
    const started = store.startMatch({ roomCode: second.code, clientId: "c2" });
    expect(started.ok).toBe(true);
    if (!started.ok) throw new Error("second room should start");

    const left = store.leaveRoom({ clientId: "c4" });
    expect(left.ok).toBe(true);
    if (!left.ok) throw new Error("guest should leave their room");

    expect(left.room.code).toBe(second.code);
    expect(store.getRoomForClient("c4")?.code).toBe(second.code);
    expect(store.getRoom(first.code)?.players).toEqual([
      { id: "c1", nickname: "Host A", status: "connected", isHost: true },
      { id: "c3", nickname: "Guest A", status: "connected", isHost: false }
    ]);
    expect(store.getRoom(second.code)?.players).toEqual([
      { id: "c2", nickname: "Host B", status: "connected", isHost: true },
      { id: "c4", nickname: "Guest B", status: "disconnected", isHost: false }
    ]);
  });

  it("reassigns the lobby host when the current host leaves", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ROOMA", random: () => 0 });
    const created = requireRoom(store.createRoom({ clientId: "c1", nickname: "Host A" }));
    store.joinRoom({ roomCode: created.code, clientId: "c2", nickname: "Guest A" });

    const left = store.leaveRoom({ clientId: "c1" });
    expect(left.ok).toBe(true);
    if (!left.ok) throw new Error("host should leave their room");

    expect(left.room.hostId).toBe("c2");
    expect(left.room.players).toEqual([{ id: "c2", nickname: "Guest A", status: "connected", isHost: true }]);
  });

  it("rejects creating or joining another room after leaving during a match", () => {
    let nextCode = "ROOMA";
    const store = createRoomStore({ now: () => 1_000, randomCode: () => nextCode, random: () => 0 });
    const created = requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));
    store.joinRoom({ roomCode: created.code, clientId: "c2", nickname: "Guest" });
    const started = store.startMatch({ roomCode: created.code, clientId: "c1" });
    if (!started.ok) throw new Error("match should start");

    const left = store.leaveRoom({ clientId: "c2" });
    expect(left.ok).toBe(true);
    if (!left.ok) throw new Error("guest should leave the active room");

    expect(store.getRoomForClient("c2")?.code).toBe(created.code);
    nextCode = "ROOMB";
    const createAgain = store.createRoom({ clientId: "c2", nickname: "Guest Again" });
    expect(createAgain.ok).toBe(false);
    if (!createAgain.ok) {
      expect(createAgain.code).toBe("client-already-in-room");
      expect(createAgain.message).toBe("Client sudah berada di room lain.");
    }

    const otherRoom = requireRoom(store.createRoom({ clientId: "c3", nickname: "Other Host" }));
    const rejoin = store.joinRoom({ roomCode: otherRoom.code, clientId: "c2", nickname: "Guest Again" });
    expect(rejoin.ok).toBe(false);
    if (!rejoin.ok) {
      expect(rejoin.code).toBe("client-already-in-room");
      expect(rejoin.message).toBe("Client sudah berada di room lain.");
    }
  });

  it("expires the active turn, removes one global life, and advances to the next playable suffix", () => {
    let now = 1_000;
    const store = createRoomStore({ now: () => now, randomCode: () => "ROOMA", random: () => 0.99 });
    const created = requireRoom(store.createRoom({ clientId: "c1", nickname: "Host" }));
    store.joinRoom({ roomCode: created.code, clientId: "c2", nickname: "Guest" });

    const started = store.startMatch({
      roomCode: created.code,
      clientId: "c1",
      canContinue: (prefix, usedWords) => prefix === "u" && !usedWords.includes("uang")
    });
    expect(started.ok).toBe(true);
    if (!started.ok) throw new Error("match should start");

    now = (started.room.match?.currentTurn.endsAt ?? now) + 1;
    const expired = store.expireActiveTurns({
      now,
      random: () => 0.99,
      canContinue: (prefix) => prefix === "u"
    });

    expect(expired).toHaveLength(1);
    const room = expired[0];
    if (!room) throw new Error("room should still exist");
    const host = room.match?.players.find((player) => player.id === "c1");
    expect(host?.globalLives).toBe(2);
    expect(room.match?.currentTurn.playerId).toBe("c2");
    expect(room.match?.currentTurn.requiredSuffix).toBe("u");
  });
});
