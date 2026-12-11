# Entwickeln, bauen, testen, ausliefern

[English](../development.md) · **Deutsch**

## Werkzeuge (nur auf dem Entwickler-Mac)

| Werkzeug | Wofür | Prüfen |
|---|---|---|
| Node.js ≥ 20 mit npm | Electron, Build, Tests | `node -v` |
| Xcode Command Line Tools | `swiftc`, `codesign`, `iconutil` für Hilfsprogramme, Symbol, Signatur | `xcode-select -p` |
| Zertifikat „Apple Development“ (optional) | stabile Signatur, Freigaben bleiben erhalten | `security find-identity -v -p codesigning` |

Die fertige App braucht keins davon.

## Abhängigkeiten

In `desktop/package.json`, Versionen über `desktop/package-lock.json` festgelegt (`npm ci` installiert genau diese):

| Paket | Art | Zweck |
|---|---|---|
| `electron` 45.6.1 | Build | Laufzeit (exakte Version) |
| `@electron/packager`, `@electron/fuses`, `@electron/osx-sign` | Build | offizielle Electron-Werkzeuge für Paket, Fuses, Signatur |
| `@breezystack/lamejs` | Laufzeit | MP3-Kodierung ([ADR-0003](adr/0003-mp3-without-ffmpeg.md)) |

## Entwickeln

```bash
cd desktop && npm ci && npm start
```

`npm start` startet Electron mit dem Code aus dem Projektordner: Die Oberfläche kommt direkt aus dem Repo, Änderungen
an `js/`, `index.html`, `style.css` sind nach „Darstellung → Neu laden“ (⌘R) sichtbar. Die Swift-Hilfsprogramme werden
in diesem Modus bei Bedarf nach `desktop/bin/` übersetzt. Änderungen an `desktop/main.js` oder `server.js` brauchen einen Neustart.

### Texte und Sprachen

Sichtbare Texte außerhalb der Gerätefronten werden englisch mit `_t('…')` geschrieben (Platzhalter `{name}`, Mehrzahl
mit `_t.n(n, '{n} track', '{n} tracks')`) und bekommen einen deutschen Eintrag in `js/i18n-de.js`. Statische Texte in
`index.html` stehen englisch in `title`, `aria-label`, `placeholder` oder in mit `data-t` markierten Elementen;
`I18n.apply()` übersetzt sie. Texte auf Fronten und Anzeigen bleiben englisch und laufen nicht durch `_t`. Die
Anleitung in `index.html` gibt es in beiden Sprachen (`<div class="nl" lang="en">` und `lang="de"`). Hintergrund:
[ADR-0009](adr/0009-two-languages.md).

## Bauen

```bash
cd desktop && npm run dist           # baut nach desktop/dist/
cd desktop && npm run dist:install   # und installiert nach /Applications
```

`build.mjs` stellt den App-Inhalt zusammen, übersetzt die Hilfsprogramme, erzeugt das Symbol aus
`assets/kayato-icon.webp`, paketiert, setzt die Fuses, signiert und prüft die Signatur. Ablauf und Gründe:
[ADR-0005](adr/0005-packaging-and-fuses.md). Neue Dateien der Oberfläche müssen in der Liste `WEB` in `build.mjs` stehen
(Ordner `js/`, `fonts/`, `assets/` werden ganz übernommen).

Vor dem Installieren die laufende App beenden (⌘Q), sonst ersetzt der Build sie unter dem laufenden Prozess.

### Disk-Image für einen anderen Mac

```bash
cd desktop && npm run dist:dmg
```

