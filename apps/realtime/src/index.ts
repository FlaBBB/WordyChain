import { resolve } from "node:path";
import { loadDictionaryFromDirectory } from "@wordychainid/dictionary";
import { readConfig } from "./config";
import { createRoomCode } from "./rooms/roomCodes";
import { createRoomStore } from "./rooms/roomStore";
import { createRealtimeServer } from "./server/realtimeServer";

const config = readConfig();
const dictionary = await loadDictionaryFromDirectory(resolve(process.cwd(), config.dictionaryDir));

console.log(
  `Dictionary loaded: accepted=${dictionary.metrics.acceptedCount} blocked=${dictionary.metrics.blockedCount} estimatedBytes=${dictionary.metrics.estimatedBytes}`
);

const roomStore = createRoomStore({
  now: Date.now,
  randomCode: () => createRoomCode(),
  random: Math.random
});

createRealtimeServer(config, {
  roomStore,
  acceptsWord: (word) => dictionary.validator.has(word),
  canContinue: (prefix, usedWords) => dictionary.validator.hasPrefixMatch(prefix, usedWords),
  random: Math.random
});
