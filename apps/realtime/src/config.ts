export interface RealtimeConfig {
  host: string;
  port: number;
  dictionaryDir: string;
}

function readPort(value: string | undefined): number {
  const port = Number(value ?? 3001);
  if (!Number.isInteger(port) || port <= 0 || port > 65_535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  return port;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): RealtimeConfig {
  return {
    host: env.HOST ?? "0.0.0.0",
    port: readPort(env.PORT),
    dictionaryDir: env.DICTIONARY_DIR ?? "../../data/dictionary"
  };
}
