# WordyChainID MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the desktop-only multiplayer MVP for WordyChainID with SvelteKit UI, an authoritative uWebSockets.js realtime server, dictionary-only validation, containers, tests, and development-only AI instructions.

**Architecture:** Use a TypeScript monorepo with separate apps for the SvelteKit client and realtime server, plus focused packages for shared schemas, pure game rules, and dictionary validation. The realtime server is authoritative; the browser sends intents and renders server state. Active rooms live in memory for v1, with clear boundaries for a future external room store.

**Tech Stack:** pnpm workspaces, TypeScript, SvelteKit, uWebSockets.js, Zod, Vitest, Playwright, Docker, Docker Compose.

---

## Source Design

Implement these files and keep responsibilities narrow:

```text
apps/
  web/
    src/lib/api/socket.ts              # Browser WebSocket connection and typed send helper
    src/lib/state/roomStore.ts         # Svelte state wrapper for server snapshots
    src/lib/viewport.ts                # Desktop viewport detection
    src/routes/+layout.svelte          # Shared layout and viewport blocking
    src/routes/+page.svelte            # Create/join room screen
    src/routes/room/[code]/+page.svelte # Lobby and match screens
    tests/viewport.test.ts
    e2e/desktop-flow.spec.ts

  realtime/
    src/index.ts                       # uWebSockets app boot
    src/config.ts                      # Env parsing
    src/server/realtimeServer.ts       # WebSocket open/message/close handlers
    src/server/clientSession.ts        # Per-connection session state
    src/rooms/roomStore.ts             # In-memory room lifecycle
    src/rooms/roomCodes.ts             # Room code generation
    src/rooms/commandHandlers.ts       # Maps validated commands to room/game operations
    tests/room-flow.test.ts

packages/
  shared/
    src/constants.ts                   # Public constants shared by client/server
    src/schemas.ts                     # Zod command/event schemas
    src/types.ts                       # Inferred shared types
    tests/schemas.test.ts

  dictionary/
    src/normalize.ts                   # Word normalization
    src/loadDictionary.ts              # Loads accepted/blocked files
    src/validator.ts                   # Validation API and reason codes
    tests/dictionary.test.ts

  game-core/
    src/types.ts                       # Game state and settings types
    src/settings.ts                    # Settings validation and defaults
    src/suffix.ts                      # Suffix length and weighted selection
    src/game.ts                        # Pure state transitions
    tests/settings.test.ts
    tests/suffix.test.ts
    tests/game.test.ts

data/
  dictionary/
    accepted/standard.txt
    accepted/places.txt
    accepted/slang.txt
    accepted/custom.txt
    blocked.txt

AGENTS.md
Dockerfile.web
Dockerfile.realtime
docker-compose.yml
package.json
pnpm-workspace.yaml
tsconfig.base.json
vitest.workspace.ts
```

## Task 1: Monorepo Foundation

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `vitest.workspace.ts`
- Create: `.gitignore`
- Create: `apps/web/package.json`
- Create: `apps/realtime/package.json`
- Create: `packages/shared/package.json`
- Create: `packages/game-core/package.json`
- Create: `packages/dictionary/package.json`

- [ ] **Step 1: Create workspace files**

```json
// package.json
{
  "name": "wordychainid",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "pnpm -r build",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "pnpm -r lint",
    "dev:web": "pnpm --filter @wordychainid/web dev",
    "dev:realtime": "pnpm --filter @wordychainid/realtime dev",
    "dev": "pnpm --parallel dev"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0",
    "vitest": "^2.0.0"
  },
  "packageManager": "pnpm@9.0.0"
}
```

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

```json
// tsconfig.base.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  }
}
```

```ts
// vitest.workspace.ts
import { defineWorkspace } from "vitest/config";

export default defineWorkspace([
  "packages/shared",
  "packages/game-core",
  "packages/dictionary",
  "apps/realtime",
  "apps/web"
]);
```

```gitignore
# .gitignore
node_modules/
.svelte-kit/
.vite/
dist/
build/
coverage/
.env
.env.*
!.env.example
playwright-report/
test-results/
```

- [ ] **Step 2: Create package manifests**

```json
// packages/shared/package.json
{
  "name": "@wordychainid/shared",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "tsc --noEmit",
    "test": "vitest run",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "vitest": "^2.0.0"
  }
}
```

```json
// packages/game-core/package.json
{
  "name": "@wordychainid/game-core",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "tsc --noEmit",
    "test": "vitest run",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "@wordychainid/shared": "workspace:*"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "vitest": "^2.0.0"
  }
}
```

```json
// packages/dictionary/package.json
{
  "name": "@wordychainid/dictionary",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "tsc --noEmit",
    "test": "vitest run",
    "lint": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "vitest": "^2.0.0"
  }
}
```

```json
// apps/realtime/package.json
{
  "name": "@wordychainid/realtime",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc --noEmit",
    "start": "tsx src/index.ts",
    "test": "vitest run",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "@wordychainid/dictionary": "workspace:*",
    "@wordychainid/game-core": "workspace:*",
    "@wordychainid/shared": "workspace:*",
    "uWebSockets.js": "github:uNetworking/uWebSockets.js#v20.51.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.0.0",
    "vitest": "^2.0.0"
  }
}
```

