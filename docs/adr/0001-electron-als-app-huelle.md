# ADR-0001: Electron als App-Hülle

Status: angenommen · 2026-12-09

## Kontext
Die Anlage ist eine Web-Anwendung (HTML, CSS, JavaScript, Web Audio, AudioWorklets) mit rund 10 000 Zeilen.
Für eine eigenständige macOS-App gibt es drei Wege:

1. **Electron**: bringt Chromium und Node mit.
2. **Native Swift-App mit WKWebView**: kleiner, aber Safari-Engine.
3. **Tauri** (Rust + WKWebView).

## Entscheidung
Electron. Die App bringt alles mit, was sie zur Laufzeit braucht, und lädt nichts aus einem Projektordner.

## Begründung
- WKWebView kennt `getDisplayMedia` mit Systemton (EQ-Spektrum), `setSinkId` (SPEAKERS A+B),
  `MessageChannelMain`-Ports zum Audio-Thread und die Autoplay-Ausnahme nicht oder nur eingeschränkt.
- Die Tests (`tests/run.mjs` über das Chrome-DevTools-Protokoll) laufen gegen dieselbe Engine wie die App.
- Die Größe (~250 MB) ist für eine Desktop-App vertretbar.

## Folgen
- Electron-Sicherheitsregeln gelten (siehe [ADR-0005](0005-paketierung-und-fuses.md)).
- Electron muss regelmäßig aktualisiert werden (Sicherheitsupdates von Chromium): `npm update electron` in `desktop/`, neu bauen.
