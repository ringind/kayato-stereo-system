---
name: kayato-change
description: Workflow and code conventions for any feature or fix in kayato-stereo-system (KAYATO Stereo System app) - requirements first, then code, tests, manual, changelog, version, commit. Use before changing js/, index.html, style.css or desktop/ in kayato-stereo-system, and when resuming unfinished work there after a /clear.
---

# Changes to the KAYATO app

Read first: `AGENTS.md` (fixed rules) and `docs/status.md` (where the work stands). With the maintainer: German; code, comments, commits and docs: English (German versions of the docs in `docs/de/`).

## Workflow

1. **Requirement** in `docs/requirements.md`: new `FR-n`/`NFR-n` in EARS form (“When …, the app shall …”) with priority (MUST/SHOULD/MAY), origin (`StR-n`) and evidence; for a new goal a `StR-n`; test step `P-n` and a row in the traceability table (section 6). Update the “As of” line and version. Same change in `docs/de/requirements.md`.
2. **Architecture question?** ADR in `docs/adr/NNNN-title.md` (Nygard: context, decision, consequences), entered in `docs/adr/README.md`; German version in `docs/de/adr/`.
3. **Code** (conventions below). Enter new files of the page in `WEB` in `desktop/build.mjs`.
4. **Test** `tests/<topic>.test.js`, run with the skill `kayato-run`, in both languages for visible texts. Check anything visible by screenshot (skill `kayato-design`).
5. **Manual** in `index.html` (section `.notes`, one `<li>` per function, short sentences) in the English **and** the German block (`.nl[lang]`), and, if affected, `README.md`/`README.de.md`, `docs/*.md`/`docs/de/*.md`.
6. **CHANGELOG.md** (Keep a Changelog, English), **version** in `desktop/package.json` (SemVer: feature = minor) and `cd desktop && npm install --package-lock-only`.
7. Rebuild and install the app (tell the maintainer first), run all tests.
8. **Commit** only your own files, message in English, last line the assistant's `Co-Authored-By:`; tag `vX.Y.Z`. **Push only after an explicit OK.**
9. Update `docs/status.md` (version, open points).

## Code conventions

- No framework, no build step for the page: one global object per unit (`Amp` in `js/amp.js`, `EQ`, `Tuner`, `CD`, `Deck`, `TT`, `LT` = PDL-50, `NP` = N-737), each with `init()`, `ui()`, `save()`.
- **Texts:** everything around the units in English with `_t('text {name}', { name })` and `_t.n(n, '{n} track', '{n} tracks')` from `js/i18n.js`, German in `js/i18n-de.js` (key = the exact English text). Static texts in `index.html` in English in `title`/`aria-label`/`placeholder` or with `data-t`. Printing and displays on the fronts (`say()`, `flash()`, `.vtx`) stay English and are not passed through `_t`. Views that hold text listen to `langchange`.
- **Storage**: `store.get(key, default)` / `store.set(key, value)` from `js/core.js` (localStorage `kayato.<key>`, objects are merged with the default). Save every setting as soon as it changes.
- **Your own audio files**: `Media.put/get/files` (IndexedDB). `Media.prune()` deletes files whose `"key":"file:…"` no longer appears in any `kayato.*` value; whoever wants to keep files stores their keys in a `kayato.*` value. Regular backups via `Media.hooks.push(fn)` (every 5 s and on closing).
- **Profiles** (`js/main.js`): `AMP_KEYS` for the A-676, `DEV` for all other units (`[get, set]`, `set` calls `<unit>.setProf(v)`). A new setting of a unit → add it to the key list in `DEV`; power switches, media and memory keys do not belong there. `window.Prof` for tests.
- **Selection menus**: `searchMenu(anchor, title, { recent, top, ownTitle, load, search, searchTitle, foot, placeholder })` in `js/core.js`; `recent` appears as “Recently chosen” at the very top; rows `{ label, sub, action, star: { on, toggle } }`. Simple menus: `menu()`, input: `ask()`.
- Controls: `on(selector, fn)` for clicks, `Knob(el, opts)` → `{ value, set(v, fire) }`, `Slider`, `ringLabels`.
- **Security**: `contextIsolation`, `sandbox`, no `nodeIntegration`; access to macOS only via `desktop/preload.js` → `window.kayato`. Never change the bundle ID `local.kayato.stereo` or port 8765. The main process answers in English; the page translates.
- **YouTube** only through the IFrame player in `yt.html`, never capture the sound (ADR-0006). Spotify only via Web API and Web Playback SDK.
- No secrets or personal data in code, tests, commits.