```json
// apps/web/package.json
{
  "name": "@wordychainid/web",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "vite build",
    "preview": "vite preview --host 0.0.0.0",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "lint": "svelte-check --tsconfig ./tsconfig.json"
  },
  "dependencies": {
    "@sveltejs/adapter-node": "^5.0.0",
    "@sveltejs/kit": "^2.0.0",
    "@sveltejs/vite-plugin-svelte": "^4.0.0",
    "@wordychainid/shared": "workspace:*",
    "svelte": "^5.0.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.45.0",
    "svelte-check": "^4.0.0",
    "typescript": "^5.0.0",
    "vite": "^5.0.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 3: Install dependencies**

Run: `pnpm install`

Expected: lockfile is created and all workspaces install successfully.

- [ ] **Step 4: Verify workspace scripts**

Run: `pnpm test`

Expected: Vitest starts and reports no test files or empty suites without TypeScript configuration errors.

- [ ] **Step 5: Commit**

```bash
git add .gitignore package.json pnpm-workspace.yaml tsconfig.base.json vitest.workspace.ts apps packages pnpm-lock.yaml
git commit -m "chore: set up TypeScript monorepo"
```

## Task 2: Shared Constants And Protocol Schemas

**Files:**
- Create: `packages/shared/src/constants.ts`
- Create: `packages/shared/src/schemas.ts`
- Create: `packages/shared/src/types.ts`
- Create: `packages/shared/src/index.ts`
- Create: `packages/shared/tests/schemas.test.ts`
- Modify: `packages/shared/package.json`

- [ ] **Step 1: Write schema tests**

```ts
// packages/shared/tests/schemas.test.ts
import { describe, expect, it } from "vitest";
import { ClientCommandSchema, ServerEventSchema } from "../src/index";

describe("shared protocol schemas", () => {
  it("accepts a create-room command", () => {
    const parsed = ClientCommandSchema.parse({
      type: "room.create",
      requestId: "req-1",
      nickname: "Andi"
    });

    expect(parsed.type).toBe("room.create");
  });

  it("rejects a command with an unknown type", () => {
    expect(() =>
      ClientCommandSchema.parse({ type: "room.unknown", requestId: "req-1" })
    ).toThrow();
  });

  it("accepts a state snapshot event", () => {
    const parsed = ServerEventSchema.parse({
      type: "room.snapshot",
      room: {
        code: "ABCD12",
        phase: "lobby",
        hostId: "p1",
        settings: {
          mode: "easy",
          maxPlayers: 8,
          globalLives: 3,
          turnTimerSeconds: 15
        },
        players: [],
        messages: []
      }
    });

    expect(parsed.type).toBe("room.snapshot");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @wordychainid/shared test`

Expected: FAIL because `packages/shared/src/index.ts` does not exist.

- [ ] **Step 3: Implement constants and schemas**

```ts
// packages/shared/src/constants.ts
export const ROOM_CODE_LENGTH = 6;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const MIN_GLOBAL_LIVES = 2;
export const MAX_GLOBAL_LIVES = 3;
export const DEFAULT_GLOBAL_LIVES = 3;
export const ROUND_LIVES = 5;
export const MIN_TURN_TIMER_SECONDS = 10;
export const MAX_TURN_TIMER_SECONDS = 30;
export const DEFAULT_TURN_TIMER_SECONDS = 15;
export const RECONNECT_GRACE_MS = 30_000;
export const MIN_DESKTOP_WIDTH = 1024;
export const MIN_DESKTOP_HEIGHT = 768;
```

```ts
// packages/shared/src/schemas.ts
import { z } from "zod";
import {
  DEFAULT_GLOBAL_LIVES,
  DEFAULT_TURN_TIMER_SECONDS,
  MAX_GLOBAL_LIVES,
  MAX_PLAYERS,
  MAX_TURN_TIMER_SECONDS,
  MIN_GLOBAL_LIVES,
  MIN_PLAYERS,
  MIN_TURN_TIMER_SECONDS
} from "./constants";

export const GameModeSchema = z.enum(["easy", "medium", "hard"]);
export const RoomPhaseSchema = z.enum(["lobby", "playing", "finished"]);
export const PlayerStatusSchema = z.enum(["connected", "disconnected", "eliminated"]);

export const RoomSettingsSchema = z.object({
  mode: GameModeSchema.default("easy"),
  maxPlayers: z.number().int().min(MIN_PLAYERS).max(MAX_PLAYERS).default(MAX_PLAYERS),
  globalLives: z.number().int().min(MIN_GLOBAL_LIVES).max(MAX_GLOBAL_LIVES).default(DEFAULT_GLOBAL_LIVES),
  turnTimerSeconds: z.number().int().min(MIN_TURN_TIMER_SECONDS).max(MAX_TURN_TIMER_SECONDS).default(DEFAULT_TURN_TIMER_SECONDS)
});

export const PlayerSnapshotSchema = z.object({
  id: z.string(),
  nickname: z.string(),
  status: PlayerStatusSchema,
  globalLives: z.number().int().min(0),
  isHost: z.boolean()
});

export const GameplayMessageSchema = z.object({
  id: z.string(),
  at: z.number().int(),
  kind: z.enum(["info", "success", "warning", "error"]),
  text: z.string()
});

export const RoomSnapshotSchema = z.object({
  code: z.string(),
  phase: RoomPhaseSchema,
  hostId: z.string(),
  settings: RoomSettingsSchema,
  players: z.array(PlayerSnapshotSchema),
  messages: z.array(GameplayMessageSchema),
  currentTurn: z
    .object({
      playerId: z.string(),
      requiredSuffix: z.string(),
      previousWord: z.string(),
      roundLivesRemaining: z.number().int().min(0),
      endsAt: z.number().int()
    })
    .optional(),
  usedWords: z.array(z.string()).default([]),
  winnerId: z.string().optional()
});

export const ClientCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("room.create"), requestId: z.string(), nickname: z.string().min(1).max(24) }),
  z.object({ type: z.literal("room.join"), requestId: z.string(), roomCode: z.string(), nickname: z.string().min(1).max(24) }),
  z.object({ type: z.literal("room.updateSettings"), requestId: z.string(), settings: RoomSettingsSchema.partial() }),
  z.object({ type: z.literal("room.start"), requestId: z.string() }),
  z.object({ type: z.literal("room.kick"), requestId: z.string(), playerId: z.string() }),
  z.object({ type: z.literal("game.submitWord"), requestId: z.string(), word: z.string().min(1).max(64) }),
  z.object({ type: z.literal("room.leave"), requestId: z.string() })
]);

