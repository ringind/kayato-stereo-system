<p align="center"><img src="assets/kayato-badge.webp" alt="KAYATO-Logo" width="260"></p>

# KAYATO Stereo System

[English](README.md) · **Deutsch**

Eine Hi-Fi-Anlage im Stil der frühen 90er als macOS-App: Verstärker, Equalizer, Tuner, CD-Spieler, Kassettendeck,
Plattenspieler, Netzwerk-Player und ein Loop-Player zum Üben. Die Anlage steht in einem transparenten Fenster auf dem
Schreibtisch. Jedes Gerät hat eigene Knöpfe und Anzeigen, und der Ton läuft wie bei einer Anlage aus Einzelbausteinen
durch Verstärker und Equalizer.

> Kostenloses Hobbyprojekt unter der [MIT-Lizenz](LICENSE). KAYATO ist ein erfundener Name; das Logo lässt sich in der
> App austauschen (⚙ Einstellungen → Gerätelogo).

<p align="center"><img src="docs/images/anlage.webp" alt="Die ganze Anlage: PL-333, GR-777, F-550RDS, PD-7700, CT-737 und A-676 übereinander im Gestell" width="560"></p>

## ✨ Highlights

> **Eine Anlage, die man anfassen will:** Jeder Schalter funktioniert, jede Anzeige zeigt, was gerade passiert,
> und der Ton nimmt denselben Weg wie durch Kabel und Buchsen.

### 🎛️ Klang und Bedienung wie bei einer Anlage aus Einzelbausteinen
Jedes Gerät steckt mit seinem Ausgang an einer Eingangsbuchse des A-676. Die **Eingangswahl** entscheidet, was man hört;
**Bass, Höhen, Loudness, Balance** und die **10 Bänder des GR-777** formen den Klang, der **Spektrum-Analyzer** tanzt zur
Musik. Die Fronten zeigen gebürstetes Aluminium, goldenen Siebdruck und türkise Leuchtanzeigen, wahlweise in
**Schwarz, Silber oder Gold**.

### 💿 Der Plattenspieler PL-333 als kleines Ritual
<p align="center"><img src="docs/images/pl-333.webp" alt="PL-333 mit aufgelegter LP, Tonarm in Ruhe, daneben die Hülle mit Cover" width="760"></p>

- **Auflegen wird gefeiert:** Die Haube geht auf, die Hülle gleitet neben das Gerät, die Platte schwebt auf den Teller und setzt mit leisem Plopp auf.
- **Sichtbare Rillen:** Zwischen den Titeln liegen hellere Pausenrillen. Den **Tonarm** zieht man mit der Maus auf eine Rille; er rastet am Titelanfang ein, sein Schatten zeigt, wo er landet.
- **Titelliste per Klick** auf die Platte, der laufende Titel ist markiert; ein Klick schwenkt den Arm genau dorthin.
- **Cover überall:** von Spotify, aus den **ID3-Tags eigener MP3s**, bei einzelnen Songs das **Cover der Single**. Die Hüllen haben Gebrauchsspuren.
- **Singles und LPs:** Ein oder zwei Songs ergeben eine 17-cm-Single mit A- und B-Seite und 45 U/min, alles andere eine LP.
- **Mit Charakter:** Plattenrauschen per NOISE, falsche Geschwindigkeit klingt um vier Halbtöne verstimmt.

<p align="center"><img src="docs/images/pl-333-titelliste.webp" alt="Klick auf die Platte: Menü mit den Titeln der oberen Seite und den Quellen" width="520"></p>

### 🎵 Spotify in jedem Gerät
Spotify (Premium) spielt als **CD**, als **Kassette**, als **Schallplatte**, im **Netzwerk-Player N-737** und im
**Loop-Player PDL-50**: mit Alben, Playlists, Lieblingssongs und Suche.

