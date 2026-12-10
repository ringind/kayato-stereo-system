// A hi-fi stack through Home Assistant (docs/adr/0008): the switched socket of the stack and IR commands
// through a Broadlink. Runs in the main process only: the access token is kept encrypted with safeStorage
// (macOS keychain) in ha.json and never reaches the page. The page may only read and switch the configured
// socket and send learned commands of the two devices below; every request is checked here.
const { app, ipcMain, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');

const FILE = () => path.join(app.getPath('userData'), 'ha.json');
const DEVICES = ['pd7700', 'gr777', 'z5500'];
const DEF = { url: 'http://homeassistant.local:8123', remote: '', power: '', monitor: '' }; // entities are entered under ⚙; monitor: the second switch key

let cfg = null;
function load() {
  if (cfg) return cfg;
  try { cfg = { ...DEF, ...JSON.parse(fs.readFileSync(FILE(), 'utf8')) }; } catch (e) { cfg = { ...DEF }; }
  return cfg;
}
function save() { fs.writeFileSync(FILE(), JSON.stringify(cfg, null, 2), { mode: 0o600 }); }
function token() {
  const c = load();
  if (!c.tok) return null;
  try { return safeStorage.decryptString(Buffer.from(c.tok, 'base64')); } catch (e) { return null; }
}
const okUrl = u => { try { const x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') && !x.username && !x.password; } catch (e) { return false; } };
const okEnt = (dom, e) => e === '' || (typeof e === 'string' && new RegExp('^' + dom + '\\.[a-z0-9_]{1,80}$').test(e)); // '' = not set
const need = (e, what) => { if (!e) throw new Error(what + ' nicht eingetragen (⚙ → IR-Steuerung)'); return e; };

async function call(method, p, body) {
  const c = load(), t = token();
  if (!t) throw new Error('Kein Zugangsschlüssel hinterlegt');
  let r;
  try {
    r = await fetch(c.url.replace(/\/+$/, '') + p, {
      method, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(method === 'POST' && body && body.num_repeats > 1 ? 60000 : 8000)
    });
  } catch (e) { // name the real cause (no route, name not found, timeout); macOS without the "Local Network" permission: no route
    const k = e.cause && (e.cause.code || e.cause.message) || e.name || e.message;
    const hint = /EHOSTUNREACH|ENETUNREACH|EPERM|EACCES/.test(k) ? ' – macOS-Freigabe „Lokales Netzwerk“ fehlt?' : /ENOTFOUND|EAI_AGAIN/.test(k) ? ' – Name nicht gefunden, IP-Adresse eintragen?' : /Timeout|ETIMEDOUT/.test(k) ? ' – keine Antwort' : '';
    throw new Error('Home Assistant nicht erreichbar (' + k + ')' + hint);
  }
  if (r.status === 401) throw new Error('Zugangsschlüssel abgelehnt (401)');
  if (!r.ok) throw new Error('Home Assistant antwortet ' + r.status);
  const txt = await r.text();
  try { return JSON.parse(txt); } catch (e) { return txt; }
}
const pub = () => { const c = load(); return { url: c.url, remote: c.remote, power: c.power, monitor: c.monitor, hasToken: !!c.tok, canEncrypt: safeStorage.isEncryptionAvailable() }; };

function register() {
  ipcMain.handle('ha-get', () => pub());
  ipcMain.handle('ha-set', (e, v) => {
    const c = load();
    if (v.url != null) { if (!okUrl(v.url)) throw new Error('Adresse ungültig (http:// oder https://)'); c.url = v.url.trim(); }
    if (v.remote != null) { if (!okEnt('remote', v.remote)) throw new Error('IR-Sender muss remote.… sein'); c.remote = v.remote; }
    if (v.power != null) { if (!okEnt('switch', v.power)) throw new Error('Schaltausgang 1 muss switch.… sein'); c.power = v.power; }
    if (v.monitor != null) { if (!okEnt('switch', v.monitor)) throw new Error('Schaltausgang 2 muss switch.… sein'); c.monitor = v.monitor; }
    if (v.token === '') delete c.tok;
    else if (typeof v.token === 'string') {
      if (!safeStorage.isEncryptionAvailable()) throw new Error('Schlüsselbund nicht verfügbar: Schlüssel nicht gespeichert');
      const t = v.token.trim();
      if (!/^[A-Za-z0-9._-]{20,400}$/.test(t)) throw new Error('Das sieht nicht wie ein Zugangsschlüssel aus');
      c.tok = safeStorage.encryptString(t).toString('base64');
    }
    save(); return pub();
  });
  ipcMain.handle('ha-test', async () => {
    const c = load(), out = { ok: false };
    try {
      await call('GET', '/api/');
      out.ok = true;
      for (const k of ['remote', 'power', 'monitor']) {
        if (!c[k]) { out[k] = 'nicht eingetragen'; continue; }
        try { const s = await call('GET', '/api/states/' + c[k]); out[k] = s.state; } catch (e) { out[k] = 'fehlt'; }
      }
    } catch (e) { out.err = e.message; }
    return out;
  });
  ipcMain.handle('ha-power', async (e, on, which) => {
    const c = load(), ent = need(which === 'monitor' ? c.monitor : c.power, which === 'monitor' ? 'Schaltausgang 2' : 'Schaltausgang 1'); // only these two switches
    if (on === true || on === false) {
      await call('POST', '/api/services/switch/' + (on ? 'turn_on' : 'turn_off'), { entity_id: ent });
      // Home Assistant reports the new state a moment later: wait for it, or a second press would switch the same way again
      const want = on ? 'on' : 'off';
      for (let i = 0; i < 20; i++) {
        const s = await call('GET', '/api/states/' + ent);
        if (s.state === want || s.state === 'unavailable') return s.state;
        await new Promise(r => setTimeout(r, 250));
      }
    }
    const s = await call('GET', '/api/states/' + ent);
    return s.state;
  });
  ipcMain.handle('ha-ir', async (e, device, command, repeats, gap) => {
    const c = load();
    if (!DEVICES.includes(device)) throw new Error('Unbekanntes Gerät');
    if (typeof command !== 'string' || !/^[a-z0-9_]{1,40}$/.test(command)) throw new Error('Unbekannter Befehl');
    const n = Math.round(+repeats || 1), d = +gap;
    if (n < 1 || n > 30) throw new Error('Wiederholungen 1–30');
    const body = { entity_id: need(c.remote, 'IR-Sender'), device, command, num_repeats: n };
    if (Number.isFinite(d) && d >= 0 && d <= 2) body.delay_secs = d;
    await call('POST', '/api/services/remote/send_command', body);
    return true;
  });
}
module.exports = { register };
