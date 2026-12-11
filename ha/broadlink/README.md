# Broadlink: IR codes for the IR control

`broadlink_remote_000000000000_codes` contains the learned IR codes in the storage format of Home Assistant's Broadlink
integration: 63 commands for `pd7700` (Pioneer PD-7700), `gr777` (Pioneer GR-777) and `z5500` (Logitech Z-5500).
`000000000000` is a placeholder for the MAC of your own Broadlink.

Rewriting for your own Broadlink, checking and loading into Home Assistant: **[docs/ir-control.md](../../docs/ir-control.md)**
(German: [docs/de/ir-control.md](../../docs/de/ir-control.md)).

```bash
node ha/broadlink/ir-codes.mjs check
```
