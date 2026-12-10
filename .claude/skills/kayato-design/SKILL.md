---
name: kayato-design
description: Visual rules for the KAYATO Stereo System app (kayato-stereo-system) - colours, fonts, unit layout, controls, menus, finishes. Use before adding or restyling anything visible in index.html, style.css or a device front in js/, when matching a device to a photo, and to check a visual change with screenshots.
---

# Gestaltung der KAYATO-App

Maßgeblich ist [`docs/design-system.md`](../../../docs/design-system.md): zuerst lesen, bei Abweichungen nachziehen.

## Kurz

- **Schwarze Front: Modellnamen gold (`--gold`), Anzeigen türkis (`--vfd`)** – auch wenn eine Vorlage anders wirkt.
- Gerät = `section.unit#id`, 1140 px breit, Inhalte absolut in px; Siebdruck `.t` (Michroma 6 px, `--print`), Tasten `.btn`, Regler `Knob()`, Anzeigen `.vfd` mit `.seg`/`.vt`/`.vi`/`.vtx`.
- Farben nur über Tokens (`--print --dim --gold --vfd --vfdg --vfdoff`), damit die Finishes Silber und Gold mitziehen; neue Bauteile brauchen ggf. eine `html[data-finish] …`-Regel.
- Menüs: `popup/menu/searchMenu/ask` aus `js/core.js`, nicht selbst bauen; Zeilen ≥ 44 px, deutscher Text, Stern für Favoriten, „Zuletzt gewählt“ über `recent`.
- Zusätze klein und im Stil des Geräts, mit `title` und Satz in der Anleitung.
- Nur Schriften aus `fonts/`.

## Prüfen

1. App mit Debug-Port laufen lassen (Skill `kayato-run`).
2. Screenshot des Geräts: `node .claude/skills/kayato-run/scripts/shot.mjs <scratchpad>/x.png "#amp" 1.5`, ansehen und mit der Vorlage vergleichen (Lage, Größe, Schriftgewicht, Farbe).
3. Finishes durchschalten und je ein Bild machen, danach zurück auf den vorigen Wert:
   `node .claude/skills/kayato-run/scripts/eval.mjs "Prof.devSnap().surface"` merken; umschalten mit `Prof.devApply({ surface: { ...<gemerkt>, f: 'silver' } })`, zum Schluss `Prof.devApply({ surface: <gemerkt> })`.
4. Ausgeschalteten Zustand (`.unit.off`) und offene Menüs mit ansehen.
5. Neue Tokens, Bauteile oder Regeln in `docs/design-system.md` eintragen.
