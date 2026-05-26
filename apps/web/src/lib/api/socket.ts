import { ServerEventSchema, type ClientCommand, type ServerEvent } from "@wordychainid/shared";

interface RealtimeSocketOptions {
  onEvent(event: ServerEvent): void;
  onOpen?(): void;
  onClose?(): void;
  onError?(message: string): void;
}

export interface RealtimeSocket {
  send(command: ClientCommand): void;
  close(): void;
}

const realtimeUrl = import.meta.env.VITE_REALTIME_URL;

export function createRealtimeSocket(options: RealtimeSocketOptions): RealtimeSocket {
  if (!realtimeUrl) {
    throw new Error("VITE_REALTIME_URL belum dikonfigurasi.");
  }

  const socket = new WebSocket(realtimeUrl);

  socket.addEventListener("open", () => {
    options.onOpen?.();
  });

  socket.addEventListener("message", (message) => {
    try {
      const payload = JSON.parse(String(message.data));
      const event = ServerEventSchema.parse(payload);
      options.onEvent(event);
    } catch {
      options.onError?.("Pesan realtime tidak valid.");
    }
  });

  socket.addEventListener("error", () => {
    options.onError?.("Koneksi realtime bermasalah.");
  });

  socket.addEventListener("close", () => {
    options.onClose?.();
  });

  return {
    send(command) {
      if (socket.readyState !== WebSocket.OPEN) {
        throw new Error("Koneksi realtime belum siap.");
      }

      socket.send(JSON.stringify(command));
    },
    close() {
      socket.close();
    }
  };
}
