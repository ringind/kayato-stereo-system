# FAQ und Fehlersuche

[English](../faq.md) · **Deutsch**

Kurze Antworten auf häufige Fragen und Probleme. Zuerst lohnt sich fast immer ein Blick auf die Freigaben in
**Systemeinstellungen → Datenschutz & Sicherheit**. Einzelheiten zu jeder Freigabe stehen in [permissions.md](permissions.md).

## Installation und Start

### macOS sagt, die App kann nicht geöffnet werden

Die Releases sind ad hoc signiert, aber nicht notarisiert. Beim ersten Start: **Fertig** wählen, dann
**Systemeinstellungen → Datenschutz & Sicherheit → „Dennoch öffnen“** und mit dem Passwort bestätigen. Danach startet
die App normal ([permissions.md](permissions.md#gatekeeper-beim-ersten-start)).

### Die App startet, aber das Fenster bleibt leer

Die App braucht den Port **8765** auf `127.0.0.1`. Läuft schon eine zweite Instanz oder ein anderes Programm auf diesem
Port, die App ganz beenden (⌘Q) und neu starten. Prüfen im Terminal:

```bash
lsof -nP -iTCP:8765 -sTCP:LISTEN
```

### Wie stelle ich die Sprache um?

⚙ Einstellungen → **Sprache**: „Automatisch“ folgt der bevorzugten Sprache des Macs (Systemeinstellungen → Allgemein →
Sprache & Region), sonst English oder Deutsch wählen. Fronten und Anzeigen der Geräte sind in beiden Sprachen englisch.

## Freigaben (Berechtigungen)

### Nach einem Update fragt macOS alles neu, oder eine Funktion geht plötzlich nicht mehr

macOS ordnet Freigaben der Bundle-ID und der Signatur zu. Eine ad hoc signierte App gilt nach einem Update oft als
neue App: Freigaben werden neu abgefragt, oder der Schalter steht noch auf an und wirkt trotzdem nicht. Abhilfe:

1. In den Systemeinstellungen den Schalter bei **KAYATO Stereo System** einmal **aus- und wieder einschalten**.
2. Hilft das nicht, die Freigabe zurücksetzen und beim nächsten Gebrauch neu erteilen, z. B. für das Mikrofon:

   ```bash
   tccutil reset Microphone local.kayato.stereo
   ```

   Weitere Namen: `AudioCapture` (Systemaudio), `ScreenCapture` (Bildschirm- & Systemaudioaufnahme).

Wurde eine Frage von macOS versehentlich mit **Nicht erlauben** beantwortet, fragt macOS nicht noch einmal. Dann den
Schalter in den Systemeinstellungen selbst einschalten.

### AUX am A-676 bleibt stumm, die Pegel zeigen nichts

AUX liest einen Eingang der Soundkarte. Dafür braucht die App die Freigabe **Mikrofon**. Ohne sie liefert macOS nur
Stille, ohne Fehlermeldung.

- **Systemeinstellungen → Datenschutz & Sicherheit → Mikrofon → KAYATO Stereo System** einschalten.
- Unter ⚙ im Abschnitt **„A-676 AUX ← Soundkarten-Eingang“** prüfen, ob das richtige Gerät und die richtigen Kanäle
  gewählt sind (z. B. Kanäle 3/4).
- Steht dort die Verwendung auf „nur Anzeige (GR-777)“, ist der Eingang absichtlich nicht auf den Lautsprechern zu hören.

### Die Spektrum-Anzeige des GR-777 bleibt flach

Die Anzeige zeigt, was gerade durch die Anlage läuft. Je nach Quelle braucht sie eine Freigabe:

| Quelle | Nötige Freigabe |
|---|---|
| Spotify, Browser, andere Apps („Mac-Ton über den Verstärker“) | **Nur Systemaudioaufnahme** |
| Spotify ohne Mac-Ton (ADPT/TAPE 3) | **Bildschirm- & Systemaudioaufnahme**, danach App neu starten |
| AUX | **Mikrofon** (siehe oben) |
| CD, Platte, Kassette, Radio, PDL-50 | keine |

Bleibt die Anzeige trotz Freigabe flach, kommt kein Ton an: siehe die Spotify-Fragen unten.

### „Mac-Ton über den Verstärker“ lässt sich nicht einschalten

Nötig ist macOS 14.4 oder neuer und die Freigabe **Nur Systemaudioaufnahme** (unten im Abschnitt „Bildschirm- &
Systemaudioaufnahme“). Danach unter ⚙ → **Ton** „Mac-Ton über den Verstärker“ aus- und wieder einschalten; ein Neustart der App ist nicht nötig.

### Der Schlüsselbund fragt nach meinem Passwort

Der Zugangsschlüssel für Home Assistant liegt verschlüsselt im Schlüsselbund. Nach einem Update kann macOS einmal um
Zugriff bitten: Passwort eingeben und **Immer erlauben** wählen. Wurde die Frage abgelehnt, oder meldet die App danach
„Kein Zugangsschlüssel hinterlegt“, den Schlüssel unter ⚙ → **IR-Steuerung** einfach neu eintragen.

## Spotify

### Die App kann Spotify nicht steuern (kein Gerät, Tasten ohne Wirkung)

KAYATO steuert Spotify über **Spotify Connect**: Gespielt wird in der Spotify-App (oder auf einem anderen
Spotify-Gerät), KAYATO schickt nur die Befehle. Das geht nur mit Geräten, die Spotify gerade als verfügbar meldet.

- **Spotify-App öffnen und dort kurz einen Titel starten.** Hat die Spotify-App lange nichts gespielt oder die Verbindung
  verloren, meldet sie sich bei Spotify Connect ab; nach dem Abspielen ist sie wieder als Gerät da.
- Hilft das nicht: Spotify-App ganz beenden (⌘Q) und neu öffnen.
- Die Spotify-App und KAYATO müssen mit **demselben Spotify-Konto** angemeldet sein.
- Für die Steuerung ist **Spotify Premium** nötig; ohne Premium lehnt Spotify Steuerbefehle ab.

### Spotify spielt, aber man hört nichts (und der GR-777 zeigt nichts)

Häufigste Ursache: **In der Spotify-App ist die Ausgabe stummgeschaltet** oder die Lautstärke steht auf null. KAYATO
regelt die Lautstärke über den Verstärker, sieht die Stummschaltung der Spotify-App aber nicht als eigene Einstellung.

- In der Spotify-App unten rechts das **Lautsprechersymbol** prüfen: Stummschaltung aufheben, Regler hochziehen.
- Danach regelt der Lautstärkeknopf am A-676 wieder wie gewohnt.
- Außerdem prüfen: Ausgabe unter ⚙ → **„A-676 SPEAKERS → Ausgabe“** und die Lautstärke des Mac selbst.

### Spotify-Anmeldung schlägt fehl („INVALID_CLIENT“, „Invalid redirect URI“)

In der App auf [developer.spotify.com](https://developer.spotify.com/dashboard) muss als Redirect-URI genau
`http://127.0.0.1:8765/` eingetragen sein, und die Client-ID unter ⚙ muss zu dieser App passen.

### Warum kann ich Spotify-Titel nicht aufnehmen oder in Tonhöhe und Tempo ändern?

Aufnahme sowie Tonhöhe und Tempo von Spotify gehen nur in der Mac-App mit „Mac-Ton über den Verstärker“, und Spotifys
Bedingungen untersagen das Mitschneiden; Einzelheiten stehen in der Anleitung der App. Für eigene Dateien (CD, Platte,
PDL-50) gehen Tonhöhe und Tempo frei.

## IR-Steuerung (Home Assistant)

### Die App erreicht Home Assistant nicht

- Freigabe **Lokales Netzwerk** für KAYATO Stereo System einschalten (macOS 15 und neuer).
- Meldung „Home Assistant nicht erreichbar“: Adresse unter ⚙ → **IR-Steuerung** prüfen, z. B. `http://homeassistant.local:8123`.
- „Zugangsschlüssel abgelehnt (401)“: in Home Assistant einen neuen langlebigen Zugangsschlüssel erstellen und eintragen.

### Ein Gerät reagiert nicht auf IR

Infrarot meldet nichts zurück. Sichtlinie zwischen Broadlink und Gerät prüfen und in Home Assistant unter
**Entwicklerwerkzeuge → Aktionen** einen Befehl direkt senden. Einrichtung und Befehlsnamen:
[ir-control.md](ir-control.md).

## Noch nicht gelöst?

Ein Issue auf GitHub mit macOS-Version, App-Version (Menü **KAYATO Stereo System → Über KAYATO Stereo System**) und einer kurzen
Beschreibung hilft am meisten. Bitte keine Zugangsschlüssel, Client-IDs oder persönlichen Daten mitschicken.
