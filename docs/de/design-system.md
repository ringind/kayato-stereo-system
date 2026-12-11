# Design System

[English](../design-system.md) · **Deutsch**

Stand: 2026-12-11 · Quelle der Werte: [`style.css`](../../style.css), Oberflächen-Regler in `js/main.js` (`FIN`, `SURF0`, `applySurf`)

Die App zeigt eine Hi-Fi-Anlage, die **aussieht wie von vorn fotografiert, bei der aber jeder Schalter funktioniert**.
Stil: Ende der 80er, schwarz eloxiertes, gebürstetes Aluminium, winziger Siebdruck. Wo eine Vorlage und dieses
Dokument auseinandergehen, gelten die festen Regeln unten.

## 1 Feste Regeln

1. **Schwarze Front: Modellnamen gold, Anzeigen türkis**, auch wenn eine Vorlage anders wirkt.
2. Jedes Gerät ist **1140 px breit**; das Gestell `#rack` ist 1160 px breit und wird als Ganzes auf das Fenster skaliert. Innerhalb eines Geräts liegt alles **absolut in px** (`.unit * { position: absolute }`), Maße stammen aus den Fotos.
3. Beschriftungen stehen **auf** der Front wie Siebdruck (`.t`), nicht in Knöpfen, wenn sie über oder unter dem Bedienelement stehen.
4. Bedienelemente folgen dem Stil der Geräte der Zeit. Zusätzliche Funktionen bekommen eine **unauffällige Ergänzung** im Stil des Geräts (z. B. COMPACT am A-676, YOUTUBE am PDL-50) und einen Satz in der Anleitung.
5. Alles, was nicht zur Gerätefront gehört (Kopfzeile, Menüs, Anleitung), ist **zurückhaltendes dunkles Grau mit Gold als Akzent**.
6. Nur lokale Schriften aus `fonts/` (OFL), keine Web-Schriften, keine Bilder aus dem Netz.
7. **Beschriftung und Anzeigen der Fronten sind in beiden App-Sprachen englisch**; übersetzt wird nur, was rund um die Geräte liegt ([ADR-0009](adr/0009-two-languages.md)).

## 2 Farben (Tokens)

| Token | Wert (schwarz) | Verwendung |
|---|---|---|
| `--print` | `#d4b26a` | Siebdruck und Tastenbeschriftung |
| `--dim` | `#9a8253` | schwächerer Druck (Skalen, Nebenbeschriftung, `.t.d`) |
| `--gold` | `#ddb866` | Modellnamen (`.model`), Schriftzüge (`.script`), Logo-Akzente |
| `--vfd` | `#52f0d4` | leuchtende Anzeigesegmente (türkis) |
| `--vfdg` | `rgba(40,230,200,.7)` | Glühen um leuchtende Segmente (`text-shadow`) |
| `--vfdoff` | `rgba(80,240,210,.08)` | nicht leuchtende Segmente, gerade noch sichtbar |
| `--alu`, `--brush`, `--refl` | Verläufe/SVG-Rauschen | Grundfarbe, Bürstung und Studiolicht der Fronten |
| `--lit` | 0…1 | Stärke der hellen Kanten (Helligkeitsregler) |

Feste Farben außerhalb der Tokens:

- LED aus `#3a0d10`, an rot `#ff2a35` (`.led.on`), grün `#5cff7a` (`.led.g.on`); blinkend `.led.blink.on`.
- Fokusrahmen überall `2px solid #f6c76b`.
- Menüs: Fläche `#1d1d1f`, Rand `#444`, Titel `#f0c46a`, Text `#eee`, Nebentext `#999`, Zwischenüberschrift `#8d8b86`.
- Hintergrund der App: radialer Verlauf `#3a3836 → #0e0e0e`.

### Oberflächen (Finish)

