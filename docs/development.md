# Developing, building, testing, releasing

**English** · [Deutsch](de/development.md)

## Tools (only on the developer's Mac)

| Tool | What for | Check |
|---|---|---|
| Node.js ≥ 20 with npm | Electron, build, tests | `node -v` |
| Xcode Command Line Tools | `swiftc`, `codesign`, `iconutil` for helpers, icon, signature | `xcode-select -p` |
| “Apple Development” certificate (optional) | stable signature, permissions are kept | `security find-identity -v -p codesigning` |

The finished app needs none of these.

## Dependencies

In `desktop/package.json`, versions pinned via `desktop/package-lock.json` (`npm ci` installs exactly these):

| Package | Kind | Purpose |
|---|---|---|
| `electron` 45.6.1 | build | runtime (exact version) |
| `@electron/packager`, `@electron/fuses`, `@electron/osx-sign` | build | official Electron tools for bundle, fuses, signature |
| `@breezystack/lamejs` | runtime | MP3 encoding ([ADR-0003](adr/0003-mp3-without-ffmpeg.md)) |

## Developing

```bash
cd desktop && npm ci && npm start
```

`npm start` starts Electron with the code from the project folder: the page comes straight from the repo, and changes
to `js/`, `index.html`, `style.css` are visible after “View → Reload” (⌘R). In this mode the Swift helpers are compiled
into `desktop/bin/` when needed. Changes to `desktop/main.js` or `server.js` need a restart.

### Texts and languages

Visible texts outside the unit fronts are written in English with `_t('…')` (placeholders `{name}`, plurals with
`_t.n(n, '{n} track', '{n} tracks')`) and get a German entry in `js/i18n-de.js`. Static texts in `index.html` are
English in `title`, `aria-label`, `placeholder` or in elements marked `data-t`; `I18n.apply()` translates them. Texts on
the fronts and displays stay English and are not passed through `_t`. The manual in `index.html` exists in both
languages (`<div class="nl" lang="en">` and `lang="de"`). Background: [ADR-0009](adr/0009-two-languages.md).

## Building

```bash
cd desktop && npm run dist           # builds into desktop/dist/
cd desktop && npm run dist:install   # and installs into /Applications
```

`build.mjs` assembles the app content, compiles the helpers, creates the icon from `assets/kayato-icon.webp`, packages,
sets the fuses, signs and checks the signature. Steps and reasons: [ADR-0005](adr/0005-packaging-and-fuses.md). New
files of the page must be in the `WEB` list in `build.mjs` (the folders `js/`, `fonts/`, `assets/` are taken over whole).

Quit the running app (⌘Q) before installing; otherwise the build replaces it under the running process.

### Disk image for another Mac

```bash
cd desktop && npm run dist:dmg
```

additionally creates `desktop/dist/KAYATO Stereo System-<version>.dmg` (APFS, compressed, signed with the certificate,
otherwise ad hoc). It contains the app and an “Applications” link: open the image, drag the app onto “Applications”,
eject the image. As the app is not notarised, Gatekeeper on the other Mac asks once for “Open Anyway” on the first
start ([permissions.md](permissions.md#gatekeeper-on-the-first-start)); the permissions must be granted again there too.
For a publication use `npm run dist:release` (see below): an image signed with your own certificate contains its name.

## Testing

1. The service without the app (no network needed): `node tests/server.test.mjs`
2. Everything in the running app: start the app with a debug port, then the test suite.

```bash
open -a "KAYATO Stereo System" --args --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1
```

```bash
node tests/run.mjs
```

`run.mjs` first checks the syntax of all scripts, runs `server.test.mjs` and then every `tests/*.test.js` in the page.
The tests restore volume, lists and settings afterwards. Options: `node tests/run.mjs lt` (only tests with “lt” in their
name), `--spotify` (also tests that briefly play Spotify), `--port 9222`.

A new test is a file `tests/<name>.test.js` with `async T => { … }` and `T.check`, `T.near`, `T.w`, `T.skip`;
`// tags: spotify` makes it optional. Compare visible texts with `_t('…')`, not with a fixed string, so the test passes
in both languages; run the suite once with each language (⚙ → Language). Tests of the PL-333 need the turntable shown.

Acceptance after a build: test steps P-1 to P-6 in [requirements.md](requirements.md#5-acceptance-test-steps).

## Pictures for the docs

The screenshots in `docs/images/` (WebP) show the page with an invented test record and without signed-in accounts,
so that no personal data and no third-party covers end up in the docs. They are not taken in the running app but in a
Chrome of its own without a window that loads the page from a local test server
(`python3 -m http.server 8799 --bind 127.0.0.1` in the project folder, Chrome with
`--headless=new --remote-debugging-port=9444 --user-data-dir=<empty folder>`). Via the DevTools Protocol, units are
shown, the test record is put on and sections are saved with `Page.captureScreenshot`, then made smaller with
`cwebp -q 82`. Playback in the app carries on undisturbed.

## Releasing

1. Raise the version in `desktop/package.json` (SemVer: major for rebuilds, minor for features, patch for bugs), then
   `npm install --package-lock-only` in `desktop/`.
2. Add to `CHANGELOG.md` and [status.md](status.md).
3. `npm run dist:install`, run the tests and test steps.
4. Build the disk image signed ad hoc (without a personal certificate):

   ```bash
   cd desktop && npm run dist:release
   ```

5. Commit, tag `vX.Y.Z`, push, then a GitHub release with the disk image and the notes from the CHANGELOG:

   ```bash
   cp "desktop/dist/KAYATO Stereo System-X.Y.Z.dmg" KAYATO-Stereo-System-X.Y.Z.dmg   # otherwise GitHub replaces the spaces with dots
   gh release create vX.Y.Z KAYATO-Stereo-System-X.Y.Z.dmg --title "KAYATO Stereo System X.Y.Z" --notes-file <notes>
   ```

There is no distribution through the App Store and no notarisation ([ADR-0004](adr/0004-signing.md)).

## Updating Electron

Electron brings Chromium; security updates only come with new Electron versions.

```bash
cd desktop && npm install --save-exact -D electron@45 && npm run dist:install
```

Run the tests afterwards. A jump of the major version (e.g. 46) needs a look at Electron's breaking changes, above all
for windows, `desktopCapturer` and `setDisplayMediaRequestHandler`.

## Resetting data

| What | Where |
|---|---|
| Settings, lists, your own files | `~/Library/Application Support/KAYATO Stereo System` |
| Spotify client ID and sign-in | `~/.kayato-stereo-system/spotify.json` |
| Recordings | `~/Music/KAYATO Aufnahmen` |
| macOS permissions | [permissions.md](permissions.md#taking-permissions-back) |
