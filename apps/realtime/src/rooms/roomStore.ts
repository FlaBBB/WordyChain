import {
  createDefaultSettings,
  createMatch,
  failCurrentTurn,
  submitWord as submitMatchWord,
  validateSettings,
  type MatchState,
  type RandomFn,
  type WordContinuationFn,
  type WordAcceptsFn
} from "@wordychainid/game-core";
import { MAX_PLAYERS, type RoomSettings, type RoomSnapshot } from "@wordychainid/shared";

type RoomPhase = "lobby" | "playing" | "finished";
type PlayerStatus = "connected" | "disconnected" | "eliminated";
type GameplayMessage = RoomSnapshot["messages"][number];

export interface RoomPlayer {
  id: string;
  nickname: string;
  status: PlayerStatus;
  isHost: boolean;
}

export interface Room {
  code: string;
  hostId: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: RoomPlayer[];
  messages: GameplayMessage[];
  match?: MatchState;
  currentDraft?: {
    playerId: string;
    word: string;
  };
}

export type RoomSettingsPatch = { [Key in keyof RoomSettings]?: RoomSettings[Key] | undefined };
export type RoomResult = { ok: true; room: Room } | { ok: false; code: string; message: string };

export interface RoomStore {
  createRoom(input: { clientId: string; nickname: string }): RoomResult;
  joinRoom(input: { roomCode: string; clientId: string; nickname: string }): RoomResult;
  updateSettings(input: { roomCode: string; clientId: string; settings: RoomSettingsPatch }): RoomResult;
  startMatch(input: { roomCode: string; clientId: string; canContinue?: WordContinuationFn }): RoomResult;
  kickPlayer(input: { roomCode: string; clientId: string; playerId: string }): RoomResult;
  submitWord(input: {
    roomCode: string;
    clientId: string;
    word: string;
    accepts: WordAcceptsFn;
    random?: RandomFn;
    canContinue?: WordContinuationFn;
  }): RoomResult;
  updateDraft(input: { roomCode: string; clientId: string; word: string }): RoomResult;
  expireActiveTurns(input: { now: number; random?: RandomFn; canContinue?: WordContinuationFn }): Room[];
  leaveRoom(input: { clientId: string }): RoomResult;
  getRoom(roomCode: string): Room | undefined;
  getRoomForClient(clientId: string): Room | undefined;
}

interface RoomStoreDeps {
  now: () => number;
  randomCode: () => string;
  random?: RandomFn;
}

function error(code: string, message: string): RoomResult {
  return { ok: false, code, message };
}

function normalizeNickname(nickname: string): string {
  return nickname.trim().toLowerCase();
}

function findPlayer(room: Room, clientId: string) {
  return room.players.find((player) => player.id === clientId);
}

function cleanSettingsPatch(settings: RoomSettingsPatch): Partial<RoomSettings> {
  const patch: Partial<RoomSettings> = {};
  if (settings.mode !== undefined) patch.mode = settings.mode;
  if (settings.maxPlayers !== undefined) patch.maxPlayers = settings.maxPlayers;
  if (settings.globalLives !== undefined) patch.globalLives = settings.globalLives;
  if (settings.turnTimerSeconds !== undefined) patch.turnTimerSeconds = settings.turnTimerSeconds;
  return patch;
}

function appendMessage(room: Room, kind: GameplayMessage["kind"], text: string, now: number): void {
  room.messages.push({
    id: `${now}-${room.messages.length + 1}`,
    at: now,
    kind,
    text
  });
}

function applyMatchPlayerState(room: Room): void {
  if (!room.match) return;

  for (const player of room.players) {
    const matchPlayer = room.match.players.find((candidate) => candidate.id === player.id);
    if (matchPlayer?.eliminated) player.status = "eliminated";
  }
}

export function toRoomSnapshot(room: Room, serverNow = Date.now()): RoomSnapshot {
  const snapshot: RoomSnapshot = {
    code: room.code,
    phase: room.phase,
    serverNow,
    hostId: room.hostId,
    settings: room.settings,
    players: room.players.map((player) => {
      const matchPlayer = room.match?.players.find((candidate) => candidate.id === player.id);
      return {
        id: player.id,
        nickname: player.nickname,
        status: matchPlayer?.eliminated ? "eliminated" : player.status,
        globalLives: matchPlayer?.globalLives ?? room.settings.globalLives,
        isHost: player.isHost
      };
    }),
    messages: room.messages,
    usedWords: room.match?.usedWords ?? []
  };

  if (room.match) {
    snapshot.currentTurn = {
      turnId: room.match.currentTurn.turnId,
      playerId: room.match.currentTurn.playerId,
      requiredSuffix: room.match.currentTurn.requiredSuffix,
      previousWord: room.match.currentTurn.previousWord,
      roundLivesRemaining: room.match.currentTurn.roundLivesRemaining,
      endsAt: room.match.currentTurn.endsAt
    };
  }

  if (
    room.currentDraft &&
    room.match &&
    room.phase === "playing" &&
    room.currentDraft.playerId === room.match.currentTurn.playerId &&
    room.currentDraft.word
  ) {
    snapshot.currentDraft = room.currentDraft;
  }

  if (room.match?.winnerId) snapshot.winnerId = room.match.winnerId;

  return snapshot;
}

