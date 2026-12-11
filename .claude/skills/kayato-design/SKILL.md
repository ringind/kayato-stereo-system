---
name: kayato-design
description: Visual rules for the KAYATO Stereo System app (kayato-stereo-system) - colours, fonts, unit layout, controls, menus, finishes. Use before adding or restyling anything visible in index.html, style.css or a device front in js/, when matching a device to a photo, and to check a visual change with screenshots.
---

# Designing the KAYATO app

[`docs/design-system.md`](../../../docs/design-system.md) is authoritative: read it first and update it (and `docs/de/design-system.md`) where things differ.

## In short

- **Black front: model names gold (`--gold`), displays turquoise (`--vfd`)** – even if a template looks different.
- Unit = `section.unit#id`, 1140 px wide, content absolute in px; screen printing `.t` (Michroma 6 px, `--print`), keys `.btn`, knobs `Knob()`, displays `.vfd` with `.seg`/`.vt`/`.vi`/`.vtx`.
- Colours only via tokens (`--print --dim --gold --vfd --vfdg --vfdoff`), so that the silver and gold finishes follow; new parts may need an `html[data-finish] …` rule.
- Menus: `popup/menu/searchMenu/ask` from `js/core.js`, do not build your own; rows ≥ 44 px, text in English via `_t()` (German in `js/i18n-de.js`), star for favourites, “Recently chosen” via `recent`.
- Printing and displays on the fronts are English in both app languages.
- Additions small and in the unit's style, with a `title` and a sentence in the manual (both languages).
- Only fonts from `fonts/`.

## Checking

1. Have the app running with the debug port (skill `kayato-run`).
2. Screenshot of the unit: `node .claude/skills/kayato-run/scripts/shot.mjs <scratchpad>/x.png "#amp" 1.5`, look at it and compare with the template (position, size, font weight, colour).
3. Step through the finishes and take one picture each, then go back to the previous value:
   note `node .claude/skills/kayato-run/scripts/eval.mjs "Prof.devSnap().surface"`; switch with `Prof.devApply({ surface: { ...<noted>, f: 'silver' } })`, finally `Prof.devApply({ surface: <noted> })`.
4. Look at the switched-off state (`.unit.off`) and open menus as well, in both languages (`I18n.set('en'|'de')`, then back to the previous `I18n.pref()`).
5. Enter new tokens, parts or rules in `docs/design-system.md` and `docs/de/design-system.md`.
