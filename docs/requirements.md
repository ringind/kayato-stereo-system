# Requirements: KAYATO Stereo System

**English** · [Deutsch](de/requirements.md)

As of 2026-12-11 · version 0.7.0 · status: implemented (see the “Evidence” column)

This document records **what** the macOS app must do and **how** you can tell that it does.
It follows the structure of ISO/IEC/IEEE 29148 (stakeholder requirements → system requirements → acceptance)
in a lean form. Single requirements are written in EARS style (“When …, the app shall …”); each has a fixed ID,
a priority (MUST / SHOULD / MAY) and evidence (test, test step or document). Changes to requirements are made here
and noted in the [CHANGELOG](../CHANGELOG.md). Gaps in the numbering are intended: IDs are not reused.

## 1 Purpose and scope

The KAYATO stack (A-676, GR-777, F-550RDS, PD-7700, CT-737, PL-333, N-737, PDL-50, Z-5500) is a hi-fi stack in the
style of the late 80s and early 90s as a **stand-alone macOS app** that runs without further software once copied to
`/Applications`.

Out of scope:

- Publication in the Mac App Store.
- Versions for Windows, Linux, iOS and Intel Macs.
- Running in a browser or as a web page.

## 2 Stakeholders

| Role | Who | Interest |
|---|---|---|
| User | whoever installs the app | listening to music, practising, recording; the app should “just work” like a device. |
| Developer | maintainers and contributors, partly with AI coding assistants | understandable, testable code; reproducible build; being able to add units of their own. |
| Third parties | Spotify, YouTube (Google), TuneIn | compliance with their terms of use and API rules. |
| Trademark owners | makers of hi-fi equipment | no third-party names or logos on the units; maker names only to describe the IR control. |

## 3 Stakeholder requirements

| ID | Requirement | Prio |
|---|---|---|
| StR-1 | The stack starts with a double-click like any other Mac app (Dock, Launchpad, Spotlight). | MUST |
| StR-2 | Nothing else needs to be installed on the Mac for this (no Python, Node, Xcode, ffmpeg or Homebrew). | MUST |
| StR-3 | Settings, lists, your own files and granted permissions survive restarts and updates. | MUST |
| StR-4 | The unit logo can be replaced; the default is the KAYATO logo, from which the app icon is made as well. | MUST |
| StR-5 | The app is free and open source (MIT); it is distributed as a disk image via GitHub Releases and can be built from source. | MUST |
| StR-6 | The manual explains which macOS permissions the app needs, what for and how to grant them. | MUST |
| StR-7 | Development is documented: requirements, architecture, decisions, build, tests, use of AI. | MUST |
| StR-8 | The app is called “KAYATO Stereo System”; the units carry no names or logos of other makers. | MUST |
| StR-9 | What you listened to last is quickly chosen again; all settings survive a restart, and a profile switches the whole stack at once. | SHOULD |
| StR-10 | With headphones you can listen ahead on the CD player and cassette deck while the speakers play something else. | SHOULD |
| StR-11 | The PDL-50's track list can be kept open in a window of its own next to the stack. | SHOULD |
| StR-14 | Logitech Z-5500 speakers can be controlled from the app by IR with all functions of their remote. | MAY |
| StR-13 | The sound of a connected hi-fi stack can be heard through a sound card input on the A-676. | MAY |
| StR-12 | The app can control Pioneer units by IR: the PD-7700 CD player and the GR-777 equalizer via Home Assistant and a Broadlink, plus two switches in Home Assistant. | MAY |
| StR-15 | Putting a record on the PL-333 is a small ritual: lid, sleeve, tonearm and tracks can be seen and operated. | MAY |
| StR-16 | Everything around the units is available in English and German, chosen automatically from the Mac's language or in the settings; the fronts stay English as on the real units. The documentation is in English with German versions. | SHOULD |

## 4 System requirements

### 4.1 Functional

