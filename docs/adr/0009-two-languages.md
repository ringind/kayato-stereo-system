# ADR-0009: Two languages: English in the code, German as a dictionary

Status: accepted · 2026-12-11

## Context
The app and its documentation were German only. English is to become the main language, German the alternative, in
the app chosen under ⚙ Settings and by default following the Mac's language. The printing and displays on the unit
fronts stay English in both languages, as on the real units.

## Decision
- **Code and page carry the English text.** `js/i18n.js` provides `_t(text, values)` with `{name}` placeholders and
  `_t.n(n, one, many)` for plurals; `js/i18n-de.js` maps English to German (`I18n.DE`). A missing entry shows the English text.
- The static page (`index.html`, `list.html`, `yt.html`) is English; `I18n.apply()` translates `title`, `aria-label`,
  `placeholder` and elements marked `data-t` in both directions, so the language can change without reloading.
- Choice in `localStorage` `kayato.lang` (`auto` · `en` · `de`); `auto` = the first preferred language of the Mac
  (`navigator.languages`). A change fires the event `langchange`; menus and views draw themselves anew.
- The built-in manual exists twice (`<div class="nl" lang="en">` / `lang="de"`); CSS shows the one matching `html[lang]`.
- The main process speaks English (errors of `desktop/ha.js`, the Swift helpers); the page translates their messages.
  The app menu follows the page's language through `window.kayato.setLang`; macOS permission texts come from
  `Info.plist` (English) and `de.lproj/InfoPlist.strings` (German).
- Texts on the fronts and displays (`NO HA`, `SELECT SOURCE`, `MEM 2 EMPTY` …) are never translated.
- Docs: English in `docs/`, `README.md`, `CONTRIBUTING.md`; German in `docs/de/` and `README.de.md`, kept in step.

## Consequences
- New visible texts are written in English with `_t()` and get a German entry in `js/i18n-de.js`.
- Tests compare with `_t(…)` instead of fixed German text, so they pass in both languages.
- Folder and file names on the Mac stay as they were (`~/Music/KAYATO Aufnahmen`), so existing data keeps working.
