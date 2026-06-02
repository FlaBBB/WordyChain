# WordyChainID UI Gamification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the web client UI around the approved `Neutral Shell + Danger Match` design, then add the `Minimal Feedback Pack` sound layer without changing gameplay rules or room authority.

**Architecture:** Keep all gameplay state and protocol usage exactly where they are today. Refactor the Svelte UI into smaller presentation components, derive all danger/timer/audio states from existing `roomStore` snapshots, and use Playwright plus focused Vitest utility tests to lock the new structure down.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, CSS custom properties, Vitest, Playwright, shared room state from `@wordychainid/shared`

---

## File Structure

### Existing files to modify

- `apps/web/src/routes/+layout.svelte`
  - Keep the desktop-only gate, add the persistent app shell, global visual tokens, and the sound toggle mount point.
- `apps/web/src/routes/+page.svelte`
  - Replace inline home layout with focused home components and stable test ids.
- `apps/web/src/routes/room/[code]/+page.svelte`
  - Reduce the route to phase orchestration and derived state wiring.
- `apps/web/e2e/desktop-flow.spec.ts`
  - Update current selectors for the redesigned flow and cover the new match landmarks.
- `apps/web/tests/viewport.test.ts`
  - Keep the viewport coverage unchanged unless helper exports move.

### New frontend utilities

- `apps/web/src/lib/ui/presentation.ts`
  - Pure helpers for player danger tier, timer urgency, round-attempt pressure, and event emphasis.
- `apps/web/src/lib/audio/soundPreferences.ts`
  - Browser-safe mute preference read/write helpers.
- `apps/web/src/lib/audio/soundEvents.ts`
  - Event-to-sound cue mapping derived from room transitions and messages.

### New tests

- `apps/web/tests/presentation.test.ts`
  - Unit tests for danger tiers, timer urgency, and round-attempt presentation helpers.
- `apps/web/tests/soundEvents.test.ts`
  - Unit tests for mute preference logic and room-event-to-sound cue mapping.

### New UI components

- `apps/web/src/lib/components/ui/AppShell.svelte`
- `apps/web/src/lib/components/ui/PanelShell.svelte`
- `apps/web/src/lib/components/ui/StatusChip.svelte`
- `apps/web/src/lib/components/ui/LifeIndicator.svelte`
- `apps/web/src/lib/components/ui/SoundToggle.svelte`
- `apps/web/src/lib/components/home/HomeHero.svelte`
- `apps/web/src/lib/components/home/RoomEntryPanel.svelte`
- `apps/web/src/lib/components/lobby/LobbySettingsPanel.svelte`
- `apps/web/src/lib/components/lobby/LobbyPlayerRoster.svelte`
- `apps/web/src/lib/components/match/MatchTurnStage.svelte`
- `apps/web/src/lib/components/match/MatchPlayerBoard.svelte`
- `apps/web/src/lib/components/match/MatchEventFeed.svelte`
- `apps/web/src/lib/components/result/ResultSummary.svelte`

These names match the approved spec and keep responsibilities narrow.

---

### Task 1: Add presentation helpers and lock their behavior with tests

**Files:**
- Create: `apps/web/src/lib/ui/presentation.ts`
- Test: `apps/web/tests/presentation.test.ts`

- [ ] **Step 1: Write the failing presentation helper tests**

```ts
import { describe, expect, it } from "vitest";
import {
  getPlayerDangerTier,
  getTimerUrgency,
  getRoundPressureLabel
} from "../src/lib/ui/presentation";

describe("getPlayerDangerTier", () => {
  it("marks three lives as aman", () => {
    expect(getPlayerDangerTier({ globalLives: 3, status: "active" })).toBe("aman");
  });

  it("marks two lives as rawan", () => {
    expect(getPlayerDangerTier({ globalLives: 2, status: "active" })).toBe("rawan");
  });

  it("marks one life as kritis", () => {
    expect(getPlayerDangerTier({ globalLives: 1, status: "active" })).toBe("kritis");
  });
});

describe("getTimerUrgency", () => {
  it("returns calm above eight seconds", () => {
    expect(getTimerUrgency(12)).toBe("calm");
  });

  it("returns warning between four and eight seconds", () => {
    expect(getTimerUrgency(6)).toBe("warning");
  });

  it("returns critical at three seconds and below", () => {
    expect(getTimerUrgency(3)).toBe("critical");
  });
});

describe("getRoundPressureLabel", () => {
  it("translates remaining attempts into readable pressure copy", () => {
    expect(getRoundPressureLabel(5)).toBe("aman");
    expect(getRoundPressureLabel(3)).toBe("tekanan naik");
    expect(getRoundPressureLabel(1)).toBe("hampir gugur");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @wordychainid/web test -- --run apps/web/tests/presentation.test.ts`

