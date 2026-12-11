# ADR-0001: Electron as the app shell

Status: accepted · 2026-12-09

## Context
The stack is a web application (HTML, CSS, JavaScript, Web Audio, AudioWorklets) of about 10,000 lines.
There are three ways to a stand-alone macOS app:

1. **Electron**: brings Chromium and Node.
2. **Native Swift app with WKWebView**: smaller, but the Safari engine.
3. **Tauri** (Rust + WKWebView).

## Decision
Electron. The app brings everything it needs at run time and loads nothing from a project folder.

## Reasons
- WKWebView does not support, or only partly supports, `getDisplayMedia` with system audio (EQ spectrum), `setSinkId`
  (SPEAKERS A+B), `MessageChannelMain` ports to the audio thread and the autoplay exception.
- The tests (`tests/run.mjs` via the Chrome DevTools Protocol) run against the same engine as the app.
- The size (~250 MB) is acceptable for a desktop app.

## Consequences
- Electron's security rules apply (see [ADR-0005](0005-packaging-and-fuses.md)).
- Electron must be updated regularly (Chromium security updates): `npm update electron` in `desktop/`, rebuild.