### 📼 Aufnahmen auf Kassette
Das CT-737 nimmt **jede Quelle** auf, auch Radio und den Mac-Ton, als **MP3 mit 320 kbit/s** in
`~/Music/KAYATO Aufnahmen`. Die Kassette ist im Fenster zu sehen, die Wickel wachsen und schrumpfen mit dem Band.

### 🔊 Der ganze Mac durch den Verstärker
Mit **Mac-Ton** läuft der Ton aller anderen Apps durch Verstärker und Equalizer und lässt sich aufnehmen.
**SPEAKERS A / B / A+B** wählt die Ausgabegeräte des Macs.

### 🎸 Üben mit dem PDL-50
**A-B-Loop**, Tonhöhe in Halbtönen und Cent, **Verlangsamen ohne Tonhöhenänderung**, vier Speicherplätze je Song,
dazu **YouTube-Videos** im eigenen Fenster (über den offiziellen Player).

### 📡 IR-Steuerung für Pioneer-Geräte (optional)
Über **Home Assistant** und einen **Broadlink-IR-Sender** steuert die App einen **Pioneer PD-7700** (CD-Spieler) und einen
**Pioneer GR-777** (Equalizer) per Infrarot, dazu **Logitech-Lautsprecher Z-5500**. Zwei Tasten in der Leiste schalten
Steckdosen in Home Assistant. Über **AUX** am A-676 spielt eine angeschlossene Anlage durch die App; mit „Nur Anzeige“
speist ein Eingang, etwa das Mikrofon des MacBooks, nur das Spektrum des **GR-777**. Einrichtung:
[docs/de/ir-control.md](docs/de/ir-control.md). Ohne diese Geräte funktioniert alles andere genauso.

### 🔎 YT SEARCH und LYRICS an jedem Player
Ein Druck öffnet im Browser eine **YouTube-Suche** nach Interpret und laufendem Titel, an Plattenspieler, CD, Radio,
Tapedeck, Loop-Player und Netzwerk-Player; **LYRICS** daneben sucht im Web nach dem Songtext.

### 🌐 Englisch und Deutsch
Menüs, Hinweise, Tooltips, Einstellungen und die eingebaute Anleitung gibt es auf Englisch und Deutsch: automatisch wie der
Mac oder unter ⚙ Einstellungen → Sprache gewählt. Fronten und Anzeigen der Geräte bleiben in beiden Sprachen englisch, wie beim Original.

Weitere Annehmlichkeiten: **Radio** über TuneIn mit Senderverzeichnis, RDS-Namen und laufendem Titel; **eigene Dateien**
(MP3, WAV, …) als CD, Platte oder im Loop-Player; **Profile** für Eingänge, Regler, Fenstergröße und -position.
Die ausführliche Bedienungsanleitung steckt in der App (Knopf „Anleitung“ oder Taste `?`).

## Geräte

| Gerät | Datei | Was es kann |
|---|---|---|
| A-676 Verstärker | `js/amp.js`, `js/aux.js` | Eingangs- und Aufnahmewahl, Bass, Höhen, Loudness, Balance, Direct, ADPT-Schleife, Phono MM/MC, SPEAKERS A/B/A+B, AUX von der Soundkarte (spielen oder nur Anzeige im GR-777), Kompaktansicht |
| GR-777 Equalizer | `js/eq.js` | 10 Bänder je Kanal, Presets und Speicher, Spektrumanzeige, Tape Monitor; IR zu einem Pioneer GR-777 |
| F-550RDS Tuner | `js/tuner.js` | Radiosender über TuneIn, RDS-Name und laufender Titel, 36 Stationstasten |
| PD-7700 CD-Spieler | `js/cd.js` | eigene Dateien, Spotify-Alben und -Playlists, Programm, Wiederholung, CD-Deck-Synchro; IR zu einem Pioneer PD-7700 |
| CT-737 MkII Kassettendeck | `js/deck.js`, `js/cassette.js` | Aufnahme von jeder Quelle als MP3, Leerkassetten Normal/Chrom/Metal, Beschriftung, Music Search, Bandgeräusche, sichtbare Kassette |
| PL-333 Plattenspieler | `js/tt.js` | Auflegen als Zeremonie, Tonarm mit Einrasten, Titelliste, Cover aus Spotify und MP3-Tags, Single/LP, 33/45 U/min, NOISE, Haube |
| N-737 Netzwerk-Player | `js/np.js` | Spotify Connect mit Warteschlange, Favoriten und Cover-Anzeige |
| PDL-50 Loop-Player | `js/lt.js`, `js/yt.js`, `yt.html`, `list.html` | A-B-Loop, KEY/FINE, SLOW/TEMPO, MEMORY 1–4; YouTube mit Favoriten; Titelliste im eigenen Fenster |
| Z-5500 (Zusatzgerät) | `js/z5500.js` | Fernbedienung für Logitech-Lautsprecher Z-5500 per IR über Home Assistant |

