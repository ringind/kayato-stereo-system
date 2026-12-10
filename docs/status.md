# Arbeitsstand

Einstieg nach einer Pause: diese Datei, dann [AGENTS.md](../AGENTS.md). Bei jedem Commit nachziehen.

Stand: 2026-12-10

## Version

- **0.5.0**, erste öffentliche Version (Tag `v0.5.0`, Release mit Disk-Image).
- Was in jeder Version kam: [CHANGELOG.md](../CHANGELOG.md).

## In Arbeit

- nichts

## Offene Punkte

- Die App ist nicht notarisiert. Andere Macs verlangen beim ersten Start „Dennoch öffnen“ (README, Installieren).
  Notarisieren braucht ein kostenpflichtiges Apple-Entwicklerkonto ([ADR-0004](adr/0004-signatur.md)).
- Nur Apple Silicon. Ein Build für Intel-Macs bräuchte die Swift-Hilfsprogramme zusätzlich für x86_64.
- `tt-ceremony` hat im Browser zwei Umgebungsfehler (Mac-Tonabgriff fehlt, Klick außerhalb der Sicht); in der App prüfen.
- Test `amp-level` schlägt direkt nach dem App-Start manchmal fehl; einmal wiederholen.
- `deck-door-play` braucht eine andere Kassette als die Testkassette „Probe Mix 1991“ im CT-737.

## Werkzeuge für KI-Assistenten

Skills in `.claude/skills/` (Claude Code lädt sie automatisch; andere Assistenten lesen die `SKILL.md` direkt):

| Skill | Wofür |
|---|---|
| `kayato-run` | bauen, installieren, mit Debug-Port starten, Tests, JS in der App auswerten, Screenshots, CPU messen |
| `kayato-change` | Ablauf einer Änderung (Anforderung → Code → Test → Anleitung → CHANGELOG → Version → Commit) und Code-Konventionen |
| `kayato-design` | Gestaltungsregeln und Sichtprüfung, Grundlage [design-system.md](design-system.md) |
