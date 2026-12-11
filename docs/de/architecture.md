# Architektur

[English](../architecture.md) · **Deutsch**

Stand: Version 0.6.0 (2026-12-11). Aufbau angelehnt an arc42, gekürzt auf das, was für dieses Projekt trägt.
Anforderungen: [requirements.md](requirements.md) · Entscheidungen: [adr/](adr/README.md)

## 1 Kontext

```
                ┌──────────────────────────── Mac ────────────────────────────┐
                │  KAYATO Stereo System.app                                    │
 Nutzer ───────▶│   Fenster (Anlage)   Videofenster (YouTube)                  │
                │        │ http://127.0.0.1:8765                               │
                │   lokaler Dienst ──▶ ~/.kayato-stereo-system/spotify.json    │
                │        │        └──▶ ~/Music/KAYATO Aufnahmen/*.mp3          │
                │   kayato-tap ◀── Core Audio (Ton anderer Apps)               │
                │   kayato-out ──▶ Core Audio (Standard-Ausgabegerät)          │
                │   kayato-in  ◀── Soundkarten-Eingang (AUX)                   │
                └──────┬──────────────┬──────────────┬──────────────┬──────────┘
                       ▼              ▼              ▼              ▼
              TuneIn + Radiostreams   Spotify Web API / SDK   YouTube IFrame-Player,   Home Assistant im Heimnetz
                                                              oEmbed, Data API         (Steckdose, IR über Broadlink)
```

Externe Dienste werden nur auf Handlung des Nutzers angesprochen (Sender wählen, Spotify verbinden, Video wählen,
ANLAGE oder IR drücken). YT SEARCH öffnet die YouTube-Suche, LYRICS eine Websuche (Google) nach dem Songtext, beide im Standardbrowser, nicht in der App.
Keine Telemetrie, keine Anfragen beim Start an Dritte (Schriften liegen lokal, FR-1).

## 2 Bausteine

| Baustein | Dateien | Aufgabe |
|---|---|---|
| Oberfläche | `index.html`, `style.css`, `js/*.js`, `fonts/`, `assets/` | Geräte, Bedienung, Web-Audio-Signalweg, Anleitung. Ein Modul je Gerät, gemeinsam `js/core.js` (Audio-Kontext, Knöpfe, Menüs, Speicher, Datei-Tags und Cover aus ID3). `js/cassette.js` zeichnet die Kassette im CT-737. |
| Sprachen | `js/i18n.js`, `js/i18n-de.js` | `_t()`, Sprachwahl, Übersetzung der statischen Seite; Englisch im Code, Deutsch als Wörterbuch ([ADR-0009](adr/0009-two-languages.md)) |
| IR-Steuerung | `js/ha.js`, `js/z5500.js`, `js/aux.js` | ANLAGE, IR an PD-7700, GR-777 und Z-5500 über den Hauptprozess; AUX spielt den Soundkarten-Eingang oder speist mit „Nur Anzeige“ nur die Anzeigekopie des GR-777 (`EQ.vis`, gemeinsamer Eingang mit dem Systemton für Spotify) ([ADR-0008](adr/0008-ir-control-via-home-assistant.md)) |
| AudioWorklets | `js/pitch-worklet.js`, `js/rec-worklet.js`, `js/macin-worklet.js` | Tonhöhe, Aufnahme-Abgriff, Mac-Ton-Puffer im Audio-Thread |
| Videofenster | `yt.html`, `js/yt-win.js`, `js/yt.js` | offizieller YouTube-Player, gesteuert vom PDL-50 ([ADR-0006](adr/0006-youtube-iframe.md)) |
| Listenfenster | `list.html`, `js/list-win.js` | Titelliste des PDL-50 in einem eigenen Fenster, liest `opener.LT`, Klick ruft `LT.go(i)` |
| Hauptprozess | `desktop/main.js` | Fenster, Menü (englisch/deutsch), „Über“, Härtung, Rechteverwaltung, IPC, Start der Hilfsprogramme |
| Brücke | `desktop/preload.js` | die einzigen Aufrufe, die die Seite an den Hauptprozess richten darf (`window.kayato`) |
| Home Assistant | `desktop/ha.js` | Zugang (Schlüssel per `safeStorage` im Schlüsselbund), prüft jede Anfrage: nur die eingetragenen Schalter und gelernte Befehle |
| Lokaler Dienst | `desktop/server.js` | Seite ausliefern, TuneIn, Streams, Spotify-Daten, Aufnahmen ([ADR-0002](adr/0002-local-service-in-electron.md)) |
| MP3-Kodierer | `desktop/mp3-worker.js` | lamejs im Worker-Thread ([ADR-0003](adr/0003-mp3-without-ffmpeg.md)) |
| Mac-Ton-Tap | `desktop/tap.swift` → `kayato-tap` | Core-Audio-Prozess-Tap: Ton aller anderen Apps als Float32-Stereo auf stdout |
| Ausgabewahl | `desktop/outdev.swift` → `kayato-out` | Ausgabegeräte auflisten und umschalten (SPEAKERS) |
| Soundkarten-Eingang | `desktop/linein.swift` → `kayato-in` | zwei Kanäle eines Eingangs lesen (AUX am A-676) |
| Build | `desktop/build.mjs`, `desktop/make-icon.swift`, `desktop/entitlements.plist` | App bauen, Symbol, Fuses, Signatur ([ADR-0005](adr/0005-packaging-and-fuses.md)) |

