# Anforderungen: KAYATO Stereo System

[English](../requirements.md) · **Deutsch**

Stand: 2026-12-11 · Version 0.7.0 · Status: umgesetzt (siehe Spalte „Nachweis“)

Dieses Dokument hält fest, **was** die macOS-App leisten muss und **woran** man erkennt, dass sie es tut.
Es folgt dem Aufbau von ISO/IEC/IEEE 29148 (Stakeholder-Anforderungen → System-Anforderungen → Abnahme)
in schlanker Form. Einzelne Anforderungen sind in EARS-Schreibweise formuliert
(„Wenn …, soll die App …“), jede hat eine feste Kennung, eine Priorität (MUSS / SOLL / KANN)
und einen Nachweis (Test, Prüfschritt oder Dokument). Änderungen an Anforderungen werden hier
nachgezogen und im [CHANGELOG](../../CHANGELOG.md) vermerkt. Lücken in der Nummerierung sind gewollt:
Kennungen werden nicht neu vergeben.

## 1 Zweck und Abgrenzung

Die KAYATO-Anlage (A-676, GR-777, F-550RDS, PD-7700, CT-737, PL-333, N-737, PDL-50, Z-5500) ist eine Hi-Fi-Anlage
im Stil der späten 80er und frühen 90er als **eigenständige macOS-App**, die nach dem Kopieren nach `/Programme`
ohne weitere Software läuft.

Nicht im Umfang:

- Veröffentlichung im Mac App Store.
- Versionen für Windows, Linux, iOS und für Intel-Macs.
- Ein Betrieb im Browser oder als Web-Seite.

## 2 Beteiligte (Stakeholder)

| Rolle | Wer | Interesse |
|---|---|---|
| Nutzer | wer die App installiert | Musik hören, üben, aufnehmen; die App soll wie ein Gerät „einfach laufen“. |
| Entwickler | Maintainer und Mitwirkende, teils mit KI-Coding-Assistenten | nachvollziehbarer, testbarer Code; reproduzierbarer Build; eigene Geräte hinzufügen können. |
| Drittanbieter | Spotify, YouTube (Google), TuneIn | Einhaltung ihrer Nutzungsbedingungen und API-Regeln. |
| Markeninhaber | Hersteller von Hi-Fi-Geräten | Keine fremden Namen oder Logos auf den Geräten; Herstellernamen nur zur Beschreibung der IR-Steuerung. |

## 3 Stakeholder-Anforderungen

| ID | Anforderung | Prio |
|---|---|---|
| StR-1 | Die Anlage startet per Doppelklick wie jede andere Mac-App (Dock, Launchpad, Spotlight). | MUSS |
| StR-2 | Auf dem Mac muss dafür nichts anderes installiert sein (kein Python, kein Node, kein Xcode, kein ffmpeg, kein Homebrew). | MUSS |
| StR-3 | Einstellungen, Listen, eigene Dateien und erteilte Freigaben bleiben über Neustarts und Updates erhalten. | MUSS |
| StR-4 | Das Gerätelogo ist austauschbar; Standard ist das KAYATO-Logo, aus dem auch das App-Symbol entsteht. | MUSS |
| StR-5 | Die App ist kostenlos und quelloffen (MIT); sie wird als Disk-Image über GitHub Releases verteilt und lässt sich aus dem Quellcode selbst bauen. | MUSS |
| StR-6 | Die Anleitung erklärt, welche macOS-Berechtigungen die App braucht, wozu und wie man sie erteilt. | MUSS |
| StR-7 | Die Entwicklung ist dokumentiert: Anforderungen, Architektur, Entscheidungen, Build, Tests, Einsatz von KI. | MUSS |
| StR-8 | Die App heißt „KAYATO Stereo System“; Geräte tragen keine Namen oder Logos anderer Hersteller. | MUSS |
| StR-9 | Was man zuletzt gehört hat, ist schnell wieder gewählt; alle Einstellungen bleiben über einen Neustart erhalten, und ein Profil stellt die ganze Anlage auf einmal um. | SOLL |
| StR-10 | Mit Kopfhörer kann man an CD-Spieler und Kassettendeck vorhören, während die Lautsprecher etwas anderes spielen. | SOLL |
| StR-11 | Die Titelliste des PDL-50 lässt sich in einem eigenen Fenster neben der Anlage offen halten. | SOLL |
| StR-14 | Logitech-Lautsprecher Z-5500 lassen sich aus der App mit allen Funktionen ihrer Fernbedienung per IR steuern. | KANN |
| StR-13 | Der Ton einer angeschlossenen Hi-Fi-Anlage lässt sich über einen Soundkarten-Eingang am A-676 hören. | KANN |
| StR-12 | Die App kann Pioneer-Geräte per IR steuern: CD-Spieler PD-7700 und Equalizer GR-777 über Home Assistant und einen Broadlink, dazu zwei Schalter in Home Assistant. | KANN |
| StR-15 | Eine Platte aufzulegen ist am PL-333 ein kleines Ritual: Haube, Hülle, Tonarm und Titel sind zu sehen und zu bedienen. | KANN |
| StR-16 | Alles rund um die Geräte gibt es auf Englisch und Deutsch, automatisch nach der Sprache des Macs oder in den Einstellungen gewählt; die Fronten bleiben englisch wie bei den echten Geräten. Die Dokumentation ist englisch, mit deutschen Fassungen. | SOLL |

