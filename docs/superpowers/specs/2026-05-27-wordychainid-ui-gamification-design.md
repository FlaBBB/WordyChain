# WordyChainID UI Gamification Design

Date: 2026-05-27

## Summary

This design updates the MVP web client from a functional panel-based interface to a more intentional desktop party-competition presentation. The chosen direction is `Neutral Shell + Danger Match`: the full product shares one visual system, while only the live match screen escalates into a high-pressure survival presentation.

The redesign does not add new gameplay systems. Gamification comes from layout hierarchy, visual tension, motion, status presentation, and event feedback. The server remains authoritative, the current MVP rules stay intact, and the redesign stays inside the existing product scope.

## Approved Design Direction

The match experience should follow `Broadcast Pressure` with `Arena Danger` tone.

That means:

- The active turn is the visual center of the screen.
- Required prefix, timer, and active player are dominant.
- Other gameplay information becomes supporting context instead of competing for attention.
- The product theme is shared across home, lobby, match, and result, but only the match screen becomes visually threatening.

The overall emotional pacing is:

- Home: anticipation
- Lobby: readiness
- Playing: danger
- Result: release

## Goals

- Make the game feel more competitive and alive without adding out-of-scope mechanics.
- Increase the clarity of turn pressure during live play.
- Make player survival state readable at a glance.
- Keep the full UI visually coherent across all screens.
- Preserve Indonesian-first UI copy.
- Preserve desktop-only behavior and current MVP room flow.

## Non-Goals

- No accounts, progression, currencies, rewards, cosmetics, or economy systems
- No public matchmaking or spectator experiences
- No free chat
- No mobile gameplay support
- No gameplay rule changes in `packages/game-core`
- No AI involvement in live word validation
- No invented UI mechanics that imply unsupported backend features

## Visual System

The shared shell should move away from plain web-app styling and toward a restrained desktop game-broadcast identity. The base palette uses deep slate and steel-blue neutrals, off-white surfaces, and controlled red-orange accents. Home, lobby, and result use this system in a calmer way. The playing screen tightens contrast and uses danger accents more aggressively.

Typography uses two roles:

- A condensed display face for room code, timer, required prefix, winner, and status headlines
- A clean sans-serif for body text, labels, controls, and feed content

UI shapes should become more intentional than the current generic rounded cards:

- Slightly larger radii
- Stronger border treatment
- Inset or segmented panel shells
- Status chips and markers that resemble live game indicators

Motion should be sparse and state-driven:

- Home and lobby: light entrance stagger and hover feedback
- Match: timer pulse under low time, active-player glow, accepted-word snap, life-loss flash, elimination fade
- Result: restrained winner reveal

Animation must never distract from readable gameplay state.

## Screen Structure

### Home

Home should feel like entry into a private multiplayer game room system, not a generic form page.

Required structure:

- Large title and compact subtitle
- Dominant create-room area
- Secondary join-room panel
- Strong room-code input treatment
- Subtle visual framing such as grid lines, panel segmentation, or broadcast-stage motifs

The screen should stay focused on the core MVP actions:

- Enter nickname
- Create room
- Join by room code

No extra fake progression or unrelated marketing content should be added.

### Lobby

Lobby should communicate pre-match readiness, not active danger.

Required structure:

- One zone for host settings
- One zone for player roster
- High-visibility room code
- Clear occupancy signal such as `4/8 pemain`

Player cards in the lobby should begin to resemble the match survival board, but in a calmer style. Host settings should look like game controls rather than raw forms.

### Playing

Playing becomes the spectacle screen. The center of gravity is the turn-stage.

Required turn-stage content:

- Active player callout
- Required prefix
- Previous word
- Timer
- Round-attempt pressure
- Word input

Supporting areas:

- Compressed player survival board
- System event feed
- Used-word/history area in compact form

The screen should answer one question above all others:

Who is under pressure right now, and what do they need to answer?

### Result

Result should resolve the match cleanly.

Required structure:

- Winner spotlight first
- Final standing board second
- Match recap or event summary if useful
- Exit action

In MVP scope, this remains simple and does not add rematch systems unless those are requested separately later.

## Gamification Layer

Gamification should be presentation-driven rather than system-driven.

Primary devices:

- Turn spotlight
- Survival-state readability
- Sharp event feedback
- Strong emotional pacing between calm screens and danger screen

Explicitly out of scope:

- XP bars
- Coins
- Unlocks
- Long-term progression
- Combo systems
- Streak mechanics
- Fake rankings unsupported by room state

### Player Status Presentation

Each player should have a compact live status card that can render:

- Nickname
- Host marker where relevant
- Remaining global lives
- Danger tier derived from current lives and state

Recommended tiers:

- `aman`
- `rawan`
- `kritis`