Expected: FAIL with module-not-found or missing export errors for `presentation.ts`

- [ ] **Step 3: Write the minimal implementation**

```ts
type DangerInput = {
  globalLives: number;
  status: string;
};

export function getPlayerDangerTier({ globalLives, status }: DangerInput): "aman" | "rawan" | "kritis" {
  if (status === "eliminated" || globalLives <= 1) return "kritis";
  if (globalLives === 2) return "rawan";
  return "aman";
}

export function getTimerUrgency(secondsRemaining: number): "calm" | "warning" | "critical" {
  if (secondsRemaining <= 3) return "critical";
  if (secondsRemaining <= 8) return "warning";
  return "calm";
}

export function getRoundPressureLabel(roundLivesRemaining: number): string {
  if (roundLivesRemaining <= 1) return "hampir gugur";
  if (roundLivesRemaining <= 3) return "tekanan naik";
  return "aman";
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @wordychainid/web test -- --run apps/web/tests/presentation.test.ts`

Expected: PASS with 3 passing test blocks

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/ui/presentation.ts apps/web/tests/presentation.test.ts
git commit -m "test: add presentation helper coverage"
```

---

### Task 2: Build the shared shell, visual tokens, and sound toggle scaffold

**Files:**
- Create: `apps/web/src/lib/components/ui/AppShell.svelte`
- Create: `apps/web/src/lib/components/ui/PanelShell.svelte`
- Create: `apps/web/src/lib/components/ui/StatusChip.svelte`
- Create: `apps/web/src/lib/components/ui/LifeIndicator.svelte`
- Create: `apps/web/src/lib/components/ui/SoundToggle.svelte`
- Create: `apps/web/src/lib/audio/soundPreferences.ts`
- Modify: `apps/web/src/routes/+layout.svelte`
- Test: `apps/web/tests/viewport.test.ts`

- [ ] **Step 1: Write the failing sound preference tests**

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadMutedPreference, saveMutedPreference } from "../src/lib/audio/soundPreferences";

describe("soundPreferences", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("defaults to false when no preference exists", () => {
    expect(loadMutedPreference()).toBe(false);
  });

  it("persists muted preference in local storage", () => {
    saveMutedPreference(true);
    expect(loadMutedPreference()).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @wordychainid/web test -- --run apps/web/tests/soundEvents.test.ts`

Expected: FAIL because `soundPreferences.ts` and the test file do not exist yet

- [ ] **Step 3: Add the browser-safe sound preference helper**

```ts
const STORAGE_KEY = "wordychainid:muted";

export function loadMutedPreference(): boolean {
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) === "true";
}

export function saveMutedPreference(value: boolean): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, String(value));
}
```

- [ ] **Step 4: Replace the layout with the shared shell and sound toggle mount point**

```svelte
<script lang="ts">
  import AppShell from "$lib/components/ui/AppShell.svelte";
  import SoundToggle from "$lib/components/ui/SoundToggle.svelte";
  // keep viewport logic from the current file
</script>

{#if isSupported}
  <AppShell>
    <svelte:fragment slot="toolbar">
      <SoundToggle />
    </svelte:fragment>
    <slot />
  </AppShell>
{:else}
  <div class="viewport-blocker">
    <p>Game ini hanya tersedia untuk desktop atau laptop dengan layar minimal 1024x768.</p>
  </div>
{/if}
```

- [ ] **Step 5: Define the shared token layer in `+layout.svelte` global styles**

