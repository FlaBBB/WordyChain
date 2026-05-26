import { randomUUID } from "node:crypto";

export interface ClientSession {
  id: string;
  roomCode?: string;
}

export function createClientSession(id: string = randomUUID()): ClientSession {
  return { id };
}
