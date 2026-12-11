# IR control: Pioneer and Logitech units via Home Assistant

**English** · [Deutsch](de/ir-control.md)

Belongs to [ADR-0008](adr/0008-ir-control-via-home-assistant.md). Optional: without these devices the app works just the same.

With IR control, the app operates these devices by infrared:

| Device | In the app | What is controlled |
|---|---|---|
| **Pioneer PD-7700** (CD player) | **IR** key on the PD-7700 | PLAY, PAUSE, STOP, \|◀◀ ▶▶\|, number keys, RANDOM PLAY, PROGRAM, CHECK, CLEAR |
| **Pioneer GR-777** (equalizer) | **IR** key on the GR-777 | the 10 bands (both channels alike, in 1 dB steps), memories A–E, PRESET/PROGRAM, EQUALIZER on/off |
| **Logitech Z-5500** (speakers) | extra unit **Z-5500** (show it via “Units ▾”) | all keys of the remote: POWER, inputs, EFFECT, SETTINGS, TEST, MUTE, levels, volume |
| two sockets or other switches | **STEREO** and **MONITOR** keys in the bar at the top | on and off |

The app does not send the commands itself. It asks Home Assistant to send a **learned** command through a
**Broadlink** IR transmitter (e.g. RM4 mini) (`remote.send_command` with `device` and `command`). The codes for this
are in this repo and are loaded into Home Assistant once; you do not have to learn them.

## What you need

- Home Assistant on the home network, reachable from the Mac (e.g. `http://homeassistant.local:8123`).
- A Broadlink IR transmitter with line of sight to the devices, set up through the **Broadlink** integration.
- For STEREO and MONITOR: switchable sockets or other switches in Home Assistant (`switch.…`), if wanted.
- A long-lived access token from Home Assistant (**Profile → Security → Long-lived access tokens**).

## The codes

[`ha/broadlink/broadlink_remote_000000000000_codes`](../ha/broadlink/) is a file in the storage format of the Broadlink
integration. `000000000000` is a placeholder for the MAC of your own Broadlink. Under `data`, there is the code as
Base64 text for each device (`device`) and command (`command`):

```json
{
  "version": 1,
  "minor_version": 1,
  "key": "broadlink_remote_000000000000_codes",
  "data": {
    "pd7700": { "play": "JgBQAAABKZQS…", "stop": "…" },
    "gr777":  { "eq_onoff": "…" },
    "z5500":  { "mute": "…" }
  }
}
```

| `device` | Commands |
|---|---|
| `pd7700` (Pioneer PD-7700; learned from the CU-AP023 system remote, switch on CD) | `play`, `pause`, `stop`, `prev`, `next`, `num_1` … `num_9`, `num_10_0`, `num_gt10`, `clr`, `random`, `pgm`, `pgm_call` |
| `gr777` (Pioneer GR-777; remote CU-GR001) | `eq_onoff`, `mem_a` … `mem_e`, `preset_program`, per band `…_down` and `…_up` for `b32`, `b63`, `b125`, `b250`, `b500`, `b1k`, `b2k`, `b4k`, `b8k`, `b16k` |
| `z5500` (Logitech Z-5500) | `power`, `test`, `direct`, `optical`, `coax`, `effect`, `settings`, `sub_up`, `sub_down`, `center_up`, `center_down`, `surround_up`, `surround_down`, `vol_up`, `vol_down`, `mute` |

The app calls the commands by exactly these names. If you have a device with other codes, learn the commands again in
Home Assistant under the same names (action `remote.learn_command`); nothing changes in the app then.

The helper script [`ha/broadlink/ir-codes.mjs`](../ha/broadlink/ir-codes.mjs) checks the file, shows its content,
rewrites it for another Broadlink and prints single codes. It never talks to Home Assistant itself.

```bash
node ha/broadlink/ir-codes.mjs list
```

## Setting up

1. **Set up the Broadlink in Home Assistant:** Settings → Devices & services → Add integration →
   **Broadlink**, enter the device's IP address. After that there is a `remote.…` entity (note its name).