```css
:global(:root) {
  --wc-bg: #0f172a;
  --wc-surface: #f8fafc;
  --wc-surface-strong: #e2e8f0;
  --wc-ink: #e5eefc;
  --wc-ink-dark: #0f172a;
  --wc-accent: #f97316;
  --wc-danger: #ef4444;
  --wc-warning: #f59e0b;
  --wc-radius-panel: 22px;
  --wc-shadow-panel: 0 18px 48px rgba(15, 23, 42, 0.28);
}

:global(body) {
  margin: 0;
  min-width: 1024px;
  min-height: 100vh;
  background:
    radial-gradient(circle at top, rgba(59, 130, 246, 0.2), transparent 28%),
    linear-gradient(180deg, #020617, #111827 28%, #0f172a 100%);
  color: var(--wc-ink);
}
```

- [ ] **Step 6: Run the focused tests and lint**

Run:
- `pnpm --filter @wordychainid/web test -- --run apps/web/tests/viewport.test.ts apps/web/tests/soundEvents.test.ts`
- `pnpm --filter @wordychainid/web lint`

Expected: PASS for both tests and `svelte-check` completes without new errors

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/routes/+layout.svelte apps/web/src/lib/components/ui apps/web/src/lib/audio/soundPreferences.ts apps/web/tests/viewport.test.ts apps/web/tests/soundEvents.test.ts
git commit -m "feat: add shared app shell and sound toggle scaffold"
```

---

### Task 3: Refactor the home screen into the calm shell design

**Files:**
- Create: `apps/web/src/lib/components/home/HomeHero.svelte`
- Create: `apps/web/src/lib/components/home/RoomEntryPanel.svelte`
- Modify: `apps/web/src/routes/+page.svelte`
- Test: `apps/web/e2e/desktop-flow.spec.ts`

- [ ] **Step 1: Write the failing home screen e2e assertions**

Update the first Playwright test so it expects stable landmarks instead of the current generic buttons:

```ts
test("desktop home shows room actions", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop-only assertion");
  await page.goto("/");
  await expect(page.getByTestId("home-hero")).toBeVisible();
  await expect(page.getByTestId("create-room-panel")).toBeVisible();
  await expect(page.getByTestId("join-room-panel")).toBeVisible();
  await expect(page.getByLabel("Kode room")).toBeVisible();
});
```

- [ ] **Step 2: Run the e2e test to verify it fails**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "desktop home shows room actions"`

Expected: FAIL because the `data-testid` landmarks do not exist yet

- [ ] **Step 3: Replace inline home markup with focused components**

Refactor `+page.svelte` to keep the existing behavior and move markup into components:

```svelte
<script lang="ts">
  import HomeHero from "$lib/components/home/HomeHero.svelte";
  import RoomEntryPanel from "$lib/components/home/RoomEntryPanel.svelte";
  // keep existing roomStore and navigation behavior
</script>

<div class="home-screen">
  <HomeHero data-testid="home-hero" />
  <div class="home-grid">
    <RoomEntryPanel
      mode="create"
      title="Buat Room"
      testId="create-room-panel"
      {nickname}
      on:submit={handleCreate}
    />
    <RoomEntryPanel
      mode="join"
      title="Gabung Room"
      testId="join-room-panel"
      {nickname}
      bind:roomCode
      on:submit={handleJoin}
    />
  </div>
</div>
```

- [ ] **Step 4: Add the stronger home styling and room-code emphasis**

Use the new components to render:

```svelte
<section class="hero">
  <p class="eyebrow">PRIVATE ROOM WORD BATTLE</p>
  <h1>WordyChainID</h1>
  <p>Masuk ke room privat dan bertahan paling lama di duel sambung kata.</p>
</section>
```

and ensure the join panel gives the room code its own labeled block with uppercase formatting.

- [ ] **Step 5: Re-run the home e2e test**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "desktop home shows room actions"`

Expected: PASS with the new `home-hero`, `create-room-panel`, and `join-room-panel` selectors

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/+page.svelte apps/web/src/lib/components/home apps/web/e2e/desktop-flow.spec.ts
git commit -m "feat: redesign home screen shell"
```

---

### Task 4: Refactor the lobby into roster/settings panels with visible room identity

**Files:**
- Create: `apps/web/src/lib/components/lobby/LobbySettingsPanel.svelte`
- Create: `apps/web/src/lib/components/lobby/LobbyPlayerRoster.svelte`
- Modify: `apps/web/src/routes/room/[code]/+page.svelte`
- Test: `apps/web/e2e/desktop-flow.spec.ts`

- [ ] **Step 1: Add failing lobby assertions to the match flow test**

Before starting the match, assert the new lobby landmarks exist:

