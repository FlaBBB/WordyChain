import {
  ClientCommandSchema,
  type ClientCommand,
  type RoomSnapshot,
  type ServerEvent
} from "@wordychainid/shared";
import type { WordAcceptsFn } from "@wordychainid/game-core";
import type { WordContinuationFn } from "@wordychainid/game-core";
import type { ClientSession } from "../server/clientSession";
import type { RoomStore } from "./roomStore";
import { toRoomSnapshot } from "./roomStore";

export type CommandParseResult =
  | { ok: true; command: ClientCommand }
  | { ok: false; event: Extract<ServerEvent, { type: "command.error" }> };

export interface CommandHandlerDeps {
  roomStore: RoomStore;
  acceptsWord: WordAcceptsFn;
  canContinue: WordContinuationFn;
  random?: () => number;
}

export interface CommandHandlerInput {
  session: ClientSession;
  command: ClientCommand;
}

export interface CommandHandlerResult {
  events: ServerEvent[];
  roomCode?: string;
  snapshot?: RoomSnapshot;
  kickedClientId?: string;
}

function commandError(
  requestId: string | undefined,
  code: string,
  message: string
): Extract<ServerEvent, { type: "command.error" }> {
  return { type: "command.error", requestId, code, message };
}

function commandAck(requestId: string): Extract<ServerEvent, { type: "command.ack" }> {
  return { type: "command.ack", requestId };
}

function resultFromRoom(requestId: string, roomCode: string, snapshot: RoomSnapshot): CommandHandlerResult {
  return {
    roomCode,
    snapshot,
    events: [commandAck(requestId), { type: "room.snapshot", room: snapshot }]
  };
}

export function parseCommand(input: unknown): CommandParseResult {
  const parsed = ClientCommandSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      event: commandError(undefined, "invalid-command", "Perintah tidak valid.")
    };
  }

  return { ok: true, command: parsed.data };
}

export function handleClientCommand(deps: CommandHandlerDeps, input: CommandHandlerInput): CommandHandlerResult {
  const { command, session } = input;

  if (command.type === "room.create") {
    const created = deps.roomStore.createRoom({ clientId: session.id, nickname: command.nickname });
    if (!created.ok) return { events: [commandError(command.requestId, created.code, created.message)] };
    session.roomCode = created.room.code;
    return resultFromRoom(command.requestId, created.room.code, toRoomSnapshot(created.room));
  }

  if (command.type === "room.join") {
    const joined = deps.roomStore.joinRoom({
      roomCode: command.roomCode,
      clientId: session.id,
      nickname: command.nickname
    });
    if (!joined.ok) return { events: [commandError(command.requestId, joined.code, joined.message)] };

    session.roomCode = joined.room.code;
    return resultFromRoom(command.requestId, joined.room.code, toRoomSnapshot(joined.room));
  }

  if (!session.roomCode) {
    return { events: [commandError(command.requestId, "not-in-room", "Client belum berada di room.")] };
  }

  if (command.type === "room.updateSettings") {
    const updated = deps.roomStore.updateSettings({
      roomCode: session.roomCode,
      clientId: session.id,
      settings: command.settings
    });
    if (!updated.ok) return { events: [commandError(command.requestId, updated.code, updated.message)] };
    return resultFromRoom(command.requestId, updated.room.code, toRoomSnapshot(updated.room));
  }

  if (command.type === "room.start") {
    const started = deps.roomStore.startMatch({
      roomCode: session.roomCode,
      clientId: session.id,
      canContinue: deps.canContinue
    });
    if (!started.ok) return { events: [commandError(command.requestId, started.code, started.message)] };
    return resultFromRoom(command.requestId, started.room.code, toRoomSnapshot(started.room));
  }

  if (command.type === "room.kick") {
    const kicked = deps.roomStore.kickPlayer({
      roomCode: session.roomCode,
      clientId: session.id,
      playerId: command.playerId
    });
    if (!kicked.ok) return { events: [commandError(command.requestId, kicked.code, kicked.message)] };
    return {
      ...resultFromRoom(command.requestId, kicked.room.code, toRoomSnapshot(kicked.room)),
      kickedClientId: command.playerId
    };
  }

  if (command.type === "game.submitWord") {
    const submitted = deps.roomStore.submitWord({
      roomCode: session.roomCode,
      clientId: session.id,
      word: command.word,
      accepts: deps.acceptsWord,
      canContinue: deps.canContinue,
      ...(deps.random ? { random: deps.random } : {})
    });
    if (!submitted.ok) return { events: [commandError(command.requestId, submitted.code, submitted.message)] };
    return resultFromRoom(command.requestId, submitted.room.code, toRoomSnapshot(submitted.room));
  }

  if (command.type === "game.updateDraft") {
    const drafted = deps.roomStore.updateDraft({
      roomCode: session.roomCode,
      clientId: session.id,
      word: command.word
    });
    if (!drafted.ok) return { events: [commandError(command.requestId, drafted.code, drafted.message)] };
    return resultFromRoom(command.requestId, drafted.room.code, toRoomSnapshot(drafted.room));
  }

  if (command.type === "room.leave") {
    const left = deps.roomStore.leaveRoom({ clientId: session.id });
    if (!left.ok) return { events: [commandError(command.requestId, left.code, left.message)] };
    delete session.roomCode;
    return resultFromRoom(command.requestId, left.room.code, toRoomSnapshot(left.room));
  }

  return { events: [commandError(undefined, "unsupported-command", "Perintah belum didukung.")] };
}
