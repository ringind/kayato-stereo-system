# ADR-0006: YouTube nur über den offiziellen IFrame-Player

Status: angenommen · 2026-12-08

## Kontext
Der PDL-50 soll YouTube-Videos mit Cue, A-B-Loop und Tempo abspielen. Gewünscht war auch eine Tonhöhenänderung
und der Weg über Verstärker und Equalizer.

## Entscheidung
Nur der offizielle YouTube IFrame Player in einem eigenen Fenster (`yt.html`). Steuerung über dessen API
(Wiedergabe, Sprung, `setPlaybackRate`, `setVolume`). Kein Abgreifen, Trennen oder Verändern des Tons,
kein Herunterladen. Titel über oEmbed, Suche nur mit eigenem Schlüssel für die YouTube Data API.

## Begründung
Die YouTube API Services Terms und Developer Policies untersagen, den Ton vom Bild zu trennen oder zu verändern,
und das Herunterladen von Inhalten.

## Folgen
- KEY/FINE sind bei YouTube gesperrt; der Ton läuft nicht über die Anlage.
- Der Core-Audio-Tap (`kayato-tap`) schließt den eigenen Prozessbaum aus, also auch das Videofenster.