Unter ⚙ wählbar: **Schwarz** (Standard, kein Attribut), **Silber** (`html[data-finish="silver"]`), **Gold** (`html[data-finish="gold"]`).
Die hellen Finishes setzen `--print`, `--dim`, `--gold` dunkel und liefern die Metallstufen `--mh` (hell) `--mm` `--ml` `--me` `--mk` und `--tick`;
Tasten, Regler, Schieber und das Logo-Schild haben dafür eigene `html[data-finish] …`-Regeln. Helligkeit (`b`) und Kontrast (`c`) der Fronten
rechnet `applySurf()` in `js/main.js` in `--alu`, `--brush`, `--refl`, `--lit` um. Neue Elemente immer in allen drei Finishes prüfen.

## 3 Schrift

| Rolle | Schrift | Klasse / Ort |
|---|---|---|
| Siebdruck der Fronten (wie Eurostile Extended) | Michroma 6 px, leicht verstärkt durch `-webkit-text-stroke` | `.t`, zentriert `.t.c` |
| Tasten, Anzeigetexte, Oberfläche | Archivo Narrow 400/600/700 | `.btn` 7,5 px Versalien, `.vt`, `.vi`, Kopfzeile 15 px |
| Modellnamen (A-676 …) | Marcellus 19 px (runde Null) | `.model` |
| Schreibschrift „Reference Stereo Amplifier“ | Pinyon Script 36 px | `.script` |
| Logo-Schrift (Standardlogo, `assets/kayato-badge.webp`) | Russo One | `.logo img.badge`; ein eigenes Logo legt ⚙ Einstellungen → Gerätelogo fest (`Logo` in `js/core.js`) |
| Segmentanzeigen | `DSEG7` falls installiert, sonst Share Tech Mono | `.seg`, `.vtx`, Eingabefelder in Menüs |
| Handschrift (Kassettenetiketten) | Caveat 600 | Etiketten im CT-737 |
| Serifen-Ersatz | Cormorant Garamond | Rückfall für `.model` |

`DSEG7` liegt nicht in `fonts/`; die Anzeigen nutzen dann Share Tech Mono. Eine neue Schrift kommt nur mit OFL-Lizenz nach `fonts/` und `fonts/fonts.css`.

## 4 Aufbau

- `header` mit Titel, Kurztext und `.appbar` (Geräte ▾, Profile, ⚙, ?). Gedrückte/offene Knöpfe: Goldverlauf `#f0cf86 → #c99a45`, Text `#1a1408`.
- `#view` > `#stage` > `#rack` (1160 px, `transform: scale`, Ansicht passt sich dem Fenster an; Zoom im Browser-Fall).
- Geräte `section.unit#<id>` in dieser Reihenfolge änderbar: `#tt` PL-333 · `#eq` GR-777 · `#tuner` F-550RDS · `#cd` PD-7700 · `#deck` CT-737 · `#lt` PDL-50 · `#np` N-737 · `#amp` A-676. Höhe je Gerät im `style`-Attribut (194–404 px).
- `.unit.off`: ausgeschaltet, Anzeigen dunkel. Unter dem Stapel `.feet` mit `.spike` und `.shelf`.
- Anleitung `.notes` mit einem Block je Sprache (`.nl[lang]`, Raster aus `section`, je Gerät eine) und Tooltip `#tip`.

## 5 Bauteile

