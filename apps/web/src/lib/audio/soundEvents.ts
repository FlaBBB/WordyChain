import type { RoomSnapshot } from "@wordychainid/shared";

export type SoundCue =
  | "button-confirm"
  | "room-join"
  | "match-start"
  | "word-accepted"
  | "word-rejected"
  | "timer-tick"
  | "low-timer"
  | "life-lost"
  | "player-eliminated"
  | "winner";

function newestMessages(previousRoom: RoomSnapshot | null, nextRoom: RoomSnapshot): RoomSnapshot["messages"] {
  const previousIds = new Set(previousRoom?.messages.map((message) => message.id) ?? []);
  return nextRoom.messages.filter((message) => !previousIds.has(message.id));
}

function cueForMessage(message: RoomSnapshot["messages"][number]): SoundCue | null {
  const text = message.text.toLowerCase();

  if (message.kind === "success") return "word-accepted";
  if (message.kind === "error" || text.includes("tereliminasi")) return "player-eliminated";
  if (text.includes("kehilangan") && text.includes("nyawa")) return "life-lost";
  if (message.kind === "warning") return "word-rejected";

  return null;
}

export function getSoundCuesForTransition(previousRoom: RoomSnapshot | null, nextRoom: RoomSnapshot | null): SoundCue[] {
  if (!nextRoom) return [];

  const cues: SoundCue[] = [];

  if (!previousRoom && nextRoom.phase === "lobby") cues.push("room-join");
  if (previousRoom?.phase === "lobby" && nextRoom.phase === "playing") cues.push("match-start");

  for (const message of newestMessages(previousRoom, nextRoom)) {
    const cue = cueForMessage(message);
    if (cue) cues.push(cue);
  }

  if (nextRoom.winnerId && previousRoom?.winnerId !== nextRoom.winnerId) cues.push("winner");

  return Array.from(new Set(cues));
}
