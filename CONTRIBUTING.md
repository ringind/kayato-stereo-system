# Contributing

**English** · [Deutsch](docs/de/CONTRIBUTING.md)

Great that you want to join in! Bugs and ideas are welcome as **issues**, changes as **pull requests**.
The code, its comments and the documentation are in English; the app shows everything around the units in English or
German, and German versions of the documentation are kept in [docs/de/](docs/de/README.md).

## Adding units of your own

**Anyone developing the app further is explicitly invited to add units of their own**, such as a DAT recorder, a CD
changer, a twin cassette deck, a valve amplifier, a reel-to-reel or the IR control for their own stack. The stack is
built as a kit; a new unit needs no change to the others.

This is how a unit is built (examples to learn from: `js/tuner.js` for a simple unit, `js/np.js` for an extra unit):

1. **Front panel** in `index.html`: a `<section class="unit" id="…">`, 1140 px wide, all controls placed absolutely in
   px. Fonts, colours, knobs and displays after [docs/design-system.md](docs/design-system.md), so that the unit fits
   the others (black, silver and gold, logo place `.logo`, model name `.model`). Printing and displays are English.
2. **Module** `js/<unit>.js` with an object holding state, sound, display and handling, included with a `<script>`
   before `js/main.js`. Save the state with `store.get/set` so that it survives a restart.
3. **Sound:** the unit creates a Web Audio output (`out`) and plugs it into a socket of the A-676 (`Amp.sock.<input>`)
   in `Amp.wire()` (`js/amp.js`), like a cable. A new input goes into `Amp.INPUTS` and onto the input selector.
   Recording, tone controls, equalizer and level matching then work by themselves.
4. **Registering:** in `UNITS` in `js/main.js` (name in the “Units ▾” menu, order, showing and hiding) and, if the unit
   has settings, in `DEV` next to it, so that they end up in profiles.
5. **Texts:** everything around the front (menus, hints, tooltips) in English with `_t('…')` and a German entry in
   `js/i18n-de.js`; tooltips in `index.html` in English (`title`), with the German in `js/i18n-de.js` too
   ([ADR-0009](docs/adr/0009-two-languages.md)).
6. **Manual:** a section in the manual at the end of `index.html` (key `?` in the app), in the English and the German block.
7. **Test** `tests/<unit>.test.js` (built like the other tests; run with `node tests/run.mjs <unit>`; compare texts
   with `_t('…')`), plus `CHANGELOG.md` and, if the unit can do something new, a requirement in
   [docs/requirements.md](docs/requirements.md).
8. Enter new files of the page outside `js/`, `fonts/` and `assets/` in `WEB` in `desktop/build.mjs`.

**IR devices:** learn the commands in Home Assistant, add the codes in `ha/broadlink/`, enter the device in `DEVICES`
in `desktop/ha.js` and call `HA.send('<device>', '<command>')` in the module. Details:
[docs/ir-control.md](docs/ir-control.md).

## Rules

- **No trademarks of other makers** on the front panels: units carry the replaceable unit logo (`.logo`) and model
  names of their own. Maker names belong only in the description of which devices an IR control operates.
- **No secrets and no personal data** in code, commits or pictures (screenshots with test data, without your own accounts).
- The Electron app's **security** stays: `contextIsolation`, `sandbox`, no `nodeIntegration`, fuses as in
  `desktop/build.mjs`. New calls into the main process only via `desktop/preload.js`, with checked arguments.
- **YouTube** only through the official IFrame player; do not capture or change the sound ([ADR-0006](docs/adr/0006-youtube-iframe.md)).
- Larger architecture questions get an ADR in `docs/adr/`.
- Documentation changes go into the English document and its German version in `docs/de/`.

## Developing

Setting up, starting, building and testing: [docs/development.md](docs/development.md). In short:

```bash
cd desktop && npm ci && npm start
```

By submitting a contribution you agree that it is under this project's [MIT License](LICENSE).
