# Design system

**English** · [Deutsch](de/design-system.md)

As of 2026-12-11 · source of the values: [`style.css`](../style.css), surface controls in `js/main.js` (`FIN`, `SURF0`, `applySurf`)

The app shows a hi-fi stack that **looks as if photographed from the front, yet every switch works**.
Style: late 80s, black anodised, brushed aluminium, tiny screen printing. Where a template and this document differ,
the fixed rules below apply.

## 1 Fixed rules

1. **Black front: model names gold, displays turquoise**, even if a template looks different.
2. Every unit is **1140 px wide**; the rack `#rack` is 1160 px wide and is scaled to the window as a whole. Inside a unit everything is placed **absolutely in px** (`.unit * { position: absolute }`); measurements come from the photos.
3. Labels sit **on** the front like screen printing (`.t`), not inside keys, when they are above or below the control.
4. Controls follow the style of the units of the time. Extra functions get an **unobtrusive addition** in the unit's style (e.g. COMPACT on the A-676, YOUTUBE on the PDL-50) and a sentence in the manual.
5. Everything that is not part of a unit front (header, menus, manual) is **restrained dark grey with gold as the accent**.
6. Only local fonts from `fonts/` (OFL), no web fonts, no pictures from the net.
7. **Printing and displays on the fronts are English in both app languages**; only what lies around the units is translated ([ADR-0009](adr/0009-two-languages.md)).

## 2 Colours (tokens)

| Token | Value (black) | Use |
|---|---|---|
| `--print` | `#d4b26a` | screen printing and key labels |
| `--dim` | `#9a8253` | weaker printing (scales, secondary labels, `.t.d`) |
| `--gold` | `#ddb866` | model names (`.model`), script lettering (`.script`), logo accents |
| `--vfd` | `#52f0d4` | lit display segments (turquoise) |
| `--vfdg` | `rgba(40,230,200,.7)` | glow around lit segments (`text-shadow`) |
| `--vfdoff` | `rgba(80,240,210,.08)` | unlit segments, just about visible |
| `--alu`, `--brush`, `--refl` | gradients/SVG noise | base colour, brushing and studio light of the fronts |
| `--lit` | 0…1 | strength of the light edges (brightness control) |

Fixed colours outside the tokens:

- LED off `#3a0d10`, on red `#ff2a35` (`.led.on`), green `#5cff7a` (`.led.g.on`); blinking `.led.blink.on`.
- Focus ring everywhere `2px solid #f6c76b`.
- Menus: surface `#1d1d1f`, border `#444`, title `#f0c46a`, text `#eee`, secondary text `#999`, subheading `#8d8b86`.
- App background: radial gradient `#3a3836 → #0e0e0e`.

### Surfaces (finish)

Chosen under ⚙: **black** (default, no attribute), **silver** (`html[data-finish="silver"]`), **gold** (`html[data-finish="gold"]`).
The light finishes set `--print`, `--dim`, `--gold` dark and provide the metal steps `--mh` (light) `--mm` `--ml` `--me` `--mk` and `--tick`;
keys, knobs, sliders and the logo badge have their own `html[data-finish] …` rules for this. `applySurf()` in `js/main.js` turns
brightness (`b`) and contrast (`c`) of the fronts into `--alu`, `--brush`, `--refl`, `--lit`. Always check new elements in all three finishes.

## 3 Type

| Role | Font | Class / place |
|---|---|---|
| Screen printing of the fronts (like Eurostile Extended) | Michroma 6 px, slightly strengthened by `-webkit-text-stroke` | `.t`, centred `.t.c` |
| Keys, display texts, interface | Archivo Narrow 400/600/700 | `.btn` 7.5 px capitals, `.vt`, `.vi`, header 15 px |
| Model names (A-676 …) | Marcellus 19 px (round zero) | `.model` |
| Script “Reference Stereo Amplifier” | Pinyon Script 36 px | `.script` |
| Logo lettering (standard logo, `assets/kayato-badge.webp`) | Russo One | `.logo img.badge`; your own logo is set under ⚙ Settings → Unit logo (`Logo` in `js/core.js`) |
| Segment displays | `DSEG7` if installed, otherwise Share Tech Mono | `.seg`, `.vtx`, input fields in menus |
| Handwriting (cassette labels) | Caveat 600 | labels in the CT-737 |
| Serif fallback | Cormorant Garamond | fallback for `.model` |