<details>
<summary><b>Bilder der einzelnen Geräte</b></summary>

| | |
|---|---|
| **A-676** | <img src="docs/images/a-676.webp" alt="Verstärker A-676" width="640"> |
| **CT-737 MkII** (Klappe offen) | <img src="docs/images/ct-737.webp" alt="Kassettendeck CT-737 mit geöffneter Klappe" width="640"> |
| **PDL-50** | <img src="docs/images/pdl-50.webp" alt="Loop-Player PDL-50" width="640"> |
| **N-737** | <img src="docs/images/n-737.webp" alt="Netzwerk-Player N-737" width="640"> |
| **Z-5500** | <img src="docs/images/z-5500.webp" alt="Z-5500-Steuerung" width="640"> |

Die Bilder zeigen eine erfundene Testplatte („Midnight Circuit“) und keine echten Konten.
</details>

## Installieren

**Voraussetzungen:** ein Mac mit Apple Silicon (M1 oder neuer) und macOS 13 oder neuer; „Mac-Ton über den Verstärker“
ab macOS 14.4. Auf dem Mac muss sonst nichts installiert sein (kein Python, Node, Homebrew, ffmpeg oder Xcode).

1. Unter [Releases](../../releases) das Disk-Image `KAYATO-Stereo-System-<Version>.dmg` laden.
2. Öffnen und **KAYATO Stereo System** auf den Ordner **Programme** ziehen.
3. Die App ist kostenlos und deshalb nicht von Apple notarisiert. Beim ersten Start meldet macOS, dass sie nicht
   geprüft werden kann. Dann **Systemeinstellungen → Datenschutz & Sicherheit**, unten bei „KAYATO Stereo System wurde
   blockiert“ auf **Dennoch öffnen** klicken und bestätigen. Das ist nur einmal nötig.

