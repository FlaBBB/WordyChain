# WordyChainID Design

Date: 2026-05-26

## Summary

WordyChainID is a desktop-only web multiplayer word-chain game inspired by the Indonesian game "Sambung Kata". Players join private rooms by code/link, use nicknames only, and compete to be the last player standing by submitting valid Indonesian words under timed suffix constraints.

The first version focuses on the core party-game loop. It does not include accounts, economy, rewards, public matchmaking, spectators, free chat, mobile support, or AI-assisted live validation.

## Product Scope

Rooms support 2 to 8 players. The room creator becomes host and can configure match settings before the game starts. Settings lock once the match begins.

Host-configurable settings:

- Mode: easy, medium, hard
- Maximum players: 2 to 8
- Global lives: 2 to 3, default 3
- Turn timer: 10 to 30 seconds, default 15

The game uses Indonesian-first UI text. Development documentation, code comments, and agent instructions use English for maintainability.

Mobile browsers are blocked in v1. The minimum supported viewport is 1024x480. Unsupported devices or small viewports show an Indonesian message explaining that the game requires a desktop or laptop screen.

## Gameplay Rules

A match starts with a server-generated starter word. The server chooses the first active player and randomly selects a required suffix from the starter word. The active player must submit a valid Indonesian word that starts with the required suffix and has not already been used in the match.

After each accepted word, that accepted word becomes the source word for the next required suffix. For example:

```text
p1 submits: biru
server sets next suffix: u
p2 submits: uang
server sets next suffix: ang
p3 submits: angpau
```

Mode suffix ranges:

- Easy: 1 to 2 characters
- Medium: 1 to 3 characters
- Hard: 2 to 5 characters

Each turn, the server chooses one valid suffix length using weighted randomness. Early turns favor shorter suffixes. As the match progresses, longer suffixes become more likely. If the previous word is shorter than a mode's maximum suffix length, only possible suffix lengths are considered.

Lives and attempts:

- Global lives are elimination lives.
- Round lives are turn attempts.
- Each player starts with the configured global lives.
- Each turn starts with 5 round lives.
- Invalid submissions consume 1 round life.
- Timer expiry or 0 round lives causes the active player to lose 1 global life.
- A player with 0 global lives is eliminated.
- The last remaining player wins.

Invalid submissions include words that do not start with the required suffix, repeated words, words missing from the accepted dictionary, blocked words, malformed input, and empty submissions.

## Dictionary And Validation

Live gameplay validation is dictionary-only. AI must not judge or override live turns.

The realtime server loads a normalized accepted-word dictionary into memory at startup as an exact-match set. Startup logs include word count and a dictionary memory estimate so the impact can be measured and adjusted later.

Accepted v1 categories:

- Standard Indonesian words
- Listed affixed forms
- Curated country and place names
- Curated Indonesian slang
- Custom accepted words

Not broadly accepted in v1:

- Arbitrary personal names
- AI-guessed words
- Mid-turn dispute overrides

Dictionary source layout:

```text
data/dictionary/
  accepted/
    standard.txt
    places.txt
    slang.txt
    custom.txt
  blocked.txt
```

Validation order:

1. Normalize submitted word.
2. Check it starts with the current required suffix.
3. Check it has not been used in the match.
4. Check it exists in the accepted dictionary.
5. Check it is not blocked.
6. Accept or reject with a stable reason code.

Rejected words can be shown to players through gameplay messages. Post-game word suggestion may be added later, but rejected words are not accepted mid-turn in v1.

## Multiplayer Flow

Rooms are private and code-based. A player creates a room, becomes host, configures settings, then shares the room code or link. Other players join using nicknames. Nicknames must be unique inside a room.

Lobby flow:

1. Host creates room.
2. Host sets nickname.
3. Host configures settings.
4. Players join by room code/link.
5. Host starts the match once at least 2 players are present.

Match flow:

1. Server generates starter word.
2. Server chooses first player.
3. Server chooses required suffix.
4. Active player submits words until one is accepted, attempts run out, or timer expires.
5. Server updates used words, lives, eliminations, turn order, and messages.
6. Server ends the match when one player remains.

Disconnect behavior:

- Reconnect window is 30 seconds.
- In lobby, disconnected players are removed after the grace period.
- In match, disconnected players can return during the grace period.
- If a player's turn happens while disconnected, the timer still runs.
- Missing a turn costs 1 global life.
- Players who cannot continue after the grace period are eliminated or removed depending on room state.

There are no spectators and no free chat in v1. The room event feed contains only server-generated gameplay messages such as joins, leaves, invalid answers, accepted words, life loss, eliminations, and winner.

## Technical Architecture

The project uses a TypeScript monorepo.

```text
wordychainid/
  apps/
    web/              # SvelteKit desktop web client
    realtime/         # uWebSockets.js authoritative game server

  packages/
    shared/           # event schemas, shared types, constants
    game-core/        # pure game state machine and rule logic
    dictionary/       # dictionary loading, normalization, validation

  data/
    dictionary/       # source word lists

  docs/
    superpowers/
      specs/

  AGENTS.md           # development-only AI agent instructions
  docker-compose.yml
```

The realtime server is authoritative. The browser renders state and sends player intents such as create room, join room, update settings, start match, submit word, reconnect, and leave room. The realtime server owns rooms, timers, turn order, suffix selection, validation, lives, eliminations, and winners.

Package responsibilities:

- `apps/web`: SvelteKit UI, desktop viewport blocking, WebSocket client, lobby and match screens.
- `apps/realtime`: uWebSockets.js server, room lifecycle, client sessions, timers, command handling, broadcasts.
- `packages/shared`: shared TypeScript types, constants, event names, and runtime message schemas.
- `packages/game-core`: pure game state transitions, suffix selection, turn advancement, lives, winner detection.
- `packages/dictionary`: dictionary source loading, normalization, blocked-word handling, lookup API, startup metrics.

Runtime message validation should use a schema library such as Zod so malformed WebSocket messages are rejected predictably.

For v1, active room state is stored in memory in a single realtime server process. The room-store boundary should remain explicit so Redis can be added later for multi-instance scaling.

## UI Design Direction

The UI should feel like a clean desktop party game: colorful, readable, fast, and focused on the current turn. It must not copy Roblox-specific presentation or assets.

Primary screens:

- Create/join room
- Lobby with player list and host settings
- Match screen
- Match result screen
- Unsupported device/viewport screen

The match screen emphasizes:

- Required suffix
- Current player
- Timer
- Word input
- Remaining round attempts
- Player list with global lives
- Used-word/history feed
- Gameplay system messages

## Containers

Container setup is part of the project foundation.

The project should include Docker support for local development and production-style startup of the web and realtime services. v1 does not require Redis or PostgreSQL containers because the game has no accounts, durable match history, or multi-instance room state.

## Development-Only AI Instructions

The project will include `AGENTS.md` for future agentic AI contributors. It should instruct agents to:

- Preserve server-authoritative multiplayer logic.
- Keep core gameplay rules in `packages/game-core`.
- Keep WebSocket schemas synchronized through `packages/shared`.
- Do not use AI for live word validation.
- Do not add accounts, economy, rewards, public matchmaking, spectators, chat, mobile support, Redis, or PostgreSQL unless explicitly requested.
- Keep dictionary memory measurable.
- Write tests for game rules, dictionary validation, protocol schemas, and server command handling.
- Avoid unrelated refactors.

## Testing Strategy

Unit tests:

- Suffix length selection by mode and turn progression.
- Weighted suffix selection constraints.
- Turn advancement and elimination rules.
- Round lives and global lives behavior.
- Winner detection.
- Dictionary normalization and validation reason codes.
- Shared message schema validation.

Integration tests:

- Create room, join room, reject duplicate nickname.
- Host updates settings before match.
- Settings reject changes after match start.
- Start match with valid and invalid player counts.
- Submit valid and invalid words.
- Disconnect and reconnect grace period behavior.

End-to-end tests:

- Desktop lobby and match happy path.
- Unsupported mobile/small viewport blocking screen.

## Non-Goals For V1

- Mobile gameplay support
- Accounts or login
- Public matchmaking
- Spectators
- Free chat
- Money, rewards, cosmetics, or progression economy
- AI-assisted live validation
- Persistent match history
- Multi-instance realtime scaling
- Redis or PostgreSQL runtime dependencies