export function createRoomStore(deps: RoomStoreDeps): RoomStore {
  const rooms = new Map<string, Room>();
  const clientRoomCodes = new Map<string, string>();
  const random = deps.random ?? Math.random;

  function createUniqueRoomCode(): string | undefined {
    for (let attempts = 0; attempts < 10; attempts += 1) {
      const code = deps.randomCode();
      if (!rooms.has(code)) return code;
    }
    return undefined;
  }

  function getAssignedRoom(clientId: string): Room | undefined {
    const roomCode = clientRoomCodes.get(clientId);
    if (!roomCode) return undefined;

    const room = rooms.get(roomCode);
    if (!room) {
      clientRoomCodes.delete(clientId);
      return undefined;
    }

    return room;
  }

  function ensureMembership(room: Room, clientId: string): RoomResult | null {
    return getAssignedRoom(clientId)?.code === room.code ? null : error("not-in-room", "Client belum berada di room.");
  }

  function reassignLobbyHost(room: Room): void {
    if (room.phase !== "lobby" || room.players.length === 0) return;

    const nextHost = room.players[0];
    if (!nextHost) return;
    room.hostId = nextHost.id;
    for (const player of room.players) {
      player.isHost = player.id === nextHost.id;
    }
  }

  return {
    createRoom(input) {
      if (getAssignedRoom(input.clientId)) {
        return error("client-already-in-room", "Client sudah berada di room lain.");
      }

      const code = createUniqueRoomCode();
      if (!code) return error("room-code-exhausted", "Tidak dapat membuat kode room unik.");
      const room: Room = {
        code,
        hostId: input.clientId,
        phase: "lobby",
        settings: createDefaultSettings(),
        players: [{ id: input.clientId, nickname: input.nickname.trim(), status: "connected", isHost: true }],
        messages: []
      };

      rooms.set(code, room);
      clientRoomCodes.set(input.clientId, code);
      return { ok: true, room };
    },

    joinRoom(input) {
      if (getAssignedRoom(input.clientId)) {
        return error("client-already-in-room", "Client sudah berada di room lain.");
      }

      const room = rooms.get(input.roomCode);
      if (!room) return error("room-not-found", "Room tidak ditemukan.");
      if (room.phase !== "lobby") return error("match-started", "Permainan sudah dimulai.");
      if (room.players.length >= Math.min(room.settings.maxPlayers, MAX_PLAYERS)) return error("room-full", "Room sudah penuh.");
      if (room.players.some((player) => normalizeNickname(player.nickname) === normalizeNickname(input.nickname))) {
        return error("duplicate-nickname", "Nickname sudah dipakai.");
      }

      room.players.push({ id: input.clientId, nickname: input.nickname.trim(), status: "connected", isHost: false });
      clientRoomCodes.set(input.clientId, room.code);
      return { ok: true, room };
    },

    updateSettings(input) {
      const room = rooms.get(input.roomCode);
      if (!room) return error("room-not-found", "Room tidak ditemukan.");
      const membershipError = ensureMembership(room, input.clientId);
      if (membershipError) return membershipError;
      if (room.hostId !== input.clientId) return error("not-host", "Hanya host yang bisa mengubah pengaturan.");
      if (room.phase !== "lobby") return error("settings-locked", "Pengaturan sudah dikunci.");

      try {
        room.settings = validateSettings({ ...room.settings, ...cleanSettingsPatch(input.settings) });
      } catch {
        return error("invalid-settings", "Pengaturan tidak valid.");
      }
      return { ok: true, room };
    },

    startMatch(input) {
      const room = rooms.get(input.roomCode);
      if (!room) return error("room-not-found", "Room tidak ditemukan.");
      const membershipError = ensureMembership(room, input.clientId);
      if (membershipError) return membershipError;
      if (room.hostId !== input.clientId) return error("not-host", "Hanya host yang bisa memulai.");
      if (room.phase !== "lobby") return error("match-started", "Permainan sudah dimulai.");
      if (room.players.length < 2) return error("not-enough-players", "Minimal 2 pemain.");

      room.phase = "playing";
      room.match = createMatch({
        players: room.players.map((player) => ({ id: player.id, nickname: player.nickname })),
        settings: room.settings,
        starterWord: "biru",
        now: deps.now(),
        random,
        ...(input.canContinue ? { hasValidContinuation: input.canContinue } : {})
      });
      appendMessage(room, "info", "Permainan dimulai.", deps.now());
      return { ok: true, room };
    },

    kickPlayer(input) {
      const room = rooms.get(input.roomCode);
      if (!room) return error("room-not-found", "Room tidak ditemukan.");
      const membershipError = ensureMembership(room, input.clientId);
      if (membershipError) return membershipError;
      if (room.hostId !== input.clientId) return error("not-host", "Hanya host yang bisa mengeluarkan pemain.");
      if (room.phase !== "lobby") return error("match-started", "Permainan sudah dimulai.");
      if (input.playerId === room.hostId) return error("cannot-kick-host", "Host tidak bisa dikeluarkan.");

      const playerIndex = room.players.findIndex((player) => player.id === input.playerId);
      if (playerIndex === -1) return error("player-not-found", "Pemain tidak ditemukan.");

      clientRoomCodes.delete(input.playerId);
      room.players.splice(playerIndex, 1);
      return { ok: true, room };
    },

    submitWord(input) {
      const room = rooms.get(input.roomCode);
      if (!room) return error("room-not-found", "Room tidak ditemukan.");
      const membershipError = ensureMembership(room, input.clientId);
      if (membershipError) return membershipError;
      if (room.phase !== "playing" || !room.match) return error("match-not-started", "Permainan belum dimulai.");

      const result = submitMatchWord(room.match, {
        playerId: input.clientId,
        word: input.word,
        now: deps.now(),
        accepts: input.accepts,
        random: input.random ?? random,
        ...(input.canContinue ? { hasValidContinuation: input.canContinue } : {})
      });
      room.match = result.state;
      delete room.currentDraft;
      room.phase = result.state.winnerId ? "finished" : "playing";
      applyMatchPlayerState(room);

      for (const event of result.events) {
        if (event.type === "word.accepted") appendMessage(room, "success", `${event.word} diterima.`, deps.now());
        if (event.type === "word.rejected") appendMessage(room, "warning", `${event.word} ditolak.`, deps.now());
        if (event.type === "match.finished") appendMessage(room, "info", "Permainan selesai.", deps.now());
      }

      return { ok: true, room };
    },

    updateDraft(input) {
      const room = rooms.get(input.roomCode);
      if (!room) return error("room-not-found", "Room tidak ditemukan.");
      const membershipError = ensureMembership(room, input.clientId);
      if (membershipError) return membershipError;
      if (room.phase !== "playing" || !room.match) return error("match-not-started", "Permainan belum dimulai.");
      if (room.match.currentTurn.playerId !== input.clientId) {
        return error("not-current-turn", "Hanya pemain yang sedang giliran bisa mengirim draft.");
      }

      const word = input.word.trim().toLowerCase().slice(0, 64);
      if (word) room.currentDraft = { playerId: input.clientId, word };
      else delete room.currentDraft;
      return { ok: true, room };
    },

    expireActiveTurns(input) {
      const changedRooms: Room[] = [];

      for (const room of rooms.values()) {
        if (room.phase !== "playing" || !room.match) continue;

        const previousTurnId = room.match.currentTurn.turnId;
        const previousWinnerId = room.match.winnerId;
        const result = failCurrentTurn(room.match, {
          expectedTurn: {
            turnId: room.match.currentTurn.turnId,
            playerId: room.match.currentTurn.playerId,
            endsAt: room.match.currentTurn.endsAt
          },
          now: input.now,
          random: input.random ?? random,
          ...(input.canContinue ? { hasValidContinuation: input.canContinue } : {})
        });

        if (result.state === room.match) continue;

        room.match = result.state;
        delete room.currentDraft;
        room.phase = result.state.winnerId ? "finished" : "playing";
        applyMatchPlayerState(room);

        for (const event of result.events) {
          if (event.type === "life.lost") appendMessage(room, "warning", `${event.playerId} kehilangan satu nyawa.`, input.now);
          if (event.type === "player.eliminated") appendMessage(room, "error", `${event.playerId} tereliminasi.`, input.now);
          if (event.type === "match.finished") appendMessage(room, "info", "Permainan selesai.", input.now);
        }

        if (
          result.events.length > 0 ||
          room.match.currentTurn.turnId !== previousTurnId ||
          room.match.winnerId !== previousWinnerId
        ) {
          changedRooms.push(room);
        }
      }

      return changedRooms;
    },

    leaveRoom(input) {
      const room = getAssignedRoom(input.clientId);
      if (!room) return error("room-not-found", "Room tidak ditemukan.");

      const player = findPlayer(room, input.clientId);
      if (!player) {
        clientRoomCodes.delete(input.clientId);
        return error("room-not-found", "Room tidak ditemukan.");
      }

      if (room.phase === "lobby") {
        clientRoomCodes.delete(input.clientId);
        room.players = room.players.filter((candidate) => candidate.id !== input.clientId);

        if (room.players.length === 0) {
          rooms.delete(room.code);
          return { ok: true, room };
        }

        if (room.hostId === input.clientId) reassignLobbyHost(room);
        return { ok: true, room };
      }

      if (player.status !== "eliminated") player.status = "disconnected";
      return { ok: true, room };
    },

    getRoom(roomCode) {
      return rooms.get(roomCode);
    },

    getRoomForClient(clientId) {
      return getAssignedRoom(clientId);
    }
  };
}