| Bauteil | Klassen | Hinweise |
|---|---|---|
| Taste | `.btn`, Varianten `.pw` (Netz), `.round` (gold, rund), `.slim`, `.key`; gedrückt `.down`/`:active` | Text 7,5 px Versalien in `--print`; `.s` = Symbolzeile darunter; Symbole `.stopsq`, `.recdot`, `.mute` |
| LED | `.led` + `.on`, `.g`, `.blink` | 5 px; sitzt über oder neben der Taste |
| Gerätelogo | `.logo img.badge` (alle Fronten, auch Z-5500 mit 64 px Breite), `#lidBadge img` (Haube des PL-333), `#npBig .brand img` | ein Bild für alle Stellen: Standard `assets/kayato-badge.webp` oder das eigene Logo (`kayato.logo`, höchstens 1040 × 320 px, WebP); golden eingefärbt per CSS-Filter auf der PL-333 und bei goldener Front |
| Taste IR | `.btn.slim` 70,8 × 14 px, Text 6 px, `.led` rechts darin (`pointer-events:none`) | GR-777 anstelle des Sensorfensters, PD-7700 an derselben Stelle über POWER; gleiche Form an beiden Geräten |
| Drehregler | `.knob` (+ `.big`, `.gold`, `.plain`), Kappe `.cap`, Strich `.cap i`; Skala per `ringLabels()` | Bedienung per Ziehen, Rad, Pfeiltasten, Doppelklick = Mitte |
| Schieber / Fader | `.fader .fk`, `.slide`, `.rocker .rk` (EQ-Wippen), `.rng` (Range-Input) | |
| Anzeige (VFD) | `.vfd` (Glas mit Spiegelung), darin `.seg` (Ziffern), `.vt` (Wort-Segmente, `.on` leuchtet), `.vi` (Indikatoren), `.vtx` (Laufschrift, `nowLine()`) | aus = `--vfdoff`, an = `--vfd` + `--vfdg` |
| Buchse | `.jack`, `.jack.in` | Kopfhörer |
| Menü | `.pop`, Titel `.pop-t`, Zeilen `button` mit `small`, Suchfeld `form.srch`, Liste `.srch-list`, Zwischenüberschrift `.srch-h`, Stern `.star`/`.star.on`, Häkchen `button.chk[aria-checked]`, Einstellzeilen `.setrow`, `.opt`, Finish- und Sprachwahl `.finrow` (`.fin`, `.fin.lang`) | Zeilen mindestens 44 px hoch; erzeugt mit `popup()`, `menu()`, `searchMenu()`, `ask()` |
| Großanzeige N-737 | `#npBig` | eigene Gestaltung (Cover, Systemschrift), wie ein Streaming-Bildschirm |

### Auswahlmenüs mit Suche (`searchMenu`)

Reihenfolge von oben: Suchfeld → **„Zuletzt gewählt“** (`recent`, falls vorhanden) → `top` (z. B. „Läuft: …“) → eigene Liste mit Überschrift (`ownTitle`) → Treffer der Online-Suche (`searchTitle`) → `foot` (Einrichten, Abmelden). Favoriten bekommen den Stern rechts in der Zeile.

## 6 Bewegung und Ton

- Tasten geben beim Druck 1 px nach; Relais, Laufwerke und Klappen bewegen sich wie mechanische Teile (Lade, Kassettenfach, Haube, Tonarm).
- Leuchtende Anzeigen glimmen (Text-Schatten), keine Farbverläufe oder Animationen in Anzeigen, die für Geräte der Zeit untypisch sind.
- Klicks und Relais sind leise Geräusche (`A.click`); keine Systemtöne.
- PL-333: Auflegen, Wenden und Abnehmen einer Platte laufen langsam und von Hand ab (`TT.ceremony`): Haube auf, Hülle gleitet neben das Gerät, die Platte schwebt mit wachsendem, dann schrumpfendem Schatten auf den Teller, leiser Plopp beim Aufsetzen. Während dessen nimmt der Plattenspieler keine Eingaben an. Der Lichtreflex auf der Platte steht still, nur die Rillen drehen sich.
- PL-333: Der Tonarm ist von oben gezeichnet (Lagerbock mit gebürsteten Alu-Bügeln, Gegengewicht mit Rändelring, außermittiger Hals, um 27° gedrehte Tonkopfplatte); die Nadel sitzt unter der Markierung am Nadelschutz, ihre Lage kommt aus derselben Geometrie (`TT.HS`).
- PL-333: Die Zarge ist eine um 68,9° gekippte Ebene ohne Perspektive (cos = 0,36); die Acrylhaube ist ein flacher, unten offener Kasten in derselben 3-D-Ebene (`#lid`, `#lidBox`, Flächen `.lf`), so hoch wie die Front, mit dem Schild auf dem Deckel. Haube auf: Haube schwenkt an den hinteren Scharnieren hoch, gleichzeitig kippt die Ansicht in die Draufsicht (`#tt.top`); der Rest der Anlage rückt nach unten und scrollt. Hülle in Plattengröße neben dem Gerät, mit Interpret und Titel; die Abnutzung kommt aus den Bildern des Eigentümers (`assets/sleeve-lp.webp`, `assets/sleeve-single.webp` und je vier weitere `-1` bis `-4`, 1024 px aus LP-overlay*.png/Single-overlay*.png; je Platte zufällig eine): ihr Umriss schneidet das Cover zu, das Bild liegt darüber. Schalter TITLE (Knopf mit roter LED unter SIZE) blendet die Schrift auf Hülle und Etikett aus. Tonarm ruht senkrecht, schwarzer Zielstrich auf der weißen Front des Tonabnehmers (dort sitzt die Nadel); angehoben halb so hoch wie früher, Schatten genau an der Landestelle, heller Bogen auf der Rille darunter. Je Seite eine helle Rille weniger als Titel. Aufkleber mittig darunter und unter dem Tellerrand. Rillen füllen jede Seite bis kurz vor die Auslaufrille. Tonarm, Anti-Skate, Aufkleber (Originaltext) und ARM-ELEVATION nach Nahaufnahmen. NOISE (Ergänzung) mittig unter PLAY/STOP. Falsche Geschwindigkeit: ±4 Halbtöne; eigene Dateien auch im Tempo, Spotify über den Mac-Ton nur in der Tonhöhe.

