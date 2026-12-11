# ADR-0009: Zwei Sprachen: Englisch im Code, Deutsch als Wörterbuch

Status: angenommen · 2026-12-11

## Kontext
App und Dokumentation waren nur deutsch. Englisch soll Hauptsprache werden, Deutsch die Alternative, in der App
unter ⚙ Einstellungen wählbar und standardmäßig nach der Sprache des Macs. Beschriftung und Anzeigen der
Gerätefronten bleiben in beiden Sprachen englisch, wie bei den echten Geräten.

## Entscheidung
- **Code und Seite tragen den englischen Text.** `js/i18n.js` stellt `_t(text, werte)` mit `{name}`-Platzhaltern und
  `_t.n(n, eins, viele)` für Mehrzahl bereit; `js/i18n-de.js` ordnet Englisch dem Deutschen zu (`I18n.DE`). Fehlt ein
  Eintrag, erscheint der englische Text.
- Die statische Seite (`index.html`, `list.html`, `yt.html`) ist englisch; `I18n.apply()` übersetzt `title`,
  `aria-label`, `placeholder` und mit `data-t` markierte Elemente in beide Richtungen, die Sprache wechselt also ohne Neuladen.
- Auswahl in `localStorage` `kayato.lang` (`auto` · `en` · `de`); `auto` = erste bevorzugte Sprache des Macs
  (`navigator.languages`). Ein Wechsel löst das Ereignis `langchange` aus; Menüs und Ansichten zeichnen sich neu.
- Die eingebaute Anleitung gibt es zweimal (`<div class="nl" lang="en">` / `lang="de"`); CSS zeigt die zu `html[lang]` passende.
- Der Hauptprozess spricht Englisch (Fehler aus `desktop/ha.js`, die Swift-Hilfsprogramme); die Seite übersetzt
  ihre Meldungen. Das App-Menü folgt der Sprache der Seite über `window.kayato.setLang`; die Texte der
  macOS-Freigaben kommen aus `Info.plist` (englisch) und `de.lproj/InfoPlist.strings` (deutsch).
- Texte auf Fronten und Anzeigen (`NO HA`, `SELECT SOURCE`, `MEM 2 EMPTY` …) werden nie übersetzt.
- Doku: Englisch in `docs/`, `README.md`, `CONTRIBUTING.md`; Deutsch in `docs/de/` und `README.de.md`, im Gleichschritt gepflegt.

## Folgen
- Neue sichtbare Texte werden englisch mit `_t()` geschrieben und bekommen einen deutschen Eintrag in `js/i18n-de.js`.
- Tests vergleichen mit `_t(…)` statt mit festem deutschem Text und laufen so in beiden Sprachen.
- Ordner- und Dateinamen auf dem Mac bleiben wie bisher (`~/Music/KAYATO Aufnahmen`), vorhandene Daten bleiben gültig.
