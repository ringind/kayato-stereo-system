// KAYATO Stereo System: the macOS app (main process). A transparent, frameless window shows the stack.
// Everything the app needs ships inside it (docs/architecture.md): the page under web/, the local service
// (server.js, on 127.0.0.1:8765), the MP3 encoder (mp3-worker.js) and the two Swift helpers under Resources/bin.
// While developing (`npm start` in desktop/), the page comes from the project folder and the helpers are built on demand.
const { app, BrowserWindow, ipcMain, shell, screen, session, desktopCapturer, systemPreferences, MessageChannelMain, powerSaveBlocker, Menu, net, nativeImage } = require('electron');
const { createService } = require('./server');
const HA = require('./ha'); // the hi-fi stack through Home Assistant (docs/adr/0008)
// system-audio loopback for the EQ analyzer (Spotify plays outside the page): ScreenCaptureKit audio on macOS 13+
app.commandLine.appendSwitch('enable-features', 'MacLoopbackAudioForScreenShare,MacSckSystemAudioLoopbackOverride');
// keep the stack running when the overlay is covered or behind other windows (the turntable and tape keep time)
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
// every component starts switched on: the sound may start without a click first
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

const PORT = 8765, URL = `http://127.0.0.1:${PORT}/`; // Spotify accepts exactly this address as its redirect (docs/adr/0002)
const PACKED = app.isPackaged;
const WEB = PACKED ? path.join(__dirname, 'web') : path.join(__dirname, '..');
const unpacked = f => f.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep); // workers and native helpers cannot run from inside the archive
const stateFile = path.join(app.getPath('userData'), 'window.json');
let service = null, win = null;

async function ensureServer() {
  service = createService({ root: WEB, fetch: (u, o) => net.fetch(u, o), workerFile: unpacked(path.join(__dirname, 'mp3-worker.js')) });
  try { const r = await service.listen(PORT); if (!r.own) { console.warn('KAYATO: nutze den bereits laufenden Dienst auf Port', PORT); service = null; } }
  catch (e) { console.error('KAYATO: Dienst startet nicht:', e.message); service = null; }
}

// same-origin only: the stack and its video window; other pages open in the browser, never inside the app
const ours = u => { try { return new globalThis.URL(u).origin === new globalThis.URL(URL).origin; } catch (e) { return false; } };
function harden() {
  // permission requests from other origins (e.g. inside the YouTube frame) are refused, except full screen for the video
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb(ours(d.requestingUrl || wc.getURL()) || perm === 'fullscreen'));
  app.on('web-contents-created', (e, wc) => {
    wc.on('will-navigate', (ev, u) => { if (!ours(u)) { ev.preventDefault(); shell.openExternal(u); } });
    wc.on('will-attach-webview', ev => ev.preventDefault());
  });
}
// the app menu in the language the page chose (⚙ → Language; set-lang), English until the page reports
const MENU = {
  en: { about: 'About KAYATO Stereo System', hide: 'Hide KAYATO Stereo System', others: 'Hide Others', all: 'Show All', quit: 'Quit KAYATO Stereo System',
    edit: 'Edit', undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', selAll: 'Select All', view: 'View', reload: 'Reload', dev: 'Developer Tools',
    win: 'Window', min: 'Minimise', close: 'Close Window', front: 'Bring All to Front', help: 'Help', perm: 'Permissions in System Settings …', rec: 'Show the Recordings Folder in Finder' },
  de: { about: 'Über KAYATO Stereo System', hide: 'KAYATO Stereo System ausblenden', others: 'Andere ausblenden', all: 'Alle einblenden', quit: 'KAYATO Stereo System beenden',
    edit: 'Bearbeiten', undo: 'Widerrufen', redo: 'Wiederholen', cut: 'Ausschneiden', copy: 'Kopieren', paste: 'Einsetzen', selAll: 'Alles auswählen', view: 'Darstellung', reload: 'Neu laden', dev: 'Entwicklerwerkzeuge',
    win: 'Fenster', min: 'Im Dock ablegen', close: 'Fenster schließen', front: 'Alle nach vorne bringen', help: 'Hilfe', perm: 'Berechtigungen in den Systemeinstellungen …', rec: 'Aufnahmeordner im Finder zeigen' }
};
let menuLang = '';
function menu(lang = 'en') {
  lang = lang === 'de' ? 'de' : 'en';
  if (lang === menuLang) return;
  menuLang = lang; const L = MENU[lang];
  app.setAboutPanelOptions({ applicationName: 'KAYATO Stereo System', applicationVersion: app.getVersion(),
    copyright: 'MIT License',
    iconPath: PACKED ? path.join(process.resourcesPath, 'kayato.icns') : undefined });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu', submenu: [{ role: 'about', label: L.about }, { type: 'separator' }, { role: 'hide', label: L.hide }, { role: 'hideOthers', label: L.others }, { role: 'unhide', label: L.all }, { type: 'separator' }, { role: 'quit', label: L.quit }] },
    { label: L.edit, submenu: [{ role: 'undo', label: L.undo }, { role: 'redo', label: L.redo }, { type: 'separator' }, { role: 'cut', label: L.cut }, { role: 'copy', label: L.copy }, { role: 'paste', label: L.paste }, { role: 'selectAll', label: L.selAll }] },
    { label: L.view, submenu: [{ role: 'reload', label: L.reload }, { role: 'toggleDevTools', label: L.dev }] },
    { role: 'windowMenu', label: L.win, submenu: [{ role: 'minimize', label: L.min }, { role: 'close', label: L.close }, { type: 'separator' }, { role: 'front', label: L.front }] },
    { role: 'help', label: L.help, submenu: [{ label: L.perm, click: () => shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture') }, { label: L.rec, click: () => { const d = path.join(app.getPath('music'), 'KAYATO Aufnahmen'); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); } }] }
  ]));
}
ipcMain.on('set-lang', (e, lang) => menu(String(lang)));