| ID | Requirement (EARS) | Prio | Origin | Evidence |
|---|---|---|---|---|
| FR-1 | The app shall bring all its program code (page, server, helpers, MP3 encoder) in the app bundle and load nothing from the project folder. | MUST | StR-1, StR-2 | test step P-1 |
| FR-2 | At start, the app shall provide the local service (page, TuneIn forwarding, Spotify sign-in data, recordings) itself on `http://127.0.0.1:8765`. | MUST | StR-2, StR-3 | `tests/server.test.mjs` |
| FR-3 | When the address `127.0.0.1:8765` is already taken by another KAYATO instance, the app shall share it instead of crashing. | SHOULD | StR-3 | `tests/server.test.mjs` |
| FR-4 | When the cassette deck records, the app shall save the recording without ffmpeg as MP3 (320 kbit/s, stereo) in `~/Music/KAYATO Aufnahmen`. | MUST | StR-2, StR-3 | `tests/server.test.mjs` (recording round) |
| FR-5 | The app shall bring the helpers for “Mac sound through the amplifier” (`kayato-tap`) and the SPEAKERS output choice (`kayato-out`) ready compiled. | MUST | StR-2 | test step P-2 |
| FR-7 | The app shall show the icon made from the KAYATO logo in the Dock, in Finder and in the “About KAYATO Stereo System” window. | MUST | StR-4 | test step P-4 |
| FR-8 | The app shall have a macOS menu with “About”, “Hide”, “Quit”, Edit (copy/paste in search fields) and window commands. | SHOULD | StR-1 | test step P-4 |
| FR-9 | When a feature needs a macOS permission that is missing, the app shall report this on the page and lead to the right place in System Settings. | MUST | StR-6 | existing (`js/mac.js`, `js/eq.js`) |
| FR-10 | The built-in manual shall describe the permissions needed and how to grant them. | MUST | StR-6 | `index.html` (section “macOS app and permissions”), [permissions.md](permissions.md) |
| FR-12 | When a playlist, an album, a song, a file selection or a YouTube video is chosen in the PDL-50, the app shall put it at the front of that source's “Recently chosen” list (at most 10 per source, no duplicates) and keep the list permanently; the source's selection shall show this list at the top. | SHOULD | StR-9 | `tests/run.mjs` (recently chosen), test step P-7 |
| FR-15 | When a CD, a cassette, a record or a list is inserted or chosen on the PD-7700, CT-737, PL-333 or N-737, the app shall likewise put it into a permanent “Recently chosen” list of that unit (at most 10, no duplicates; on the N-737 per source key and for artists) and show this list at the top of its selection menu. Blank cassettes and the RECENT history do not count. | SHOULD | StR-9 | `tests/run.mjs` (persist), test step P-7 |
| FR-16 | When a headphone output is chosen under ⚙ and PHONES is plugged in on the PD-7700 or CT-737, the app shall send that unit's sound at its PHONES level to this output, regardless of the A-676's INPUT (listening ahead); without a chosen headphone output, PHONES shall play into the normal output. | SHOULD | StR-10 | `tests/phones.test.js`, test step P-8 |
| FR-18 | When “List in a window of its own” is chosen on the PDL-50, the app shall show the current track list in a window of its own that can be resized freely and leaves the player usable; the track playing shall be marked and kept in view, a click on a track shall play it, and a long list shall scroll. Size and position of the window shall be kept. | SHOULD | StR-11 | `tests/listwin.test.js`, test step P-10 |
| FR-19 | When address and access token of Home Assistant are entered under ⚙ “IR control”, the app shall keep the token encrypted in the macOS keychain, use it only in the main process and never pass it to the page, to files in plain text or to logs; the page may only read and switch the two configured switches and send learned IR commands of the devices `pd7700`, `gr777` and `z5500`. | MUST | StR-12 | `tests/ha.test.js`, ADR-0008 |
| FR-20 | When the STEREO key in the bar is pressed, the app shall toggle switch 1 in Home Assistant (e.g. the stack's socket) (switching off asks first) and show its state as a lamp. | SHOULD | StR-12 | `tests/ha.test.js`, test step P-11 |
| FR-21 | When IR is on at the PD-7700, PLAY, PAUSE, STOP, previous/next track, the number keys, RANDOM, PROGRAM, CHECK and CLEAR shall send the learned IR command to a Pioneer PD-7700, the app's own playback on the PD-7700 shall rest, and keys without an IR command shall show “ON UNIT ONLY”. | SHOULD | StR-12 | `tests/ha.test.js`, test step P-11 |
| FR-24 | When a key is pressed on the extra unit Z-5500, the app shall send the learned IR code of the key of the same name on the Z-5500 remote via Home Assistant; for volume and levels it shall send one press more if the control pod is not showing the value at that moment, and combine quick presses. | SHOULD | StR-14 | `tests/zs.test.js`, test step P-13 |
| FR-25 | When IR is on at the GR-777, PRESET/PROGRAM shall send the PRESET/PROGRAM code and A–E the MEMORY CALL A–E code to a Pioneer GR-777; after that the app shall send no band steps until the curve is changed by hand, and then sync in PROGRAM mode. When IR is switched off, it shall remember the unit's state (EQUALIZER, PRESET/PROGRAM, memory, curve) and restore it without sending when IR is switched on; the IR menu shall be able to align both without sending. | SHOULD | StR-12 | `tests/ha.test.js`, test step P-14 |
| FR-26 | When MONITOR is pressed, the app shall switch switch 2 (e.g. monitor speakers) on or off via Home Assistant (a switch of its own, independent of STEREO) and show the state with the lamp. The names of both switch keys shall be changeable in the settings, and each key shall be shown or hidden on its own. | SHOULD | StR-12 | `tests/ha.test.js` |
| FR-27 | When a record is put on, turned over or taken off the PL-333, this shall happen visibly (lid open, sleeve next to the unit, the record lowers onto the platter); a single song shall be a single (7 inch), everything else an LP (12 inch); SIZE sets itself to match when putting on. | MAY | StR-15 | `tests/tt-ceremony.test.js` |
| FR-28 | When the record on the PL-333 is clicked, the app shall show the tracks of the upper side, mark the track under the stylus and play a chosen track from its start; when dragged, the tonearm shall snap to the start of a track, otherwise set down where it is released, and its shadow shall show the landing point; a TITLE switch shall show and hide the lettering on sleeve and label; each record put on shall get one of five sleeve wear patterns at random; each side shall show one light groove fewer than it has tracks. | MAY | StR-15 | `tests/tt-tracks.test.js` |
| FR-29 | When YT SEARCH is pressed on the PL-333, PD-7700, F-550RDS, CT-737, PDL-50 or N-737, the app shall open a YouTube search in the default browser for the artist and the track this unit is playing; if nothing is playing, it shall say so and open nothing. | MAY | StR-15 | `tests/yt-search.test.js` |
| FR-34 | When HOMEPAGE is pressed on the F-550RDS while a TuneIn station is on air, the app shall open the website TuneIn lists for that station in the default browser; if there is none, the display shall show NO SITE and nothing shall open. | MAY | StR-15 | `tests/tuner-home.test.js`, `tests/server.test.mjs` |
| FR-35 | When LYRICS is pressed on the PL-333, PD-7700, F-550RDS, CT-737, PDL-50 or N-737, the app shall open a web search in the default browser for the lyrics of the artist and track this unit is playing; if nothing is playing, it shall say so and open nothing. The app shall not show lyrics itself. | MAY | StR-15 | `tests/lyrics-search.test.js` |
| FR-36 | When TABS is pressed on the PDL-50, the app shall open a web search in the default browser for guitar tabs of the artist and track it is playing; if nothing is playing, it shall say so and open nothing. | MAY | StR-15 | `tests/lyrics-search.test.js` |
| FR-30 | When your own MP3 file with a picture in its ID3 tag is put on as a record, the PL-333 shall show this picture (the front cover) on label and sleeve, after a restart too. | MAY | StR-15 | `tests/tt-cover.test.js` |
| FR-32 | When a picture (PNG, WebP or SVG, ideally 1040 × 160 px, transparent background) is chosen under ⚙ Settings → Unit logo, the app shall show it as the logo on all unit fronts, the PL-333 lid and in the large view of the N-737, and keep it over a restart; “Standard logo” restores the KAYATO logo. | SHOULD | StR-4 | `tests/logo.test.js` |
| FR-31 | The PL-333 shall search single Spotify songs and play them as a single, with the single's cover if Spotify lists the song as a single, otherwise with the album cover. It shall play Spotify albums with at most two tracks as a single with an A and, if present, a B side. | MAY | StR-15 | `tests/tt-single.test.js` |
| FR-23 | When AUX is selected on the A-676's INPUT SELECTOR and the A-676 is on, the app shall play the sound card input chosen under ⚙ (device and channel pair, or one channel mono) through amplifier, tone controls, level matching and equalizer; otherwise the input shall be closed. | SHOULD | StR-13 | `tests/aux.test.js`, test step P-12 |
| FR-23a | When “Display only (GR-777)” is chosen for AUX under ⚙, the input shall feed only the GR-777's spectrum and send no sound to amplifier and speakers, so that a microphone does not feed back. | SHOULD | StR-13 | `tests/aux.test.js` |
| FR-22 | When IR is on at the GR-777, the app shall make a Pioneer GR-777 follow its own curve: channels linked, each band change as +/− steps, EQ on/off as EQUALIZER OFF/ON; SYNC first sets the GR-777 to a known state (memory E flat or all bands fully down) and then counts to the curve. | SHOULD | StR-12 | `tests/ha.test.js`, test step P-11 |
| FR-13 | The app shall save every setting of a unit as soon as it changes and restore it at the next start, the CD player's program (PGM) and the turntable's lid too. | SHOULD | StR-9 | `tests/run.mjs` (settings), test step P-7 |
| FR-14 | When a profile is saved, it shall contain, besides arrangement, window and A-676, the settings of all units (GR-777, F-550RDS, PD-7700, CT-737, PL-333, N-737, PDL-50, Mac sound, SPEAKERS outputs, surface); when it is recalled, the app shall take them over without switching units on or off and without changing the inserted media. | SHOULD | StR-9 | `tests/run.mjs` (profiles), test step P-7 |
| FR-14a | When a profile is saved, it shall also contain the state of the IR keys of PD-7700 and GR-777; when it is recalled, the app shall switch IR as in the profile. Profiles without this entry shall leave IR unchanged. | SHOULD | StR-9 | `tests/persist.test.js` |
| FR-33 | The app shall show menus, hints, tooltips, settings, the manual and its app menu in English or German: under ⚙ Settings → Language “Automatic” (the first preferred language of the Mac: German if it is German, otherwise English), “English” or “Deutsch”; the choice shall take effect at once without reloading and be kept. Printing and displays on the unit fronts shall stay English in both languages. | SHOULD | StR-16 | `tests/run.mjs` in both languages, test step P-15 |

### 4.2 Non-functional

| ID | Requirement | Prio | Evidence |
|---|---|---|---|
| NFR-1 Security | Windows run with `contextIsolation`, `sandbox`, without `nodeIntegration`; navigation to foreign pages is prevented; permission requests of foreign origin are refused; Electron fuses switch off `RunAsNode`, `NODE_OPTIONS` and Node inspect and check the integrity of the app archive. | MUST | `desktop/main.js`, `desktop/build.mjs`, test step P-5 |
| NFR-2 Privacy | The local service listens only on `127.0.0.1`. Spotify data lies only on the Mac (`~/.kayato-stereo-system/spotify.json`, permissions 0600) and is readable only by the app's own page (host and origin check). No telemetry. | MUST | `tests/server.test.mjs` |
| NFR-3 Third-party rules | YouTube only through the official IFrame player, sound neither captured nor changed; no downloading. Spotify only through the official interfaces. | MUST | [ADR-0006](adr/0006-youtube-iframe.md) |
| NFR-4 Performance | With the amplifier and Mac sound on and nothing playing, the app uses at most about 40 % of one core; displays at most 30 frames/s; MP3 encoding runs in a thread of its own and blocks neither the page nor Mac sound. | SHOULD | test step P-6 |
| NFR-5 Reproducible build | One command (`npm run dist` in `desktop/`) builds the app from the repo; tool versions are pinned via `package-lock.json`. | MUST | [development.md](development.md) |
| NFR-6 Maintainability | Every file starts with a comment on its purpose; tests run with `node tests/run.mjs` against the running app. | SHOULD | `tests/` |
| NFR-7 Platform | macOS 13 (Ventura) or later on Apple silicon; “Mac sound through the amplifier” from macOS 14.4. | MUST | `Info.plist` (`LSMinimumSystemVersion`) |

### 4.3 Constraints

- **C-1** No App Store, no notarisation: release builds are signed ad hoc, own builds with an “Apple Development” certificate if there is one ([ADR-0004](adr/0004-signing.md)).
- **C-2** Spotify requires exactly `http://127.0.0.1:8765/` as the redirect address; that is why the page stays at this address ([ADR-0002](adr/0002-local-service-in-electron.md)).
- **C-3** The bundle ID `local.kayato.stereo` stays fixed so that granted macOS permissions are kept ([ADR-0004](adr/0004-signing.md)).
- **C-4** Names and logos of other makers do not appear on the units (KAYATO, logo replaceable). Pioneer and Logitech are named only to describe the devices of the IR control.

## 5 Acceptance test steps

| No. | Test step | Expected |
|---|---|---|
| P-1 | Start `KAYATO Stereo System.app` while the project folder is renamed and `python3`, `node`, `ffmpeg` are not on the path. | The stack starts completely, radio plays, Spotify connects. |
| P-2 | `ls "KAYATO Stereo System.app/Contents/Resources/bin"` | `kayato-tap` and `kayato-out` present, signed. |
| P-3 | Install a new version over the old one. | Lists in the PDL-50, CD, cassette, Spotify sign-in and macOS permissions are unchanged. |
| P-4 | Dock icon, menu “KAYATO Stereo System → About …” | logo icon, current version |
| P-5 | `npx @electron/fuses read --app "…/KAYATO Stereo System.app"` | RunAsNode, NodeOptions, NodeCliInspect off; AsarIntegrity, OnlyLoadAppFromAsar on |
| P-7 | Choose three sources in the PDL-50, quit and restart the app; then recall a profile with another EQ curve and another station. | “Recently chosen” shows the three at the top; EQ curve and station change with the profile. |
| P-8 | Choose headphones as the PHONES output under ⚙, listen to TUNER on the A-676, plug PHONES in on the PD-7700 and play a CD. | Radio from the speakers, the CD only in the headphones; PLAY/level control work; PHONES out: the CD falls silent in the headphones. |
| P-10 | Load a playlist on the PDL-50, hold LIST; drag the window larger and smaller, scroll the list, click a track, press ▶▶ on the player. | The window resizes freely, the list scrolls; the clicked track plays; the marking follows the player; the player stays usable. |
| P-13 | Show the extra unit Z-5500; SUB + and −, CENTER, SURROUND, volume knob two notches forward and back, COAX/DIRECT and back to OPTICAL, EFFECT, SETTINGS, TEST twice, MUTE twice, POWER off and on. | Each key works on the control pod as on the remote; each level changes by exactly the steps pressed. |
| P-14 | GR-777 with IR: PRESET/PROGRAM, A, B, PRESET/PROGRAM, then 1 kHz +1 dB in the app. | The GR-777 changes mode, shows presets A and B and, after the change, the app's curve. |
| P-12 | Under ⚙ “A-676 AUX ← sound card input”, choose an audio interface and channels 3/4, play a CD on the connected stack, select AUX on the A-676; then channel 3 (mono). | The connected stack's sound comes from the app, volume, tone and GR-777 work; mono on both sides; after switching to CD the input is closed (macOS's microphone indicator disappears). |
| P-11 | Enter Home Assistant under ⚙ and “Check the connection”; switch STEREO off and on; on the PD-7700 IR on, ▶, ▶▶\|, key 3, ‖; on the GR-777 IR on, SYNC, raise one band by 3 dB, EQ off and on. | The socket follows, the lamp is right; the PD-7700 plays, skips, pauses; after the sync the GR-777 shows the same curve as the app and follows the change. |
| P-6 | CPU time of all app processes over 20 s (`ps -o time`), amplifier on, Mac sound on, nothing playing | at most about 40 % of one core |
| P-15 | Set the Mac's language to German and English in turn with ⚙ → Language on “Automatic”; then choose “English” and “Deutsch” by hand; open the settings, the units menu, a source menu and the manual; check the app menu. | Everything around the units follows the language at once, the app menu too; the fronts and displays stay English. |