## 4 System-Anforderungen

### 4.1 Funktional

| ID | Anforderung (EARS) | Prio | Herkunft | Nachweis |
|---|---|---|---|---|
| FR-1 | Die App soll ihren gesamten Programmcode (Oberfläche, Server, Hilfsprogramme, MP3-Encoder) im App-Paket mitbringen und nichts aus dem Projektordner laden. | MUSS | StR-1, StR-2 | Prüfschritt P-1 |
| FR-2 | Beim Start soll die App den lokalen Dienst (Oberfläche, TuneIn-Weiterleitung, Spotify-Anmeldedaten, Aufnahmen) selbst auf `http://127.0.0.1:8765` bereitstellen. | MUSS | StR-2, StR-3 | `tests/server.test.mjs` |
| FR-3 | Wenn die Adresse `127.0.0.1:8765` schon von einer anderen KAYATO-Instanz belegt ist, soll die App diese mitbenutzen statt abzustürzen. | SOLL | StR-3 | `tests/server.test.mjs` |
| FR-4 | Wenn das Kassettendeck aufnimmt, soll die App die Aufnahme ohne ffmpeg als MP3 (320 kbit/s, Stereo) in `~/Music/KAYATO Aufnahmen` speichern. | MUSS | StR-2, StR-3 | `tests/server.test.mjs` (Aufnahme-Runde) |
| FR-5 | Die App soll die Hilfsprogramme für „Mac-Ton über den Verstärker“ (`kayato-tap`) und die Ausgabewahl SPEAKERS (`kayato-out`) fertig übersetzt mitbringen. | MUSS | StR-2 | Prüfschritt P-2 |
| FR-7 | Die App soll das aus dem KAYATO-Logo erzeugte Symbol im Dock, im Finder und im Fenster „Über KAYATO Stereo System“ zeigen. | MUSS | StR-4 | Prüfschritt P-4 |
| FR-8 | Die App soll ein macOS-Menü mit „Über“, „Ausblenden“, „Beenden“, Bearbeiten (Kopieren/Einsetzen in Suchfeldern) und Fenster-Befehlen haben. | SOLL | StR-1 | Prüfschritt P-4 |
| FR-9 | Wenn eine Funktion eine macOS-Berechtigung braucht, die fehlt, soll die App das in der Oberfläche melden und zur passenden Stelle der Systemeinstellungen führen. | MUSS | StR-6 | bestehend (`js/mac.js`, `js/eq.js`) |
| FR-10 | Die eingebaute Anleitung soll die nötigen Berechtigungen und ihre Freigabe beschreiben. | MUSS | StR-6 | `index.html` (Abschnitt „macOS-App und Berechtigungen“), [permissions.md](permissions.md) |
| FR-12 | Wenn im PDL-50 eine Playlist, ein Album, ein Song, eine Dateiauswahl oder ein YouTube-Video gewählt wird, soll die App es vorn in die Liste „Zuletzt gewählt“ dieser Quelle setzen (je Quelle höchstens 10, ohne Doppelte) und die Liste dauerhaft speichern; die Auswahl der Quelle soll diese Liste zuoberst zeigen. | SOLL | StR-9 | `tests/run.mjs` (Zuletzt gewählt), Prüfschritt P-7 |
| FR-15 | Wenn am PD-7700, CT-737, PL-333 oder N-737 eine CD, eine Kassette, eine Platte oder eine Liste eingelegt oder gewählt wird, soll die App sie ebenso in eine dauerhafte Liste „Zuletzt gewählt“ dieses Geräts setzen (höchstens 10, ohne Doppelte; beim N-737 je Quellentaste und für Künstler) und diese Liste in seinem Auswahlmenü zuoberst zeigen. Leerkassetten und der Verlauf RECENT zählen nicht. | SOLL | StR-9 | `tests/run.mjs` (persist), Prüfschritt P-7 |
| FR-16 | Wenn unter ⚙ eine Kopfhörer-Ausgabe gewählt ist und am PD-7700 oder CT-737 PHONES eingesteckt ist, soll die App den Ton dieses Geräts mit dessen PHONES-Pegel auf diese Ausgabe geben, unabhängig vom INPUT des A-676 (Vorhören); ohne gewählte Kopfhörer-Ausgabe soll PHONES in die normale Ausgabe spielen. | SOLL | StR-10 | `tests/phones.test.js`, Prüfschritt P-8 |
| FR-18 | Wenn am PDL-50 „Liste im eigenen Fenster“ gewählt wird, soll die App die aktuelle Titelliste in einem eigenen, frei skalierbaren Fenster zeigen, das den Player bedienbar lässt; der laufende Titel soll markiert und sichtbar gehalten werden, ein Klick auf einen Titel soll ihn abspielen, und eine lange Liste soll sich scrollen lassen. Größe und Lage des Fensters sollen erhalten bleiben. | SOLL | StR-11 | `tests/listwin.test.js`, Prüfschritt P-10 |
| FR-19 | Wenn unter ⚙ „IR-Steuerung“ Adresse und Zugangsschlüssel von Home Assistant eingetragen werden, soll die App den Schlüssel verschlüsselt im macOS-Schlüsselbund ablegen, ihn nur im Hauptprozess verwenden und nie an die Seite, in Dateien im Klartext oder in Protokolle geben; die Seite darf nur die zwei eingetragenen Schalter lesen und schalten und angelernte IR-Befehle der Geräte `pd7700`, `gr777` und `z5500` senden. | MUSS | StR-12 | `tests/ha.test.js`, ADR-0008 |
| FR-20 | Wenn die Taste ANLAGE (englisch STEREO) in der Leiste gedrückt wird, soll die App den Schalter 1 in Home Assistant (z. B. die Steckdose der Anlage) umschalten (Ausschalten mit Rückfrage) und deren Zustand als Lampe zeigen. | SOLL | StR-12 | `tests/ha.test.js`, Prüfschritt P-11 |
| FR-21 | Wenn am PD-7700 IR eingeschaltet ist, sollen PLAY, PAUSE, STOP, Titel zurück/vor, die Zifferntasten, RANDOM, PROGRAM, CHECK und CLEAR den angelernten IR-Befehl an einen Pioneer PD-7700 senden, die eigene Wiedergabe der App am PD-7700 ruhen und Tasten ohne IR-Befehl „ON UNIT ONLY“ zeigen. | SOLL | StR-12 | `tests/ha.test.js`, Prüfschritt P-11 |
| FR-24 | Wenn am Zusatzgerät Z-5500 eine Taste gedrückt wird, soll die App den angelernten IR-Code der gleichnamigen Taste der Z-5500-Fernbedienung über Home Assistant senden; bei Lautstärke und Pegeln soll sie einen Druck mehr senden, wenn das Steuerpult den Wert gerade nicht zeigt, und schnelle Drücke zusammenfassen. | SOLL | StR-14 | `tests/zs.test.js`, Prüfschritt P-13 |
| FR-25 | Wenn am GR-777 IR eingeschaltet ist, soll PRESET/PROGRAM den Code PRESET/PROGRAM und A–E den Code MEMORY CALL A–E an einen Pioneer GR-777 senden; danach soll die App keine Bandschritte senden, bis die Kurve von Hand geändert wird, und dann im PROGRAM-Betrieb abgleichen. Beim Ausschalten von IR soll sie den Stand des Geräts (EQUALIZER, PRESET/PROGRAM, Speicher, Kurve) merken und beim Einschalten ohne Senden wiederherstellen; das IR-Menü soll beides ohne Senden angleichen können. | SOLL | StR-12 | `tests/ha.test.js`, Prüfschritt P-14 |
| FR-26 | Wenn MONITOR gedrückt wird, soll die App den Schalter 2 (z. B. Monitorboxen) über Home Assistant ein- bzw. ausschalten (eigener Schalter, unabhängig von ANLAGE), und den Zustand mit der Lampe zeigen. Die Namen beider Schalttasten sollen in den Einstellungen änderbar und jede Taste einzeln ein- und ausblendbar sein. | SOLL | StR-12 | `tests/ha.test.js` |
| FR-27 | Wenn eine Platte auf den PL-333 gelegt, gewendet oder abgenommen wird, soll das sichtbar ablaufen (Haube auf, Hülle neben dem Gerät, Platte senkt sich auf den Teller); ein einzelner Song soll eine Single (17 cm) sein, alles andere eine LP (30 cm), SIZE stellt sich beim Auflegen passend. | KANN | StR-15 | `tests/tt-ceremony.test.js` |
| FR-28 | Wenn auf die Platte des PL-333 geklickt wird, soll die App die Titel der oberen Seite zeigen, den Titel unter der Nadel markieren und einen gewählten Titel von seinem Anfang an spielen; der Tonarm soll beim Ziehen am Anfang eines Titels einrasten, sonst dort aufsetzen, wo er losgelassen wird, und sein Schatten soll die Landestelle zeigen; ein Schalter TITLE soll die Schrift auf Hülle und Etikett ein- und ausblenden; jede aufgelegte Platte soll zufällig eine von fünf Hüllen-Abnutzungen bekommen; jede Seite soll eine helle Rille weniger zeigen, als sie Titel hat. | KANN | StR-15 | `tests/tt-tracks.test.js` |
| FR-29 | Wenn YT SEARCH an PL-333, PD-7700, F-550RDS, CT-737, PDL-50 oder N-737 gedrückt wird, soll die App im Standardbrowser eine YouTube-Suche nach Interpret und dem Titel öffnen, den dieses Gerät gerade spielt; läuft nichts, soll sie das melden und nichts öffnen. | KANN | StR-15 | `tests/yt-search.test.js` |
| FR-34 | Wenn HOMEPAGE am F-550RDS gedrückt wird, während ein TuneIn-Sender läuft, soll die App die Website, die TuneIn für diesen Sender nennt, im Standardbrowser öffnen; gibt es keine, soll das Display NO SITE zeigen und sich nichts öffnen. | KANN | StR-15 | `tests/tuner-home.test.js`, `tests/server.test.mjs` |
| FR-35 | Wenn LYRICS an PL-333, PD-7700, F-550RDS, CT-737, PDL-50 oder N-737 gedrückt wird, soll die App im Standardbrowser eine Websuche nach dem Songtext von Interpret und Titel öffnen, die dieses Gerät gerade spielt; läuft nichts, soll sie das melden und nichts öffnen. Songtexte soll die App nicht selbst zeigen. | KANN | StR-15 | `tests/lyrics-search.test.js` |
| FR-36 | Wenn TABS am PDL-50 gedrückt wird, soll die App im Standardbrowser eine Websuche nach Gitarrentabs von Interpret und Titel öffnen, die er gerade spielt; läuft nichts, soll sie das melden und nichts öffnen. | KANN | StR-15 | `tests/lyrics-search.test.js` |
| FR-30 | Wenn eine eigene MP3-Datei mit Bild im ID3-Tag als Platte aufgelegt wird, soll der PL-333 dieses Bild (das Frontcover) auf Etikett und Hülle zeigen, auch nach einem Neustart. | KANN | StR-15 | `tests/tt-cover.test.js` |
| FR-32 | Wenn unter ⚙ Einstellungen → Gerätelogo ein Bild (PNG, WebP oder SVG, ideal 1040 × 160 px, durchsichtiger Hintergrund) wählt, soll die App es auf allen Gerätefronten, der Haube des PL-333 und in der großen Ansicht des N-737 als Logo zeigen und es über einen Neustart behalten; „Standardlogo“ stellt das KAYATO-Logo wieder her. | SOLL | StR-4 | `tests/logo.test.js` |
| FR-31 | Der PL-333 soll einzelne Spotify-Songs suchen und als Single abspielen, mit dem Cover der Single, falls Spotify den Song als Single führt, sonst mit dem Albumcover. Spotify-Alben mit höchstens zwei Titeln soll er als Single mit A- und ggf. B-Seite spielen. | KANN | StR-15 | `tests/tt-single.test.js` |
| FR-23 | Wenn am INPUT SELECTOR des A-676 AUX gewählt ist und der A-676 an ist, soll die App den unter ⚙ gewählten Soundkarten-Eingang (Gerät und Kanalpaar oder ein Kanal mono) durch Verstärker, Klangregler, Pegelangleichung und Equalizer spielen; sonst soll der Eingang geschlossen sein. | SOLL | StR-13 | `tests/aux.test.js`, Prüfschritt P-12 |
| FR-23a | Wenn unter ⚙ für AUX „Nur Anzeige (GR-777)“ gewählt ist, soll der Eingang nur das Spektrum des GR-777 speisen und keinen Ton an Verstärker und Lautsprecher geben, damit ein Mikrofon nicht rückkoppelt. | SOLL | StR-13 | `tests/aux.test.js` |
| FR-22 | Wenn am GR-777 IR eingeschaltet ist, soll die App einen Pioneer GR-777 der eigenen Kurve folgen lassen: Kanäle gekoppelt, jede Bandänderung als +/−-Schritte, EQ ein/aus als EQUALIZER OFF/ON; SYNC (Abgleich) setzt den GR-777 erst auf einen bekannten Stand (Speicher E flach oder alle Bänder ganz nach unten) und zählt dann auf die Kurve. | SOLL | StR-12 | `tests/ha.test.js`, Prüfschritt P-11 |
| FR-13 | Die App soll jede Einstellung eines Geräts sofort beim Ändern speichern und beim nächsten Start wiederherstellen, auch das Programm (PGM) des CD-Spielers und die Haube des Plattenspielers. | SOLL | StR-9 | `tests/run.mjs` (Einstellungen), Prüfschritt P-7 |
| FR-14 | Wenn ein Profil gespeichert wird, soll es neben Anordnung, Fenster und A-676 die Einstellungen aller Geräte enthalten (GR-777, F-550RDS, PD-7700, CT-737, PL-333, N-737, PDL-50, Mac-Ton, SPEAKERS-Ausgaben, Oberfläche); beim Aufrufen soll die App sie übernehmen, ohne Geräte ein- oder auszuschalten und ohne die eingelegten Medien zu wechseln. | SOLL | StR-9 | `tests/run.mjs` (Profile), Prüfschritt P-7 |
| FR-14a | Wenn ein Profil gespeichert wird, soll es auch den Zustand der IR-Tasten von PD-7700 und GR-777 enthalten; beim Aufrufen soll die App IR so schalten wie im Profil. Profile ohne diesen Eintrag sollen IR unverändert lassen. | SOLL | StR-9 | `tests/persist.test.js` |
| FR-33 | Die App soll Menüs, Hinweise, Tooltips, Einstellungen, die Anleitung und ihr App-Menü auf Englisch oder Deutsch zeigen: unter ⚙ Einstellungen → Sprache „Automatisch“ (die erste bevorzugte Sprache des Macs: Deutsch, wenn sie deutsch ist, sonst Englisch), „English“ oder „Deutsch“; die Wahl soll sofort ohne Neuladen wirken und erhalten bleiben. Beschriftung und Anzeigen der Gerätefronten sollen in beiden Sprachen englisch bleiben. | SOLL | StR-16 | `tests/run.mjs` in beiden Sprachen, Prüfschritt P-15 |

