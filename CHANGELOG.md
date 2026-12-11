# Changes

Format after “Keep a Changelog”, versions after Semantic Versioning.

## [0.7.2] – 2026-12-11

### Fixed

- CT-737: the **level meters** show Spotify tapes too. The Mac sound (Spotify plays outside the app) now enters
  the deck's playback stage instead of behind it, so meters, Dolby and the deck's PHONES get it as with your own files.
- Mac sound: a missing permission stops the retries again (the check still looked for the old German messages).

## [0.7.1] – 2026-12-11

### Fixed

- ⚙ → IR control → **Delete the token**: confirmed by a second click on the key itself; the settings stay open and
  say that the token is deleted (the separate question used to close them). An old error message is cleared.
- **Right-click menu** in text fields (Cut, Copy, Paste, Select All), e.g. to paste a new access token.

## [0.7.0] – 2026-12-11

### Added

- F-550RDS: **HOMEPAGE** key (addition next to YT SEARCH) opens the website of the station on air, as TuneIn lists
  it, in the browser, e.g. for a studio webcam; without one the display shows `NO SITE` (FR-34).
- **LYRICS** key next to YT SEARCH on PL-333, PD-7700, F-550RDS, CT-737, PDL-50 and N-737: a web search for the
  lyrics of the title playing, in the browser (FR-35). On the F-550RDS the three flat keys are now 46 px wide each.
- PDL-50: **TABS** key (left of LYRICS) searches the web for guitar tabs of the title playing (FR-36).

## [0.6.0] – 2026-12-11

### Added

- **English and German:** menus, hints, tooltips, settings, the built-in manual and the app menu in both languages;
  ⚙ Settings → Language: “Automatic” (like the Mac), “English” or “Deutsch”, switching at once without reloading
  (FR-33, [ADR-0009](docs/adr/0009-two-languages.md)). The printing and displays on the unit fronts are English in both,
  as on the real units; the last German display texts (e.g. `LOOP WIRD GELERNT`, `MEM 2 LEER`, `NUR AM GERÄT`) are now
  English (`LEARNING LOOP`, `MEM 2 EMPTY`, `ON UNIT ONLY`).
- macOS permission texts in English, with German for a German Mac.

### Changed

- **Documentation in English** as the main language, German versions in [docs/de/](docs/de/README.md) and
  [README.de.md](README.de.md); `docs/ir-steuerung.md` is now [docs/ir-control.md](docs/ir-control.md), the ADR files
  have English names.
- New [FAQ and troubleshooting](docs/faq.md): permissions after an update, silent AUX (microphone), flat spectrum
  display, Spotify without a device or muted, Home Assistant not reachable.
- About panel: “MIT License” instead of the old private-project note.
- Error messages of the main process and the helpers are English; the page shows them in the chosen language.
- Tests compare visible texts through `_t()` and pass in both languages.

## [0.5.0] – 2026-12-10

First public version.

### Included

- Stack of A-676 amplifier, GR-777 equalizer, F-550RDS tuner, PD-7700 CD player, CT-737 MkII cassette deck and
  PL-333 turntable in a transparent window; as extra units the N-737 network player, the PDL-50 loop player
  and the Z-5500 control.
- Sound path through Web Audio as through cables and sockets: input and record selection, tone controls, loudness,
  equalizer with spectrum analyser, level matching of the sources.
- Sources: radio via TuneIn, your own audio files, Spotify (Premium, your own client ID) as CD, cassette, record,
  in the N-737 and in the PDL-50, YouTube in the PDL-50 through the official player.
- Recordings to cassette as MP3 at 320 kbit/s; Mac sound through the amplifier (from macOS 14.4); SPEAKERS A/B/A+B
  chooses the output devices; listening ahead via PHONES; AUX from a sound card input.
- Optional IR control via Home Assistant and Broadlink for Pioneer PD-7700, Pioneer GR-777 and Logitech Z-5500,
  plus two switchable sockets.
- Profiles, recently chosen sources per unit, replaceable unit logo, surfaces in black, silver and gold,
  manual in the app.
- Stand-alone, hardened Mac app (Electron) for Apple silicon from macOS 13, signed ad hoc, as a disk image.
