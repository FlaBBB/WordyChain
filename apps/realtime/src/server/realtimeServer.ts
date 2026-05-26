import {
  App,
  SHARED_COMPRESSOR,
  us_listen_socket_close,
  type TemplatedApp,
  type us_listen_socket,
  type WebSocket
} from "uWebSockets.js";
import type { ServerEvent } from "@wordychainid/shared";
import type { RealtimeConfig } from "../config";
import { handleClientCommand, parseCommand, type CommandHandlerDeps } from "../rooms/commandHandlers";
import { toRoomSnapshot } from "../rooms/roomStore";
import { createClientSession, type ClientSession } from "./clientSession";

interface SocketData {
  session: ClientSession;
}

export interface RealtimeServer {
  app: TemplatedApp;
  close(): void;
}

function roomTopic(roomCode: string): string {
  return `room:${roomCode}`;
}

function serialize(event: ServerEvent): string {
  return JSON.stringify(event);
}

function send(ws: WebSocket<SocketData>, event: ServerEvent): void {
  ws.send(serialize(event), false);
}

function publishRoom(app: TemplatedApp, roomCode: string, event: ServerEvent): void {
  app.publish(roomTopic(roomCode), serialize(event), false);
}

function parseJson(message: ArrayBuffer): unknown {
  return JSON.parse(Buffer.from(message).toString("utf8"));
}

export function createRealtimeServer(config: RealtimeConfig, deps: CommandHandlerDeps): RealtimeServer {
  let listenSocket: us_listen_socket | undefined;
  const app = App();

  app
    .ws<SocketData>("/*", {
      compression: SHARED_COMPRESSOR,
      maxPayloadLength: 16 * 1024,
      idleTimeout: 60,
      open(ws) {
        ws.getUserData().session = createClientSession();
      },
      message(ws, message, isBinary) {
        if (isBinary) {
          send(ws, { type: "command.error", code: "invalid-command", message: "Perintah harus berupa JSON text." });
          return;
        }

        let payload: unknown;
        try {
          payload = parseJson(message);
        } catch {
          send(ws, { type: "command.error", code: "invalid-json", message: "JSON tidak valid." });
          return;
        }

        const parsed = parseCommand(payload);
        if (!parsed.ok) {
          send(ws, parsed.event);
          return;
        }

        const previousRoomCode = ws.getUserData().session.roomCode;
        const result = handleClientCommand(deps, {
          session: ws.getUserData().session,
          command: parsed.command
        });
        const nextRoomCode = ws.getUserData().session.roomCode;

        if (previousRoomCode && previousRoomCode !== nextRoomCode) ws.unsubscribe(roomTopic(previousRoomCode));
        if (nextRoomCode && !ws.isSubscribed(roomTopic(nextRoomCode))) ws.subscribe(roomTopic(nextRoomCode));

        for (const event of result.events) {
          if (event.type === "room.snapshot" && result.roomCode) publishRoom(app, result.roomCode, event);
          else send(ws, event);
        }
      },
      close(ws) {
        const room = deps.roomStore.getRoomForClient(ws.getUserData().session.id);
        const left = deps.roomStore.leaveRoom({ clientId: ws.getUserData().session.id });
        if (left.ok) {
          publishRoom(app, left.room.code, { type: "room.snapshot", room: toRoomSnapshot(left.room) });
        } else if (room) {
          publishRoom(app, room.code, { type: "room.snapshot", room: toRoomSnapshot(room) });
        }
      }
    })
    .get("/healthz", (res) => {
      res.end("ok");
    })
    .any("/*", (res) => {
      res.writeStatus("404 Not Found").end("Not found");
    })
    .listen(config.host, config.port, (token) => {
      if (!token) throw new Error(`Failed to listen on ${config.host}:${config.port}`);
      listenSocket = token;
      console.log(`Realtime server listening on ${config.host}:${config.port}`);
    });

  return {
    app,
    close() {
      if (listenSocket) us_listen_socket_close(listenSocket);
      app.close();
    }
  };
}
