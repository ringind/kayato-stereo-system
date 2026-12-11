# Änderungen

Format nach „Keep a Changelog“, Versionen nach Semantic Versioning.

## [Unveröffentlicht]

### Doku

- Neue [FAQ und Fehlersuche](docs/faq.md): Freigaben nach einem Update, AUX stumm (Mikrofon), flache
  Spektrum-Anzeige, Spotify ohne Gerät oder stummgeschaltet, Home Assistant nicht erreichbar.

## [0.5.0] – 2026-12-10

Erste öffentliche Version.

### Enthalten

- Anlage aus Verstärker A-676, Equalizer GR-777, Tuner F-550RDS, CD-Spieler PD-7700, Kassettendeck CT-737 MkII und
  Plattenspieler PL-333 in einem transparenten Fenster; als Zusatzgeräte Netzwerk-Player N-737, Loop-Player PDL-50
  und die Z-5500-Steuerung.
- Tonweg über Web Audio wie durch Kabel und Buchsen: Eingangs- und Aufnahmewahl, Klangregelung, Loudness, Equalizer
  mit Spektrum-Analyzer, Pegelangleichung der Quellen.
- Quellen: Radio über TuneIn, eigene Audiodateien, Spotify (Premium, eigene Client-ID) als CD, Kassette, Platte,
  im N-737 und im PDL-50, YouTube im PDL-50 über den offiziellen Player.
- Aufnahmen auf Kassette als MP3 mit 320 kbit/s; Mac-Ton durch den Verstärker (ab macOS 14.4); SPEAKERS A/B/A+B
  wählt die Ausgabegeräte; Vorhören über PHONES; AUX von einem Soundkarten-Eingang.
- Optionale IR-Steuerung über Home Assistant und Broadlink für Pioneer PD-7700, Pioneer GR-777 und Logitech Z-5500,
  dazu zwei schaltbare Steckdosen.
- Profile, zuletzt gewählte Quellen je Gerät, austauschbares Gerätelogo, Oberflächen in Schwarz, Silber und Gold,
  Bedienungsanleitung in der App.
- Eigenständige, gehärtete Mac-App (Electron) für Apple Silicon ab macOS 13, ad hoc signiert, als Disk-Image.
