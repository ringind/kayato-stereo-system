# ADR-0004: Signatur, Bundle-ID und Freigaben ohne App Store

Status: angenommen · 2026-12-10

## Kontext
macOS merkt sich Freigaben (Bildschirm- & Systemaudioaufnahme, Systemaudio für den Core-Audio-Tap, Mikrofon,
Lokales Netzwerk) je App. Es erkennt die App an Bundle-ID **und** Signatur („designated requirement“). Ad-hoc-signierte
Apps bekommen bei jedem Neubau eine neue Identität. Die App ist kostenlos und wird nicht im App Store veröffentlicht
(StR-5, C-1). Notarisieren setzt ein kostenpflichtiges Apple-Entwicklerkonto voraus.

## Entscheidung
- Die Bundle-ID ist fest `local.kayato.stereo`.
- **Release** (`npm run dist:release`): ad hoc signiert, mit Hardened Runtime und den Electron-üblichen Entitlements
  (`desktop/entitlements.plist`). Das Paket enthält so keinen Namen und kein Zertifikat einer Person.
- **Eigener Build** (`npm run dist`): signiert mit dem ersten gefundenen Zertifikat „Apple Development“ aus dem
  Schlüsselbund, sonst ad hoc. Mit eigenem Zertifikat bleiben Freigaben über Neubauten hinweg erhalten.
- Kein Notarisieren, kein Hochladen zu Apple.

## Folgen
- Gatekeeper kennt die App auf anderen Macs nicht: Beim ersten Start einmal **Systemeinstellungen → Datenschutz &
  Sicherheit → Dennoch öffnen** (README, [permissions.md](../permissions.md)).
- Bei ad hoc signierten Versionen fragt macOS nach einem Update die Freigaben unter Umständen neu ab.
- Wer ein Apple-Entwicklerkonto hat, kann den Release-Build mit Developer ID signieren und notarisieren; dafür ist
  `desktop/build.mjs` zu erweitern.