These are purely presentational and derived from existing room data. They do not introduce new game rules.

### Turn Pressure Presentation

The turn-stage acts as a pressure machine:

- Required prefix becomes the largest object on screen
- Timer becomes more visually intense as it approaches zero
- Round attempts should read as mounting mistakes rather than a neutral fraction
- Accepted answers should trigger immediate positive confirmation
- Invalid answers, timer expiry, and life loss should trigger brief, strong negative feedback

### Event Feed

The system feed should be presented as a commentator lane rather than a plain log dump.

The underlying source remains server-generated messages already in room state. The redesign changes their visual treatment and copy framing so events feel dramatic and easier to scan.

Important event types:

- Accepted word
- Duplicate word
- Prefix mismatch
- Dictionary rejection
- Life lost
- Player eliminated
- Winner declared

## Technical UI Architecture

The redesign should stay in `apps/web` and continue consuming room state from `roomStore`. It should not require gameplay logic changes unless the current frontend payload is missing a field needed for presentation. If a missing field is discovered, any schema or protocol change must stay minimal and remain centered in `packages/shared`.

The current route files should be decomposed into focused Svelte components instead of keeping all layout and phase rendering inline.

Recommended component structure:

- `HomeHero`
- `RoomEntryPanel`
- `LobbySettingsPanel`
- `LobbyPlayerRoster`
- `MatchTurnStage`
- `MatchPlayerBoard`
- `MatchEventFeed`
- `ResultSummary`

Supporting shared UI elements may include:

- `PanelShell`
- `StatusChip`
- `LifeIndicator`
- `PlayerCard`
- `DangerMeter` or equivalent timer styling wrapper

The visual system should be implemented through shared tokens and reusable style primitives:

- CSS custom properties for palette, spacing, shadows, and radii
- Shared typography assignments
- Shared button and input treatments
- Shared panel shells
- Shared status treatments

Then phase-specific modifiers should be layered on top so the playing screen can escalate without becoming a separate design language.

## Data Mapping

The redesign should derive pressure and survival presentation from existing frontend room state wherever possible.

Primary inputs already present in the current room model:

- `phase`
- `players`
- `currentTurn`
- `currentTurn.requiredSuffix`
- `currentTurn.previousWord`
- `currentTurn.endsAt`
- `currentTurn.roundLivesRemaining`
- `messages`
- `usedWords`
- `winnerId`
- `settings`

Derived UI states should include:

- Active player
- Self turn vs waiting state
- Time remaining bands such as normal, warning, critical
- Player danger tier from remaining global lives
- Whether a player is eliminated or still active

These derived states belong in the web client and should not leak gameplay policy into presentation.

## Motion Rules

Motion must be meaningful and bounded.

Allowed patterns:

- Screen entrance stagger on first render
- Hover or focus response on interactive controls
- Timer pulse under critical time threshold
- Active-player glow ring or border emphasis
- Short accepted-word confirmation animation
- Short life-loss flash
- Elimination fade or de-emphasis

Avoid:

- Constant decorative loops
- Large layout shifts during gameplay
- Effects that reduce input readability
- Motion that implies unsupported mechanics such as combo charging

## Copy Direction

UI copy remains Indonesian-first. The tone should feel like a party competition commentator, but still be readable and concise.

Examples of direction:

- Better: direct, energetic, match-focused
- Worse: verbose UI text, overly jokey text, or inconsistent English gameplay labels

Developer-facing documentation, comments, and specs remain in English.

## Implementation Boundaries

- Do not change room authority or timer ownership
- Do not move gameplay state transitions out of `packages/game-core`
- Do not move dictionary concerns out of `packages/dictionary`
- Do not introduce accounts, rewards, public matchmaking, spectators, free chat, mobile gameplay, Redis, or PostgreSQL
- Do not validate live gameplay words with AI

## Testing Impact

Existing desktop-only behavior tests must remain intact.

UI test updates should focus on structural outcomes, not brittle style assertions.

Recommended test coverage:

- Home renders primary create/join structure
- Lobby shows visible room code, occupancy, and roster/settings split
- Playing renders a dominant turn-stage with required prefix, timer, and input
- Result renders winner summary and exit path
- Desktop-only constraints still block unsupported viewports

If new components contain presentational logic such as danger-tier derivation, that logic should be covered by focused component or utility tests where practical.

## Rollout Notes

This redesign is appropriate as a frontend-only implementation pass. Work should proceed in focused UI steps rather than one large rewrite:

1. Establish shared tokens and shell
2. Refactor route screens into components
3. Redesign home and lobby in calm shell mode
4. Redesign playing screen with danger escalation
5. Redesign result screen
6. Update focused UI tests

This preserves momentum and reduces risk of mixing visual redesign with gameplay changes.
