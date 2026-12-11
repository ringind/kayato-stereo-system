# Mitmachen

[English](../../CONTRIBUTING.md) · **Deutsch**

Schön, dass du mitmachen willst! Fehler und Ideen gern als **Issue**, Änderungen als **Pull Request**.
Code, Kommentare und Doku sind englisch; die App zeigt alles rund um die Geräte auf Englisch oder Deutsch, und deutsche
Fassungen der Doku liegen hier in `docs/de/`.

## Eigene Geräte hinzufügen

**Wer die App weiterentwickelt, ist ausdrücklich eingeladen, eigene Geräte hinzuzufügen**, etwa einen DAT-Recorder,
einen CD-Wechsler, ein Doppelkassettendeck, einen Röhrenverstärker, ein Bandgerät oder die IR-Steuerung für die eigene
Anlage. Die Anlage ist als Baukasten angelegt; ein neues Gerät braucht keine Änderung an den anderen.

So ist ein Gerät gebaut (Beispiele zum Abschauen: `js/tuner.js` für ein einfaches Gerät, `js/np.js` für ein Zusatzgerät):

1. **Frontplatte** in `index.html`: ein `<section class="unit" id="…">`, 1140 px breit, alle Bedienelemente absolut in px
   positioniert. Schriften, Farben, Knöpfe und Anzeigen nach [design-system.md](design-system.md), damit das
   Gerät zu den anderen passt (Schwarz, Silber und Gold, Logo-Platz `.logo`, Modellname `.model`). Beschriftung und Anzeigen sind englisch.
2. **Modul** `js/<gerät>.js` mit einem Objekt, das Zustand, Ton, Anzeige und Bedienung enthält, eingebunden mit
   `<script>` vor `js/main.js`. Den Zustand mit `store.get/set` speichern, damit er einen Neustart übersteht.
3. **Ton:** Das Gerät erzeugt einen Web-Audio-Ausgang (`out`) und steckt ihn in `Amp.wire()` (`js/amp.js`) an eine
   Buchse des A-676 (`Amp.sock.<eingang>`), wie ein Kabel. Ein neuer Eingang kommt in `Amp.INPUTS` und auf den
   Eingangswahlschalter. Aufnahme, Klangregelung, Equalizer und Pegelangleichung wirken dann von selbst.
4. **Anmelden:** in `UNITS` in `js/main.js` (Name im Menü „Geräte ▾“, Reihenfolge, Ein- und Ausblenden) und, wenn das
   Gerät Einstellungen hat, in `DEV` daneben, damit sie in Profilen landen.
5. **Texte:** alles rund um die Front (Menüs, Hinweise, Tooltips) englisch mit `_t('…')` und deutschem Eintrag in
   `js/i18n-de.js`; Tooltips in `index.html` englisch (`title`), das Deutsche ebenfalls in `js/i18n-de.js`
   ([ADR-0009](adr/0009-two-languages.md)).
6. **Anleitung:** einen Abschnitt in der Bedienungsanleitung am Ende von `index.html` (Taste `?` in der App), im englischen und im deutschen Block.
7. **Test** `tests/<gerät>.test.js` (Aufbau wie die anderen Tests; ausführen mit `node tests/run.mjs <gerät>`; Texte mit `_t('…')` vergleichen),
   dazu `CHANGELOG.md` und, wenn das Gerät etwas Neues kann, eine Anforderung in [requirements.md](requirements.md).
8. Neue Dateien der Oberfläche außerhalb von `js/`, `fonts/` und `assets/` in `WEB` in `desktop/build.mjs` eintragen.

**IR-Geräte:** Befehle in Home Assistant anlernen, die Codes in `ha/broadlink/` ergänzen, das Gerät in `DEVICES` in
`desktop/ha.js` eintragen und im Modul `HA.send('<device>', '<command>')` aufrufen. Details:
[ir-control.md](ir-control.md).

## Regeln

- **Keine Marken anderer Hersteller** auf den Frontplatten: Geräte tragen das austauschbare Gerätelogo (`.logo`) und
  eigene Modellnamen. Herstellernamen gehören nur in die Beschreibung, welche Geräte eine IR-Steuerung bedient.
- **Keine Geheimnisse und keine persönlichen Daten** in Code, Commits oder Bildern (Bildschirmfotos mit Testdaten,
  ohne eigene Konten).
- **Sicherheit** der Electron-App bleibt: `contextIsolation`, `sandbox`, keine `nodeIntegration`, Fuses wie in
  `desktop/build.mjs`. Neue Aufrufe in den Hauptprozess nur über `desktop/preload.js`, mit geprüften Argumenten.
- **YouTube** nur über den offiziellen IFrame-Player, den Ton nicht abgreifen oder verändern ([ADR-0006](adr/0006-youtube-iframe.md)).
- Größere Architekturfragen bekommen eine ADR in `docs/adr/`.
- Doku-Änderungen gehen in das englische Dokument und seine deutsche Fassung in `docs/de/`.

## Entwickeln

Einrichten, starten, bauen und testen: [development.md](development.md). Kurz:

```bash
cd desktop && npm ci && npm start
```

Mit dem Einreichen eines Beitrags stimmst du zu, dass er unter der [MIT-Lizenz](../../LICENSE) dieses Projekts steht.
