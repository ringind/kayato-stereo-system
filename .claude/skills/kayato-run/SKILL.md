---
name: kayato-run
description: Build, install, start, test and inspect the "KAYATO Stereo System" macOS app (kayato-stereo-system). Use whenever a change in kayato-stereo-system has to be seen or tested in the real app: rebuilding /Applications/KAYATO Stereo System.app, starting it with the debug port, running tests/run.mjs, evaluating JS in the running page, taking screenshots of a unit, measuring CPU, or making the .dmg.
---

# Building, starting, testing, inspecting the app

All commands from the repo root `kayato-stereo-system/`. Scripts of this skill: `.claude/skills/kayato-run/scripts/`.

## Say so first

Quitting, rebuilding and restarting interrupt playback. **Tell the maintainer beforehand** (AGENTS.md).

## Rebuild and install

```bash
osascript -e 'quit app "KAYATO Stereo System"'; sleep 3
cd desktop && node build.mjs --install 2>&1 | grep "✓\|rror"; cd ..
open -a "/Applications/KAYATO Stereo System.app" --args --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1
sleep 10
```

- `node build.mjs` only builds into `desktop/dist/`, `--install` copies into `/Applications`, `--dmg` also creates `dist/KAYATO Stereo System-<version>.dmg`.
- The build signs with the “Apple Development” certificate from the keychain. Enter no passwords, confirm no macOS dialogs.
- `ENOTEMPTY` when deleting `dist`: simply build again.
- If the app is already running without the debug port, quit it first; a second `open` does not change the arguments. `--install` does not quit a running app: quit it before (e.g. `node .claude/skills/kayato-run/scripts/eval.mjs 'window.kayato.close()'`).

## Testing

Back up the app's localStorage before tests that may change state (the maintainer uses the app at the same time):
`node .claude/skills/kayato-run/scripts/eval.mjs 'JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])))' > <scratchpad>/ls-backup.json`

```bash
node tests/server.test.mjs          # local service, without the app
node tests/run.mjs                  # everything, in the running app (port 9333)
node tests/run.mjs persist          # only files whose name contains "persist"
node tests/run.mjs --spotify        # the Spotify tests too (they play audibly)
```

- Run the suite in both languages: `eval.mjs 'I18n.set("en")'`, run, `eval.mjs 'I18n.set("de")'`, run, then back to the previous `I18n.pref()` (usually `"auto"`).
- `amp-level` sometimes fails right after the app starts: repeat once.
- Tests of the PL-333 (`tt-*`) need the turntable shown; if it is hidden in the maintainer's arrangement, show it briefly (`document.querySelector('#tt').hidden = false`) and hide it again afterwards.
- New in-page tests: `tests/<name>.test.js`, form `async T => { T.check(name, bool, got); T.near(name, got, want, tol); T.skip(why); await T.w(ms); }`.
  Tests that change state restore it in `finally`. Compare visible texts with `_t('…')`.

## Looking into the running app

```bash
node .claude/skills/kayato-run/scripts/eval.mjs "({ amp: Amp.st, lt: LT.st.power })"
node .claude/skills/kayato-run/scripts/shot.mjs <scratchpad>/amp.png "#amp" 0.6   # a unit; without a selector: the whole window
.claude/skills/kayato-run/scripts/cpu.sh                                           # CPU per process over 20 s
```

- Unit IDs: `#amp #eq #tuner #cd #deck #tt #lt #np #zs`; hidden units have width 0 (the script reports this).
- Global objects in the window: `Amp EQ Tuner CD Deck TT LT NP Mac MacOut SP YTW Media store Prof A I18n _t`.
- Put pictures into the scratchpad, not into the repo, and look at them with the Read tool.
- The page is live for the maintainer: play, delete or change nothing without resetting it afterwards.

## The app's data

`~/Library/Application Support/KAYATO Stereo System/` (localStorage with keys `kayato.*`, IndexedDB `kayato-media` for your own files). Spotify sign-in: `~/.kayato-stereo-system/spotify.json`. Recordings: `~/Music/KAYATO Aufnahmen`. Copy none of this into the repo or into output.
