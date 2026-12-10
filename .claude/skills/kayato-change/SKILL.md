---
name: kayato-change
description: Workflow and code conventions for any feature or fix in kayato-stereo-system (KAYATO Stereo System app) - requirements first, then code, tests, manual, changelog, version, commit. Use before changing js/, index.html, style.css or desktop/ in kayato-stereo-system, and when resuming unfinished work there after a /clear.
---

# Änderungen an der KAYATO-App

Zuerst lesen: `AGENTS.md` (feste Regeln) und `docs/status.md` (wo die Arbeit steht). Sprache mit dem Nutzer und in `docs/`: Deutsch; Code-Kommentare: Englisch.

## Ablauf

1. **Anforderung** in `docs/requirements.md`: neue `FR-n`/`NFR-n` in EARS-Form („Wenn …, soll die App …“) mit Priorität (MUSS/SOLL/KANN), Herkunft (`StR-n`) und Nachweis; bei neuem Ziel eine `StR-n`; Prüfschritt `P-n` und Zeile in der Rückverfolgungstabelle (Abschnitt 6). „Stand“-Zeile und Version anpassen.
2. **Architekturfrage?** ADR in `docs/adr/NNNN-titel.md` (Nygard: Kontext, Entscheidung, Folgen) und in `docs/adr/README.md` eintragen.
3. **Code** (Konventionen unten). Neue Dateien der Oberfläche in `WEB` in `desktop/build.mjs` eintragen.
4. **Test** `tests/<thema>.test.js`, ausführen mit dem Skill `kayato-run`. Sichtbares per Screenshot prüfen (Skill `kayato-design`).
5. **Anleitung** in `index.html` (Abschnitt `.notes`, ein `<li>` je Funktion, kurze Sätze) und, wenn betroffen, `README.md`, `docs/*.md`.
6. **CHANGELOG.md** (Keep a Changelog, deutsch), **Version** in `desktop/package.json` (SemVer: Funktion = Minor) und `cd desktop && npm install --package-lock-only`.
7. App neu bauen und installieren (vorher Bescheid sagen), alle Tests laufen lassen.
8. **Commit** nur der eigenen Dateien, Nachricht deutsch, letzte Zeile `Co-Authored-By:` des Assistenten; Tag `vX.Y.Z`. **Pushen nur nach ausdrücklichem OK.**
9. `docs/status.md` nachziehen (Version, offene Punkte).

## Code-Konventionen

- Kein Framework, keine Build-Stufe für die Oberfläche: ein globales Objekt je Gerät (`Amp` in `js/amp.js`, `EQ`, `Tuner`, `CD`, `Deck`, `TT`, `LT` = PDL-50, `NP` = N-737), je mit `init()`, `ui()`, `save()`.
- **Speichern**: `store.get(key, default)` / `store.set(key, value)` aus `js/core.js` (localStorage `kayato.<key>`, Objekte werden mit dem Default gemischt). Jede Einstellung sofort beim Ändern speichern.
- **Eigene Audiodateien**: `Media.put/get/files` (IndexedDB). `Media.prune()` löscht Dateien, deren `"key":"file:…"` in keinem `kayato.*`-Wert mehr vorkommt; wer Dateien behalten will, speichert ihre Schlüssel in einem `kayato.*`-Wert. Regelmäßige Sicherungen über `Media.hooks.push(fn)` (alle 5 s und beim Schließen).
- **Profile** (`js/main.js`): `AMP_KEYS` für den A-676, `DEV` für alle anderen Geräte (`[get, set]`, `set` ruft `<Gerät>.setProf(v)`). Neue Einstellung eines Geräts → in die Schlüsselliste von `DEV` aufnehmen; Netzschalter, Medien und Speichertasten gehören nicht hinein. `window.Prof` für Tests.
- **Auswahlmenüs**: `searchMenu(anchor, title, { recent, top, ownTitle, load, search, searchTitle, foot, placeholder })` in `js/core.js`; `recent` erscheint als „Zuletzt gewählt“ ganz oben; Zeilen `{ label, sub, action, star: { on, toggle } }`. Einfache Menüs: `menu()`, Eingaben: `ask()`.
- Bedienelemente: `on(selector, fn)` für Klicks, `Knob(el, opts)` → `{ value, set(v, fire) }`, `Slider`, `ringLabels`.
- **Sicherheit**: `contextIsolation`, `sandbox`, keine `nodeIntegration`; Zugriff auf macOS nur über `desktop/preload.js` → `window.kayato`. Bundle-ID `local.kayato.stereo` und Port 8765 nie ändern.
- **YouTube** nur über den IFrame-Player in `yt.html`, Ton nie abgreifen (ADR-0006). Spotify nur über Web API und Web Playback SDK.
- Keine Geheimnisse oder persönlichen Daten in Code, Tests, Commits.
