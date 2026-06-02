# WordyChainID Agent Instructions

This project is a desktop-only multiplayer Indonesian word-chain game.

## Current Planning Memory

- The MVP gameplay and infrastructure plan is documented in `docs/superpowers/specs/2026-05-26-wordychainid-design.md` and `docs/superpowers/plans/2026-05-26-wordychainid-mvp.md`.
- A later UI/sound redesign has been approved but is not part of the original MVP baseline. Read `docs/superpowers/specs/2026-05-27-wordychainid-ui-gamification-design.md` and `docs/superpowers/plans/2026-05-27-wordychainid-ui-gamification-implementation.md` before modifying the web client presentation.
- The original UI brainstorm source is `.superpowers/brainstorm/178794-1779844418`. Its saved event selected `Broadcast Pressure`, and its mockups should be treated as the concrete visual hierarchy reference for the match screen.
- The approved UI direction is `Neutral Shell + Danger Match`: calm shared shell across home/lobby/result, and a high-pressure `Broadcast Pressure` / `Arena Danger` match screen.
- The approved sound direction is `Minimal Feedback Pack`: short presentation-only cues for key room and match events, with browser-local mute preference. Sound belongs entirely in `apps/web`.
- UI gamification must remain presentation-driven. Do not add XP, coins, unlocks, fake rankings, combo systems, progression, or backend game mechanics unless explicitly requested.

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

- Add or update tests for game rules, dictionary validation, protocol schemas, room command behavior, and desktop-only UI constraints when those areas change.
- Run focused tests before committing.
- Keep files small and focused.
- Avoid unrelated refactors.
- Preserve Indonesian-first UI text and English developer documentation.
- Keep dictionary startup metrics visible.

## UI Redesign Guardrails

- Keep gameplay rules and realtime authority unchanged when redesigning the interface.
- Derive danger tiers, timer urgency, round pressure, and sound cues from existing `RoomSnapshot` state.
- Prefer focused Svelte presentation components under `apps/web/src/lib/components`.
- Keep reusable UI helpers pure and covered by Vitest where practical.
- Preserve desktop-only behavior and Playwright coverage for home, mobile block, and real two-player match flow.