export const ServerEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("room.snapshot"), room: RoomSnapshotSchema }),
  z.object({ type: z.literal("command.ack"), requestId: z.string() }),
  z.object({ type: z.literal("command.error"), requestId: z.string().optional(), code: z.string(), message: z.string() })
]);
```

```ts
// packages/shared/src/types.ts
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
```

```ts
// packages/shared/src/index.ts
export * from "./constants";
export * from "./schemas";
export * from "./types";
```

- [ ] **Step 4: Run shared tests**

Run: `pnpm --filter @wordychainid/shared test`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared
git commit -m "feat: define shared realtime protocol"
```

## Task 3: Dictionary Package

**Files:**
- Create: `data/dictionary/accepted/standard.txt`
- Create: `data/dictionary/accepted/places.txt`
- Create: `data/dictionary/accepted/slang.txt`
- Create: `data/dictionary/accepted/custom.txt`
- Create: `data/dictionary/blocked.txt`
- Create: `packages/dictionary/src/normalize.ts`
- Create: `packages/dictionary/src/loadDictionary.ts`
- Create: `packages/dictionary/src/validator.ts`
- Create: `packages/dictionary/src/index.ts`
- Create: `packages/dictionary/tests/dictionary.test.ts`

- [ ] **Step 1: Add seed dictionary data**

```text
# data/dictionary/accepted/standard.txt
biru
uang
angpau
hitam
penghargaan
makan
nasi
ikan
```

```text
# data/dictionary/accepted/places.txt
indonesia
jakarta
jepang
bandung
surabaya
```

```text
# data/dictionary/accepted/slang.txt
mantap
gokil
santai
```

```text
# data/dictionary/accepted/custom.txt
sambung
kata
```

```text
# data/dictionary/blocked.txt
anjing
```

- [ ] **Step 2: Write dictionary tests**

```ts
// packages/dictionary/tests/dictionary.test.ts
import { describe, expect, it } from "vitest";
import { createDictionaryValidator, normalizeWord } from "../src/index";

describe("normalizeWord", () => {
  it("lowercases and trims Indonesian words", () => {
    expect(normalizeWord("  BIRU ")).toBe("biru");
  });

  it("removes combining marks", () => {
    expect(normalizeWord("ékor")).toBe("ekor");
  });
});

describe("dictionary validator", () => {
  const validator = createDictionaryValidator({
    acceptedWords: ["biru", "uang", "angpau", "jakarta"],
    blockedWords: ["angpau"]
  });

  it("accepts known words", () => {
    expect(validator.validateWord("Biru")).toEqual({ ok: true, word: "biru" });
  });

  it("rejects unknown words", () => {
    expect(validator.validateWord("xyz")).toEqual({ ok: false, reason: "unknown-word", word: "xyz" });
  });

  it("rejects blocked words", () => {
    expect(validator.validateWord("angpau")).toEqual({ ok: false, reason: "blocked-word", word: "angpau" });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm --filter @wordychainid/dictionary test`

Expected: FAIL because `packages/dictionary/src/index.ts` does not exist.

- [ ] **Step 4: Implement dictionary package**

```ts
// packages/dictionary/src/normalize.ts
export function normalizeWord(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z]/g, "");
}
```

```ts
// packages/dictionary/src/validator.ts
import { normalizeWord } from "./normalize";

export type DictionaryRejectReason = "empty" | "unknown-word" | "blocked-word";

export type DictionaryValidationResult =
  | { ok: true; word: string }
  | { ok: false; reason: DictionaryRejectReason; word: string };

export interface DictionaryValidator {
  readonly acceptedCount: number;
  readonly blockedCount: number;
  validateWord(input: string): DictionaryValidationResult;
  has(word: string): boolean;
}

export function createDictionaryValidator(input: {
  acceptedWords: Iterable<string>;
  blockedWords: Iterable<string>;
}): DictionaryValidator {
  const accepted = new Set(Array.from(input.acceptedWords, normalizeWord).filter(Boolean));
  const blocked = new Set(Array.from(input.blockedWords, normalizeWord).filter(Boolean));

  return {
    acceptedCount: accepted.size,
    blockedCount: blocked.size,
    has(word: string) {
      const normalized = normalizeWord(word);
      return accepted.has(normalized) && !blocked.has(normalized);
    },
    validateWord(word: string): DictionaryValidationResult {
      const normalized = normalizeWord(word);

      if (!normalized) return { ok: false, reason: "empty", word: normalized };
      if (blocked.has(normalized)) return { ok: false, reason: "blocked-word", word: normalized };
      if (!accepted.has(normalized)) return { ok: false, reason: "unknown-word", word: normalized };

      return { ok: true, word: normalized };
    }
  };
}
```

```ts
// packages/dictionary/src/loadDictionary.ts
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { createDictionaryValidator } from "./validator";

function parseWordFile(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

export async function loadDictionaryFromDirectory(root: string) {
  const acceptedDir = join(root, "accepted");
  const acceptedFiles = await readdir(acceptedDir);
  const acceptedWords: string[] = [];

  for (const file of acceptedFiles.filter((name) => name.endsWith(".txt")).sort()) {
    acceptedWords.push(...parseWordFile(await readFile(join(acceptedDir, file), "utf8")));
  }

  const blockedWords = parseWordFile(await readFile(join(root, "blocked.txt"), "utf8"));
  const validator = createDictionaryValidator({ acceptedWords, blockedWords });
  const estimatedBytes = Array.from(new Set(acceptedWords)).join("").length * 2;

  return {
    validator,
    metrics: {
      acceptedCount: validator.acceptedCount,
      blockedCount: validator.blockedCount,
      estimatedBytes
    }
  };
}
```

```ts
// packages/dictionary/src/index.ts
export * from "./loadDictionary";
export * from "./normalize";
export * from "./validator";
```

- [ ] **Step 5: Run dictionary tests**

