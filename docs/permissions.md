# macOS permissions of the app “KAYATO Stereo System”

**English** · [Deutsch](de/permissions.md)

If a feature does not work despite the permission: [FAQ and troubleshooting](faq.md).

The app runs without special permissions: radio, CD, cassette, turntable, PDL-50, Spotify control and YouTube work at
once. Two extra features need a permission in System Settings. macOS asks on first use in each case; the app itself
can neither grant permissions nor get around them.

## Overview

| Permission (System Settings) | What it is for in the app | Needed? | From macOS |
|---|---|---|---|
| **System Audio Recording Only** (under “Screen & System Audio Recording”) | “Mac sound through the amplifier”: the sound of other apps (Spotify, browser, Music) runs through amplifier, equalizer, SPEAKERS and can be recorded. Helper `kayato-tap`. | only for Mac sound | 14.4 |
| **Screen & System Audio Recording** | GR-777 spectrum display with Spotify without Mac sound: the app listens to the system sound. The picture is discarded at once, nothing is saved. | optional | 13 |
| **Microphone** | AUX on the A-676: the app reads an input of the sound card with a hi-fi stack connected (e.g. an audio interface). macOS asks once the first time AUX is selected; without the permission AUX stays silent. Open only while the A-676 is on and AUX is selected; nothing is saved. | only for AUX | – |
| **Local Network** | IR control: the app talks to Home Assistant on the home network (sockets, infrared). Without the permission, “Check the connection” reports “not reachable”. The app's own service still listens only on `127.0.0.1`. | only for Home Assistant | 15 |
| Accessibility, Automation, Contacts, Location, Camera | not needed. | no | – |
| Keychain | The access token for Home Assistant is kept encrypted there (Electron `safeStorage`), only if one is entered under ⚙ → “IR control”. With an ad hoc signed app, macOS may ask for access once after an update. | only for Home Assistant | – |

No permission is needed either for:

- **recordings** in `~/Music/KAYATO Aufnahmen` (the Music folder is not a protected folder),
- **your own files** for CD, record and PDL-50: they are chosen through the normal Open dialog,
- **changing the output device** (SPEAKERS A/B): helper `kayato-out` via Core Audio,
- **preventing sleep** while music plays.

The texts in the macOS permission dialogs are in English or German, following the Mac's language.

## Granting permissions

### Mac sound through the amplifier (“System Audio Recording Only”)

1. On the stack, switch the amplifier's POWER on, then ⚙ → **Sound** → turn on “Mac sound through the amplifier”.
2. macOS asks whether “KAYATO Stereo System” may record your computer's audio → **Allow**.
3. If the question was declined or never shown:
   **System Settings → Privacy & Security → Screen & System Audio Recording**, at the bottom in the section
   **“System Audio Recording Only”**, turn on the switch for **KAYATO Stereo System**.
   If the entry is missing: add the app from the Applications folder with **+**.
4. On the stack, switch Mac sound off and on again. The app does not need a restart.

The stack shows a hint with the button “Open System Settings” while the permission is missing.
The menu **Help → Permissions in System Settings …** leads straight to the right page.

### Spectrum display with Spotify (“Screen & System Audio Recording”)

1. Switch on ADPT/TAPE 3 on the A-676 and play Spotify. The first time, macOS asks about screen recording → **Allow**.
2. Otherwise: **System Settings → Privacy & Security → Screen & System Audio Recording**, at the top under
   **“Screen & System Audio Recording”**, turn on the switch for **KAYATO Stereo System**.
3. **Quit and restart** the app (macOS requires this for this permission).

macOS 15 and later ask again from time to time about screen recording (“… would like to continue to access your
screen”). If you do not need the spectrum display, simply leave this permission off; with “Mac sound”, the GR-777 shows
the spectrum without it.

## Taking permissions back

Turn the switch off in the same settings, or reset everything for the app in Terminal:

```bash
tccutil reset ScreenCapture local.kayato.stereo
```

```bash
tccutil reset AudioCapture local.kayato.stereo
```

## Do the permissions survive an update?

macOS ties permissions to the **bundle ID** (`local.kayato.stereo`) and the **signature** ([ADR-0004](adr/0004-signing.md)).
The release versions are signed ad hoc: after an update, macOS may therefore ask for single permissions again, or the
switch in System Settings is still on but has no effect. Then switch it off and on again once, or reset the permission
with `tccutil` (see above) and grant it again. If you build the app yourself with your own “Apple Development”
certificate, the permissions survive every rebuild.

## Gatekeeper on the first start

An app built on your own Mac starts without asking. If it comes from the net (disk image from the GitHub releases) or
from another Mac, Gatekeeper does not know it because it is not notarised ([ADR-0004](adr/0004-signing.md)):

1. Start the app with a double-click → macOS reports that it cannot be opened → **Done**.
2. **System Settings → Privacy & Security**, at the very bottom under “Security”: **“Open Anyway”** → confirm with your password.
3. After that the app starts normally.