## 6 Traceability

| Stakeholder req. | System req. | Implementation |
|---|---|---|
| StR-1 | FR-1, FR-8 | `desktop/build.mjs`, `desktop/main.js` |
| StR-2 | FR-1, FR-2, FR-4, FR-5 | `desktop/server.js`, `desktop/mp3-worker.js`, `desktop/build.mjs` |
| StR-3 | FR-2, FR-3, FR-13 | `desktop/server.js`, bundle ID, `productName` |
| StR-4 | FR-7, FR-32 | `assets/kayato-logo.png`, `assets/kayato-icon.webp`, `desktop/build.mjs` (icon), `Logo` in `js/core.js` |
| StR-5 | C-1 | [LICENSE](../LICENSE), [ADR-0004](adr/0004-signing.md), `npm run dist:release` |
| StR-6 | FR-9, FR-10 | [permissions.md](permissions.md), manual in `index.html` |
| StR-7 | NFR-5, NFR-6 | `docs/`, `CHANGELOG.md`, [ai-development.md](ai-development.md) |
| StR-11 | FR-18 | `list.html`, `js/list-win.js` |
| StR-14 | FR-24 | `js/z5500.js`, unit `zs` in `index.html` |
| StR-13 | FR-23, FR-23a | `js/aux.js`, `js/eq.js`, `desktop/linein.swift`, AUX in `js/amp.js` |
| StR-12 | FR-19, FR-20, FR-21, FR-22, FR-25, FR-26 | `desktop/ha.js`, `js/ha.js`, IR in `js/cd.js` and `js/eq.js` |
| StR-15 | FR-31 | `js/tt.js` (`spLP`, `spSingle`, record menu), `js/spotify.js` (`singleCover`, `sameName`) |
| StR-15 | FR-30 | `js/core.js` (`fileCover`, `decodeFiles`, `Media.files`), `js/tt.js` (`fileLP`, `picUrl`, `coverUrl`) |
| StR-15 | FR-29 | `js/core.js` (`ytSearch`), `ytText()` per unit, `js/main.js`, keys `#ttYt #cdYt #tuYt #dkYt #ltYs #npYt` |
| StR-15 | FR-34 | `js/tuner.js` (`home`, `homeUrl`), `/api/ti/home` in `desktop/server.js` (TuneIn `Describe.ashx`), key `#tuHome` |
| StR-15 | FR-35 | `js/core.js` (`lyricsSearch`), `ytText()` per unit, `js/main.js`, keys `#ttLy #cdLy #tuLy #dkLy #ltLy #npLy` |
| StR-15 | FR-36 | `js/core.js` (`tabsSearch`), `LT.ytText()`, `js/main.js`, key `#ltTab` |
| StR-15 | FR-28 | `js/tt.js` (`playTrack`, `snap`, `print`), `index.html` (`#ttPrint`), `assets/sleeve-*-1 … 4.webp` |
| StR-15 | FR-27 | `js/tt.js`, unit `tt` in `index.html`, `style.css` |
| StR-10 | FR-16 | `Phones` and `makeSink` in `js/amp.js`, `js/cd.js`, `js/deck.js`, ⚙ in `js/main.js` |
| StR-9 | FR-12 to FR-15 | `Recent` in `js/core.js`, `js/lt.js`, `js/np.js`, `js/deck.js`, `js/cd.js`, `js/tt.js`, `js/main.js` (profiles) |
| StR-8 | C-4 | `productName` in `desktop/package.json`, unit logo `.logo` |
| StR-16 | FR-33 | `js/i18n.js`, `js/i18n-de.js`, ⚙ Language in `js/main.js`, manual in `index.html`, menu in `desktop/main.js`, `docs/de/`, [ADR-0009](adr/0009-two-languages.md) |