Run: `pnpm --filter @wordychainid/dictionary test`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add data/dictionary packages/dictionary
git commit -m "feat: add dictionary validation package"
```

## Task 4: Game Core Rules

**Files:**
- Create: `packages/game-core/src/types.ts`
- Create: `packages/game-core/src/settings.ts`
- Create: `packages/game-core/src/suffix.ts`
- Create: `packages/game-core/src/game.ts`
- Create: `packages/game-core/src/index.ts`
- Create: `packages/game-core/tests/settings.test.ts`
- Create: `packages/game-core/tests/suffix.test.ts`
- Create: `packages/game-core/tests/game.test.ts`

- [ ] **Step 1: Write settings and suffix tests**

```ts
// packages/game-core/tests/settings.test.ts
import { describe, expect, it } from "vitest";
import { createDefaultSettings, validateSettings } from "../src/index";

describe("settings", () => {
  it("creates approved defaults", () => {
    expect(createDefaultSettings()).toEqual({
      mode: "easy",
      maxPlayers: 8,
      globalLives: 3,
      turnTimerSeconds: 15
    });
  });

  it("rejects invalid settings", () => {
    expect(() => validateSettings({ mode: "hard", maxPlayers: 9, globalLives: 3, turnTimerSeconds: 15 })).toThrow();
  });
});
```

```ts
// packages/game-core/tests/suffix.test.ts
import { describe, expect, it } from "vitest";
import { getAllowedSuffixLengths, getRequiredSuffix } from "../src/index";

describe("suffix rules", () => {
  it("uses 1 to 2 chars for easy", () => {
    expect(getAllowedSuffixLengths("easy", "hitam")).toEqual([1, 2]);
  });

  it("uses 2 to 5 chars for hard and clamps by word length", () => {
    expect(getAllowedSuffixLengths("hard", "biru")).toEqual([2, 3, 4]);
  });

  it("returns suffix from accepted word", () => {
    expect(getRequiredSuffix("uang", 3)).toBe("ang");
  });
});
```

- [ ] **Step 2: Write game transition tests**

```ts
// packages/game-core/tests/game.test.ts
import { describe, expect, it } from "vitest";
import { createMatch, submitWord } from "../src/index";

const accepts = (word: string) => ["biru", "uang", "angpau"].includes(word);

describe("game core", () => {
  it("uses accepted words as the next suffix source", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      settings: { mode: "medium", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const afterP1 = submitWord(match, { playerId: match.currentTurn.playerId, word: "uang", now: 2_000, accepts });

    expect(afterP1.state.previousWord).toBe("uang");
    expect(afterP1.state.usedWords).toContain("uang");
    expect(afterP1.events.some((event) => event.type === "word.accepted")).toBe(true);
  });

  it("consumes round lives on invalid word", () => {
    const match = createMatch({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" }
      ],
      settings: { mode: "easy", maxPlayers: 8, globalLives: 3, turnTimerSeconds: 15 },
      starterWord: "biru",
      now: 1_000,
      random: () => 0
    });

    const result = submitWord(match, { playerId: match.currentTurn.playerId, word: "salah", now: 2_000, accepts });

    expect(result.state.currentTurn.roundLivesRemaining).toBe(4);
    expect(result.events[0]).toMatchObject({ type: "word.rejected" });
  });
});
```

- [ ] **Step 3: Run tests to verify failure**

Run: `pnpm --filter @wordychainid/game-core test`

Expected: FAIL because `packages/game-core/src/index.ts` does not exist.

- [ ] **Step 4: Implement core types and settings**

```ts
// packages/game-core/src/types.ts
import type { GameMode, RoomSettings } from "@wordychainid/shared";

export interface GamePlayer {
  id: string;
  nickname: string;
  globalLives: number;
  eliminated: boolean;
}

export interface MatchTurn {
  playerId: string;
  requiredSuffix: string;
  previousWord: string;
  roundLivesRemaining: number;
  endsAt: number;
}

export interface MatchState {
  settings: RoomSettings;
  players: GamePlayer[];
  usedWords: string[];
  previousWord: string;
  currentTurn: MatchTurn;
  turnIndex: number;
  winnerId?: string;
}

export type GameEvent =
  | { type: "word.accepted"; playerId: string; word: string; nextSuffix: string }
  | { type: "word.rejected"; playerId: string; word: string; reason: string; roundLivesRemaining: number }
  | { type: "life.lost"; playerId: string; globalLives: number }
  | { type: "player.eliminated"; playerId: string }
  | { type: "match.finished"; winnerId: string };

export type RandomFn = () => number;
export type WordAcceptsFn = (word: string) => boolean;
export type { GameMode, RoomSettings };
```

```ts
// packages/game-core/src/settings.ts
import { RoomSettingsSchema, type RoomSettings } from "@wordychainid/shared";

export function createDefaultSettings(): RoomSettings {
  return RoomSettingsSchema.parse({});
}

export function validateSettings(settings: RoomSettings): RoomSettings {
  return RoomSettingsSchema.parse(settings);
}
```

- [ ] **Step 5: Implement suffix rules**

```ts
// packages/game-core/src/suffix.ts
import type { GameMode, RandomFn } from "./types";

const ranges: Record<GameMode, [number, number]> = {
  easy: [1, 2],
  medium: [1, 3],
  hard: [2, 5]
};

export function getAllowedSuffixLengths(mode: GameMode, word: string): number[] {
  const [min, max] = ranges[mode];
  const cappedMax = Math.min(max, word.length);
  const lengths: number[] = [];

  for (let length = min; length <= cappedMax; length += 1) {
    lengths.push(length);
  }

  return lengths;
}