### 4.2 Nicht-funktional

| ID | Anforderung | Prio | Nachweis |
|---|---|---|---|
| NFR-1 Sicherheit | Fenster laufen mit `contextIsolation`, `sandbox`, ohne `nodeIntegration`; Navigation zu fremden Seiten wird verhindert; Berechtigungsanfragen fremder Herkunft werden abgelehnt; Electron-Fuses schalten `RunAsNode`, `NODE_OPTIONS` und Node-Inspect ab und prüfen die Integrität des App-Archivs. | MUSS | `desktop/main.js`, `desktop/build.mjs`, Prüfschritt P-5 |
| NFR-2 Datenschutz | Der lokale Dienst lauscht nur auf `127.0.0.1`. Spotify-Daten liegen nur auf dem Mac (`~/.kayato-stereo-system/spotify.json`, Rechte 0600) und sind nur für die eigene Oberfläche lesbar (Host- und Origin-Prüfung). Keine Telemetrie. | MUSS | `tests/server.test.mjs` |
| NFR-3 Drittanbieter-Regeln | YouTube nur über den offiziellen IFrame-Player, Ton weder abgegriffen noch verändert; kein Herunterladen. Spotify nur über die offiziellen Schnittstellen. | MUSS | [ADR-0006](adr/0006-youtube-iframe.md) |
| NFR-4 Leistung | Mit eingeschaltetem Verstärker und Mac-Ton braucht die App ohne Wiedergabe höchstens etwa 40 % eines Kerns; Anzeigen mit höchstens 30 Bildern/s; MP3-Kodierung läuft in einem eigenen Thread und blockiert weder Oberfläche noch Mac-Ton. | SOLL | Prüfschritt P-6 |
| NFR-5 Reproduzierbarer Build | Ein Befehl (`npm run dist` in `desktop/`) baut die App aus dem Repo; Versionen der Werkzeuge sind über `package-lock.json` festgelegt. | MUSS | [development.md](development.md) |
| NFR-6 Wartbarkeit | Jede Datei beginnt mit einem Kommentar zu ihrem Zweck; Tests laufen mit `node tests/run.mjs` gegen die laufende App. | SOLL | `tests/` |
| NFR-7 Plattform | macOS 13 (Ventura) oder neuer auf Apple Silicon; „Mac-Ton über den Verstärker“ ab macOS 14.4. | MUSS | `Info.plist` (`LSMinimumSystemVersion`) |

