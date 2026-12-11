# ADR-0008: IR control via Home Assistant

Status: accepted · 2026-12-09

## Context
On request, the app should control Pioneer units by infrared: the PD-7700 CD player and the GR-777 equalizer, plus
Logitech Z-5500 speakers and two switchable sockets. The Mac has no IR transmitter. Home Assistant with a Broadlink IR
transmitter can send learned commands and switch sockets.

## Decision
- The app talks only to Home Assistant, through its REST API, **from the main process** (`desktop/ha.js`).
- The access token (long-lived access token) is encrypted with Electron `safeStorage` (macOS keychain) and kept in
  `ha.json` in the data folder. It never reaches the page; the page only learns whether one is stored.
- Through `window.kayato.ha` the page gets exactly these calls: read and write settings, check the connection,
  read/switch the switches, send an IR command. The main process checks every request: only the configured `switch.*`
  and `remote.*`, only the devices `pd7700`, `gr777` and `z5500`, command names `[a-z0-9_]`, repeats 1–30.
- The IR codes are not in the app but in Home Assistant; the repo provides them for loading
  ([ir-control.md](../ir-control.md)).
- IR is one-way: the app shows what it sent. The GR-777 follows the app's curve in +/− steps;
  a SYNC first sets it to a known state.

## Consequences
- Without Home Assistant (or without a token), STEREO, MONITOR and IR have no effect; everything else runs normally.
- The token is tied to this Mac; a new Mac needs a new entry.
- Context isolation, sandbox and fuses stay unchanged. Tests replace only the path to the main process (`HA.io`);
  they send no IR commands.
- The main process answers in English; the page translates its messages (see [ADR-0009](0009-two-languages.md)).
