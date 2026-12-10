---
name: kayato-run
description: Build, install, start, test and inspect the "KAYATO Stereo System" macOS app (kayato-stereo-system). Use whenever a change in kayato-stereo-system has to be seen or tested in the real app: rebuilding /Applications/KAYATO Stereo System.app, starting it with the debug port, running tests/run.mjs, evaluating JS in the running page, taking screenshots of a unit, measuring CPU, or making the .dmg.
---

# App bauen, starten, testen, ansehen

Alle Befehle aus dem Repo-Wurzelordner `kayato-stereo-system/`. Skripte dieses Skills: `.claude/skills/kayato-run/scripts/`.

## Vorher Bescheid sagen

Beenden, Neubauen und Neustarten unterbrechen die Wiedergabe. **Das dem Nutzer vorher sagen** (AGENTS.md).

## Neu bauen und installieren

```bash
osascript -e 'quit app "KAYATO Stereo System"'; sleep 3
cd desktop && node build.mjs --install 2>&1 | grep "✓\|rror"; cd ..
open -a "/Applications/KAYATO Stereo System.app" --args --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1
sleep 10
```

- `node build.mjs` baut nur nach `desktop/dist/`, `--install` kopiert nach `/Applications`, `--dmg` erzeugt zusätzlich `dist/KAYATO Stereo System-<Version>.dmg`.
- Der Build signiert mit dem „Apple Development“-Zertifikat aus dem Schlüsselbund. Keine Passwörter eingeben, keine macOS-Dialoge bestätigen.
- `ENOTEMPTY` beim Löschen von `dist`: einfach noch einmal bauen.
- Läuft die App schon ohne Debug-Port, zuerst beenden; ein zweites `open` ändert die Argumente nicht.

## Testen

```bash
node tests/server.test.mjs          # lokaler Dienst, ohne App
node tests/run.mjs                  # alles, in der laufenden App (Port 9333)
node tests/run.mjs persist          # nur Dateien, deren Name "persist" enthält
node tests/run.mjs --spotify        # auch die Spotify-Tests (spielen hörbar)
```

- `amp-level` schlägt direkt nach dem App-Start manchmal fehl: einmal wiederholen.
- Neue In-Page-Tests: `tests/<name>.test.js`, Form `async T => { T.check(name, bool, got); T.near(name, got, want, tol); T.skip(why); await T.w(ms); }`.
  Tests, die den Zustand ändern, stellen ihn in `finally` wieder her (der Nutzer nutzt die App gleichzeitig).

## In die laufende App schauen

```bash
node .claude/skills/kayato-run/scripts/eval.mjs "({ amp: Amp.st, lt: LT.st.power })"
node .claude/skills/kayato-run/scripts/shot.mjs <scratchpad>/amp.png "#amp" 0.6   # Gerät; ohne Selektor: ganzes Fenster
.claude/skills/kayato-run/scripts/cpu.sh                                           # CPU je Prozess über 20 s
```

- Geräte-IDs: `#amp #eq #tuner #cd #deck #tt #lt #np`; ausgeblendete Geräte haben Breite 0 (Skript meldet das).
- Globale Objekte im Fenster: `Amp EQ Tuner CD Deck TT LT NP Mac MacOut SP YTW Media store Prof A`.
- Bilder in den Scratchpad legen, nicht ins Repo, und mit dem Read-Werkzeug ansehen.
- Die Oberfläche ist für den Nutzer live: nichts abspielen, löschen oder umstellen, ohne es danach zurückzusetzen.

## Daten der App

`~/Library/Application Support/KAYATO Stereo System/` (localStorage mit Schlüsseln `kayato.*`, IndexedDB `kayato-media` für eigene Dateien). Spotify-Anmeldung: `~/.kayato-stereo-system/spotify.json`. Aufnahmen: `~/Music/KAYATO Aufnahmen`. Nichts davon ins Repo oder in Ausgaben kopieren.
