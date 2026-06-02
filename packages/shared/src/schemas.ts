import { z } from "zod";
import {
  DEFAULT_GLOBAL_LIVES,
  DEFAULT_TURN_TIMER_SECONDS,
  MAX_GLOBAL_LIVES,
  MAX_PLAYERS,
  MAX_TURN_TIMER_SECONDS,
  MIN_GLOBAL_LIVES,
  MIN_PLAYERS,
  MIN_TURN_TIMER_SECONDS,
  ROOM_CODE_LENGTH,
  ROUND_LIVES
} from "./constants";

export const GameModeSchema = z.enum(["easy", "medium", "hard"]);
export const RoomPhaseSchema = z.enum(["lobby", "playing", "finished"]);
export const PlayerStatusSchema = z.enum(["connected", "disconnected", "eliminated"]);
export const RoomCodeSchema = z.string().length(ROOM_CODE_LENGTH);

export const RoomSettingsSchema = z.object({
  mode: GameModeSchema.default("easy"),
  maxPlayers: z.number().int().min(MIN_PLAYERS).max(MAX_PLAYERS).default(MAX_PLAYERS),
  globalLives: z.number().int().min(MIN_GLOBAL_LIVES).max(MAX_GLOBAL_LIVES).default(DEFAULT_GLOBAL_LIVES),
  turnTimerSeconds: z
    .number()
    .int()
    .min(MIN_TURN_TIMER_SECONDS)
    .max(MAX_TURN_TIMER_SECONDS)
    .default(DEFAULT_TURN_TIMER_SECONDS)
});

export const PlayerSnapshotSchema = z.object({
  id: z.string(),
  nickname: z.string(),
  status: PlayerStatusSchema,
  globalLives: z.number().int().min(0).max(MAX_GLOBAL_LIVES),
  isHost: z.boolean()
});

export const GameplayMessageSchema = z.object({
  id: z.string(),
  at: z.number().int(),
  kind: z.enum(["info", "success", "warning", "error"]),
  text: z.string()
});

export const RoomSnapshotSchema = z.object({
  code: RoomCodeSchema,
  phase: RoomPhaseSchema,
  serverNow: z.number().int(),
  hostId: z.string(),
  settings: RoomSettingsSchema,
  players: z.array(PlayerSnapshotSchema),
  messages: z.array(GameplayMessageSchema),
  currentTurn: z
    .object({
      turnId: z.number().int().min(1),
      playerId: z.string(),
      requiredSuffix: z.string(),
      previousWord: z.string(),
      roundLivesRemaining: z.number().int().min(0).max(ROUND_LIVES),
      endsAt: z.number().int()
    })
    .optional(),
  currentDraft: z
    .object({
      playerId: z.string(),
      word: z.string().max(64)
    })
    .optional(),
  usedWords: z.array(z.string()).default([]),
  winnerId: z.string().optional()
});

export const ClientCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("room.create"), requestId: z.string(), nickname: z.string().min(1).max(24) }),
  z.object({
    type: z.literal("room.join"),
    requestId: z.string(),
    roomCode: RoomCodeSchema,
    nickname: z.string().min(1).max(24)
  }),
  z.object({ type: z.literal("room.updateSettings"), requestId: z.string(), settings: RoomSettingsSchema.partial() }),
  z.object({ type: z.literal("room.start"), requestId: z.string() }),
  z.object({ type: z.literal("room.kick"), requestId: z.string(), playerId: z.string() }),
  z.object({ type: z.literal("game.updateDraft"), requestId: z.string(), word: z.string().max(64) }),
  z.object({ type: z.literal("game.submitWord"), requestId: z.string(), word: z.string().min(1).max(64) }),
  z.object({ type: z.literal("room.leave"), requestId: z.string() })
]);

export const ServerEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("room.snapshot"), room: RoomSnapshotSchema }),
  z.object({ type: z.literal("command.ack"), requestId: z.string() }),
  z.object({ type: z.literal("command.error"), requestId: z.string().optional(), code: z.string(), message: z.string() })
]);
