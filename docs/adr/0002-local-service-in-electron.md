# ADR-0002: Local service in the Electron main process

Status: accepted · 2026-12-09

## Context
The page needs a local service: it serves the page, passes on the TuneIn directory and radio streams (TuneIn sends no
CORS headers), shares the Spotify sign-in between windows and saves cassettes as MP3. A stand-alone app must not
require a runtime such as Python for this (StR-2).

## Decision
The service is written in Node (`desktop/server.js`) and runs in the Electron main process on `127.0.0.1:8765`.
Network requests go through Electron's `net.fetch` (Chromium networking: the Mac's proxy settings, and also radio
servers that answer with “ICY 200 OK”).

## Reasons
- Spotify only allows the registered redirect address `http://127.0.0.1:8765/` (C-2).
- Fixed address = fixed storage origin: `localStorage` and IndexedDB survive updates (StR-3).

## Consequences
- A single implementation of the service. Its interface is described in
  [architecture.md](../architecture.md#5-interface-of-the-local-service); `tests/server.test.mjs` checks it.
- If the port is already taken by a second KAYATO instance (e.g. `npm start` next to the installed app), the app uses the running service (FR-3).