## 7 Zugänglichkeit

- Jedes Gerät hat `aria-label` mit Gerätetyp und Modell; Tasten haben `title` (Tooltip, der sagt, was die Taste tut).
- Alles per Tastatur erreichbar, sichtbarer Fokusrahmen; Menüzeilen ≥ 44 px; Zustände per `aria-pressed`/`aria-checked`.
- Texte der Oberfläche auf Englisch oder Deutsch (⚙ → Sprache, `html[lang]` folgt); Gerätebeschriftungen sind englisch wie bei Hi-Fi-Geräten der Zeit.

## 8 Do / Don't

| Do | Don't |
|---|---|
| Maße und Positionen an einer Vorlage abmessen, dann in px setzen | Flexbox/Grid innerhalb einer Gerätefront (außer `.flow`) |
| Farben über die Tokens, damit Silber und Gold mitziehen | feste Farben für Druck, Gold oder Anzeigen |
| neue Funktionen als kleine Ergänzung im Gerätestil | moderne UI-Elemente (Toggles, Karten, Icons) auf den Fronten |
| jede sichtbare Änderung per Screenshot in allen Finishes und beiden Sprachen prüfen | Modellnamen weiß oder Anzeigen rot, weil eine Vorlage so wirkt |
| Texte rund um die Geräte englisch mit `_t()` und deutschem Eintrag schreiben | deutscher Text im Code oder übersetzte Texte auf den Fronten |

## 9 Prüfen

Screenshots aus der laufenden App: Skill `kayato-run` (`scripts/shot.mjs`), Gestaltungsregeln im Arbeitsablauf: Skill `kayato-design`.
- HOMEPAGE (Zusatz am F-550RDS): flache Taste wie YT SEARCH; YT SEARCH, LYRICS und HOMEPAGE je 46 px breit (5,5 px Schrift), von der linken Kante von MPX MODE bis zur rechten Kante von RF ATT.
- LYRICS (Zusatz an den sechs Geräten mit YT SEARCH): dieselbe flache Taste daneben (PL-333 40 px links von YT SEARCH, PD-7700 links von YT SEARCH, PDL-50 links davon unter PLAY/PAUSE, N-737 darunter, LIST auf 16 px gekürzt); am CT-737 eine normale Taste „LYRICS“ unter YOUTUBE SEARCH.
- TABS (Zusatz am PDL-50): dieselbe flache Taste links von LYRICS, unter ▶▶.
- YT SEARCH (Ergänzung an sechs Geräten): flache Taste (`btn slim`, 6 px Schrift) neben oder unter der jeweiligen LIST-/TITLE-Taste; am CT-737 eine normale Taste „SEARCH“ mit Aufdruck „YOUTUBE“ wie „TITLE / LIST“.
