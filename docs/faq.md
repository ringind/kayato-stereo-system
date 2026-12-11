# FAQ and troubleshooting

**English** · [Deutsch](de/faq.md)

Short answers to common questions and problems. A look at the permissions in **System Settings → Privacy & Security**
is almost always worth it first. Details on each permission are in [permissions.md](permissions.md).

## Installing and starting

### macOS says the app cannot be opened

The releases are signed ad hoc but not notarised. On the first start: choose **Done**, then
**System Settings → Privacy & Security → “Open Anyway”** and confirm with your password. After that the app starts
normally ([permissions.md](permissions.md#gatekeeper-on-the-first-start)).

### The app starts, but the window stays empty

The app needs port **8765** on `127.0.0.1`. If a second instance or another program is already running on this port,
quit the app completely (⌘Q) and start it again. To check in Terminal:

```bash
lsof -nP -iTCP:8765 -sTCP:LISTEN
```

### How do I switch the language?

⚙ Settings → **Language**: “Automatic” follows the Mac's preferred language (System Settings → General → Language &
Region), or choose English or Deutsch. The fronts and displays of the units are English in both languages.

## Permissions

### After an update macOS asks for everything again, or a feature suddenly stops working

macOS ties permissions to the bundle ID and the signature. After an update, an ad hoc signed app often counts as a new
app: permissions are asked for again, or the switch is still on and yet has no effect. Remedy:

1. In System Settings, switch **KAYATO Stereo System** **off and on again** once.
2. If that does not help, reset the permission and grant it again on next use, e.g. for the microphone:

   ```bash
   tccutil reset Microphone local.kayato.stereo
   ```

   Other names: `AudioCapture` (system audio), `ScreenCapture` (Screen & System Audio Recording).

If a macOS question was accidentally answered with **Don't Allow**, macOS does not ask again. Then turn the switch on
yourself in System Settings.

### AUX on the A-676 stays silent, the meters show nothing

AUX reads an input of the sound card. For this, the app needs the **Microphone** permission. Without it, macOS
delivers only silence, without an error message.

- Turn on **System Settings → Privacy & Security → Microphone → KAYATO Stereo System**.
- Under ⚙, in the section **“A-676 AUX ← sound card input”**, check that the right device and the right channels are
  chosen (e.g. channels 3/4).
- If the use is set to “display only (GR-777)”, the input is deliberately not heard on the speakers.

### The GR-777 spectrum display stays flat

The display shows what is running through the stack. Depending on the source, it needs a permission:

| Source | Permission needed |
|---|---|
| Spotify, browser, other apps (“Mac sound through the amplifier”) | **System Audio Recording Only** |
| Spotify without Mac sound (ADPT/TAPE 3) | **Screen & System Audio Recording**, then restart the app |
| AUX | **Microphone** (see above) |
| CD, record, cassette, radio, PDL-50 | none |

If the display stays flat despite the permission, no sound is arriving: see the Spotify questions below.

### “Mac sound through the amplifier” cannot be switched on

It needs macOS 14.4 or later and the **System Audio Recording Only** permission (at the bottom of the section
“Screen & System Audio Recording”). Then switch “Mac sound through the amplifier” off and on again under ⚙ → **Sound**;
the app does not need a restart.

### The keychain asks for my password

The access token for Home Assistant is kept encrypted in the keychain. After an update, macOS may ask for access once:
enter your password and choose **Always Allow**. If the question was declined, or the app then reports “No access token
stored”, simply enter the token again under ⚙ → **IR control**.

## Spotify

### The app cannot control Spotify (no device, keys have no effect)

KAYATO controls Spotify through **Spotify Connect**: playback happens in the Spotify app (or on another Spotify
device), KAYATO only sends the commands. This only works with devices that Spotify currently reports as available.

- **Open the Spotify app and briefly start a track there.** If the Spotify app has not played anything for a long time
  or lost its connection, it drops out of Spotify Connect; after playing, it is available as a device again.
- If that does not help: quit the Spotify app completely (⌘Q) and open it again.
- The Spotify app and KAYATO must be signed in with **the same Spotify account**.
- Control needs **Spotify Premium**; without Premium, Spotify rejects control commands.

### Spotify plays, but nothing can be heard (and the GR-777 shows nothing)

The most common cause: **the output is muted in the Spotify app**, or its volume is at zero. KAYATO sets the volume via
the amplifier but does not see the Spotify app's mute as a setting of its own.

- In the Spotify app, check the **speaker icon** at the bottom right: unmute and raise the slider.
- After that, the volume knob on the A-676 works as usual again.
- Also check: the output under ⚙ → **“A-676 SPEAKERS → output”** and the volume of the Mac itself.

### Spotify sign-in fails (“INVALID_CLIENT”, “Invalid redirect URI”)

In your app on [developer.spotify.com](https://developer.spotify.com/dashboard), exactly `http://127.0.0.1:8765/` must
be entered as the redirect URI, and the client ID under ⚙ must belong to this app.

### Why can't I record Spotify tracks or change their pitch and tempo?

Recording Spotify and changing its pitch or tempo work only in the Mac app with “Mac sound through the amplifier”, and
Spotify's terms forbid recording; the manual in the app describes the details. Pitch and tempo work freely for your
own files (CD, record, PDL-50).

## IR control (Home Assistant)

### The app cannot reach Home Assistant

- Turn on the **Local Network** permission for KAYATO Stereo System (macOS 15 and later).
- Message “Home Assistant not reachable”: check the address under ⚙ → **IR control**, e.g. `http://homeassistant.local:8123`.
- “Access token rejected (401)”: create a new long-lived access token in Home Assistant and enter it.

### A unit does not react to IR

Infrared reports nothing back. Check the line of sight between the Broadlink and the unit, and send a command directly
in Home Assistant under **Developer tools → Actions**. Set-up and command names: [ir-control.md](ir-control.md).

## Still not solved?

An issue on GitHub with the macOS version, the app version (menu **KAYATO Stereo System → About KAYATO Stereo System**)
and a short description helps most. Please do not include access tokens, client IDs or personal data.