```ts
await expect(page.getByTestId("lobby-room-code")).toContainText(roomCode);
await expect(page.getByTestId("lobby-settings-panel")).toBeVisible();
await expect(page.getByTestId("lobby-player-roster")).toBeVisible();
await expect(page.getByText("2/8 pemain")).toBeVisible();
```

- [ ] **Step 2: Run the lobby portion of the e2e flow to verify it fails**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "two desktop players can start a match"`

Expected: FAIL on missing `data-testid` lobby selectors

- [ ] **Step 3: Split the lobby branch into `LobbySettingsPanel` and `LobbyPlayerRoster`**

Refactor the lobby branch of `[code]/+page.svelte` to:

```svelte
{#if currentRoom?.phase === "lobby"}
  <section class="room-shell lobby-shell">
    <LobbySettingsPanel
      data-testid="lobby-settings-panel"
      {settings}
      {isHost}
      playerCount={currentRoom.players.length}
      on:updateSetting={handleSettingEvent}
      on:start={handleStart}
    />
    <LobbyPlayerRoster
      data-testid="lobby-player-roster"
      roomCode={roomCode}
      players={currentRoom.players}
      maxPlayers={settings?.maxPlayers ?? 8}
      {isHost}
      on:kick={handleKick}
    />
  </section>
{/if}
```

- [ ] **Step 4: Render the room code and occupancy as explicit landmarks**

Inside `LobbyPlayerRoster.svelte`, include:

```svelte
<div class="room-meta">
  <div data-testid="lobby-room-code" class="room-code">{roomCode}</div>
  <div class="occupancy">{players.length}/{maxPlayers} pemain</div>
</div>
```

- [ ] **Step 5: Re-run the e2e flow through the lobby start**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "two desktop players can start a match"`

Expected: PASS through the lobby assertions and continue to the match phase

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/room/[code]/+page.svelte apps/web/src/lib/components/lobby apps/web/e2e/desktop-flow.spec.ts
git commit -m "feat: redesign lobby panels"
```

---

### Task 5: Rebuild the playing screen around the danger turn-stage

**Files:**
- Create: `apps/web/src/lib/components/match/MatchTurnStage.svelte`
- Create: `apps/web/src/lib/components/match/MatchPlayerBoard.svelte`
- Create: `apps/web/src/lib/components/match/MatchEventFeed.svelte`
- Modify: `apps/web/src/routes/room/[code]/+page.svelte`
- Modify: `apps/web/e2e/desktop-flow.spec.ts`
- Test: `apps/web/tests/presentation.test.ts`

- [ ] **Step 1: Tighten the failing match selectors in Playwright**

Replace fragile selectors like `.status-grid strong` with explicit test ids:

```ts
await expect(page.getByTestId("match-turn-stage")).toBeVisible();
await expect(page.getByTestId("required-prefix")).toHaveText(/u|g|ang/i);
await expect(page.getByTestId("match-player-board")).toBeVisible();
await expect(page.getByTestId("match-event-feed")).toBeVisible();
```

For suffix lookup:

```ts
const suffix = ((await guestPage.getByTestId("required-prefix").textContent()) ?? "").trim().toLowerCase();
```

- [ ] **Step 2: Run the match flow to verify it fails**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "two desktop players can start a match"`

Expected: FAIL on missing `match-turn-stage` and `required-prefix` selectors

- [ ] **Step 3: Introduce `MatchTurnStage.svelte` with derived urgency classes**

Build the core match surface around the helpers from `presentation.ts`:

```svelte
<script lang="ts">
  import { getRoundPressureLabel, getTimerUrgency } from "$lib/ui/presentation";
  export let requiredPrefix: string;
  export let previousWord: string;
  export let secondsRemaining: number;
  export let roundLivesRemaining: number;
  export let isMyTurn: boolean;
</script>

<section data-testid="match-turn-stage" class:warning={getTimerUrgency(secondsRemaining) === "warning"} class:critical={getTimerUrgency(secondsRemaining) === "critical"}>
  <div class="turn-header">
    <p>Giliran sekarang</p>
    <strong>{activePlayerName}</strong>
  </div>
  <div data-testid="required-prefix" class="required-prefix">{requiredPrefix}</div>
  <p class="previous-word">dari kata: {previousWord}</p>
  <div class="timer">{secondsRemaining}</div>
  <div class="round-pressure">{getRoundPressureLabel(roundLivesRemaining)}</div>
  <slot name="input" />
</section>
```

- [ ] **Step 4: Move supporting match state into board and feed components**

Create a player board that consumes `players`, `selfPlayer`, and `turnPlayer`, and an event feed that consumes `messages` plus used-word history. Keep used words compact or merged into the feed block so the turn-stage stays dominant.

- [ ] **Step 5: Re-run the full match flow**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "two desktop players can start a match"`

Expected: PASS with the new landmarks while preserving valid-word, invalid-word, timer-loss, and finished-game assertions

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/room/[code]/+page.svelte apps/web/src/lib/components/match apps/web/e2e/desktop-flow.spec.ts apps/web/src/lib/ui/presentation.ts apps/web/tests/presentation.test.ts
git commit -m "feat: redesign live match tension layout"
```

---

### Task 6: Redesign the result state and keep the exit flow simple

**Files:**
- Create: `apps/web/src/lib/components/result/ResultSummary.svelte`
- Modify: `apps/web/src/routes/room/[code]/+page.svelte`
- Modify: `apps/web/e2e/desktop-flow.spec.ts`

- [ ] **Step 1: Add failing result-state assertions**

Extend the existing end-of-match assertions:

```ts
await expect(page.getByTestId("result-summary")).toBeVisible({ timeout: 40_000 });
await expect(page.getByTestId("winner-name")).toContainText(/guest/i, { timeout: 40_000 });
await expect(page.getByRole("button", { name: /kembali/i })).toBeVisible();
```

- [ ] **Step 2: Run the e2e flow to verify it fails**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "two desktop players can start a match"`

Expected: FAIL because the result component does not exist yet

- [ ] **Step 3: Replace the inline finished-state panel with `ResultSummary.svelte`**

```svelte
<ResultSummary
  data-testid="result-summary"
  winnerName={winner?.nickname ?? "Belum tersedia"}
  players={currentRoom.players}
  on:exit={handleReturnToHome}
/>
```

Inside the component, expose:

```svelte
<h2>Permainan Selesai</h2>
<p>Pemenang</p>
<strong data-testid="winner-name">{winnerName}</strong>
```

- [ ] **Step 4: Re-run the result assertions**

Run: `pnpm --filter @wordychainid/web test:e2e -- --grep "two desktop players can start a match"`

Expected: PASS through the finished-state assertions

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/room/[code]/+page.svelte apps/web/src/lib/components/result apps/web/e2e/desktop-flow.spec.ts
git commit -m "feat: redesign result summary"
```

---

### Task 7: Add the Minimal Feedback Pack sound system

**Files:**
- Create: `apps/web/src/lib/audio/soundEvents.ts`
- Modify: `apps/web/src/lib/state/roomStore.ts`
- Modify: `apps/web/src/lib/components/ui/SoundToggle.svelte`
- Modify: `apps/web/src/routes/+layout.svelte`
- Test: `apps/web/tests/soundEvents.test.ts`

- [ ] **Step 1: Write the failing sound cue mapping tests**

```ts
import { describe, expect, it } from "vitest";
import { getSoundCuesForTransition } from "../src/lib/audio/soundEvents";

it("plays match-start when phase moves from lobby to playing", () => {
  expect(
    getSoundCuesForTransition(
      { phase: "lobby", messages: [] } as never,
      { phase: "playing", messages: [] } as never
    )
  ).toContain("match-start");
});

it("plays invalid-word when a new rejection message appears", () => {
  expect(
    getSoundCuesForTransition(
      { phase: "playing", messages: [] } as never,
      { phase: "playing", messages: [{ kind: "invalid", text: "biru ditolak" }] } as never
    )
  ).toContain("invalid-word");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @wordychainid/web test -- --run apps/web/tests/soundEvents.test.ts`

Expected: FAIL because `getSoundCuesForTransition` does not exist yet

- [ ] **Step 3: Implement the cue mapping as pure logic first**

```ts
import type { RoomSnapshot } from "@wordychainid/shared";

export type SoundCue =
  | "room-join"
  | "room-leave"
  | "match-start"
  | "valid-word"
  | "invalid-word"
  | "low-timer"
  | "life-lost"
  | "player-eliminated"
  | "winner";

export function getSoundCuesForTransition(previousRoom: RoomSnapshot | null, nextRoom: RoomSnapshot | null): SoundCue[] {
  const cues: SoundCue[] = [];

  if (previousRoom?.phase === "lobby" && nextRoom?.phase === "playing") cues.push("match-start");
  const latestMessage = nextRoom?.messages.at(-1);
  if (latestMessage?.kind === "accepted") cues.push("valid-word");
  if (latestMessage?.kind === "invalid") cues.push("invalid-word");
  if (latestMessage?.kind === "life") cues.push("life-lost");
  if (latestMessage?.kind === "elimination") cues.push("player-eliminated");
  if (nextRoom?.winnerId && nextRoom.winnerId !== previousRoom?.winnerId) cues.push("winner");

  return cues;
}
```

- [ ] **Step 4: Extend `roomStore.ts` to expose sound cue events without affecting authority**

Add a derived or writable store that emits cue ids on room snapshot transitions:

```ts
const soundCues = writable<SoundCue[]>([]);
let previousRoomSnapshot: RoomSnapshot | null = null;

function handleEvent(event: ServerEvent): void {
  if (event.type === "room.snapshot") {
    const nextRoom = event.room;
    soundCues.set(getSoundCuesForTransition(previousRoomSnapshot, nextRoom));
    previousRoomSnapshot = nextRoom;
    room.set(nextRoom);
    commandError.set(null);
    return;
  }
}
```

- [ ] **Step 5: Wire `SoundToggle.svelte` and layout playback**

In `+layout.svelte`, subscribe to the mute preference and `roomStore.soundCues`, then play short HTMLAudioElement cues only when not muted and only after user interaction. Keep the playback logic best-effort and guard it behind `browser`.

- [ ] **Step 6: Run tests and lint**

Run:
- `pnpm --filter @wordychainid/web test -- --run apps/web/tests/soundEvents.test.ts`
- `pnpm --filter @wordychainid/web lint`

Expected: PASS for sound tests and no `svelte-check` errors

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/lib/audio apps/web/src/lib/state/roomStore.ts apps/web/src/lib/components/ui/SoundToggle.svelte apps/web/src/routes/+layout.svelte apps/web/tests/soundEvents.test.ts
git commit -m "feat: add minimal feedback pack sounds"
```

---

### Task 8: Run full verification and tighten any broken selectors

**Files:**
- Modify: `apps/web/e2e/desktop-flow.spec.ts` if selectors drift during implementation
- Modify: `apps/web/tests/*.test.ts` only if a real mismatch remains after implementation

- [ ] **Step 1: Run the full web test suite**

Run:
- `pnpm --filter @wordychainid/web test`
- `pnpm --filter @wordychainid/web test:e2e`
- `pnpm --filter @wordychainid/web lint`

Expected:
- Vitest passes
- Playwright passes all desktop and mobile-block tests
- `svelte-check` passes

- [ ] **Step 2: Fix only real regressions discovered by verification**

Typical acceptable adjustments:

```ts
await expect(page.getByTestId("match-turn-stage")).toBeVisible();
await expect(page.getByTestId("required-prefix")).toContainText("ANG");
```

Avoid widening the scope into unrelated refactors.

- [ ] **Step 3: Commit the final verification fixes**

```bash
git add apps/web
git commit -m "test: verify redesigned web flow"
```

---

## Self-Review

### Spec coverage

- Shared theme across all screens: covered by Tasks 2 through 6
- Danger-focused match screen: covered by Task 5
- Calm home/lobby/result shell: covered by Tasks 3, 4, and 6
- Minimal Feedback Pack sound layer: covered by Tasks 2 and 7
- Desktop-only preservation: covered by Tasks 2 and 8
- No gameplay-rule changes: maintained by keeping all changes in `apps/web` plus read-only consumption of shared room state

### Placeholder scan

No `TODO`, `TBD`, or “write tests later” placeholders remain. Each task names exact files, commands, and expected outcomes.

### Type consistency

The plan consistently uses:

- `getPlayerDangerTier`
- `getTimerUrgency`
- `getRoundPressureLabel`
- `loadMutedPreference`
- `saveMutedPreference`
- `getSoundCuesForTransition`

These names should be used exactly during implementation to avoid drift across tasks.
