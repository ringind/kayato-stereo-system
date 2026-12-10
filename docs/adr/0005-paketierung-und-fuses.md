# ADR-0005: Paketierung mit @electron/packager, Härtung mit Fuses

Status: angenommen · 2026-12-09

## Kontext
Die App soll alles mitbringen, was sie zur Laufzeit braucht (FR-1), auch fertig übersetzte Hilfsprogramme (StR-2),
und gegen Missbrauch der Electron-Laufzeit gehärtet sein (NFR-1).

## Entscheidung
`desktop/build.mjs` (Aufruf: `npm run dist`):
1. stellt den App-Inhalt zusammen (Hauptprozess, Oberfläche unter `web/`, Laufzeit-Abhängigkeiten),
2. übersetzt `tap.swift`, `outdev.swift` und `linein.swift` mit `swiftc` (nur auf dem Entwickler-Mac nötig),
3. erzeugt das App-Symbol aus `assets/kayato-icon.webp`,
4. paketiert mit dem offiziellen `@electron/packager` (ASAR-Archiv, Hilfsprogramme unter `Contents/Resources/bin`),
5. setzt Electron-Fuses mit `@electron/fuses`: `RunAsNode` aus, `EnableNodeOptionsEnvironmentVariable` aus,
   `EnableNodeCliInspectArguments` aus, `EnableEmbeddedAsarIntegrityValidation` an, `OnlyLoadAppFromAsar` an,
6. signiert mit `@electron/osx-sign` (siehe [ADR-0004](0004-signatur.md)),
7. erstellt mit `--dmg` ein Disk-Image und installiert mit `--install` nach `/Applications` (sonst `~/Applications`).

`EnableCookieEncryption` bleibt aus: Es würde einen Schlüsselbund-Dialog auslösen; die App speichert keine Anmeldung in Cookies.

## Folgen
- Die App enthält alles, was sie zur Laufzeit braucht (FR-1, FR-5).
- Zum **Bauen** braucht der Entwickler-Mac Node.js und die Xcode Command Line Tools; zum **Ausführen** nichts davon.
- Die Fehlersuche über `--remote-debugging-port` (Chromium-Schalter) funktioniert; Node-Inspect ist abgeschaltet.
