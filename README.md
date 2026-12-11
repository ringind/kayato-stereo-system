<p align="center"><img src="assets/kayato-badge.webp" alt="KAYATO logo" width="260"></p>

# KAYATO Stereo System

**English** · [Deutsch](README.de.md)

An early-90s hi-fi stack as a macOS app: amplifier, equalizer, tuner, CD player, cassette deck, turntable, network
player and a loop player for practising. The stack stands in a transparent window on the desktop. Every unit has its own
knobs and displays, and the sound runs through amplifier and equalizer just as in a stack of separate components.

> A free hobby project under the [MIT License](LICENSE). KAYATO is an invented name; the logo can be replaced in the
> app (⚙ Settings → Unit logo).

<p align="center"><img src="docs/images/anlage.webp" alt="The whole stack: PL-333, GR-777, F-550RDS, PD-7700, CT-737 and A-676 in a rack" width="560"></p>

## ✨ Highlights

> **A stack you want to touch:** every switch works, every display shows what is going on,
> and the sound takes the same path as through cables and sockets.

### 🎛️ Sound and handling like a stack of separate components
Each unit's output is plugged into an input socket of the A-676. The **input selector** decides what you hear;
**bass, treble, loudness, balance** and the **10 bands of the GR-777** shape the sound, and the **spectrum analyser**
dances to the music. The fronts show brushed aluminium, gold screen printing and turquoise displays, in
**black, silver or gold**.

### 💿 The PL-333 turntable as a small ritual
<p align="center"><img src="docs/images/pl-333.webp" alt="PL-333 with an LP on, tonearm at rest, the sleeve with its cover next to it" width="760"></p>

- **Putting a record on is celebrated:** the lid opens, the sleeve slides next to the unit, the record floats onto the platter and lands with a soft plop.
- **Visible grooves:** lighter run-out grooves lie between the tracks. You drag the **tonearm** onto a groove with the mouse; it snaps to the start of the track, and its shadow shows where it will land.
- **Track list with a click** on the record, the track playing is marked; a click swings the arm exactly there.
- **Covers everywhere:** from Spotify, from the **ID3 tags of your own MP3s**, and for single songs the **cover of the single**. The sleeves show signs of wear.
- **Singles and LPs:** one or two songs make a 7-inch single with an A and a B side at 45 rpm, everything else an LP.
- **With character:** record noise via NOISE; the wrong speed sounds four semitones off.

<p align="center"><img src="docs/images/pl-333-titelliste.webp" alt="Click on the record: menu with the tracks of the upper side and the sources" width="520"></p>

### 🎵 Spotify in every unit
Spotify (Premium) plays as a **CD**, a **cassette**, a **record**, in the **N-737 network player** and in the
**PDL-50 loop player**: with albums, playlists, liked songs and search.

### 📼 Recording to cassette
The CT-737 records **any source**, radio and the Mac sound too, as an **MP3 at 320 kbit/s** in
`~/Music/KAYATO Aufnahmen`. The cassette is visible in the window; the reels grow and shrink with the tape.

### 🔊 The whole Mac through the amplifier
With **Mac sound**, the sound of all other apps runs through amplifier and equalizer and can be recorded.
**SPEAKERS A / B / A+B** chooses the Mac's output devices.

### 🎸 Practising with the PDL-50
**A-B loop**, pitch in semitones and cents, **slowing down without changing the pitch**, four memory slots per song,
plus **YouTube videos** in a window of their own (through the official player).

### 📡 IR control for Pioneer units (optional)
Through **Home Assistant** and a **Broadlink IR transmitter**, the app controls a **Pioneer PD-7700** (CD player) and a
**Pioneer GR-777** (equalizer) by infrared, plus **Logitech Z-5500 speakers**. Two keys in the bar switch sockets in
Home Assistant. Through **AUX** on the A-676, a connected stack plays through the app; with “Display only”, an input
such as the MacBook's microphone feeds only the spectrum of the **GR-777**. Set-up:
[docs/ir-control.md](docs/ir-control.md). Without these devices everything else works just the same.

### 🔎 YT SEARCH and LYRICS on every player
One press opens a **YouTube search** in the browser for the artist and the track playing, on the turntable, CD, radio,
tape deck, loop player and network player; **LYRICS** next to it searches the web for its lyrics.

### 🌐 English and German
Menus, hints, tooltips, settings and the built-in manual are in English or German: automatically like the Mac, or
chosen under ⚙ Settings → Language. The fronts and displays of the units stay English in both, as on the real thing.

More comforts: **radio** via TuneIn with a station directory, RDS names and the title playing; **your own files**
(MP3, WAV, …) as a CD, a record or in the loop player; **profiles** for inputs, controls, window size and position.
The detailed manual is built into the app (the “Manual” button or the `?` key).

## Units