`DSEG7` is not in `fonts/`; the displays then use Share Tech Mono. A new font goes into `fonts/` and `fonts/fonts.css` only with an OFL licence.

## 4 Layout

- `header` with title, short text and `.appbar` (Units ▾, profiles, ⚙, ?). Pressed/open buttons: gold gradient `#f0cf86 → #c99a45`, text `#1a1408`.
- `#view` > `#stage` > `#rack` (1160 px, `transform: scale`, the view adapts to the window; zoom in the browser case).
- Units `section.unit#<id>`, order changeable: `#tt` PL-333 · `#eq` GR-777 · `#tuner` F-550RDS · `#cd` PD-7700 · `#deck` CT-737 · `#lt` PDL-50 · `#np` N-737 · `#amp` A-676. Height per unit in the `style` attribute (194–404 px).
- `.unit.off`: switched off, displays dark. Below the stack `.feet` with `.spike` and `.shelf`.
- Manual `.notes` with one block per language (`.nl[lang]`, grid of `section`, one per unit) and tooltip `#tip`.

## 5 Parts

| Part | Classes | Notes |
|---|---|---|
| Key | `.btn`, variants `.pw` (power), `.round` (gold, round), `.slim`, `.key`; pressed `.down`/`:active` | text 7.5 px capitals in `--print`; `.s` = symbol line below; symbols `.stopsq`, `.recdot`, `.mute` |
| LED | `.led` + `.on`, `.g`, `.blink` | 5 px; sits above or next to the key |
| Unit logo | `.logo img.badge` (all fronts, Z-5500 too at 64 px width), `#lidBadge img` (PL-333 lid), `#npBig .brand img` | one picture for all places: standard `assets/kayato-badge.webp` or your own logo (`kayato.logo`, at most 1040 × 320 px, WebP); tinted gold by a CSS filter on the PL-333 and with the gold front |
| IR key | `.btn.slim` 70.8 × 14 px, text 6 px, `.led` on the right inside it (`pointer-events:none`) | GR-777 in place of the sensor window, PD-7700 at the same place above POWER; same shape on both units |
| Knob | `.knob` (+ `.big`, `.gold`, `.plain`), cap `.cap`, line `.cap i`; scale via `ringLabels()` | operated by dragging, wheel, arrow keys, double-click = centre |
| Slider / fader | `.fader .fk`, `.slide`, `.rocker .rk` (EQ rockers), `.rng` (range input) | |
| Display (VFD) | `.vfd` (glass with reflection), inside `.seg` (digits), `.vt` (word segments, `.on` lights up), `.vi` (indicators), `.vtx` (scrolling text, `nowLine()`) | off = `--vfdoff`, on = `--vfd` + `--vfdg` |
| Socket | `.jack`, `.jack.in` | headphones |
| Menu | `.pop`, title `.pop-t`, rows `button` with `small`, search field `form.srch`, list `.srch-list`, subheading `.srch-h`, star `.star`/`.star.on`, tick `button.chk[aria-checked]`, setting rows `.setrow`, `.opt`, finish and language choice `.finrow` (`.fin`, `.fin.lang`) | rows at least 44 px high; created with `popup()`, `menu()`, `searchMenu()`, `ask()` |
| Large N-737 view | `#npBig` | a design of its own (cover, system font), like a streaming screen |

### Selection menus with search (`searchMenu`)

Order from the top: search field → **“Recently chosen”** (`recent`, if any) → `top` (e.g. “Playing: …”) → own list with heading (`ownTitle`) → hits of the online search (`searchTitle`) → `foot` (set up, sign out). Favourites get the star on the right of the row.

## 6 Motion and sound

