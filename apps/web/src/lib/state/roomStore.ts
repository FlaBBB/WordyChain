import { browser } from "$app/environment";
import { derived, get, writable } from "svelte/store";
import type { ClientCommand, RoomSettings, RoomSnapshot, ServerEvent } from "@wordychainid/shared";
import { createRealtimeSocket, type RealtimeSocket } from "$lib/api/socket";

const room = writable<RoomSnapshot | null>(null);
const commandError = writable<string | null>(null);
const nickname = writable("");
const connectionReady = writable(false);

let socket: RealtimeSocket | null = null;
let queuedCommands: ClientCommand[] = [];
let reconnectTimer: number | null = null;
let shouldReconnect = true;

type CommandWithoutRequestId =
  | { type: "room.create"; nickname: string }
  | { type: "room.join"; roomCode: string; nickname: string }
  | { type: "room.updateSettings"; settings: Partial<RoomSettings> }
  | { type: "room.start" }
  | { type: "room.kick"; playerId: string }
  | { type: "game.submitWord"; word: string }
  | { type: "room.leave" };

function nextRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function clearReconnectTimer(): void {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function flushQueue(): void {
  if (!socket || !get(connectionReady)) return;

  for (const command of queuedCommands) {
    socket.send(command);
  }

  queuedCommands = [];
}

function handleEvent(event: ServerEvent): void {
  if (event.type === "room.snapshot") {
    room.set(event.room);
    commandError.set(null);
    return;
  }

  if (event.type === "command.error") {
    commandError.set(event.message);
  }
}

function scheduleReconnect(): void {
  if (!browser || reconnectTimer !== null) return;

  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    ensureConnection();
  }, 1500);
}

export function ensureConnection(): void {
  if (!browser || socket) return;

  socket = createRealtimeSocket({
    onOpen() {
      clearReconnectTimer();
      connectionReady.set(true);
      commandError.set(null);
      flushQueue();
    },
    onEvent: handleEvent,
    onClose() {
      connectionReady.set(false);
      socket = null;
      if (shouldReconnect) scheduleReconnect();
    },
    onError(message) {
      commandError.set(message);
    }
  });
}

function dispatch(command: CommandWithoutRequestId): void {
  ensureConnection();

  const completeCommand = {
    ...command,
    requestId: nextRequestId()
  } as ClientCommand;

  if (!socket || !get(connectionReady)) {
    queuedCommands = [...queuedCommands, completeCommand];
    return;
  }

  socket.send(completeCommand);
}

function setNickname(value: string): void {
  nickname.set(value.trim());
}

function resetRoomState(): void {
  room.set(null);
  commandError.set(null);
}

function leaveRoom(): void {
  if (get(room)) {
    dispatch({ type: "room.leave" });
  }

  resetRoomState();
}

export const roomStore = {
  room,
  commandError,
  nickname,
  connectionReady,
  selfPlayer: derived([room, nickname], ([$room, $nickname]) => {
    if (!$room || !$nickname) return null;
    const normalizedNickname = $nickname.trim().toLowerCase();
    return $room.players.find((player) => player.nickname.trim().toLowerCase() === normalizedNickname) ?? null;
  }),
  ensureConnection,
  close() {
    clearReconnectTimer();
    shouldReconnect = false;
    socket?.close();
    socket = null;
    connectionReady.set(false);
  },
  clearError() {
    commandError.set(null);
  },
  setNickname,
  createRoom(inputNickname: string) {
    shouldReconnect = true;
    setNickname(inputNickname);
    dispatch({ type: "room.create", nickname: inputNickname.trim() });
  },
  joinRoom(roomCode: string, inputNickname: string) {
    shouldReconnect = true;
    setNickname(inputNickname);
    dispatch({ type: "room.join", roomCode: roomCode.trim().toUpperCase(), nickname: inputNickname.trim() });
  },
  updateSettings(settings: Partial<RoomSettings>) {
    dispatch({ type: "room.updateSettings", settings });
  },
  startRoom() {
    dispatch({ type: "room.start" });
  },
  kickPlayer(playerId: string) {
    dispatch({ type: "room.kick", playerId });
  },
  submitWord(word: string) {
    dispatch({ type: "game.submitWord", word: word.trim().toLowerCase() });
  },
  leaveRoom
};
