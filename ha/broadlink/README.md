# Broadlink: IR-Codes für die IR-Steuerung

`broadlink_remote_000000000000_codes` enthält die angelernten IR-Codes im Speicherformat der Broadlink-Integration von
Home Assistant: 63 Befehle für `pd7700` (Pioneer PD-7700), `gr777` (Pioneer GR-777) und `z5500` (Logitech Z-5500).
`000000000000` ist ein Platzhalter für die MAC des eigenen Broadlink.

Für den eigenen Broadlink umschreiben, prüfen und in Home Assistant einspielen: **[docs/ir-steuerung.md](../../docs/ir-steuerung.md)**.

```bash
node ha/broadlink/ir-codes.mjs check
```
