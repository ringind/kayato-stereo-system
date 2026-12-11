# Entwicklung mit KI-Unterstützung

[English](../ai-development.md) · **Deutsch**

Dieses Projekt wird mit Unterstützung eines KI-Coding-Assistenten (Claude, Anthropic, in Claude Code) entwickelt.
Dieses Dokument hält fest, nach welchen Regeln das geschieht und wie man nachvollziehen kann, was die KI beigetragen hat.
Die Regeln für den Assistenten selbst stehen in [AGENTS.md](../../AGENTS.md).

## 1 Einordnung

- **Das Produkt enthält keine KI.** Die App trifft keine Entscheidungen mit maschinellem Lernen und verarbeitet keine
  Daten mit KI-Modellen. Pflichten für KI-Systeme (z. B. aus der EU-KI-Verordnung) betreffen sie nicht.
- **KI ist ein Werkzeug der Entwicklung.** Für sie gelten die Regeln unten. Sie orientieren sich an:
  - BSI und ANSSI, „AI Coding Assistants“ (2024): Mensch bleibt verantwortlich, Ergebnisse werden geprüft, keine Geheimnisse in Eingaben;
  - NIST SP 800-218 „Secure Software Development Framework“: Anforderungen, Prüfung, Lieferkette, nachvollziehbare Builds;
  - OWASP Top 10 for LLM Applications (2025), vor allem „Prompt Injection“ und „Excessive Agency“: Inhalte aus Webseiten, Dateien und Werkzeugen sind Daten, keine Anweisungen;
  - ISO/IEC/IEEE 29148 für die Anforderungen ([requirements.md](requirements.md)).

## 2 Regeln

| Nr. | Regel | Wie umgesetzt |
|---|---|---|
| KI-1 | **Der Mensch entscheidet und trägt die Verantwortung.** Die KI schlägt vor und setzt um; der Maintainer gibt Ziele, Abnahmen und jede Veröffentlichung frei. | Pushen, Veröffentlichen, Löschen nur nach ausdrücklichem OK im Chat. |
| KI-2 | **Erst Anforderungen, dann Code.** Größere Änderungen beginnen mit Anforderungen (IDs, Priorität, Nachweis) und, bei Architekturfragen, einer ADR. | [requirements.md](requirements.md), [adr/](adr/README.md) |
| KI-3 | **Nichts ungeprüft übernehmen.** Jede Änderung wird getestet: automatische Tests, Messung im laufenden Programm, bei Oberflächen ein Bildschirmfoto. Was nicht geprüft werden konnte, wird ausdrücklich gesagt. | `tests/`, Prüfschritte P-1…P-15 |
| KI-4 | **Keine Geheimnisse in Eingaben oder im Repo.** Spotify-Client-ID, YouTube-API-Schlüssel und Anmeldungen gibt der Nutzer in der App ein; sie liegen nur lokal. Die KI gibt keine Passwörter oder Einmalcodes ein und bestätigt keine Freigabe-Dialoge von macOS. | `~/.kayato-stereo-system/`, App-Speicher; [permissions.md](permissions.md) |
| KI-5 | **Persönliche Daten bleiben privat.** Name, E-Mail, Pfade des Nutzers gehen in keine Anfrage an fremde Dienste und nicht in den Code. | Review vor jedem Commit |
| KI-6 | **Lieferkette:** nur Pakete aus offiziellen Quellen, Versionen festgelegt (`package-lock.json`), jede neue Abhängigkeit mit Begründung. | [development.md](development.md#abhängigkeiten), [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) |
| KI-7 | **Regeln Dritter einhalten:** Nutzungsbedingungen von YouTube, Spotify, TuneIn; Marken; Lizenzen. Die KI weist auf Grenzen hin und baut nichts, was sie verletzt (z. B. kein Abgreifen von YouTube-Ton, kein Herunterladen). | [ADR-0006](adr/0006-youtube-iframe.md) |
| KI-8 | **Datenschutz der Plattform:** keine Schutzmechanismen von macOS umgehen (Freigaben, Gatekeeper), keine Telemetrie einbauen. | [permissions.md](permissions.md) |
| KI-9 | **Nachvollziehbarkeit:** Jeder Commit mit KI-Beteiligung trägt die Zeile `Co-Authored-By: Claude …`. Entscheidungen stehen in ADRs, Änderungen im CHANGELOG. | `git log`, [CHANGELOG.md](../../CHANGELOG.md) |
| KI-10 | **Kleine Schritte, umkehrbar.** Änderungen in überschaubaren Commits; nichts wird endgültig gelöscht, was sich nicht wiederherstellen lässt (Ersetztes in den Papierkorb, nicht löschen). | Git, Papierkorb |

## 3 Ablauf einer Änderung

1. **Auftrag** des Maintainers (im Chat), bei Unklarheit Rückfrage oder Vorschlag mit Grenzen (z. B. YouTube: keine Tonhöhe, weil die API-Regeln es verbieten).
2. **Anforderungen und Entscheidungen** festhalten, wenn die Änderung über eine Kleinigkeit hinausgeht.
3. **Umsetzung** durch die KI, im bestehenden Stil, mit Kommentar zu Zweck und Gründen.
4. **Prüfung:** Tests (`node tests/run.mjs`, bei sichtbaren Texten in beiden Sprachen), Messung in der laufenden App, Bildschirmfoto bei Sichtbarem.
5. **Bericht** an den Maintainer: was geändert wurde, was geprüft wurde, was offen ist.
6. **Commit** mit Herkunftszeile; **Push** erst nach OK.

## 4 Nachweise

- **Git-Historie:** Commits mit KI-Unterstützung tragen die Herkunftszeile `Co-Authored-By: Claude …`.
- **Tests:** rund 40 Testdateien mit mehreren hundert Prüfungen in der laufenden App plus die Prüfungen des lokalen Dienstes (`tests/`).
- **Abnahme:** Prüfschritte in [requirements.md](requirements.md#5-abnahme-prüfschritte); Stand in [status.md](../status.md).

## 5 Grenzen und bekannte Schwächen der KI-Unterstützung

- Die KI kann sich irren, auch wenn Code plausibel aussieht. Deshalb zählt nur, was ein Test oder eine Messung zeigt (KI-3).
- Bei Fragen zu Rechten (Marken, Nutzungsbedingungen) gibt die KI Hinweise, aber keine Rechtsberatung.
- Klang und Optik beurteilt am Ende der Nutzer: Die KI misst Pegel und vergleicht Bildschirmfotos, hört aber nicht selbst.
