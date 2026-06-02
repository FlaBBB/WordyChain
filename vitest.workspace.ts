import { defineWorkspace } from "vitest/config";

export default defineWorkspace([
  "packages/shared",
  "packages/game-core",
  "packages/dictionary",
  "apps/realtime",
  "apps/web"
]);