## 3 Laufzeit

**Start:** `main.js` richtet Härtung und Menü ein → startet den Dienst auf `127.0.0.1:8765` (belegt von einer
anderen KAYATO-Instanz: mitbenutzen) → öffnet das transparente Fenster mit `http://127.0.0.1:8765/`.

**Sprache:** `js/i18n.js` lädt vor allen anderen Skripten und wählt die Sprache (`kayato.lang`, sonst die des Macs) →
`I18n.apply()` übersetzt die statische Seite → die Seite teilt sie dem Hauptprozess mit (`setLang`), der das Menü in
dieser Sprache baut. Ein Wechsel unter ⚙ löst `langchange` aus; nichts wird neu geladen.

**Mac-Ton:** Seite schaltet ein → IPC `macin` → `kayato-tap` startet (schließt den eigenen Prozessbaum aus) →
stdout-Blöcke gehen über einen `MessageChannelMain`-Port direkt in das AudioWorklet der Seite → Verstärker.

**Aufnahme:** Kassettendeck → `rec-worklet` liefert Float32-Blöcke → `POST /api/rec/data` → Worker kodiert
MP3 in `.<name>.mp3.part` → `POST /api/rec/end` → Datei wird umbenannt.

**Radio:** `GET /api/tune` löst eine Station in eine Stream-Adresse auf (nur solche Adressen dürfen weitergeleitet
werden) → `<audio src="/api/stream?u=…">` → Dienst holt den Stream mit `net.fetch` und leitet ihn durch.

**IR-Steuerung:** ANLAGE oder eine IR-Taste → IPC an `desktop/ha.js` → Home Assistant schaltet die Steckdose oder
sendet den gelernten Befehl über den Broadlink. Der Schlüssel verlässt den Hauptprozess nie.

**Eigene Dateien:** Auswahl → `decodeFiles` (Web Audio) liest Titel, Interpret und Cover aus den ID3-Tags → die Datei
wird in IndexedDB gespeichert und nach einem Neustart von dort wieder geladen (`Media`).

## 4 Verteilung

```
/Applications/KAYATO Stereo System.app/Contents/
  MacOS/KAYATO Stereo System            Electron 45 (Chromium + Node), Fuses gesetzt
  Frameworks/                           Electron-Framework und Helfer-Apps
  Resources/app.asar                    main.js, preload.js, server.js, web/ (Oberfläche), node_modules/
  Resources/app.asar.unpacked/          mp3-worker.js, node_modules/@breezystack/lamejs (Worker laufen aus richtigen Dateien)
  Resources/bin/kayato-tap, kayato-out, kayato-in
  Resources/kayato.icns                Symbol aus assets/kayato-icon.webp
  Resources/de.lproj/InfoPlist.strings  deutsche Texte der macOS-Freigabedialoge
  Info.plist                            Bundle-ID local.kayato.stereo, LSMinimumSystemVersion 13.0, Erklärtexte (englisch)
```

