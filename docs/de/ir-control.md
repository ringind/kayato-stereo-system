# IR-Steuerung: Pioneer- und Logitech-Geräte über Home Assistant

[English](../ir-control.md) · **Deutsch**

Gehört zu [ADR-0008](adr/0008-ir-control-via-home-assistant.md). Optional: Ohne diese Geräte funktioniert die App genauso.

Mit der IR-Steuerung bedient die App diese Geräte per Infrarot:

| Gerät | In der App | Was gesteuert wird |
|---|---|---|
| **Pioneer PD-7700** (CD-Spieler) | Taste **IR** am PD-7700 | PLAY, PAUSE, STOP, \|◀◀ ▶▶\|, Zifferntasten, RANDOM PLAY, PROGRAM, CHECK, CLEAR |
| **Pioneer GR-777** (Equalizer) | Taste **IR** am GR-777 | die 10 Bänder (beide Kanäle gleich, in 1-dB-Schritten), Speicher A–E, PRESET/PROGRAM, EQUALIZER ein/aus |
| **Logitech Z-5500** (Lautsprecher) | Zusatzgerät **Z-5500** (über „Geräte ▾“ einblenden) | alle Tasten der Fernbedienung: POWER, Eingänge, EFFECT, SETTINGS, TEST, MUTE, Pegel, Lautstärke |
| zwei Steckdosen oder andere Schalter | Tasten **ANLAGE** und **MONITOR** oben in der Leiste | ein und aus |

Die App sendet die Befehle nicht selbst. Sie bittet Home Assistant, einen **angelernten** Befehl über einen
**Broadlink**-IR-Sender (z. B. RM4 mini) zu senden (`remote.send_command` mit `device` und `command`). Die Codes dafür
liegen in diesem Repo und werden einmal in Home Assistant eingespielt; anlernen muss man sie nicht.

## Was man braucht

- Home Assistant im Heimnetz, erreichbar vom Mac (z. B. `http://homeassistant.local:8123`).
- Einen Broadlink-IR-Sender mit Sichtverbindung zu den Geräten, eingerichtet über die Integration **Broadlink**.
- Für ANLAGE und MONITOR: schaltbare Steckdosen oder andere Schalter in Home Assistant (`switch.…`), wenn gewünscht.
- Ein langlebiges Zugangstoken aus Home Assistant (**Profil → Sicherheit → Langlebige Zugangstoken**).

## Die Codes

[`ha/broadlink/broadlink_remote_000000000000_codes`](../../ha/broadlink/) ist eine Datei im Speicherformat der
Broadlink-Integration. `000000000000` ist ein Platzhalter für die MAC des eigenen Broadlink. Unter `data` steht je Gerät
(`device`) und Befehl (`command`) der Code als Base64-Text:

```json
{
  "version": 1,
  "minor_version": 1,
  "key": "broadlink_remote_000000000000_codes",
  "data": {
    "pd7700": { "play": "JgBQAAABKZQS…", "stop": "…" },
    "gr777":  { "eq_onoff": "…" },
    "z5500":  { "mute": "…" }
  }
}
```

| `device` | Befehle |
|---|---|
| `pd7700` (Pioneer PD-7700; gelernt von der Systemfernbedienung CU-AP023, Schalter auf CD) | `play`, `pause`, `stop`, `prev`, `next`, `num_1` … `num_9`, `num_10_0`, `num_gt10`, `clr`, `random`, `pgm`, `pgm_call` |
| `gr777` (Pioneer GR-777; Fernbedienung CU-GR001) | `eq_onoff`, `mem_a` … `mem_e`, `preset_program`, je Band `…_down` und `…_up` für `b32`, `b63`, `b125`, `b250`, `b500`, `b1k`, `b2k`, `b4k`, `b8k`, `b16k` |
| `z5500` (Logitech Z-5500) | `power`, `test`, `direct`, `optical`, `coax`, `effect`, `settings`, `sub_up`, `sub_down`, `center_up`, `center_down`, `surround_up`, `surround_down`, `vol_up`, `vol_down`, `mute` |

Die App ruft die Befehle mit genau diesen Namen auf. Wer ein Gerät mit anderen Codes hat, lernt die Befehle in
Home Assistant unter denselben Namen neu an (Aktion `remote.learn_command`); an der App ändert sich dann nichts.

Das Hilfsskript [`ha/broadlink/ir-codes.mjs`](../../ha/broadlink/ir-codes.mjs) prüft die Datei, zeigt ihren Inhalt,
schreibt sie für einen anderen Broadlink um und gibt einzelne Codes aus. Es spricht nie selbst mit Home Assistant.

```bash
node ha/broadlink/ir-codes.mjs list
```

## Einrichten

1. **Broadlink in Home Assistant einrichten:** Einstellungen → Geräte & Dienste → Integration hinzufügen →
   **Broadlink**, IP-Adresse des Geräts angeben. Danach gibt es eine Entität `remote.…` (Namen notieren).
2. **MAC des Broadlink ablesen:** Einstellungen → Geräte & Dienste → Broadlink → das Gerät öffnen → **Geräteinfo**,
   z. B. `aa:bb:cc:dd:ee:ff`. Sie steht auch im Router.
