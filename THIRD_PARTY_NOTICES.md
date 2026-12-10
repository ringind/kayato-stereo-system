# Fremdkomponenten und Lizenzen

Der eigene Code steht unter der [MIT-Lizenz](LICENSE). Diese Liste hält fest, welche Fremdkomponenten die App enthält und unter welcher Lizenz.

## In der App enthalten

| Komponente | Version | Lizenz | Wofür |
|---|---|---|---|
| Electron (mit Chromium und Node.js) | 45.6.1 | MIT; Chromium und Node unter ihren eigenen Lizenzen (BSD-3-Clause u. a., Liste in `KAYATO Stereo System.app/Contents/Resources/Licenses/LICENSES.chromium.html`) | App-Laufzeit |
| @breezystack/lamejs (Fork von lamejs, Portierung von LAME) | 1.2.7 | LGPL-3.0 (unverändert und als Quelltext in der App enthalten, austauschbar unter `Contents/Resources/app.asar.unpacked/node_modules/@breezystack/lamejs`; Quelle: <https://github.com/shijinyu/lamejs>) | MP3-Kodierung der Aufnahmen |
| Schriften: Archivo Black, Archivo Narrow, Caveat, Cormorant Garamond, Marcellus, Michroma, Pinyon Script, Russo One, Share Tech Mono | Google Fonts, Stand 2026-12 | SIL Open Font License 1.1 (`fonts/OFL.txt`) | Front-Beschriftungen |

## Nur zum Bauen

| Komponente | Lizenz |
|---|---|
| @electron/packager | BSD-2-Clause |
| @electron/osx-sign | BSD-2-Clause |
| @electron/fuses | MIT |

## Dienste Dritter (nicht enthalten, zur Laufzeit angesprochen)

| Dienst | Bedingungen |
|---|---|
| Spotify Web API und Web Playback SDK | Spotify Developer Terms; eigene Client-ID des Nutzers |
| YouTube IFrame Player, oEmbed, Data API v3 | YouTube API Services Terms of Service und Developer Policies; Data API nur mit eigenem Schlüssel |
| TuneIn (opml.radiotime.com) | inoffizielle Schnittstelle |

## Marken

Der Name KAYATO und das Standardlogo (`assets/kayato-logo.png`, daraus `assets/kayato-badge.webp` und `assets/kayato-icon.webp`)
sind für dieses Projekt erfunden und stehen mit dem übrigen Projekt unter der MIT-Lizenz. Ein eigenes Logo legt man in der
App fest (⚙ Einstellungen → Gerätelogo); es bleibt auf dem eigenen Mac.

Pioneer und Logitech sind Marken ihrer Inhaber. Sie werden nur genannt, um zu beschreiben, welche Geräte die optionale
IR-Steuerung bedienen kann; das Projekt steht in keiner Verbindung zu diesen Unternehmen. Spotify, YouTube, TuneIn und
Home Assistant sind Marken ihrer Inhaber.
