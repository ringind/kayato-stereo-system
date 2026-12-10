# ADR-0008: IR-Steuerung über Home Assistant

Status: angenommen · 2026-12-09

## Kontext
Die App soll auf Wunsch Pioneer-Geräte per Infrarot steuern: den CD-Spieler PD-7700 und den Equalizer GR-777, dazu
Logitech-Lautsprecher Z-5500 und zwei schaltbare Steckdosen. Der Mac hat keinen IR-Sender. Home Assistant mit einem
Broadlink-IR-Sender kann angelernte Befehle senden und Steckdosen schalten.

## Entscheidung
- Die App spricht nur mit Home Assistant, über dessen REST-API, **aus dem Hauptprozess** (`desktop/ha.js`).
- Der Zugangsschlüssel (Long-Lived Access Token) wird mit Electron `safeStorage` verschlüsselt (macOS-Schlüsselbund)
  in `ha.json` im Datenordner abgelegt. Er erreicht die Seite nie; die Seite erfährt nur, ob einer hinterlegt ist.
- Die Seite bekommt über `window.kayato.ha` genau diese Aufrufe: Einstellungen lesen und schreiben, Verbindung prüfen,
  Schalter lesen/schalten, IR-Befehl senden. Der Hauptprozess prüft jede Anfrage: nur die eingetragenen `switch.*` und
  `remote.*`, nur die Geräte `pd7700`, `gr777` und `z5500`, Befehlsnamen `[a-z0-9_]`, Wiederholungen 1–30.
- Die IR-Codes liegen nicht in der App, sondern in Home Assistant; das Repo liefert sie zum Einspielen mit
  ([ir-steuerung.md](../ir-steuerung.md)).
- IR ist Einbahn: Die App zeigt, was sie gesendet hat. Der GR-777 folgt der App-Kurve über +/−-Schritte;
  ein ABGLEICH stellt ihn erst auf einen bekannten Stand.

## Folgen
- Ohne Home Assistant (oder ohne Schlüssel) bleiben ANLAGE, MONITOR und IR wirkungslos; alles andere läuft normal.
- Der Schlüssel hängt an diesem Mac; ein neuer Mac braucht einen neuen Eintrag.
- Contextisolation, Sandbox und Fuses bleiben unverändert. Tests ersetzen nur den Weg zum Hauptprozess (`HA.io`),
  sie senden keine IR-Befehle.