export function chooseSuffixLength(input: {
  mode: GameMode;
  word: string;
  turnNumber: number;
  random: RandomFn;
}): number {
  const lengths = getAllowedSuffixLengths(input.mode, input.word);
  if (lengths.length === 0) return input.word.length;

  const progress = Math.min(input.turnNumber / 20, 1);
  const weights = lengths.map((length, index) => {
    const shortBias = lengths.length - index;
    const longBias = index + 1;
    return shortBias * (1 - progress) + longBias * progress;
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = input.random() * total;

  for (let index = 0; index < lengths.length; index += 1) {
    roll -= weights[index] ?? 0;
    if (roll <= 0) return lengths[index] ?? lengths[0] ?? input.word.length;
  }

  return lengths[lengths.length - 1] ?? input.word.length;
}

export function getRequiredSuffix(word: string, length: number): string {
  return word.slice(Math.max(0, word.length - length));
}
```

- [ ] **Step 6: Implement pure game transitions**

```ts
// packages/game-core/src/game.ts
import { ROUND_LIVES } from "@wordychainid/shared";
import { chooseSuffixLength, getRequiredSuffix } from "./suffix";
import type { GameEvent, MatchState, RoomSettings, WordAcceptsFn, RandomFn } from "./types";

interface CreateMatchInput {
  players: Array<{ id: string; nickname: string }>;
  settings: RoomSettings;
  starterWord: string;
  now: number;
  random: RandomFn;
}

function nextAlivePlayerIndex(state: MatchState, fromIndex: number): number {
  for (let offset = 1; offset <= state.players.length; offset += 1) {
    const index = (fromIndex + offset) % state.players.length;
    if (!state.players[index]?.eliminated) return index;
  }
  return fromIndex;
}

function activePlayers(state: MatchState) {
  return state.players.filter((player) => !player.eliminated);
}

function buildTurn(state: MatchState, playerIndex: number, word: string, now: number, random: RandomFn) {
  const length = chooseSuffixLength({
    mode: state.settings.mode,
    word,
    turnNumber: state.usedWords.length,
    random
  });

  return {
    playerId: state.players[playerIndex]?.id ?? state.players[0]?.id ?? "",
    requiredSuffix: getRequiredSuffix(word, length),
    previousWord: word,
    roundLivesRemaining: ROUND_LIVES,
    endsAt: now + state.settings.turnTimerSeconds * 1000
  };
}

export function createMatch(input: CreateMatchInput): MatchState {
  const players = input.players.map((player) => ({
    ...player,
    globalLives: input.settings.globalLives,
    eliminated: false
  }));
  const state: MatchState = {
    settings: input.settings,
    players,
    usedWords: [input.starterWord],
    previousWord: input.starterWord,
    turnIndex: 0,
    currentTurn: {
      playerId: players[0]?.id ?? "",
      requiredSuffix: "",
      previousWord: input.starterWord,
      roundLivesRemaining: ROUND_LIVES,
      endsAt: input.now + input.settings.turnTimerSeconds * 1000
    }
  };

  state.currentTurn = buildTurn(state, 0, input.starterWord, input.now, input.random);
  return state;
}

export function submitWord(
  state: MatchState,
  input: { playerId: string; word: string; now: number; accepts: WordAcceptsFn; random?: RandomFn }
): { state: MatchState; events: GameEvent[] } {
  const random = input.random ?? Math.random;
  const events: GameEvent[] = [];
  const nextState: MatchState = structuredClone(state);

  if (nextState.winnerId || input.playerId !== nextState.currentTurn.playerId) {
    return { state: nextState, events: [{ type: "word.rejected", playerId: input.playerId, word: input.word, reason: "not-your-turn", roundLivesRemaining: nextState.currentTurn.roundLivesRemaining }] };
  }

  const word = input.word.trim().toLowerCase();
  let reason = "";

  if (!word.startsWith(nextState.currentTurn.requiredSuffix)) reason = "wrong-prefix";
  else if (nextState.usedWords.includes(word)) reason = "repeated-word";
  else if (!input.accepts(word)) reason = "unknown-word";

  if (reason) {
    nextState.currentTurn.roundLivesRemaining -= 1;
    events.push({ type: "word.rejected", playerId: input.playerId, word, reason, roundLivesRemaining: nextState.currentTurn.roundLivesRemaining });
    return { state: nextState, events };
  }

  nextState.usedWords.push(word);
  nextState.previousWord = word;
  const currentPlayerIndex = nextState.players.findIndex((player) => player.id === input.playerId);
  const nextIndex = nextAlivePlayerIndex(nextState, currentPlayerIndex);
  nextState.turnIndex = nextIndex;
  nextState.currentTurn = buildTurn(nextState, nextIndex, word, input.now, random);
  events.push({ type: "word.accepted", playerId: input.playerId, word, nextSuffix: nextState.currentTurn.requiredSuffix });
  return { state: nextState, events };
}

export function failCurrentTurn(state: MatchState, now: number, random: RandomFn = Math.random): { state: MatchState; events: GameEvent[] } {
  const nextState: MatchState = structuredClone(state);
  const events: GameEvent[] = [];
  const playerIndex = nextState.players.findIndex((player) => player.id === nextState.currentTurn.playerId);
  const player = nextState.players[playerIndex];

  if (!player) return { state: nextState, events };

  player.globalLives -= 1;
  events.push({ type: "life.lost", playerId: player.id, globalLives: player.globalLives });

  if (player.globalLives <= 0) {
    player.eliminated = true;
    events.push({ type: "player.eliminated", playerId: player.id });
  }

  const remaining = activePlayers(nextState);
  if (remaining.length === 1) {
    nextState.winnerId = remaining[0]?.id;
    events.push({ type: "match.finished", winnerId: remaining[0]?.id ?? "" });
    return { state: nextState, events };
  }

  const nextIndex = nextAlivePlayerIndex(nextState, playerIndex);
  nextState.turnIndex = nextIndex;
  nextState.currentTurn = buildTurn(nextState, nextIndex, nextState.previousWord, now, random);
  return { state: nextState, events };
}
```

```ts
// packages/game-core/src/index.ts
export * from "./game";
export * from "./settings";
export * from "./suffix";
export * from "./types";
```

- [ ] **Step 7: Run game-core tests**

Run: `pnpm --filter @wordychainid/game-core test`

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add packages/game-core
git commit -m "feat: implement pure game rules"
```

## Task 5: Realtime Room Server

**Files:**
- Create: `apps/realtime/src/config.ts`
- Create: `apps/realtime/src/rooms/roomCodes.ts`
- Create: `apps/realtime/src/rooms/roomStore.ts`
- Create: `apps/realtime/src/rooms/commandHandlers.ts`
- Create: `apps/realtime/src/server/clientSession.ts`
- Create: `apps/realtime/src/server/realtimeServer.ts`
- Create: `apps/realtime/src/index.ts`
- Create: `apps/realtime/tests/room-flow.test.ts`

- [ ] **Step 1: Write room flow tests**

```ts
// apps/realtime/tests/room-flow.test.ts
import { describe, expect, it } from "vitest";
import { createRoomStore } from "../src/rooms/roomStore";

describe("room store", () => {
  it("creates a host room and rejects duplicate nicknames", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123" });
    const created = store.createRoom({ clientId: "c1", nickname: "Host" });

    expect(created.room.code).toBe("ABC123");
    expect(created.room.hostId).toBe("c1");

    const duplicate = store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Host" });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.code).toBe("duplicate-nickname");
  });

  it("locks settings after match start", () => {
    const store = createRoomStore({ now: () => 1_000, randomCode: () => "ABC123" });
    store.createRoom({ clientId: "c1", nickname: "Host" });
    store.joinRoom({ roomCode: "ABC123", clientId: "c2", nickname: "Guest" });
    const started = store.startMatch({ roomCode: "ABC123", clientId: "c1" });

    expect(started.ok).toBe(true);

    const changed = store.updateSettings({ roomCode: "ABC123", clientId: "c1", settings: { mode: "hard" } });
    expect(changed.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run realtime tests to verify failure**

Run: `pnpm --filter @wordychainid/realtime test`

Expected: FAIL because `apps/realtime/src/rooms/roomStore.ts` does not exist.

- [ ] **Step 3: Implement room store**

Use `packages/game-core` for match creation and `packages/shared` for settings. Implement these exported methods exactly:

```ts
// apps/realtime/src/rooms/roomStore.ts
import { createDefaultSettings, createMatch, type MatchState } from "@wordychainid/game-core";
import type { RoomSettings } from "@wordychainid/shared";

type PlayerStatus = "connected" | "disconnected" | "eliminated";

interface RoomPlayer {
  id: string;
  nickname: string;
  status: PlayerStatus;
  isHost: boolean;
}

interface Room {
  code: string;
  hostId: string;
  phase: "lobby" | "playing" | "finished";
  settings: RoomSettings;
  players: RoomPlayer[];
  match?: MatchState;
}

type Result<T> = { ok: true; room: Room; value?: T } | { ok: false; code: string; message: string };

export function createRoomStore(deps: { now: () => number; randomCode: () => string }) {
  const rooms = new Map<string, Room>();

  function findPlayer(room: Room, clientId: string) {
    return room.players.find((player) => player.id === clientId);
  }

  return {
    createRoom(input: { clientId: string; nickname: string }): { room: Room } {
      const code = deps.randomCode();
      const room: Room = {
        code,
        hostId: input.clientId,
        phase: "lobby",
        settings: createDefaultSettings(),
        players: [{ id: input.clientId, nickname: input.nickname, status: "connected", isHost: true }]
      };
      rooms.set(code, room);
      return { room };
    },
    joinRoom(input: { roomCode: string; clientId: string; nickname: string }): Result<undefined> {
      const room = rooms.get(input.roomCode);
      if (!room) return { ok: false, code: "room-not-found", message: "Room tidak ditemukan." };
      if (room.phase !== "lobby") return { ok: false, code: "match-started", message: "Permainan sudah dimulai." };
      if (room.players.length >= room.settings.maxPlayers) return { ok: false, code: "room-full", message: "Room sudah penuh." };
      if (room.players.some((player) => player.nickname.toLowerCase() === input.nickname.toLowerCase())) {
        return { ok: false, code: "duplicate-nickname", message: "Nickname sudah dipakai." };
      }
      room.players.push({ id: input.clientId, nickname: input.nickname, status: "connected", isHost: false });
      return { ok: true, room };
    },
    updateSettings(input: { roomCode: string; clientId: string; settings: Partial<RoomSettings> }): Result<undefined> {
      const room = rooms.get(input.roomCode);
      if (!room) return { ok: false, code: "room-not-found", message: "Room tidak ditemukan." };
      if (room.hostId !== input.clientId) return { ok: false, code: "not-host", message: "Hanya host yang bisa mengubah pengaturan." };
      if (room.phase !== "lobby") return { ok: false, code: "settings-locked", message: "Pengaturan sudah dikunci." };
      room.settings = { ...room.settings, ...input.settings };
      return { ok: true, room };
    },
    startMatch(input: { roomCode: string; clientId: string }): Result<undefined> {
      const room = rooms.get(input.roomCode);
      if (!room) return { ok: false, code: "room-not-found", message: "Room tidak ditemukan." };
      if (room.hostId !== input.clientId) return { ok: false, code: "not-host", message: "Hanya host yang bisa memulai." };
      if (room.players.length < 2) return { ok: false, code: "not-enough-players", message: "Minimal 2 pemain." };
      room.phase = "playing";
      room.match = createMatch({
        players: room.players.map((player) => ({ id: player.id, nickname: player.nickname })),
        settings: room.settings,
        starterWord: "biru",
        now: deps.now(),
        random: Math.random
      });
      return { ok: true, room };
    },
    getRoom(roomCode: string) {
      return rooms.get(roomCode);
    },
    getRoomForClient(clientId: string) {
      return Array.from(rooms.values()).find((room) => findPlayer(room, clientId));
    }
  };
}
```

- [ ] **Step 4: Implement server boot and handlers**

Create these exports:

```ts
// apps/realtime/src/config.ts
export interface RealtimeConfig {
  port: number;
  dictionaryDir: string;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): RealtimeConfig {
  return {
    port: Number(env.PORT ?? 3001),
    dictionaryDir: env.DICTIONARY_DIR ?? "../../data/dictionary"
  };
}
```

```ts
// apps/realtime/src/rooms/roomCodes.ts
import { ROOM_CODE_LENGTH } from "@wordychainid/shared";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function createRoomCode(random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < ROOM_CODE_LENGTH; index += 1) {
    code += alphabet[Math.floor(random() * alphabet.length)] ?? "A";
  }
  return code;
}
```

```ts
// apps/realtime/src/server/clientSession.ts
export interface ClientSession {
  id: string;
  roomCode?: string;
}

export function createClientSession(id: string): ClientSession {
  return { id };
}
```

```ts
// apps/realtime/src/rooms/commandHandlers.ts
import { ClientCommandSchema, type ClientCommand, type ServerEvent } from "@wordychainid/shared";

export function parseCommand(input: unknown): ClientCommand | ServerEvent {
  const parsed = ClientCommandSchema.safeParse(input);
  if (!parsed.success) {
    return {
      type: "command.error",
      code: "invalid-command",
      message: "Perintah tidak valid."
    };
  }
  return parsed.data;
}
```

`realtimeServer.ts` opens a uWebSockets app, parses incoming JSON, calls `parseCommand`, calls the room store for room commands, sends `command.ack` for successful commands, sends `command.error` for failed commands, and broadcasts `room.snapshot` to clients in the affected room. `index.ts` loads config, loads the dictionary, logs dictionary metrics, creates the room store, then starts the realtime server.

- [ ] **Step 5: Run realtime tests**

Run: `pnpm --filter @wordychainid/realtime test`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/realtime
git commit -m "feat: add realtime room server foundation"
```

## Task 6: SvelteKit Desktop Client

**Files:**
- Create: `apps/web/svelte.config.js`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/src/lib/viewport.ts`
- Create: `apps/web/src/lib/api/socket.ts`
- Create: `apps/web/src/lib/state/roomStore.ts`
- Create: `apps/web/src/routes/+layout.svelte`
- Create: `apps/web/src/routes/+page.svelte`
- Create: `apps/web/src/routes/room/[code]/+page.svelte`
- Create: `apps/web/tests/viewport.test.ts`

- [ ] **Step 1: Write viewport test**

```ts
// apps/web/tests/viewport.test.ts
import { describe, expect, it } from "vitest";
import { isSupportedDesktopViewport } from "../src/lib/viewport";

describe("viewport support", () => {
  it("accepts minimum desktop viewport", () => {
    expect(isSupportedDesktopViewport(1024, 768)).toBe(true);
  });

  it("blocks smaller screens", () => {
    expect(isSupportedDesktopViewport(390, 844)).toBe(false);
  });
});
```

- [ ] **Step 2: Run web tests to verify failure**

Run: `pnpm --filter @wordychainid/web test`

Expected: FAIL because `apps/web/src/lib/viewport.ts` does not exist.

- [ ] **Step 3: Implement SvelteKit config and viewport helper**

```js
// apps/web/svelte.config.js
import adapter from "@sveltejs/adapter-node";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter()
  }
};
```

```ts
// apps/web/vite.config.ts
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [sveltekit()],
  test: {
    environment: "jsdom"
  }
});
```

```json
// apps/web/tsconfig.json
{
  "extends": "./.svelte-kit/tsconfig.json",
  "compilerOptions": {
    "allowJs": true,
    "checkJs": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "sourceMap": true,
    "strict": true,
    "moduleResolution": "bundler"
  }
}
```

```ts
// apps/web/src/lib/viewport.ts
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH } from "@wordychainid/shared";

