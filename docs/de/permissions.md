# macOS-Berechtigungen der App „KAYATO Stereo System“

[English](../permissions.md) · **Deutsch**

Wenn eine Funktion trotz Freigabe nicht geht: [FAQ und Fehlersuche](faq.md).

Die App läuft ohne besondere Freigaben: Radio, CD, Kassette, Plattenspieler, PDL-50, Spotify-Steuerung und
YouTube funktionieren sofort. Zwei Zusatzfunktionen brauchen eine Freigabe in den Systemeinstellungen.
macOS fragt jeweils beim ersten Gebrauch; die App selbst kann Freigaben weder erteilen noch umgehen.

## Übersicht

| Berechtigung (Systemeinstellungen) | Wofür in der App | Nötig? | Ab macOS |
|---|---|---|---|
| **Nur Systemaudioaufnahme** (unter „Bildschirm- & Systemaudioaufnahme“) | „Mac-Ton über den Verstärker“: Der Ton anderer Apps (Spotify, Browser, Musik) läuft über Verstärker, Equalizer, SPEAKERS und kann aufgenommen werden. Hilfsprogramm `kayato-tap`. | nur für Mac-Ton | 14.4 |
| **Bildschirm- & Systemaudioaufnahme** | Spektrum-Anzeige des GR-777 bei Spotify ohne Mac-Ton: die App hört den Systemton mit. Das Bild wird sofort verworfen, nichts wird gespeichert. | optional | 13 |
| **Mikrofon** | AUX am A-676: Die App liest einen Eingang der Soundkarte, an dem eine Hi-Fi-Anlage hängt (z. B. ein Audio-Interface). macOS fragt beim ersten Wählen von AUX einmal; ohne Freigabe bleibt AUX stumm. Nur offen, solange der A-676 an ist und AUX gewählt ist; nichts wird gespeichert. | nur für AUX | – |
| **Lokales Netzwerk** | IR-Steuerung: Die App spricht mit Home Assistant im Heimnetz (Steckdosen, Infrarot). Ohne Freigabe meldet „Verbindung prüfen“ „nicht erreichbar“. Der eigene Dienst lauscht weiter nur auf `127.0.0.1`. | nur für Home Assistant | 15 |
| Bedienungshilfen, Automation, Kontakte, Ort, Kamera | werden nicht gebraucht. | nein | – |
| Schlüsselbund | Der Zugangsschlüssel für Home Assistant liegt verschlüsselt darin (Electron `safeStorage`), nur wenn unter ⚙ → „IR-Steuerung“ einer eingetragen ist. Bei einer ad hoc signierten App kann macOS nach einem Update einmal um Zugriff bitten. | nur für Home Assistant | – |

Keine Freigabe brauchen außerdem:

- **Aufnahmen** in `~/Music/KAYATO Aufnahmen` (der Musik-Ordner ist kein geschützter Ordner),
- **Eigene Dateien** für CD, Platte und PDL-50: Sie werden über das normale Öffnen-Fenster gewählt,
- **Ausgabegerät wechseln** (SPEAKERS A/B): Hilfsprogramm `kayato-out` über Core Audio,
- **Ruhezustand verhindern**, solange Musik läuft.

Die Texte in den Freigabe-Dialogen von macOS sind englisch oder deutsch, je nach Sprache des Macs.

## Freigaben erteilen

### Mac-Ton über den Verstärker („Nur Systemaudioaufnahme“)

1. In der Anlage am Verstärker POWER einschalten, dann ⚙ → **Ton** → „Mac-Ton über den Verstärker“ einschalten.
2. macOS fragt: „‚KAYATO Stereo System‘ möchte den Ton deines Computers aufnehmen.“ → **Erlauben**.
3. Wurde die Frage abgelehnt oder nie gezeigt:
   **Systemeinstellungen → Datenschutz & Sicherheit → Bildschirm- & Systemaudioaufnahme**, unten im Abschnitt
   **„Nur Systemaudioaufnahme“** den Schalter bei **KAYATO Stereo System** einschalten.
   Fehlt der Eintrag: mit **+** die App aus dem Programme-Ordner hinzufügen.
4. In der Anlage Mac-Ton aus- und wieder einschalten. Ein Neustart der App ist nicht nötig.

Die Anlage zeigt einen Hinweis mit dem Knopf „Systemeinstellungen öffnen“, solange die Freigabe fehlt.
Im Menü **Hilfe → Berechtigungen in den Systemeinstellungen …** führt direkt zur richtigen Seite.

### Spektrum-Anzeige bei Spotify („Bildschirm- & Systemaudioaufnahme“)

1. Am A-676 ADPT/TAPE 3 einschalten, Spotify abspielen. Beim ersten Mal fragt macOS nach der Bildschirmaufnahme → **Erlauben**.
2. Sonst: **Systemeinstellungen → Datenschutz & Sicherheit → Bildschirm- & Systemaudioaufnahme**, oben bei
   **„Bildschirm- & Systemaudioaufnahme“** den Schalter bei **KAYATO Stereo System** einschalten.
3. Die App **beenden und neu starten** (macOS verlangt das bei dieser Freigabe).

macOS 15 und neuer fragen bei Bildschirmaufnahme in Abständen erneut nach („… möchte weiterhin auf den
Bildschirm zugreifen“). Wer die Spektrum-Anzeige nicht braucht, lässt diese Freigabe einfach aus; mit
„Mac-Ton“ zeigt der GR-777 das Spektrum auch ohne sie.

## Freigaben zurücknehmen

In denselben Einstellungen den Schalter ausschalten, oder im Terminal alles für die App zurücksetzen:

```bash
tccutil reset ScreenCapture local.kayato.stereo
```

```bash
tccutil reset AudioCapture local.kayato.stereo
```

## Bleiben die Freigaben nach einem Update erhalten?

macOS ordnet Freigaben der **Bundle-ID** (`local.kayato.stereo`) und der **Signatur** zu ([ADR-0004](adr/0004-signing.md)).
Die Release-Versionen sind ad hoc signiert: Nach einem Update kann macOS deshalb einzelne Freigaben neu abfragen,
oder der Schalter in den Systemeinstellungen steht noch auf an, wirkt aber nicht. Dann den Schalter einmal aus- und
wieder einschalten oder die Freigabe mit `tccutil` (siehe oben) zurücksetzen und neu erteilen. Wer die App selbst mit
einem eigenen Zertifikat „Apple Development“ baut, behält die Freigaben über jeden Neubau hinweg.

## Gatekeeper beim ersten Start

Eine auf dem eigenen Mac gebaute App startet ohne Rückfrage. Kommt sie aus dem Netz (Disk-Image aus den
GitHub-Releases) oder von einem anderen Mac, kennt Gatekeeper sie nicht, weil sie nicht notarisiert ist ([ADR-0004](adr/0004-signing.md)):

1. App per Doppelklick starten → macOS meldet, dass sie nicht geöffnet werden kann → **Fertig**.
2. **Systemeinstellungen → Datenschutz & Sicherheit**, ganz unten bei „Sicherheit“: **„Dennoch öffnen“** → mit Passwort bestätigen.
3. Danach startet die App normal.