### 4.3 Randbedingungen

- **C-1** Kein App Store, keine Notarisierung: Release-Builds sind ad hoc signiert, eigene Builds mit einem „Apple Development“-Zertifikat, falls vorhanden ([ADR-0004](adr/0004-signing.md)).
- **C-2** Spotify verlangt als Rücksprungadresse genau `http://127.0.0.1:8765/`; deshalb bleibt die Oberfläche unter dieser Adresse ([ADR-0002](adr/0002-local-service-in-electron.md)).
- **C-3** Die Bundle-ID `local.kayato.stereo` bleibt fest, damit erteilte macOS-Freigaben erhalten bleiben ([ADR-0004](adr/0004-signing.md)).
- **C-4** Namen und Logos anderer Hersteller kommen auf den Geräten nicht vor (KAYATO, Logo austauschbar). Pioneer und Logitech werden nur genannt, um die Geräte der IR-Steuerung zu beschreiben.

## 5 Abnahme-Prüfschritte

| Nr. | Prüfschritt | Erwartung |
|---|---|---|
| P-1 | `KAYATO Stereo System.app` starten, während der Projektordner umbenannt ist und `python3`, `node`, `ffmpeg` nicht im Pfad liegen. | Anlage startet vollständig, Radio spielt, Spotify verbindet. |
| P-2 | `ls "KAYATO Stereo System.app/Contents/Resources/bin"` | `kayato-tap` und `kayato-out` vorhanden, signiert. |
| P-3 | Neue Version über die alte installieren. | Listen im PDL-50, CD, Kassette, Spotify-Anmeldung und macOS-Freigaben sind unverändert. |
| P-4 | Dock-Symbol, Menü „KAYATO Stereo System → Über …“ | Logo-Symbol, aktuelle Version |
| P-5 | `npx @electron/fuses read --app "…/KAYATO Stereo System.app"` | RunAsNode, NodeOptions, NodeCliInspect aus; AsarIntegrity, OnlyLoadAppFromAsar an |
| P-7 | Im PDL-50 drei Quellen wählen, App beenden und neu starten; dann ein Profil mit anderer EQ-Kurve und anderem Sender aufrufen. | „Zuletzt gewählt“ zeigt die drei zuoberst; EQ-Kurve und Sender wechseln mit dem Profil. |
| P-8 | Unter ⚙ einen Kopfhörer als PHONES-Ausgabe wählen, am A-676 TUNER hören, am PD-7700 PHONES einstecken und eine CD spielen. | Radio aus den Lautsprechern, CD nur im Kopfhörer; PLAY/Pegelregler wirken; PHONES heraus: CD verstummt im Kopfhörer. |
| P-10 | Am PDL-50 eine Playlist laden, LIST lang drücken; Fenster größer und kleiner ziehen, in der Liste scrollen, einen Titel anklicken, am Player ▶▶ drücken. | Fenster lässt sich frei skalieren, Liste scrollt; angeklickter Titel spielt; Markierung folgt dem Player; Player bleibt bedienbar. |
| P-13 | Zusatzgerät Z-5500 einblenden; SUB + und −, CENTER, SURROUND, Lautstärkeknopf zwei Rasten hin und zurück, COAX/DIRECT und zurück auf OPTICAL, EFFECT, SETTINGS, TEST zweimal, MUTE zweimal, POWER aus und an. | Jede Taste wirkt am Steuerpult wie an der Fernbedienung; jeder Pegel ändert sich um genau die gedrückten Schritte. |
| P-14 | GR-777 mit IR: PRESET/PROGRAM, A, B, PRESET/PROGRAM, dann 1 kHz +1 dB in der App. | Der GR-777 wechselt den Betrieb, zeigt Preset A und B und nach der Änderung die Kurve der App. |
| P-12 | Unter ⚙ „A-676 AUX ← Soundkarten-Eingang“ ein Audio-Interface und Kanäle 3/4 wählen, an der angeschlossenen Anlage eine CD spielen, am A-676 AUX wählen; dann Kanal 3 (mono). | Der Ton der angeschlossenen Anlage kommt aus der App, Lautstärke, Klang und GR-777 wirken; mono auf beiden Seiten; nach Wechsel auf CD ist der Eingang zu (das Mikrofon-Symbol von macOS verschwindet). |
| P-11 | Unter ⚙ Home Assistant eintragen und „Verbindung prüfen“; ANLAGE aus- und einschalten; am PD-7700 IR ein, ▶, ▶▶|, Taste 3, ‖; am GR-777 IR ein, ABGLEICH, ein Band um 3 dB anheben, EQ aus und ein. | Steckdose folgt, Lampe stimmt; der PD-7700 spielt, springt, pausiert; der GR-777 zeigt nach dem Abgleich dieselbe Kurve wie die App und folgt der Änderung. |
| P-6 | CPU-Zeit aller App-Prozesse über 20 s (`ps -o time`), Verstärker an, Mac-Ton an, keine Wiedergabe | höchstens etwa 40 % eines Kerns |
| P-15 | Die Sprache des Macs nacheinander auf Deutsch und Englisch stellen, ⚙ → Sprache auf „Automatisch“; dann „English“ und „Deutsch“ von Hand wählen; Einstellungen, Gerätemenü, ein Quellenmenü und die Anleitung öffnen; das App-Menü prüfen. | Alles rund um die Geräte folgt sofort der Sprache, auch das App-Menü; Fronten und Anzeigen bleiben englisch. |