export function isSupportedDesktopViewport(width: number, height: number): boolean {
  return width >= MIN_DESKTOP_WIDTH && height >= MIN_DESKTOP_HEIGHT;
}
```

- [ ] **Step 4: Implement socket and room state helpers**

```ts
// apps/web/src/lib/api/socket.ts
import { ClientCommandSchema, ServerEventSchema, type ClientCommand, type ServerEvent } from "@wordychainid/shared";

export interface RealtimeSocket {
  send(command: ClientCommand): void;
  close(): void;
}

export function connectRealtime(input: {
  url: string;
  onEvent: (event: ServerEvent) => void;
  onError: (message: string) => void;
}): RealtimeSocket {
  const socket = new WebSocket(input.url);

  socket.addEventListener("message", (message) => {
    const parsed = ServerEventSchema.safeParse(JSON.parse(String(message.data)));
    if (parsed.success) input.onEvent(parsed.data);
    else input.onError("Pesan server tidak valid.");
  });

  socket.addEventListener("error", () => input.onError("Koneksi realtime bermasalah."));

  return {
    send(command: ClientCommand) {
      const parsed = ClientCommandSchema.parse(command);
      socket.send(JSON.stringify(parsed));
    },
    close() {
      socket.close();
    }
  };
}
```

```ts
// apps/web/src/lib/state/roomStore.ts
import { writable } from "svelte/store";
import type { RoomSnapshot } from "@wordychainid/shared";

