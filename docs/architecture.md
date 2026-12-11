# Architecture

**English** · [Deutsch](de/architecture.md)

As of version 0.7.1 (2026-12-11). Structure based on arc42, cut down to what matters for this project.
Requirements: [requirements.md](requirements.md) · decisions: [adr/](adr/README.md)

## 1 Context

```
                ┌──────────────────────────── Mac ────────────────────────────┐
                │  KAYATO Stereo System.app                                    │
 User ─────────▶│   window (stack)     video window (YouTube)                  │
                │        │ http://127.0.0.1:8765                               │
                │   local service ──▶ ~/.kayato-stereo-system/spotify.json     │
                │        │        └──▶ ~/Music/KAYATO Aufnahmen/*.mp3          │
                │   kayato-tap ◀── Core Audio (sound of other apps)            │
                │   kayato-out ──▶ Core Audio (default output device)          │
                │   kayato-in  ◀── sound card input (AUX)                      │
                └──────┬──────────────┬──────────────┬──────────────┬──────────┘
                       ▼              ▼              ▼              ▼
              TuneIn + radio streams  Spotify Web API / SDK   YouTube IFrame player,   Home Assistant on the home network
                                                              oEmbed, Data API         (socket, IR via Broadlink)
```

External services are contacted only on a user action (choosing a station, connecting Spotify, choosing a video,
pressing STEREO or IR). YT SEARCH opens the YouTube search, LYRICS a web search (Google) for the lyrics, both in the default browser, not in the app.
No telemetry, no requests to third parties at start (fonts are local, FR-1).

## 2 Building blocks

| Building block | Files | Task |
|---|---|---|
| Page | `index.html`, `style.css`, `js/*.js`, `fonts/`, `assets/` | units, handling, Web Audio signal path, manual. One module per unit, shared `js/core.js` (audio context, knobs, menus, storage, file tags and covers from ID3). `js/cassette.js` draws the cassette in the CT-737. |
| Languages | `js/i18n.js`, `js/i18n-de.js` | `_t()`, language choice, translation of the static page; English in the code, German as a dictionary ([ADR-0009](adr/0009-two-languages.md)) |
| IR control | `js/ha.js`, `js/z5500.js`, `js/aux.js` | STEREO, IR to PD-7700, GR-777 and Z-5500 through the main process; AUX plays the sound card input or, with “Display only”, feeds only the GR-777's display copy (`EQ.vis`, shared input with the system sound for Spotify) ([ADR-0008](adr/0008-ir-control-via-home-assistant.md)) |
| AudioWorklets | `js/pitch-worklet.js`, `js/rec-worklet.js`, `js/macin-worklet.js` | pitch, recording tap, Mac sound buffer in the audio thread |
| Video window | `yt.html`, `js/yt-win.js`, `js/yt.js` | official YouTube player, controlled by the PDL-50 ([ADR-0006](adr/0006-youtube-iframe.md)) |
| List window | `list.html`, `js/list-win.js` | the PDL-50's track list in a window of its own, reads `opener.LT`, a click calls `LT.go(i)` |
| Main process | `desktop/main.js` | window, menu (English/German), “About”, hardening, permission handling, IPC, starting the helpers |
| Bridge | `desktop/preload.js` | the only calls the page may make to the main process (`window.kayato`) |
| Home Assistant | `desktop/ha.js` | access (token via `safeStorage` in the keychain), checks every request: only the configured switches and learned commands |
| Local service | `desktop/server.js` | serving the page, TuneIn, streams, Spotify data, recordings ([ADR-0002](adr/0002-local-service-in-electron.md)) |
| MP3 encoder | `desktop/mp3-worker.js` | lamejs in a worker thread ([ADR-0003](adr/0003-mp3-without-ffmpeg.md)) |
| Mac sound tap | `desktop/tap.swift` → `kayato-tap` | Core Audio process tap: the sound of all other apps as Float32 stereo on stdout |
| Output choice | `desktop/outdev.swift` → `kayato-out` | list and switch output devices (SPEAKERS) |
| Sound card input | `desktop/linein.swift` → `kayato-in` | read two channels of an input (AUX on the A-676) |
| Build | `desktop/build.mjs`, `desktop/make-icon.swift`, `desktop/entitlements.plist` | build the app, icon, fuses, signature ([ADR-0005](adr/0005-packaging-and-fuses.md)) |

## 3 Runtime

**Start:** `main.js` sets up hardening and the menu → starts the service on `127.0.0.1:8765` (taken by another KAYATO
instance: share it) → opens the transparent window with `http://127.0.0.1:8765/`.