3. **Datei für diesen Broadlink umschreiben** (neuer Dateiname und neues Feld `key`; beide müssen zur MAC passen,
   sonst lädt Home Assistant die Datei nicht):

   ```bash
   node ha/broadlink/ir-codes.mjs retarget aa:bb:cc:dd:ee:ff ha/broadlink/broadlink_remote_000000000000_codes
   ```

   Das legt `ha/broadlink/broadlink_remote_aabbccddeeff_codes` daneben; diese Datei wird übertragen.
4. **Vorhandene Codes beachten:** Hat dieser Broadlink schon Befehle angelernt, liegt in Home Assistant bereits eine
   Datei mit diesem Namen. Sie würde ersetzt. Dann vorher beide Dateien zusammenführen (die Geräte unter `data` von
   Hand zusammenkopieren) oder die vorhandene Datei aufheben.
5. **Home Assistant anhalten,** damit es die Datei beim Beenden nicht mit seinem alten Stand überschreibt
   (im Add-on „Terminal“ oder per SSH):

   ```bash
   ha core stop
   ```

6. **Datei kopieren** nach `/config/.storage/`. Der Ordner ist versteckt; einer dieser Wege reicht:
   - **Samba:** Add-on „Samba share“ installieren und starten, am Mac im Finder **Gehe zu → Mit Server verbinden**
     (⌘K), `smb://homeassistant.local`, Freigabe **config**, mit **⌘⇧.** versteckte Ordner zeigen, in **.storage** ziehen.
   - **SSH:** mit dem Add-on „Advanced SSH & Web Terminal“:

     ```bash
     scp ha/broadlink/broadlink_remote_aabbccddeeff_codes root@homeassistant.local:/config/.storage/
     ```

7. **Home Assistant wieder starten:**

   ```bash
   ha core start
   ```

8. **Testen:** Entwicklerwerkzeuge → **Aktionen**, im YAML-Modus (Entität aus Schritt 1 einsetzen):

   ```yaml
   action: remote.send_command
   target:
     entity_id: remote.mein_broadlink
   data:
     device: gr777
     command: eq_onoff
   ```

   Der GR-777 schaltet seinen Equalizer aus; ein zweites Senden schaltet ihn wieder ein.
9. **App einrichten:** **⚙ → IR-Steuerung (Home Assistant)**
   - **Adresse** von Home Assistant, z. B. `http://homeassistant.local:8123`
   - **Zugangsschlüssel:** das langlebige Zugangstoken. Die App legt es verschlüsselt im macOS-Schlüsselbund ab und
     zeigt es nie wieder an.
   - **IR-Sender:** die Entität `remote.…` aus Schritt 1
   - **Schaltausgang 1 und 2** (optional): die Schalter für ANLAGE und MONITOR (`switch.…`); die Namen der Tasten
     lassen sich darunter ändern.
   - **Verbindung prüfen** drücken. Die App fragt dabei nur ab und sendet nichts.

   Beim ersten Verbinden fragt macOS nach der Freigabe **Lokales Netzwerk** ([permissions.md](permissions.md)).

## Bedienung

- **PD-7700, Taste IR:** Die Tasten des PD-7700 in der App steuern jetzt den Pioneer PD-7700; die App selbst spielt am
  PD-7700 nichts. Tasten, die die Fernbedienung nicht hat, zeigen „ON UNIT ONLY“.
- **GR-777, Taste IR:** Ein Pioneer GR-777 folgt der Kurve der App. Infrarot meldet nichts zurück; deshalb stellt ein
  **ABGLEICH** das Gerät erst auf einen bekannten Stand (IR lange drücken → „SYNC jetzt (Abgleich)“). Grundlage ist Speicher E
  (am Gerät einmal flach im PROGRAM-Betrieb ablegen) oder, langsamer, alle Bänder ganz nach unten. Verschluckt das
  Gerät Schritte, unter ⚙ die Pause „IR-Schritt“ verlängern und neu abgleichen.
- **Z-5500:** Jede Taste entspricht der gleichnamigen Taste der Fernbedienung. Die Anzeige zeigt, was gesendet wurde.
- Die ausführliche Beschreibung steht in der Anleitung der App (Taste `?`, Abschnitt „Hi-Fi-Anlage anbinden“).

## Einzelne Codes ohne Datei senden

Für Skripte oder Automationen nimmt `remote.send_command` den Code auch direkt, mit dem Präfix `b64:`. Das Skript gibt ihn aus:

```bash
node ha/broadlink/ir-codes.mjs b64 pd7700 play
```

```yaml
action: remote.send_command
target:
  entity_id: remote.mein_broadlink
data:
  command: b64:JgBQAAABKZQS…
```

Die App selbst nutzt diesen Weg nicht. Sie ruft die angelernten Befehle beim Namen auf, damit kein Code in der App steckt.

## Weitere Geräte

Neue IR-Geräte kommen so hinzu: Befehle in Home Assistant anlernen, die Codes-Datei hier ergänzen, das Gerät in
`DEVICES` in `desktop/ha.js` eintragen (nur diese Geräte darf die Oberfläche ansprechen) und in seinem Modul
`HA.send('<device>', '<command>')` aufrufen. Mehr in [CONTRIBUTING.md](CONTRIBUTING.md).