| Unit | File | What it does |
|---|---|---|
| A-676 amplifier | `js/amp.js`, `js/aux.js` | input and record selector, bass, treble, loudness, balance, direct, ADPT loop, phono MM/MC, SPEAKERS A/B/A+B, AUX from the sound card (play or display only in the GR-777), compact view |
| GR-777 equalizer | `js/eq.js` | 10 bands per channel, presets and memories, spectrum display, tape monitor; IR to a Pioneer GR-777 |
| F-550RDS tuner | `js/tuner.js` | radio stations via TuneIn, RDS name and title playing, 36 station keys |
| PD-7700 CD player | `js/cd.js` | your own files, Spotify albums and playlists, program, repeat, CD-deck synchro; IR to a Pioneer PD-7700 |
| CT-737 MkII cassette deck | `js/deck.js`, `js/cassette.js` | recording any source as MP3, blank cassettes normal/chrome/metal, labels, Music Search, tape sounds, visible cassette |
| PL-333 turntable | `js/tt.js` | putting on as a ceremony, tonearm that snaps, track list, covers from Spotify and MP3 tags, single/LP, 33/45 rpm, NOISE, lid |
| N-737 network player | `js/np.js` | Spotify Connect with queue, favourites and cover display |
| PDL-50 loop player | `js/lt.js`, `js/yt.js`, `yt.html`, `list.html` | A-B loop, KEY/FINE, SLOW/TEMPO, MEMORY 1–4; YouTube with favourites; track list in a window of its own |
| Z-5500 (extra unit) | `js/z5500.js` | remote control for Logitech Z-5500 speakers by IR via Home Assistant |

<details>
<summary><b>Pictures of the single units</b></summary>

| | |
|---|---|
| **A-676** | <img src="docs/images/a-676.webp" alt="A-676 amplifier" width="640"> |
| **CT-737 MkII** (door open) | <img src="docs/images/ct-737.webp" alt="CT-737 cassette deck with the door open" width="640"> |
| **PDL-50** | <img src="docs/images/pdl-50.webp" alt="PDL-50 loop player" width="640"> |
| **N-737** | <img src="docs/images/n-737.webp" alt="N-737 network player" width="640"> |
| **Z-5500** | <img src="docs/images/z-5500.webp" alt="Z-5500 control" width="640"> |

The pictures show an invented test record (“Midnight Circuit”) and no real accounts.
</details>

## Installing

**Requirements:** a Mac with Apple silicon (M1 or later) and macOS 13 or later; “Mac sound through the amplifier”
from macOS 14.4. Nothing else needs to be installed on the Mac (no Python, Node, Homebrew, ffmpeg or Xcode).

1. Download the disk image `KAYATO-Stereo-System-<version>.dmg` from [Releases](../../releases).
2. Open it and drag **KAYATO Stereo System** onto the **Applications** folder.
3. The app is free and therefore not notarised by Apple. On the first start, macOS reports that it cannot be checked.
   Then go to **System Settings → Privacy & Security**, click **Open Anyway** next to “KAYATO Stereo System was
   blocked” and confirm. This is needed only once.