**Language:** `js/i18n.js` loads before all other scripts and picks the language (`kayato.lang`, otherwise the Mac's) →
`I18n.apply()` translates the static page → the page tells the main process (`setLang`), which builds the menu in that
language. A change under ⚙ fires `langchange`; nothing is reloaded.

**Mac sound:** the page switches it on → IPC `macin` → `kayato-tap` starts (excluding its own process tree) →
stdout blocks go through a `MessageChannelMain` port straight into the page's AudioWorklet → amplifier.

**Recording:** cassette deck → `rec-worklet` delivers Float32 blocks → `POST /api/rec/data` → the worker encodes
MP3 into `.<name>.mp3.part` → `POST /api/rec/end` → the file is renamed.

**Radio:** `GET /api/tune` resolves a station to a stream address (only such addresses may be passed on) →
`<audio src="/api/stream?u=…">` → the service fetches the stream with `net.fetch` and passes it through.

**IR control:** STEREO or an IR key → IPC to `desktop/ha.js` → Home Assistant switches the socket or sends the learned
command through the Broadlink. The token never leaves the main process.

**Your own files:** choice → `decodeFiles` (Web Audio) reads title, artist and cover from the ID3 tags → the file is
stored in IndexedDB and loaded from there again after a restart (`Media`).

## 4 Deployment

```
/Applications/KAYATO Stereo System.app/Contents/
  MacOS/KAYATO Stereo System            Electron 45 (Chromium + Node), fuses set
  Frameworks/                           Electron framework and helper apps
  Resources/app.asar                    main.js, preload.js, server.js, web/ (page), node_modules/
  Resources/app.asar.unpacked/          mp3-worker.js, node_modules/@breezystack/lamejs (workers run from real files)
  Resources/bin/kayato-tap, kayato-out, kayato-in
  Resources/kayato.icns                 icon from assets/kayato-icon.webp
  Resources/de.lproj/InfoPlist.strings  German texts of the macOS permission dialogs
  Info.plist                            bundle ID local.kayato.stereo, LSMinimumSystemVersion 13.0, usage texts (English)
```

The user's data lies outside the bundle: `~/Library/Application Support/KAYATO Stereo System`
(localStorage, IndexedDB, window position, `ha.json`), `~/.kayato-stereo-system/spotify.json`, `~/Music/KAYATO Aufnahmen`.
Rebuilding or replacing the app does not change it.

## 5 Interface of the local service

All answers JSON, `Cache-Control: no-store`. “local” = only with `Host` 127.0.0.1/localhost:8765 and without a foreign `Origin`.

| Method, path | Purpose | Protection |
|---|---|---|
| `GET /api/ping` | is the service alive? | – |
| `GET/POST /api/spotify` | share client ID, sign-in, “owner” | local; POST takes only `cid`, `auth`, `owner` |
| `GET /api/search?q=` | station search (TuneIn) | length ≤ 80 |
| `GET /api/ti/countries`, `/api/ti/genres?country=`, `/api/ti/find?q=&genre=&country=` | station directory | IDs checked against a pattern |
| `GET /api/tune?id=s…` | stream address of a station | ID pattern |
| `GET /api/meta?u=` | title playing (ICY) | only resolved streams |
| `GET /api/stream?u=` | pass on a stream | only resolved streams |
| `POST /api/rec/start?rate=&name=` | start recording | local; rate 8–192 kHz; name cleaned |
| `POST /api/rec/data?id=` | append Float32 stereo | local; ≤ 64 MB per block |
| `POST /api/rec/end?id=[&drop=1]` | finish or discard | local |
| `GET /api/recs`, `/api/rec/file?name=` | list, load recordings | local; only file names in the recordings folder |
| `GET /<file>` | page | only inside the web folder |

## 6 Cross-cutting concerns

- **Security:** `contextIsolation`, `sandbox`, no `nodeIntegration`; foreign navigation opens in the browser;
  permission requests of foreign origin are refused (except full screen for the video); fuses ([ADR-0005](adr/0005-packaging-and-fuses.md));
  hardened runtime with only the entitlements needed; service on loopback only.
- **Privacy:** no telemetry, fonts local, Spotify data in a file with permissions 0600.
- **Errors:** network errors in the service are reported as JSON (502), the service does not crash; the page shows hints in the unit's display.
- **Performance:** displays throttled to 30 frames/s; MP3 in a worker; no background throttling by Chromium (the stack keeps its clock even when covered).
- **Languages:** English and German for everything around the units; fronts and displays stay English ([ADR-0009](adr/0009-two-languages.md)).

## 7 Quality and risks

| Risk | Measure |
|---|---|
| The service behaves differently from what the page expects | interface recorded here, `tests/server.test.mjs` |
| Electron security holes | update Electron regularly, rebuild ([development.md](development.md#updating-electron)) |
| The TuneIn interface is unofficial | errors are reported, stations stay stored |
| Loss of the macOS permissions | fixed bundle ID and signature ([ADR-0004](adr/0004-signing.md)) |
| Port 8765 taken | another KAYATO service is shared; otherwise a message in the log |
| Home Assistant not reachable or “Local Network” permission missing | message in the unit's display; the app runs on without IR control |
| A German text is missing in the dictionary | the English text shows; tests run in both languages |
