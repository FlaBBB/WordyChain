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

- Add or update tests for game rules, dictionary validation, protocol schemas, room command behavior, and desktop-only UI constraints when those areas change.
- Run focused tests before committing.
- Keep files small and focused.
- Avoid unrelated refactors.
- Preserve Indonesian-first UI text and English developer documentation.
- Keep dictionary startup metrics visible.
