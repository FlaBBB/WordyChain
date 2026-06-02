import type { z } from "zod";
import type {
  ClientCommandSchema,
  GameModeSchema,
  RoomSettingsSchema,
  RoomSnapshotSchema,
  ServerEventSchema
} from "./schemas";

export type GameMode = z.infer<typeof GameModeSchema>;
export type RoomSettings = z.infer<typeof RoomSettingsSchema>;
export type RoomSnapshot = z.infer<typeof RoomSnapshotSchema>;
export type ClientCommand = z.infer<typeof ClientCommandSchema>;
export type ServerEvent = z.infer<typeof ServerEventSchema>;
