# State of work

Starting point after a break: this file, then [AGENTS.md](../AGENTS.md). Update with every commit.
(This working file is kept in English only.)

As of: 2026-12-11

## Version

- **0.7.2** (tag `v0.7.2`, release with disk image): CT-737 meters show Spotify tapes. 0.7.1: deleting the HA token fixed, right-click edit menu. 0.7.0: HOMEPAGE, LYRICS and TABS keys. 0.6.0: English and German. First public version: 0.5.0.
- What came in each version: [CHANGELOG.md](../CHANGELOG.md).

## In progress

- nothing (last change: English as the main language, bilingual app, FR-33/ADR-0009; pushed 2026-12-11)

## Open points

- The app is not notarised. Other Macs ask for “Open Anyway” on the first start (README, Installing).
  Notarising needs a paid Apple developer account ([ADR-0004](adr/0004-signing.md)).
- Apple silicon only. A build for Intel Macs would need the Swift helpers for x86_64 as well.
- The `tt-*` tests need the PL-333 shown; in the maintainer's arrangement it is hidden (show it briefly for the test).
- Test `amp-level` sometimes fails right after the app starts; repeat once.
- `deck-door-play` needs a cassette other than the test cassette “Probe Mix 1991” in the CT-737.
- The Home Assistant token may have to be entered again under ⚙ → IR control after the bundle ID change in 0.5.0.

## Tools for AI assistants

Skills in `.claude/skills/` (Claude Code loads them automatically; other assistants read the `SKILL.md` directly):

| Skill | What for |
|---|---|
| `kayato-run` | build, install, start with debug port, tests (both languages), evaluate JS in the app, screenshots, measure CPU |
| `kayato-change` | course of a change (requirement → code → test → manual → CHANGELOG → version → commit) and code conventions |
| `kayato-design` | design rules and visual checks, based on [design-system.md](design-system.md) |
