# ADR-0005: Packaging with @electron/packager, hardening with fuses

Status: accepted · 2026-12-09

## Context
The app should bring everything it needs at run time (FR-1), compiled helpers too (StR-2), and be hardened against
misuse of the Electron runtime (NFR-1).

## Decision
`desktop/build.mjs` (run: `npm run dist`):
1. assembles the app content (main process, page under `web/`, run-time dependencies),
2. compiles `tap.swift`, `outdev.swift` and `linein.swift` with `swiftc` (needed only on the developer's Mac),
3. creates the app icon from `assets/kayato-icon.webp`,
4. packages with the official `@electron/packager` (ASAR archive, helpers under `Contents/Resources/bin`),
5. sets Electron fuses with `@electron/fuses`: `RunAsNode` off, `EnableNodeOptionsEnvironmentVariable` off,
   `EnableNodeCliInspectArguments` off, `EnableEmbeddedAsarIntegrityValidation` on, `OnlyLoadAppFromAsar` on,
6. signs with `@electron/osx-sign` (see [ADR-0004](0004-signing.md)),
7. with `--dmg` creates a disk image and with `--install` installs to `/Applications` (otherwise `~/Applications`).

`EnableCookieEncryption` stays off: it would trigger a keychain dialog; the app keeps no sign-in in cookies.

## Consequences
- The app contains everything it needs at run time (FR-1, FR-5).
- To **build**, the developer's Mac needs Node.js and the Xcode Command Line Tools; to **run**, none of these.
- Debugging via `--remote-debugging-port` (a Chromium switch) works; Node inspect is switched off.