2. **Read the Broadlink's MAC:** Settings → Devices & services → Broadlink → open the device → **Device info**,
   e.g. `aa:bb:cc:dd:ee:ff`. It is also shown in the router.
3. **Rewrite the file for this Broadlink** (new file name and new `key` field; both must match the MAC, otherwise
   Home Assistant does not load the file):

   ```bash
   node ha/broadlink/ir-codes.mjs retarget aa:bb:cc:dd:ee:ff ha/broadlink/broadlink_remote_000000000000_codes
   ```

   This puts `ha/broadlink/broadlink_remote_aabbccddeeff_codes` next to it; this is the file to transfer.
4. **Mind existing codes:** if this Broadlink has learned commands already, Home Assistant already has a file of this
   name. It would be replaced. Then merge both files first (copy the devices under `data` together by hand) or keep
   the existing file.
5. **Stop Home Assistant,** so that it does not overwrite the file with its old state when it shuts down
   (in the “Terminal” add-on or via SSH):

   ```bash
   ha core stop
   ```

6. **Copy the file** to `/config/.storage/`. The folder is hidden; one of these ways is enough:
   - **Samba:** install and start the “Samba share” add-on; on the Mac in Finder **Go → Connect to Server**
     (⌘K), `smb://homeassistant.local`, share **config**, show hidden folders with **⌘⇧.**, drag into **.storage**.
   - **SSH:** with the “Advanced SSH & Web Terminal” add-on:

     ```bash
     scp ha/broadlink/broadlink_remote_aabbccddeeff_codes root@homeassistant.local:/config/.storage/
     ```

7. **Start Home Assistant again:**

   ```bash
   ha core start
   ```

8. **Test:** Developer tools → **Actions**, in YAML mode (insert the entity from step 1):

   ```yaml
   action: remote.send_command
   target:
     entity_id: remote.my_broadlink
   data:
     device: gr777
     command: eq_onoff
   ```

   The GR-777 switches its equalizer off; sending a second time switches it on again.
9. **Set up the app:** **⚙ → IR control (Home Assistant)**
   - **Address** of Home Assistant, e.g. `http://homeassistant.local:8123`
   - **Access token:** the long-lived access token. The app keeps it encrypted in the macOS keychain and never shows
     it again.
   - **IR transmitter:** the `remote.…` entity from step 1
   - **Switch output 1 and 2** (optional): the switches for STEREO and MONITOR (`switch.…`); the names of the keys can
     be changed below them.
   - Press **Check the connection**. The app only queries and sends nothing.

   When connecting for the first time, macOS asks for the **Local Network** permission ([permissions.md](permissions.md)).

## Operation

- **PD-7700, IR key:** the PD-7700's keys in the app now control the Pioneer PD-7700; the app itself plays nothing on
  the PD-7700. Keys the remote does not have show “ON UNIT ONLY”.
- **GR-777, IR key:** a Pioneer GR-777 follows the app's curve. Infrared reports nothing back; that is why a **SYNC**
  first sets the unit to a known state (hold IR → “SYNC now”). It starts from memory E (stored flat once on the unit
  in PROGRAM mode) or, more slowly, from all bands fully down. If the unit drops steps, lengthen the “IR step” pause
  under ⚙ and sync again.
- **Z-5500:** each key matches the key of the same name on the remote. The display shows what was sent.
- The detailed description is in the app's manual (key `?`, section “Connecting a hi-fi stack”).

## Sending single codes without a file

For scripts or automations, `remote.send_command` also takes the code directly, with the prefix `b64:`. The script prints it:

```bash
node ha/broadlink/ir-codes.mjs b64 pd7700 play
```

```yaml
action: remote.send_command
target:
  entity_id: remote.my_broadlink
data:
  command: b64:JgBQAAABKZQS…
```

The app itself does not use this way. It calls the learned commands by name, so that no code is inside the app.

## More devices

New IR devices are added like this: learn the commands in Home Assistant, add the codes to the file here, enter the
device in `DEVICES` in `desktop/ha.js` (the page may address only these devices) and call
`HA.send('<device>', '<command>')` in its module. More in [CONTRIBUTING.md](../CONTRIBUTING.md).
