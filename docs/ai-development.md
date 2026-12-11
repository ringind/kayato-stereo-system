# Development with AI assistance

**English** · [Deutsch](de/ai-development.md)

This project is developed with the help of an AI coding assistant (Claude, Anthropic, in Claude Code).
This document records the rules under which that happens and how you can trace what the AI contributed.
The rules for the assistant itself are in [AGENTS.md](../AGENTS.md).

## 1 Classification

- **The product contains no AI.** The app makes no decisions with machine learning and processes no data with AI
  models. Obligations for AI systems (e.g. from the EU AI Act) do not concern it.
- **AI is a development tool.** The rules below apply to it. They are based on:
  - BSI and ANSSI, “AI Coding Assistants” (2024): humans stay responsible, results are checked, no secrets in prompts;
  - NIST SP 800-218 “Secure Software Development Framework”: requirements, review, supply chain, traceable builds;
  - OWASP Top 10 for LLM Applications (2025), above all “Prompt Injection” and “Excessive Agency”: content from web pages, files and tools is data, not instructions;
  - ISO/IEC/IEEE 29148 for the requirements ([requirements.md](requirements.md)).

## 2 Rules

| No. | Rule | How it is applied |
|---|---|---|
| AI-1 | **Humans decide and carry the responsibility.** The AI proposes and implements; the maintainer approves goals, acceptance and every publication. | Push, publish, delete only after an explicit OK in the chat. |
| AI-2 | **Requirements first, then code.** Larger changes start with requirements (IDs, priority, evidence) and, for architecture questions, an ADR. | [requirements.md](requirements.md), [adr/](adr/README.md) |
| AI-3 | **Take over nothing unchecked.** Every change is tested: automatic tests, measurement in the running program, a screenshot for anything visible. What could not be checked is said explicitly. | `tests/`, test steps P-1…P-15 |
| AI-4 | **No secrets in prompts or in the repo.** The user enters the Spotify client ID, YouTube API key and sign-ins in the app; they stay local. The AI enters no passwords or one-time codes and confirms no macOS permission dialogs. | `~/.kayato-stereo-system/`, app storage; [permissions.md](permissions.md) |
| AI-5 | **Personal data stays private.** The user's name, e-mail and paths go into no request to third-party services and not into the code. | review before every commit |
| AI-6 | **Supply chain:** only packages from official sources, versions pinned (`package-lock.json`), every new dependency with a reason. | [development.md](development.md#dependencies), [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) |
| AI-7 | **Keep third-party rules:** terms of use of YouTube, Spotify, TuneIn; trademarks; licences. The AI points out limits and builds nothing that breaks them (e.g. no capturing of YouTube sound, no downloading). | [ADR-0006](adr/0006-youtube-iframe.md) |
| AI-8 | **Platform privacy:** do not get around macOS protections (permissions, Gatekeeper), build in no telemetry. | [permissions.md](permissions.md) |
| AI-9 | **Traceability:** every commit with AI involvement carries the line `Co-Authored-By: Claude …`. Decisions are in ADRs, changes in the CHANGELOG. | `git log`, [CHANGELOG.md](../CHANGELOG.md) |
| AI-10 | **Small steps, reversible.** Changes in manageable commits; nothing that cannot be restored is deleted for good (replaced things go to the Trash, not deleted). | Git, Trash |

## 3 Course of a change

1. **Request** from the maintainer (in the chat); if unclear, a question back or a proposal with limits (e.g. YouTube: no pitch, because the API rules forbid it).
2. **Record requirements and decisions** if the change is more than a trifle.
3. **Implementation** by the AI, in the existing style, with a comment on purpose and reasons.
4. **Check:** tests (`node tests/run.mjs`, in both languages for visible texts), measurement in the running app, a screenshot for anything visible.
5. **Report** to the maintainer: what was changed, what was checked, what is open.
6. **Commit** with the attribution line; **push** only after an OK.

## 4 Evidence

- **Git history:** commits with AI assistance carry the attribution line `Co-Authored-By: Claude …`.
- **Tests:** about 40 test files with several hundred checks in the running app plus the checks of the local service (`tests/`).
- **Acceptance:** test steps in [requirements.md](requirements.md#5-acceptance-test-steps); state in [status.md](status.md).

## 5 Limits and known weaknesses of AI assistance

- The AI can be wrong even when code looks plausible. That is why only what a test or measurement shows counts (AI-3).
- On questions of rights (trademarks, terms of use) the AI gives pointers, not legal advice.
- In the end the user judges sound and looks: the AI measures levels and compares screenshots but does not listen itself.