erzeugt zusätzlich `desktop/dist/KAYATO Stereo System-<Version>.dmg` (APFS, komprimiert, mit dem Zertifikat signiert,
sonst ad hoc).
Darin liegen die App und ein Verweis „Programme“: Image öffnen, App auf „Programme“ ziehen, Image auswerfen.
Weil die App nicht notarisiert ist, verlangt Gatekeeper auf dem anderen Mac beim ersten Start einmal „Dennoch öffnen“
([permissions.md](permissions.md#gatekeeper-beim-ersten-start)); dort müssen auch die Freigaben neu erteilt werden.
Für eine Veröffentlichung `npm run dist:release` nehmen (siehe unten): Ein mit dem eigenen Zertifikat signiertes
Image enthält dessen Namen.

## Testen

1. Dienst ohne App (kein Netz nötig): `node tests/server.test.mjs`
2. Alles in der laufenden App: App mit Debug-Port starten, dann die Testsuite.

```bash
open -a "KAYATO Stereo System" --args --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1
```

```bash
node tests/run.mjs
```

`run.mjs` prüft zuerst die Syntax aller Skripte, führt `server.test.mjs` aus und dann jede `tests/*.test.js` in der Seite.
Die Tests stellen Lautstärke, Listen und Einstellungen danach wieder her. Optionen: `node tests/run.mjs lt` (nur Tests mit
„lt“ im Namen), `--spotify` (auch Tests, die kurz Spotify abspielen), `--port 9222`.

Ein neuer Test ist eine Datei `tests/<name>.test.js` mit `async T => { … }` und `T.check`, `T.near`, `T.w`, `T.skip`;
`// tags: spotify` macht ihn optional. Sichtbare Texte mit `_t('…')` vergleichen, nicht mit festem Text, damit der Test
in beiden Sprachen läuft; die Suite einmal je Sprache laufen lassen (⚙ → Sprache). Tests des PL-333 brauchen den eingeblendeten Plattenspieler.

Abnahme nach einem Build: Prüfschritte P-1 bis P-6 in [requirements.md](requirements.md#5-abnahme-prüfschritte).

## Bilder für die Doku

Die Bildschirmfotos in `docs/images/` (WebP) zeigen die Oberfläche mit einer erfundenen Testplatte und ohne
angemeldete Konten, damit keine persönlichen Daten und keine fremden Cover in der Doku landen. Aufgenommen werden
sie nicht in der laufenden App, sondern in einem eigenen Chrome ohne Fenster, der die Oberfläche von einem lokalen
Testserver lädt (`python3 -m http.server 8799 --bind 127.0.0.1` im Projektordner, Chrome mit
`--headless=new --remote-debugging-port=9444 --user-data-dir=<leerer Ordner>`). Über das DevTools-Protokoll werden
Geräte eingeblendet, die Testplatte aufgelegt und Ausschnitte mit `Page.captureScreenshot` gespeichert, danach mit
`cwebp -q 82` verkleinert. Die Wiedergabe in der App läuft dabei ungestört weiter.

## Veröffentlichen (Release)

1. Version in `desktop/package.json` erhöhen (SemVer: Hauptversion bei Umbauten, Neben- bei Funktionen, Patch bei
   Fehlern), dann `npm install --package-lock-only` in `desktop/`.
2. `CHANGELOG.md` und [status.md](../status.md) ergänzen.
3. `npm run dist:install`, Tests und Prüfschritte durchlaufen.
4. Disk-Image ad hoc signiert bauen (ohne persönliches Zertifikat):

   ```bash
   cd desktop && npm run dist:release
   ```

5. Commit, Tag `vX.Y.Z`, Push, dann ein GitHub-Release mit dem Disk-Image und den Notizen aus dem CHANGELOG:

   ```bash
   cp "desktop/dist/KAYATO Stereo System-X.Y.Z.dmg" KAYATO-Stereo-System-X.Y.Z.dmg   # GitHub ersetzt Leerzeichen sonst durch Punkte
   gh release create vX.Y.Z KAYATO-Stereo-System-X.Y.Z.dmg --title "KAYATO Stereo System X.Y.Z" --notes-file <notizen>
   ```

Es gibt keine Verteilung über den App Store und keine Notarisierung ([ADR-0004](adr/0004-signing.md)).

## Electron aktualisieren

Electron bringt Chromium mit; Sicherheitsupdates kommen nur mit neuen Electron-Versionen.

```bash
cd desktop && npm install --save-exact -D electron@45 && npm run dist:install
```

Danach die Tests laufen lassen. Ein Sprung der Hauptversion (z. B. 46) braucht einen Blick in die Breaking Changes
von Electron, vor allem zu Fenstern, `desktopCapturer` und `setDisplayMediaRequestHandler`.

## Daten zurücksetzen

| Was | Wo |
|---|---|
| Einstellungen, Listen, eigene Dateien | `~/Library/Application Support/KAYATO Stereo System` |
| Spotify-Client-ID und Anmeldung | `~/.kayato-stereo-system/spotify.json` |
| Aufnahmen | `~/Music/KAYATO Aufnahmen` |
| macOS-Freigaben | [permissions.md](permissions.md#freigaben-zurücknehmen) |