function loadState() { try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch (e) { return {}; } }
function saveState() { if (!win) return; fs.writeFileSync(stateFile, JSON.stringify({ ...win.getBounds(), onTop: win.isAlwaysOnTop() })); }

async function create() {
  if (!service) await ensureServer();
  // getDisplayMedia from the page: no picker, the main screen plus system sound; the page drops the video at once
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] }).then(src => cb({ video: src[0], audio: 'loopback' })).catch(() => { try { cb({}); } catch (e) {} });
  }, { useSystemPicker: false });
  const s = loadState(), wa = screen.getPrimaryDisplay().workArea;
  const h = Math.min(wa.height - 40, 1000), w = Math.round(h * 0.68);
  win = new BrowserWindow({
    x: s.x, y: s.y, width: s.width || w, height: s.height || h, minWidth: 260, minHeight: 300,
    transparent: true, frame: false, hasShadow: false, backgroundColor: '#00000000',
    alwaysOnTop: !!s.onTop, title: 'KAYATO Stereo System', resizable: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false }
  });
  win.loadURL(URL);
  // Spotify login and links open in the normal browser flow; everything else stays in the overlay
  // except the PDL-50's video window (yt.html, the YouTube player): a normal window with a frame, sized and placed freely
  // right click in a text field or on selected text: the usual edit menu (Electron brings none of its own)
  win.webContents.on('context-menu', (e, p) => {
    if (!p.isEditable && !p.selectionText) return;
    const L = MENU[menuLang] || MENU.en, f = p.editFlags;
    Menu.buildFromTemplate([
      { role: 'cut', label: L.cut, enabled: p.isEditable && f.canCut }, { role: 'copy', label: L.copy, enabled: f.canCopy },
      { role: 'paste', label: L.paste, enabled: p.isEditable && f.canPaste }, { type: 'separator' }, { role: 'selectAll', label: L.selAll, enabled: f.canSelectAll }
    ]).popup({ window: win });
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(URL + 'yt.html')) return { action: 'allow', overrideBrowserWindowOptions: {
      frame: true, transparent: false, hasShadow: true, backgroundColor: '#000000', resizable: true, alwaysOnTop: false,
      minWidth: 240, minHeight: 135, title: 'PDL-50 · YouTube', autoHideMenuBar: true } };
    if (url.startsWith(URL + 'list.html')) return { action: 'allow', overrideBrowserWindowOptions: { // the PDL-50's list (FR-18)
      frame: true, transparent: false, hasShadow: true, backgroundColor: '#161618', resizable: true, alwaysOnTop: false,
      minWidth: 260, minHeight: 200, title: 'PDL-50 · Track list', autoHideMenuBar: true } };
    shell.openExternal(url); return { action: 'deny' };
  });
  for (const ev of ['moved', 'resized']) win.on(ev, saveState);
  win.on('close', saveState);
  win.on('closed', () => { win = null; });
  if (process.env.KAYATO_SNAPSHOT) // self-test: save what the window shows (with alpha), then quit
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      fs.writeFileSync(process.env.KAYATO_SNAPSHOT, (await win.webContents.capturePage()).toPNG());
      const info = await win.webContents.executeJavaScript(`(async () => ({spotify: await new Promise(r => setTimeout(r, 1500)).then(() => SP.api('/me')).then(j => j.product, e => 'Fehler: ' + e.message), cidSaved: (SP.cid || '').length === 32, pinOn: await window.kayato.setOnTop(true), pinOff: await window.kayato.setOnTop(false), overlay: document.documentElement.classList.contains('overlay'), bg: getComputedStyle(document.body).backgroundColor, api: !!window.kayato, sys: await (async () => { EQ.st.power = true; A.init(); await EQ.sys(); if (!EQ.sysSrc) return 'Fehler: ' + EQ.sysErr; const a = EQ.vis.aIn, d = new Float32Array(a.fftSize); let m = 0; for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 100)); a.getFloatTimeDomainData(d); for (const x of d) m = Math.max(m, Math.abs(x)); } return 'ok, Pegel ' + m.toFixed(3) + ', Erlaubnis ' + await window.kayato.sysPerm() + ', ctx ' + A.ctx.state + ', Spur ' + EQ.sysSrc.mediaStream.getAudioTracks().map(t => t.label + '/' + t.readyState + '/' + t.muted); })(), units: document.querySelectorAll('.unit').length, hdr: document.querySelector('header').offsetWidth + 'x' + document.querySelector('header').offsetHeight, win: innerWidth}))()`);
      fs.writeFileSync(process.env.KAYATO_SNAPSHOT + '.json', JSON.stringify(info)); app.quit();
    }, 3500));
}