Daten des Nutzers liegen außerhalb des Pakets: `~/Library/Application Support/KAYATO Stereo System`
(localStorage, IndexedDB, Fensterlage, `ha.json`), `~/.kayato-stereo-system/spotify.json`, `~/Music/KAYATO Aufnahmen`.
Ein Neubau oder Austausch der App ändert sie nicht.

## 5 Schnittstelle des lokalen Dienstes

Alle Antworten JSON, `Cache-Control: no-store`. „lokal“ = nur mit `Host` 127.0.0.1/localhost:8765 und ohne fremden `Origin`.

| Methode, Pfad | Zweck | Schutz |
|---|---|---|
| `GET /api/ping` | lebt der Dienst? | – |
| `GET/POST /api/spotify` | Client-ID, Anmeldung, „owner“ teilen | lokal; POST übernimmt nur `cid`, `auth`, `owner` |
| `GET /api/search?q=` | Sendersuche (TuneIn) | Länge ≤ 80 |
| `GET /api/ti/countries`, `/api/ti/genres?country=`, `/api/ti/find?q=&genre=&country=` | Senderverzeichnis | IDs per Muster geprüft |
| `GET /api/tune?id=s…` | Stream-Adresse einer Station | ID-Muster |
| `GET /api/meta?u=` | laufender Titel (ICY) | nur aufgelöste Streams |
| `GET /api/stream?u=` | Stream weiterleiten | nur aufgelöste Streams |
| `POST /api/rec/start?rate=&name=` | Aufnahme beginnen | lokal; Rate 8–192 kHz; Name bereinigt |
| `POST /api/rec/data?id=` | Float32-Stereo anhängen | lokal; ≤ 64 MB je Block |
| `POST /api/rec/end?id=[&drop=1]` | abschließen oder verwerfen | lokal |
| `GET /api/recs`, `/api/rec/file?name=` | Aufnahmen auflisten, laden | lokal; nur Dateinamen im Aufnahmeordner |
| `GET /<datei>` | Oberfläche | nur innerhalb des Web-Ordners |

## 6 Querschnittliches

- **Sicherheit:** `contextIsolation`, `sandbox`, keine `nodeIntegration`; fremde Navigation wird im Browser geöffnet;
  Rechteanfragen fremder Herkunft abgelehnt (außer Vollbild für das Video); Fuses ([ADR-0005](adr/0005-packaging-and-fuses.md));
  Hardened Runtime mit nur den nötigen Entitlements; Dienst nur auf Loopback.
- **Datenschutz:** keine Telemetrie, Schriften lokal, Spotify-Daten in einer Datei mit Rechten 0600.
- **Fehler:** Netzfehler im Dienst werden als JSON (502) gemeldet, der Dienst stürzt nicht ab; die Oberfläche zeigt Hinweise im Gerätedisplay.
- **Leistung:** Anzeigen auf 30 Bilder/s gedrosselt; MP3 im Worker; keine Hintergrund-Drosselung von Chromium (die Anlage hält den Takt auch verdeckt).
- **Sprachen:** Englisch und Deutsch für alles rund um die Geräte; Fronten und Anzeigen bleiben englisch ([ADR-0009](adr/0009-two-languages.md)).

## 7 Qualität und Risiken

| Risiko | Maßnahme |
|---|---|
| Der Dienst verhält sich anders als die Oberfläche erwartet | Schnittstelle hier festgehalten, `tests/server.test.mjs` |
| Electron-Sicherheitslücken | Electron regelmäßig aktualisieren, neu bauen ([development.md](development.md#electron-aktualisieren)) |
| TuneIn-Schnittstelle ist inoffiziell | Fehler werden gemeldet, Stationen bleiben gespeichert |
| Verlust der macOS-Freigaben | feste Bundle-ID und Signatur ([ADR-0004](adr/0004-signing.md)) |
| Port 8765 belegt | anderer KAYATO-Dienst wird mitbenutzt; sonst Meldung im Protokoll |
| Home Assistant nicht erreichbar oder Freigabe „Lokales Netzwerk“ fehlt | Meldung im Gerätedisplay; die App läuft ohne IR-Steuerung weiter |
| Deutscher Text fehlt im Wörterbuch | der englische Text erscheint; Tests laufen in beiden Sprachen |
