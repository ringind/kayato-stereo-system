// Learned IR codes of the Broadlink in Home Assistant (docs/ir-codes.md). Works on a copy of the storage file
// `.storage/broadlink_remote_<mac>_codes`; never talks to Home Assistant itself.
//
//   node ha/broadlink/ir-codes.mjs list   [file]           devices and commands in the file
//   node ha/broadlink/ir-codes.mjs check  [file]           is it a valid codes file? (exit code 1 if not)
//   node ha/broadlink/ir-codes.mjs retarget <mac> [file]   copy for another Broadlink: new file name and new `key`
//   node ha/broadlink/ir-codes.mjs b64 <device> <command> [file]   the raw code, for `command: b64:…`
//
// [file] defaults to the only broadlink_remote_*_codes file next to this script.
import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { dirname, join, basename } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const NAME = /^broadlink_remote_([0-9a-f]{12})_codes$/;
const die = m => { console.error(m); process.exit(1); };
const pick = f => {
  if (f) return f;
  const l = readdirSync(here).filter(n => NAME.test(n));
  if (l.length !== 1) die(l.length ? 'Mehrere Code-Dateien, bitte eine angeben: ' + l.join(', ') : 'Keine Datei broadlink_remote_<mac>_codes in ' + here);
  return join(here, l[0]);
};
const load = f => {
  let j; try { j = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { die('Nicht lesbar oder kein JSON: ' + f + ' (' + e.message + ')'); }
  const m = basename(f).match(NAME);
  const errs = [];
  if (!m) errs.push('Dateiname passt nicht zu broadlink_remote_<mac>_codes');
  if (!j || typeof j.data !== 'object' || !j.data) errs.push('Feld "data" fehlt');
  if (m && j.key !== basename(f)) errs.push('Feld "key" (' + j.key + ') passt nicht zum Dateinamen');
  for (const [dev, cmds] of Object.entries((j && j.data) || {})) for (const [c, v] of Object.entries(cmds || {}))
    for (const code of [].concat(v)) if (typeof code !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(code)) errs.push(dev + '/' + c + ': kein Base64-Code');
  return { j, errs };
};
const [cmd, a, b, c] = process.argv.slice(2);
if (cmd === 'list' || cmd === 'check') {
  const f = pick(a), { j, errs } = load(f);
  if (cmd === 'list') for (const [dev, cmds] of Object.entries(j.data || {})) console.log(dev.padEnd(10), Object.keys(cmds).length.toString().padStart(3), ' ', Object.keys(cmds).join(', '));
  if (errs.length) die('Fehler:\n- ' + errs.join('\n- '));
  if (cmd === 'check') console.log('In Ordnung: ' + basename(f) + ', ' + Object.values(j.data).reduce((n, x) => n + Object.keys(x).length, 0) + ' Befehle');
} else if (cmd === 'retarget') {
  const mac = String(a || '').toLowerCase().replace(/[^0-9a-f]/g, '');
  if (mac.length !== 12) die('MAC des neuen Broadlink angeben, z. B. aa:bb:cc:dd:ee:ff');
  const f = pick(b), { j, errs } = load(f); if (errs.length) die('Fehler:\n- ' + errs.join('\n- '));
  const name = 'broadlink_remote_' + mac + '_codes', out = join(dirname(f), name);
  writeFileSync(out, JSON.stringify({ ...j, key: name }, null, 2) + '\n');
  console.log('Geschrieben: ' + out);
} else if (cmd === 'b64') {
  const f = pick(c), { j } = load(f), v = j.data && j.data[a] && j.data[a][b];
  if (!v) die('Nicht gefunden: ' + a + '/' + b);
  console.log('b64:' + [].concat(v)[0]);
} else die('Aufruf: node ha/broadlink/ir-codes.mjs list|check|retarget <mac>|b64 <device> <command> [Datei]');