ipcMain.handle('ontop', (e, on) => { win.setAlwaysOnTop(on, 'floating'); saveState(); return win.isAlwaysOnTop(); });
// the page asks for a window size that fits the stack: kept on screen, scaled down (same proportions) if it is too large
ipcMain.handle('size', (e, w, h, fitScreen) => {
  if (!win || !Number.isFinite(w) || !Number.isFinite(h)) return;
  const wa = screen.getDisplayMatching(win.getBounds()).workArea;
  const k = Math.min(1, wa.width / w, wa.height / h);
  w = Math.max(260, Math.round(w * k)); h = Math.max(300, Math.round(h * k));
  try { win.setContentSize(w | 0, h | 0); } catch (err) { return; }
  const b = win.getBounds();
  const x = Math.min(Math.max(b.x, wa.x), wa.x + wa.width - b.width), y = fitScreen ? wa.y : Math.min(Math.max(b.y, wa.y), wa.y + wa.height - b.height);
  if (x !== b.x || y !== b.y) try { win.setPosition(x | 0, y | 0); } catch (err) {}
  saveState();
});
// profiles keep the window's place and size: read them, and put the window back there (kept on a screen that still exists)
ipcMain.handle('bounds-get', () => win ? win.getBounds() : null);
ipcMain.handle('bounds-set', (e, b) => {
  if (!win || !b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return;
  const wa = screen.getDisplayMatching({ x: b.x | 0, y: b.y | 0, width: Math.max(1, b.width | 0), height: Math.max(1, b.height | 0) }).workArea;
  const w = Math.min(Math.max(260, b.width), wa.width), h = Math.min(Math.max(300, b.height), wa.height);
  const x = Math.min(Math.max(b.x, wa.x), wa.x + wa.width - w), y = Math.min(Math.max(b.y, wa.y), wa.y + wa.height - h);
  try { win.setBounds({ x: Math.round(x) | 0, y: Math.round(y) | 0, width: Math.round(w) | 0, height: Math.round(h) | 0 }); } catch (err) { return; }
  saveState();
});
let dragFrom = null; // window moved by grabbing a free spot on the stack
ipcMain.on('drag', (e, phase, x, y) => {
  if (!win || !Number.isFinite(x) || !Number.isFinite(y)) return;
  if (phase === 'start') { const [wx, wy] = win.getPosition(); dragFrom = { wx, wy, x, y }; return; }
  // `| 0`: whole numbers, never -0 (Electron refuses -0 as a position)
  if (phase === 'move' && dragFrom) try { win.setPosition(Math.round(dragFrom.wx + x - dragFrom.x) | 0, Math.round(dragFrom.wy + y - dragFrom.y) | 0); } catch (err) {}
});
// Mac sound through the amplifier: the tap helper (tap.swift, built here on first use) sends the other apps' mix,
// passed to the page's audio thread over a direct message port; the page asks for it while the amp is on
let tap = null;
// packed: built into Resources/bin by build.mjs; while developing: built here when the source is newer
const BIN = PACKED ? path.join(process.resourcesPath, 'bin') : path.join(__dirname, 'bin');
const TAP_BIN = path.join(BIN, 'kayato-tap'), TAP_SRC = path.join(__dirname, 'tap.swift');
const mtime = f => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
const buildTap = () => PACKED || mtime(TAP_BIN) >= mtime(TAP_SRC) ? Promise.resolve() : new Promise((res, rej) => {
  fs.mkdirSync(path.dirname(TAP_BIN), { recursive: true });
  execFile('swiftc', ['-O', '-swift-version', '5', TAP_SRC, '-o', TAP_BIN], (err, out, er) => err ? rej(new Error('Helper could not be compiled: ' + String(er).slice(0, 300))) : res());
});
function tapStop() { if (tap) { const p = tap; tap = null; p.kill('SIGTERM'); } }
async function tapStart() {
  if (!win || process.platform !== 'darwin') return;
  await buildTap();
  if (!win) return;
  tapStop(); // a reloaded page has a new audio thread: it needs a new line, so the helper starts afresh
  const { port1, port2 } = new MessageChannelMain();
  win.webContents.postMessage('macin-port', null, [port2]);
  const send = d => { if (win && !win.isDestroyed()) win.webContents.send('macin-ev', d); };
  const p = tap = spawn(TAP_BIN, ['--exclude-tree', String(process.pid)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let rest = Buffer.alloc(0), line = '', msg = '';
  p.stdout.on('data', b => {
    if (rest.length) b = Buffer.concat([rest, b]);
    const n = b.length - b.length % 8; rest = b.subarray(n); // whole stereo frames only
    if (n) port1.postMessage(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + n)));
  });
  p.stderr.on('data', b => {
    line += b; let i;
    while ((i = line.indexOf('\n')) >= 0) {
      const l = line.slice(0, i); line = line.slice(i + 1);
      try { const d = JSON.parse(l); if (d.ev === 'start') port1.postMessage({ rate: d.rate }); if (d.ev === 'err') msg = d.msg; send(d); } catch (e) {}
    }
  });
  p.on('exit', code => { const cur = tap === p; if (cur) tap = null; try { port1.close(); } catch (e) {} if (cur || !tap) send({ ev: 'exit', code, msg }); });
  p.on('error', e => send({ ev: 'exit', code: -1, msg: e.message }));
}
ipcMain.handle('macin', async (e, on) => { if (on) await tapStart(); else tapStop(); });
// the Mac's sound output, chosen with the A-676 SPEAKERS selector: outdev.swift (built here on first use) lists and switches it
const OUT_BIN = path.join(BIN, 'kayato-out'), OUT_SRC = path.join(__dirname, 'outdev.swift');
const buildOut = () => PACKED || mtime(OUT_BIN) >= mtime(OUT_SRC) ? Promise.resolve() : new Promise((res, rej) => {
  fs.mkdirSync(path.dirname(OUT_BIN), { recursive: true });
  execFile('swiftc', ['-O', '-swift-version', '5', OUT_SRC, '-o', OUT_BIN], (err, out, er) => err ? rej(new Error('Helper could not be compiled: ' + String(er).slice(0, 300))) : res());
});
const runOut = async args => {
  if (process.platform !== 'darwin') return { err: 'nur auf dem Mac' };
  await buildOut();
  return new Promise(res => execFile(OUT_BIN, args, { timeout: 5000 }, (err, out) => { try { res(JSON.parse(out)); } catch (e) { res({ err: err ? err.message : 'keine Antwort' }); } }));
};
ipcMain.handle('out-list', () => runOut(['list']));
ipcMain.handle('out-set', (e, uid) => runOut(['set', String(uid)]));
// AUX of the A-676: two channels of a sound card input (the hi-fi stack plays into it), read by linein.swift
// (Electron's own capture offers only channels 1/2); passed to the page's audio thread like the Mac sound
let lin = null;
const IN_BIN = path.join(BIN, 'kayato-in'), IN_SRC = path.join(__dirname, 'linein.swift');
const buildIn = () => PACKED || mtime(IN_BIN) >= mtime(IN_SRC) ? Promise.resolve() : new Promise((res, rej) => {
  fs.mkdirSync(path.dirname(IN_BIN), { recursive: true });
  execFile('swiftc', ['-O', '-swift-version', '5', IN_SRC, '-o', IN_BIN], (err, out, er) => err ? rej(new Error('Helper could not be compiled: ' + String(er).slice(0, 300))) : res());
});
function linStop() { if (lin) { const p = lin; lin = null; p.kill('SIGTERM'); } }
async function linStart(uid, a, b) {
  if (!win || process.platform !== 'darwin') return;
  await buildIn();
  if (!win) return;
  linStop();
  const { port1, port2 } = new MessageChannelMain();
  win.webContents.postMessage('linein-port', null, [port2]);
  const send = d => { if (win && !win.isDestroyed()) win.webContents.send('linein-ev', d); };
  const p = lin = spawn(IN_BIN, ['run', uid, String(a), String(b)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let rest = Buffer.alloc(0), line = '', msg = '';
  p.stdout.on('data', d => {
    if (rest.length) d = Buffer.concat([rest, d]);
    const n = d.length - d.length % 8; rest = d.subarray(n);
    if (n) port1.postMessage(new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + n)));
  });
  p.stderr.on('data', d => {
    line += d; let i;
    while ((i = line.indexOf('\n')) >= 0) {
      const l = line.slice(0, i); line = line.slice(i + 1);
      try { const j = JSON.parse(l); if (j.ev === 'start') port1.postMessage({ rate: j.rate }); if (j.ev === 'err') msg = j.msg; send(j); } catch (e) {}
    }
  });
  p.on('exit', code => { const cur = lin === p; if (cur) lin = null; try { port1.close(); } catch (e) {} if (cur || !lin) send({ ev: 'exit', code, msg }); });
  p.on('error', e => send({ ev: 'exit', code: -1, msg: e.message }));
}
ipcMain.handle('linein', async (e, on, uid, a, b) => {
  if (!on) return linStop();
  if (typeof uid !== 'string' || !uid || uid.length > 300 || ![a, b].every(c => Number.isInteger(c) && c >= 1 && c <= 64)) throw new Error('Input not valid');
  await linStart(uid, a, b);
});
ipcMain.handle('linein-list', async () => {
  if (process.platform !== 'darwin') return { err: 'nur auf dem Mac' };
  await buildIn();
  return new Promise(res => execFile(IN_BIN, ['list'], { timeout: 5000 }, (err, out) => { try { res(JSON.parse(out)); } catch (e) { res({ err: err ? err.message : 'keine Antwort' }); } }));
});
// while the stack plays, the display stays on and the Mac does not lock itself
let awake = null;
ipcMain.handle('awake', (e, on) => {
  if (on && awake === null) awake = powerSaveBlocker.start('prevent-display-sleep');
  else if (!on && awake !== null) { powerSaveBlocker.stop(awake); awake = null; }
});
ipcMain.handle('ontop-get', () => !!win && win.isAlwaysOnTop());
ipcMain.handle('quit', () => app.quit());
ipcMain.handle('sys-perm', () => process.platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'granted');
ipcMain.handle('sys-settings', () => shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'));

// one stack only: a second start (Apps, Dock, launcher) brings the open window forward
if (!process.env.KAYATO_SNAPSHOT && !app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.whenReady().then(() => { harden(); menu(app.getPreferredSystemLanguages()[0] && /^de\b/i.test(app.getPreferredSystemLanguages()[0]) ? 'de' : 'en'); HA.register(); return create(); });
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (!win) create(); });
app.on('quit', () => { tapStop(); linStop(); if (service) service.close(); });