Wer der Datei aus dem Netz nicht traut, baut die App selbst aus diesem Quellcode (siehe [Entwickeln](#entwickeln-und-testen)).

**Spotify (optional):** Spotify Premium und eine eigene Client-ID von <https://developer.spotify.com>. Dort eine App
anlegen, als Redirect-URI `http://127.0.0.1:8765/` eintragen und unter „Web API“ und „Web Playback SDK“ freigeben.
Die App fragt beim ersten Verbinden nach der Client-ID und speichert sie nur auf dem Mac.

## Berechtigungen

Ohne besondere Freigaben laufen Radio, CD, Kassette, Plattenspieler, PDL-50, Spotify-Steuerung und YouTube.
Einige Zusatzfunktionen fragen macOS um Erlaubnis:

| Funktion | Freigabe |
|---|---|
| Mac-Ton über den Verstärker | „Nur Systemaudioaufnahme“ → KAYATO Stereo System |
| Spektrum-Anzeige bei Spotify ohne Mac-Ton (optional) | „Bildschirm- & Systemaudioaufnahme“ → KAYATO Stereo System, danach App neu starten |
| AUX am A-676 (Eingang der Soundkarte) | Mikrofon |
| IR-Steuerung über Home Assistant | Lokales Netzwerk |

Die ersten beiden stehen unter **Systemeinstellungen → Datenschutz & Sicherheit → Bildschirm- & Systemaudioaufnahme**.
Alles Weitere, auch zum Zurücknehmen: **[docs/de/permissions.md](docs/de/permissions.md)**. Wenn etwas nicht geht: **[docs/de/faq.md](docs/de/faq.md)**.

## Wo die Daten liegen

Alles bleibt auf dem Mac; die App hat keinen eigenen Server im Netz und sammelt keine Daten.

| Was | Wo |
|---|---|
| Einstellungen, Profile, Listen, eigene Dateien | `~/Library/Application Support/KAYATO Stereo System` |
| Spotify-Client-ID und Anmeldung | `~/.kayato-stereo-system/spotify.json` (nur für dich lesbar) |
| Zugang zu Home Assistant | `ha.json` im Datenordner, der Schlüssel verschlüsselt über den Schlüsselbund |
| Aufnahmen | `~/Music/KAYATO Aufnahmen` |

## Aufbau

```
index.html, style.css   Frontplatten aller Geräte und die Anleitung (englisch und deutsch)
fonts/                  Schriften (SIL OFL), lokal
assets/                 KAYATO-Logo (Vorlage kayato-logo.png, daraus Schild und App-Symbol), Hüllenbilder
js/i18n.js, i18n-de.js  die zwei Sprachen: Englisch im Code, Deutsch als Wörterbuch
js/core.js              Audio-Kontext, Drehknöpfe, Menüs, Speicher, Datei-Tags, Gerätelogo
js/main.js              Start, Geräteleiste, Profile, Takt
js/<gerät>.js           ein Modul je Gerät (Zustand, Ton, Anzeige, Bedienung)
js/cassette.js          die sichtbare Kassette im CT-737
js/*-worklet.js         AudioWorklets: Tonhöhe, Aufnahme, Mac-Ton
js/spotify.js, mac.js   Spotify-Fernsteuerung und Mac-Ton
js/ha.js, aux.js        IR-Steuerung und Schalter über Home Assistant, AUX-Eingang
js/yt.js, yt-win.js     YouTube-Fenster des PDL-50; list.html, js/list-win.js: Titelliste im eigenen Fenster
desktop/main.js         Hauptprozess: Fenster, Menü, Härtung, Hilfsprogramme
desktop/server.js       lokaler Dienst: Oberfläche, TuneIn, Streams, Spotify-Daten, Aufnahmen
desktop/ha.js           Home Assistant: Zugang im Hauptprozess, nur erlaubte Befehle
desktop/mp3-worker.js   MP3-Kodierung (lamejs) in einem eigenen Thread
desktop/*.swift         Hilfsprogramme (Mac-Ton, Ausgabegerät, Soundkarten-Eingang) und App-Symbol
desktop/build.mjs       baut, härtet und signiert die App
ha/broadlink/           IR-Codes zum Einspielen in Home Assistant und Hilfsskript (docs/de/ir-control.md)
docs/                   Anforderungen, Architektur, Entscheidungen, Berechtigungen, Entwicklung, KI-Einsatz, Bilder; docs/de/: deutsch
tests/                  Tests: Dienst mit Node, Geräte in der laufenden App
```

Die App ist eine Electron-App. Die Oberfläche kommt ohne Framework und ohne Build-Schritt aus; der Ton läuft über
Web Audio wie durch Kabel und Buchsen: Jedes Gerät steckt mit seinem Ausgang an einer Eingangsbuchse des Verstärkers.
Mehr in [docs/de/architecture.md](docs/de/architecture.md).

## Entwickeln und testen

Gebraucht werden Node.js 20 oder neuer und die Xcode Command Line Tools (`xcode-select --install`).

```bash
cd desktop && npm ci && npm start
```

startet die App mit dem Code aus diesem Ordner (Änderungen an der Oberfläche: ⌘R). Bauen und in den Programme-Ordner legen:

```bash
cd desktop && npm run dist:install
```

Tests (die App läuft dafür mit Debug-Port):

```bash
open -a "KAYATO Stereo System" --args --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1
```

```bash
node tests/server.test.mjs && node tests/run.mjs
```

Einzelheiten zu Build, Tests und Release: [docs/de/development.md](docs/de/development.md).

## Mitmachen: eigene Geräte hinzufügen

Die Anlage ist als Baukasten angelegt: Jedes Gerät ist ein eigenes Modul mit Frontplatte, Ton und Bedienung, und es
steckt mit einem virtuellen Kabel an einer Buchse des Verstärkers. **Wer die App weiterentwickelt, ist herzlich
eingeladen, eigene Geräte hinzuzufügen**, etwa einen DAT-Recorder, ein Tapedeck mit zwei Laufwerken, einen
CD-Wechsler, einen Röhrenverstärker oder die IR-Steuerung für die eigene Anlage. Wie das geht, steht in
**[docs/de/CONTRIBUTING.md](docs/de/CONTRIBUTING.md)**. Fehler und Ideen gern als Issue, Änderungen als Pull Request.

## Dokumentation

Die Dokumentation ist auf Englisch geführt; die deutschen Fassungen liegen in [docs/de/](docs/de/README.md).

| Dokument | Inhalt |
|---|---|
| [docs/de/CONTRIBUTING.md](docs/de/CONTRIBUTING.md) | Mitmachen, eigene Geräte hinzufügen |
| [docs/de/requirements.md](docs/de/requirements.md) | Anforderungen (Stakeholder, System, Abnahme, Rückverfolgbarkeit) |
| [docs/de/architecture.md](docs/de/architecture.md) | Bausteine, Laufzeit, Verteilung, Schnittstellen, Qualität, Risiken |
| [docs/de/adr/](docs/de/adr/README.md) | Architekturentscheidungen |
| [docs/de/faq.md](docs/de/faq.md) | FAQ und Fehlersuche: Freigaben, Spotify, AUX, IR-Steuerung |
| [docs/de/permissions.md](docs/de/permissions.md) | macOS-Berechtigungen und ihre Freigabe |
| [docs/de/design-system.md](docs/de/design-system.md) | Gestaltung: Farben, Schriften, Bauteile, Regeln |
| [docs/de/development.md](docs/de/development.md) | Entwickeln, bauen, testen, ausliefern |
| [docs/de/ir-control.md](docs/de/ir-control.md) | Pioneer- und Logitech-Geräte per IR über Home Assistant steuern |
| [docs/de/ai-development.md](docs/de/ai-development.md) | Regeln für die Entwicklung mit KI-Unterstützung |
| [docs/status.md](docs/status.md) | Arbeitsstand |
| [CHANGELOG.md](CHANGELOG.md) | Änderungen je Version |
| [AGENTS.md](AGENTS.md) | Arbeitsanweisungen für KI-Coding-Assistenten |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Fremdkomponenten und Lizenzen |

## Hinweise

- **Marken:** KAYATO ist ein erfundener Name; die Geräte der App sind im Stil der späten 80er und frühen 90er gestaltet. Pioneer und
  Logitech werden nur genannt, um zu beschreiben, welche Geräte die optionale IR-Steuerung bedienen kann; die
  Namen gehören ihren Inhabern. Das Projekt steht in keiner Verbindung zu diesen Unternehmen.
- **Spotify** verbietet das Mitschneiden von Streams. Die Aufnahme von Spotify über Mac-Ton ist nur für den privaten
  Gebrauch gedacht, die Verantwortung liegt bei dir.
- **YouTube** läuft nur über den offiziellen Player; der Ton wird weder abgegriffen noch verändert
  ([ADR-0006](docs/de/adr/0006-youtube-iframe.md)). YT SEARCH und LYRICS öffnen nur eine Suchseite im Browser; Songtexte zeigt die App selbst nicht.
- Die **Sendersuche** nutzt eine inoffizielle TuneIn-Schnittstelle.
- **Lizenz:** [MIT](LICENSE). Fremdkomponenten unter ihren eigenen Lizenzen: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
