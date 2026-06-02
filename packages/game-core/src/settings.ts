import { RoomSettingsSchema, type RoomSettings } from "@wordychainid/shared";

export function createDefaultSettings(): RoomSettings {
  return RoomSettingsSchema.parse({});
}

export function validateSettings(settings: RoomSettings): RoomSettings {
  return RoomSettingsSchema.parse(settings);
}
