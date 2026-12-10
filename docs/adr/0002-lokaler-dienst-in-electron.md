# ADR-0002: Lokaler Dienst im Electron-Hauptprozess

Status: angenommen · 2026-12-09

## Kontext
Die Oberfläche braucht einen lokalen Dienst: Er liefert die Seite aus, leitet TuneIn-Verzeichnis und Radiostreams
weiter (TuneIn sendet keine CORS-Kopfzeilen), teilt die Spotify-Anmeldung zwischen Fenstern und speichert Kassetten
als MP3. Eine eigenständige App darf dafür keine Laufzeit wie Python voraussetzen (StR-2).

## Entscheidung
Der Dienst ist in Node geschrieben (`desktop/server.js`) und läuft im Electron-Hauptprozess auf
`127.0.0.1:8765`. Netzanfragen gehen über `net.fetch` von Electron (Chromium-Netzwerk: Proxy-Einstellungen des Macs,
und auch Radioserver, die mit „ICY 200 OK“ antworten).

## Begründung
- Spotify erlaubt nur die eingetragene Rücksprungadresse `http://127.0.0.1:8765/` (C-2).
- Feste Adresse = fester Speicher-Ursprung: `localStorage` und IndexedDB bleiben über Updates erhalten (StR-3).

## Folgen
- Eine einzige Implementierung des Dienstes. Die Schnittstelle ist in
  [architecture.md](../architecture.md#5-schnittstelle-des-lokalen-dienstes) beschrieben; `tests/server.test.mjs` prüft sie.
- Ist der Port schon von einer zweiten KAYATO-Instanz belegt (z. B. `npm start` neben der installierten App), benutzt die App den laufenden Dienst mit (FR-3).
