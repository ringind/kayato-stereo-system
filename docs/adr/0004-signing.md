# ADR-0004: Signing, bundle ID and permissions without the App Store

Status: accepted · 2026-12-10

## Context
macOS remembers permissions (Screen & System Audio Recording, system audio for the Core Audio tap, microphone,
Local Network) per app. It recognises the app by bundle ID **and** signature (“designated requirement”). Ad hoc signed
apps get a new identity with every build. The app is free and is not published in the App Store (StR-5, C-1).
Notarisation requires a paid Apple developer account.

## Decision
- The bundle ID is fixed: `local.kayato.stereo`.
- **Release** (`npm run dist:release`): ad hoc signed, with hardened runtime and the usual Electron entitlements
  (`desktop/entitlements.plist`). The bundle thus contains no person's name and no certificate.
- **Own build** (`npm run dist`): signed with the first “Apple Development” certificate found in the keychain,
  otherwise ad hoc. With your own certificate, permissions survive rebuilds.
- No notarisation, no upload to Apple.

## Consequences
- Gatekeeper does not know the app on other Macs: on the first start, once **System Settings → Privacy & Security →
  Open Anyway** (README, [permissions.md](../permissions.md)).
- With ad hoc signed versions, macOS may ask for the permissions again after an update.
- Anyone with an Apple developer account can sign the release build with a Developer ID and notarise it; for that,
  `desktop/build.mjs` needs to be extended.