If you do not trust a file from the net, build the app yourself from this source code (see [Developing](#developing-and-testing)).

**Spotify (optional):** Spotify Premium and a client ID of your own from <https://developer.spotify.com>. Create an app
there, enter `http://127.0.0.1:8765/` as the redirect URI and enable “Web API” and “Web Playback SDK”.
The app asks for the client ID when connecting for the first time and keeps it only on the Mac.

## Permissions

Radio, CD, cassette, turntable, PDL-50, Spotify control and YouTube work without special permissions.
Some extra features ask macOS for permission:

| Feature | Permission |
|---|---|
| Mac sound through the amplifier | “System Audio Recording Only” → KAYATO Stereo System |
| Spectrum display with Spotify without Mac sound (optional) | “Screen & System Audio Recording” → KAYATO Stereo System, then restart the app |
| AUX on the A-676 (sound card input) | Microphone |
| IR control via Home Assistant | Local Network |

The first two are under **System Settings → Privacy & Security → Screen & System Audio Recording**.
Everything else, including taking permissions back: **[docs/permissions.md](docs/permissions.md)**. If something does not work: **[docs/faq.md](docs/faq.md)**.

## Where the data is

Everything stays on the Mac; the app has no server of its own on the net and collects no data.

| What | Where |
|---|---|
| Settings, profiles, lists, your own files | `~/Library/Application Support/KAYATO Stereo System` |
| Spotify client ID and sign-in | `~/.kayato-stereo-system/spotify.json` (readable only by you) |
| Access to Home Assistant | `ha.json` in the data folder, the token encrypted via the keychain |
| Recordings | `~/Music/KAYATO Aufnahmen` |

## Structure

```
index.html, style.css   front panels of all units and the manual (English and German)
fonts/                  fonts (SIL OFL), local
assets/                 KAYATO logo (template kayato-logo.png, from it the badge and app icon), sleeve pictures
js/i18n.js, i18n-de.js  the two languages: English in the code, German as a dictionary
js/core.js              audio context, knobs, menus, storage, file tags, unit logo
js/main.js              start, unit bar, profiles, settings, clock
js/<unit>.js            one module per unit (state, sound, display, handling)
js/cassette.js          the visible cassette in the CT-737
js/*-worklet.js         AudioWorklets: pitch, recording, Mac sound
js/spotify.js, mac.js   Spotify remote control and Mac sound
js/ha.js, aux.js        IR control and switches via Home Assistant, AUX input
js/yt.js, yt-win.js     the PDL-50's YouTube window; list.html, js/list-win.js: track list in a window of its own
desktop/main.js         main process: window, menu, hardening, helpers
desktop/server.js       local service: page, TuneIn, streams, Spotify data, recordings
desktop/ha.js           Home Assistant: access in the main process, only allowed commands
desktop/mp3-worker.js   MP3 encoding (lamejs) in a thread of its own
desktop/*.swift         helpers (Mac sound, output device, sound card input) and app icon
desktop/build.mjs       builds, hardens and signs the app
ha/broadlink/           IR codes to load into Home Assistant and a helper script (docs/ir-control.md)
docs/                   requirements, architecture, decisions, permissions, development, AI use, pictures; docs/de/: German
tests/                  tests: the service with Node, the units in the running app
```

The app is an Electron app. The page needs no framework and no build step; the sound runs through Web Audio as
through cables and sockets: each unit's output is plugged into an input socket of the amplifier.
More in [docs/architecture.md](docs/architecture.md).

## Developing and testing

You need Node.js 20 or later and the Xcode Command Line Tools (`xcode-select --install`).

```bash
cd desktop && npm ci && npm start
```

starts the app with the code from this folder (changes to the page: ⌘R). To build and put it into Applications:

```bash
cd desktop && npm run dist:install
```

Tests (the app runs with a debug port for them):

```bash
open -a "KAYATO Stereo System" --args --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1
```

```bash
node tests/server.test.mjs && node tests/run.mjs
```

Details on build, tests and release: [docs/development.md](docs/development.md).

## Contributing: adding your own units

The stack is built as a kit: each unit is a module of its own with front panel, sound and handling, and it is
plugged into a socket of the amplifier with a virtual cable. **Anyone developing the app further is warmly invited to
add units of their own**, such as a DAT recorder, a twin-well tape deck, a CD changer, a valve amplifier or the IR
control for their own stack. How to do it is in **[CONTRIBUTING.md](CONTRIBUTING.md)**. Bugs and ideas are welcome as
issues, changes as pull requests.

## Documentation

All documents are in English; German versions are in [docs/de/](docs/de/README.md).

| Document | Contents |
|---|---|
| [CONTRIBUTING.md](CONTRIBUTING.md) | contributing, adding units of your own |
| [docs/requirements.md](docs/requirements.md) | requirements (stakeholders, system, acceptance, traceability) |
| [docs/architecture.md](docs/architecture.md) | building blocks, runtime, deployment, interfaces, quality, risks |
| [docs/adr/](docs/adr/README.md) | architecture decisions |
| [docs/faq.md](docs/faq.md) | FAQ and troubleshooting: permissions, Spotify, AUX, IR control |
| [docs/permissions.md](docs/permissions.md) | macOS permissions and how to grant them |
| [docs/design-system.md](docs/design-system.md) | design: colours, fonts, parts, rules |
| [docs/development.md](docs/development.md) | developing, building, testing, releasing |
| [docs/ir-control.md](docs/ir-control.md) | controlling Pioneer and Logitech units by IR via Home Assistant |
| [docs/ai-development.md](docs/ai-development.md) | rules for development with AI assistance |
| [docs/status.md](docs/status.md) | state of work |
| [CHANGELOG.md](CHANGELOG.md) | changes per version |
| [AGENTS.md](AGENTS.md) | instructions for AI coding assistants |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | third-party components and licences |

## Notes

- **Trademarks:** KAYATO is an invented name; the app's units are styled after the late 80s and early 90s. Pioneer and
  Logitech are named only to describe which devices the optional IR control can operate; the names belong to their
  owners. The project is not affiliated with these companies.
- **Spotify** forbids recording streams. Recording Spotify via Mac sound is meant for private use only; the
  responsibility is yours.
- **YouTube** plays only through the official player; the sound is neither captured nor changed
  ([ADR-0006](docs/adr/0006-youtube-iframe.md)). YT SEARCH and LYRICS only open a search page in the browser; the app shows no lyrics itself.
- The **station search** uses an unofficial TuneIn interface.
- **Licence:** [MIT](LICENSE). Third-party components under their own licences: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