export const roomSnapshot = writable<RoomSnapshot | null>(null);
export const commandError = writable<string | null>(null);
```

- [ ] **Step 5: Implement screens**

`+layout.svelte` blocks unsupported viewports with: `Game ini hanya tersedia untuk desktop atau laptop dengan layar minimal 1024x768.`

`+page.svelte` contains create-room and join-room forms.

`room/[code]/+page.svelte` renders:

- Lobby settings and player list when `phase === "lobby"`.
- Required suffix, timer, word input, round attempts, players, used words, and messages when `phase === "playing"`.
- Winner and return action when `phase === "finished"`.

- [ ] **Step 6: Run web tests and type check**

Run: `pnpm --filter @wordychainid/web test`

Expected: PASS.

Run: `pnpm --filter @wordychainid/web lint`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat: add desktop SvelteKit client"
```

## Task 7: Containers And Runtime Wiring

**Files:**
- Create: `Dockerfile.web`
- Create: `Dockerfile.realtime`
- Create: `docker-compose.yml`
- Create: `.env.example`

- [ ] **Step 1: Add environment example**

```dotenv
# .env.example
WEB_PORT=5173
REALTIME_PORT=3001
VITE_REALTIME_URL=ws://localhost:3001
DICTIONARY_DIR=../../data/dictionary
```

