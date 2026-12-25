# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start     # http://localhost:3000 (PORT / HOST env vars override)
npm run dev   # same, with node --watch
npm test      # all tests (node:test)

node --test test/game.test.js                                # one file
node --test --test-name-pattern="stacking" test/game.test.js # one test
```

There is no install, build or lint step: the project deliberately has zero npm dependencies, and `public/` is served as-is (vanilla ES modules). The Dockerfile relies on this and never runs `npm install`.

`test/ws.test.js` uses the global `WebSocket` client, so tests need Node 22+ even though `engines` allows 18.

To try the game manually, open two tabs (sessions live in `sessionStorage`, so each tab is a separate player) or add a bot in the lobby. JS and CSS are served with `max-age=3600`, so hard-reload after client edits.

## Architecture

One Node process serves the static client, `/health` and the `/ws` WebSocket. All rooms live in memory, so a restart drops every game and the app cannot run as multiple replicas or on serverless hosts without moving that state.

- `server/game.js`: `UnoRoom`, the authoritative rules engine and bot decisions. It knows nothing about sockets and sets no timers. Action methods return `{ ok, error? }`.
- `server/index.js`: `createUnoServer()`, which owns sockets, sessions and all timers (bot turns, disconnect grace, and a 1s tick for turn timeouts and idle room cleanup). `handleMessage` maps each message type to an `UnoRoom` method.
- `server/ws.js`: hand-written RFC 6455 server.
- `public/app.js`: client. A single `appState`, with `render()` redrawing from the latest server state.

### State flow

Every successful action goes through `broadcastRoomState(room)`, which sends each human a full personalized snapshot from `getStateForPlayer()`, schedules the next bot turn and refreshes the lobby list. There are no deltas. Code that changes a room outside `handleMessage` must call it too, or clients go stale and bots stall.

`getStateForPlayer()` is the privacy boundary: opponents are exposed only as `handCount`. The client also takes legality from it (`playableCardIds`, `canPass`, `canCallUno`) rather than reimplementing rules, so new rules belong in `canPlayCard` / `UnoRoom`.

`setLastEvent()` drives the client's callout and sound effects, triggered when the event `id` changes. `addLog()` feeds the log drawer.

A draw that yields a playable card does not end the turn: `game.drawnPlayableCardId` is set and the player must play that card or pass.

### Sessions

`sessionId` is the reconnect secret; `playerId` is the public identifier. `join_room` with a known `sessionId` reclaims the seat, even mid-round, and closes any older socket with code 4001, on which the client drops its session instead of reconnecting to it. A dropped socket keeps its seat for `disconnectGraceMs` (60s), while `leave_room` removes the player immediately.

### Localization (English / Ukrainian)

The server emits only English text. `public/i18n.js` translates it on the client by matching regexes against the exact strings, so **changing or adding a server error, log or event label requires updating the matching `SERVER_ERROR_MAP_UK`, `SERVER_LOG_MAP_UK` or `localizeEventLabel`**. Unmatched errors and logs silently show in English; no test checks coverage of these maps.

UI strings go in both `en` and `uk` in `TRANSLATIONS` (a test enforces this). Use `data-i18n`, `data-i18n-placeholder`, `data-i18n-title` or `data-i18n-aria` in HTML, and `tr()` in `app.js`.

## Tests

- `UnoRoom` takes an injectable `randomInt` as its fourth constructor argument for deterministic shuffles.
- `createUnoServer()` accepts `disconnectGraceMs`, `botThinkMs` and `heartbeatMs`, so end-to-end tests can use short delays; listen on port 0 and call `shutdown()` when done.