## 6 Rückverfolgbarkeit

| Stakeholder-Anf. | System-Anf. | Umsetzung |
|---|---|---|
| StR-1 | FR-1, FR-8 | `desktop/build.mjs`, `desktop/main.js` |
| StR-2 | FR-1, FR-2, FR-4, FR-5 | `desktop/server.js`, `desktop/mp3-worker.js`, `desktop/build.mjs` |
| StR-3 | FR-2, FR-3, FR-13 | `desktop/server.js`, Bundle-ID, `productName` |
| StR-4 | FR-7, FR-32 | `assets/kayato-logo.png`, `assets/kayato-icon.webp`, `desktop/build.mjs` (Symbol), `Logo` in `js/core.js` |
| StR-5 | C-1 | [LICENSE](../../LICENSE), [ADR-0004](adr/0004-signing.md), `npm run dist:release` |
| StR-6 | FR-9, FR-10 | [permissions.md](permissions.md), Anleitung in `index.html` |
| StR-7 | NFR-5, NFR-6 | `docs/`, `CHANGELOG.md`, [ai-development.md](ai-development.md) |
| StR-11 | FR-18 | `list.html`, `js/list-win.js` |
| StR-14 | FR-24 | `js/z5500.js`, Gerät `zs` in `index.html` |
| StR-13 | FR-23, FR-23a | `js/aux.js`, `js/eq.js`, `desktop/linein.swift`, AUX in `js/amp.js` |
| StR-12 | FR-19, FR-20, FR-21, FR-22, FR-25, FR-26 | `desktop/ha.js`, `js/ha.js`, IR in `js/cd.js` und `js/eq.js` |
| StR-15 | FR-31 | `js/tt.js` (`spLP`, `spSingle`, Plattenmenü), `js/spotify.js` (`singleCover`, `sameName`) |
| StR-15 | FR-30 | `js/core.js` (`fileCover`, `decodeFiles`, `Media.files`), `js/tt.js` (`fileLP`, `picUrl`, `coverUrl`) |
| StR-15 | FR-29 | `js/core.js` (`ytSearch`), `ytText()` je Gerät, `js/main.js`, Tasten `#ttYt #cdYt #tuYt #dkYt #ltYs #npYt` |
| StR-15 | FR-34 | `js/tuner.js` (`home`, `homeUrl`), `/api/ti/home` in `desktop/server.js` (TuneIn `Describe.ashx`), Taste `#tuHome` |
| StR-15 | FR-35 | `js/core.js` (`lyricsSearch`), `ytText()` je Gerät, `js/main.js`, Tasten `#ttLy #cdLy #tuLy #dkLy #ltLy #npLy` |
| StR-15 | FR-36 | `js/core.js` (`tabsSearch`), `LT.ytText()`, `js/main.js`, Taste `#ltTab` |
| StR-15 | FR-28 | `js/tt.js` (`playTrack`, `snap`, `print`), `index.html` (`#ttPrint`), `assets/sleeve-*-1 … 4.webp` |
| StR-15 | FR-27 | `js/tt.js`, Gerät `tt` in `index.html`, `style.css` |
| StR-10 | FR-16 | `Phones` und `makeSink` in `js/amp.js`, `js/cd.js`, `js/deck.js`, ⚙ in `js/main.js` |
| StR-9 | FR-12 bis FR-15 | `Recent` in `js/core.js`, `js/lt.js`, `js/np.js`, `js/deck.js`, `js/cd.js`, `js/tt.js`, `js/main.js` (Profile) |
| StR-8 | C-4 | `productName` in `desktop/package.json`, Gerätelogo `.logo` |
| StR-16 | FR-33 | `js/i18n.js`, `js/i18n-de.js`, ⚙ Sprache in `js/main.js`, Anleitung in `index.html`, Menü in `desktop/main.js`, `docs/de/`, [ADR-0009](adr/0009-two-languages.md) |