- [ ] **Step 2: Add Dockerfiles**

```dockerfile
# Dockerfile.realtime
FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/realtime/package.json apps/realtime/package.json
COPY packages packages
COPY data data
RUN pnpm install --frozen-lockfile
COPY apps/realtime apps/realtime
CMD ["pnpm", "--filter", "@wordychainid/realtime", "start"]
```

```dockerfile
# Dockerfile.web
FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages packages
RUN pnpm install --frozen-lockfile
COPY apps/web apps/web
RUN pnpm --filter @wordychainid/web build
CMD ["pnpm", "--filter", "@wordychainid/web", "preview"]
```

- [ ] **Step 3: Add Compose**

```yaml
# docker-compose.yml
services:
  realtime:
    build:
      context: .
      dockerfile: Dockerfile.realtime
    environment:
      PORT: 3001
      DICTIONARY_DIR: /app/data/dictionary
    ports:
      - "3001:3001"

  web:
    build:
      context: .
      dockerfile: Dockerfile.web
    environment:
      VITE_REALTIME_URL: ws://localhost:3001
    ports:
      - "5173:4173"
    depends_on:
      - realtime
```

- [ ] **Step 4: Verify containers**

Run: `docker compose build`

Expected: both images build successfully.

Run: `docker compose up`

Expected: realtime listens on port 3001 and web preview listens on port 5173.

- [ ] **Step 5: Commit**

```bash
git add .env.example Dockerfile.web Dockerfile.realtime docker-compose.yml
git commit -m "chore: add container runtime"
```

## Task 8: Agent Instructions

**Files:**
- Create: `AGENTS.md`

- [ ] **Step 1: Create `AGENTS.md`**

```md
# WordyChainID Agent Instructions

This project is a desktop-only multiplayer Indonesian word-chain game.

## Core Rules

- Keep the realtime server authoritative.
- Do not validate live gameplay words with AI.
- Keep gameplay state transitions in `packages/game-core`.
- Keep dictionary loading and normalization in `packages/dictionary`.
- Keep client/server protocol schemas in `packages/shared`.
- Do not add accounts, rewards, economy, public matchmaking, spectators, free chat, mobile gameplay, Redis, or PostgreSQL unless the user explicitly approves the scope change.

## Gameplay Invariants

- Rooms support 2 to 8 players.
- Host settings are editable only in the lobby.
- A match ends when one player remains.
- Each accepted word becomes the source word for the next required suffix.
- Easy uses suffix lengths 1 to 2.
- Medium uses suffix lengths 1 to 3.
- Hard uses suffix lengths 2 to 5.
- Suffix selection should favor shorter suffixes early and longer suffixes as the match progresses.
- Each turn has 5 round lives.
- Global lives are 2 to 3, default 3.
- Turn timer is 10 to 30 seconds, default 15.

## Quality Bar

- Add or update tests for game rules, dictionary validation, protocol schemas, and room command behavior.
- Run focused tests before committing.
- Keep files small and focused.
- Avoid unrelated refactors.
- Preserve Indonesian-first UI text and English developer documentation.
- Keep dictionary startup metrics visible.
```

- [ ] **Step 2: Commit**

```bash
git add AGENTS.md
git commit -m "docs: add agent instructions"
```

## Task 9: End-To-End Verification

**Files:**
- Create: `apps/web/playwright.config.ts`
- Create: `apps/web/e2e/desktop-flow.spec.ts`
- Modify: `apps/web/package.json`

- [ ] **Step 1: Add Playwright config**

```ts
// apps/web/playwright.config.ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "on-first-retry"
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } }
    },
    {
      name: "blocked-mobile",
      use: { ...devices["Pixel 5"] }
    }
  ]
});
```

- [ ] **Step 2: Add E2E tests**

```ts
// apps/web/e2e/desktop-flow.spec.ts
import { expect, test } from "@playwright/test";

test("desktop home shows room actions", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /buat room/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /gabung/i })).toBeVisible();
});

test("mobile viewport is blocked", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile-only assertion");
  await page.goto("/");
  await expect(page.getByText(/hanya tersedia untuk desktop/i)).toBeVisible();
});
```

- [ ] **Step 3: Run full verification**

Run: `pnpm test`

Expected: all unit and integration tests pass.

Run: `pnpm -r build`

Expected: all packages type-check/build successfully.

Run: `pnpm --filter @wordychainid/web test:e2e`

Expected: desktop and blocked-mobile Playwright tests pass.

- [ ] **Step 4: Commit**

```bash
git add apps/web/playwright.config.ts apps/web/e2e apps/web/package.json
git commit -m "test: add end-to-end coverage"
```

## Task 10: Final Manual Verification

**Files:**
- No new files.

- [ ] **Step 1: Start local services**

Run: `pnpm dev`

Expected:

- SvelteKit dev server starts.
- Realtime server starts.
- Dictionary startup logs include accepted count, blocked count, and estimated bytes.

- [ ] **Step 2: Verify two-browser match**

Open two desktop browser windows at the web URL.

Expected:

- Player 1 creates a room.
- Player 2 joins with a different nickname.
- Host starts match.
- Required suffix is shown.
- A valid word advances the turn.
- An invalid word consumes one round life.
- Repeated word is rejected.
- Timer expiry loses one global life.
- Eliminated player is marked eliminated.
- Last player standing screen appears.

- [ ] **Step 3: Verify mobile block**

Open browser dev tools and set viewport to 390x844.

Expected: UI shows `Game ini hanya tersedia untuk desktop atau laptop dengan layar minimal 1024x768.`

- [ ] **Step 4: Commit verification notes if docs changed**

If manual verification reveals a user-facing behavior that differs from the spec, update `docs/superpowers/specs/2026-05-26-wordychainid-design.md` in the same change and commit it with the implementation fix.
