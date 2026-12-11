# ADR-0003: MP3-Aufnahmen mit lamejs in einem Worker-Thread

Status: angenommen · 2026-12-09

## Kontext
Das Kassettendeck speichert jede Aufnahme als MP3 mit 320 kbit/s. macOS selbst kann MP3 nur lesen, nicht schreiben
(AVFoundation kodiert AAC, nicht MP3), und die App soll kein ffmpeg voraussetzen (StR-2).

## Optionen
1. ffmpeg-Binärdatei ins App-Paket legen (~80 MB, GPL/LGPL je nach Build, eigene Update-Pflege).
2. AAC (`.m4a`), Kodierung über AVFoundation in einem Swift-Hilfsprogramm.
3. **lamejs** (JavaScript-Portierung von LAME, LGPL-3.0) im Hauptprozess.

## Entscheidung
Option 3, in einem eigenen `worker_thread` (`desktop/mp3-worker.js`), Paket `@breezystack/lamejs`
(gepflegter Fork, behebt Fehler von `lamejs` 1.2.1 unter Node).

## Begründung
- MP3 spielt überall; „Gespeicherte Aufnahme einlegen“ lädt die Dateien wieder auf eine Kassette.
- Kein zusätzliches Binärprogramm; der Worker hält den Hauptprozess frei, der auch die Ton-Daten für „Mac-Ton“ weiterreicht (NFR-4).
- LGPL-3.0 erlaubt die Weitergabe in einer MIT-lizenzierten App: Die Bibliothek liegt unverändert als Quelltext
  in einem eigenen Ordner des App-Pakets und ist austauschbar; Hinweis in [THIRD_PARTY_NOTICES.md](../../../THIRD_PARTY_NOTICES.md).

## Folgen
- lamejs ist langsamer als natives LAME, schafft 320 kbit/s Stereo aber vielfach schneller als Echtzeit.