- Keys give 1 px when pressed; relays, transports and doors move like mechanical parts (tray, cassette well, lid, tonearm).
- Lit displays glow (text shadow); no gradients or animations in displays that would be untypical for units of the time.
- Clicks and relays are quiet sounds (`A.click`); no system sounds.
- PL-333: putting on, turning over and taking off a record happen slowly and by hand (`TT.ceremony`): the lid opens, the sleeve slides next to the unit, the record floats onto the platter with a shadow that grows and then shrinks, a soft plop on landing. Meanwhile the turntable takes no input. The light reflection on the record stands still; only the grooves turn.
- PL-333: the tonearm is drawn from above (bearing block with brushed aluminium brackets, counterweight with knurled ring, off-centre neck, headshell turned by 27°); the stylus sits below the mark on the stylus guard, its position comes from the same geometry (`TT.HS`).
- PL-333: the plinth is a plane tilted by 68.9° without perspective (cos = 0.36); the acrylic lid is a flat box open at the bottom in the same 3-D plane (`#lid`, `#lidBox`, faces `.lf`), as high as the front, with the badge on the lid. Lid open: the lid swings up on the rear hinges, and at the same time the view tilts into the top view (`#tt.top`); the rest of the stack moves down and scrolls. A record-sized sleeve next to the unit, with artist and title; the wear comes from the owner's pictures (`assets/sleeve-lp.webp`, `assets/sleeve-single.webp` and four more each, `-1` to `-4`, 1024 px from LP-overlay*.png/Single-overlay*.png; one at random per record): their outline crops the cover, the picture lies on top. The TITLE switch (key with red LED below SIZE) hides the lettering on sleeve and label. The tonearm rests vertically, a black target line on the white front of the cartridge (where the stylus sits); raised half as high as before, the shadow exactly at the landing point, a light arc on the groove below. One light groove fewer per side than tracks. Sticker centred below and below the platter rim. Grooves fill each side up to just before the run-out groove. Tonearm, anti-skate, sticker (original text) and ARM ELEVATION from close-ups. NOISE (addition) centred below PLAY/STOP. Wrong speed: ±4 semitones; your own files in tempo too, Spotify via Mac sound only in pitch.

## 7 Accessibility

- Every unit has an `aria-label` with unit type and model; keys have a `title` (a tooltip that says what the key does).
- Everything reachable by keyboard, visible focus ring; menu rows ≥ 44 px; states via `aria-pressed`/`aria-checked`.
- Interface texts in English or German (⚙ → Language, `html[lang]` follows); unit labels are English like hi-fi units of the time.

## 8 Do / Don't

| Do | Don't |
|---|---|
| measure sizes and positions on a template, then set them in px | flexbox/grid inside a unit front (except `.flow`) |
| colours via the tokens, so that silver and gold follow | fixed colours for printing, gold or displays |
| new functions as a small addition in the unit's style | modern UI elements (toggles, cards, icons) on the fronts |
| check every visible change by screenshot in all finishes and both languages | white model names or red displays because a template looks that way |
| write texts around the units in English with `_t()` and a German entry | German text in the code, or translated texts on the fronts |

## 9 Checking

Screenshots from the running app: skill `kayato-run` (`scripts/shot.mjs`); design rules in the workflow: skill `kayato-design`.
- HOMEPAGE (addition on the F-550RDS): a flat key like YT SEARCH; YT SEARCH, LYRICS and HOMEPAGE 46 px wide each (5.5 px type), from the left edge of MPX MODE to the right edge of RF ATT.
- LYRICS (addition on the six units with YT SEARCH): the same flat key next to it (PL-333 40 px left of YT SEARCH, PD-7700 left of YT SEARCH, PDL-50 left of it below PLAY/PAUSE, N-737 below it, LIST shortened to 16 px); on the CT-737 a normal key “LYRICS” below YOUTUBE SEARCH.
- TABS (addition on the PDL-50): the same flat key left of LYRICS, below ▶▶.
- YT SEARCH (addition on six units): a flat key (`btn slim`, 6 px type) next to or below the LIST/TITLE key; on the CT-737 a normal key “SEARCH” printed “YOUTUBE” like “TITLE / LIST”.
