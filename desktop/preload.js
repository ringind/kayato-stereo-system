// Only these calls reach the main process: pin on top, read the pin state, close, moving and sizing the window, the screen/system-audio permission for the EQ analyzer, the Mac sound through the amp, the Mac sound output (SPEAKERS), a sound card input for AUX, and the hi-fi stack through Home Assistant (socket, IR; the token stays in the main process), and the language of the app menu.
const { contextBridge, ipcRenderer } = require('electron');
// Mac sound through the amp: the main process's message port goes on to the page (and from there to its audio thread)
ipcRenderer.on('macin-port', e => window.postMessage('kayato-macin', '*', e.ports));
ipcRenderer.on('linein-port', e => window.postMessage('kayato-linein', '*', e.ports));
contextBridge.exposeInMainWorld('kayato', {
  setOnTop: on => ipcRenderer.invoke('ontop', !!on),
  setLang: l => ipcRenderer.send('set-lang', l === 'de' ? 'de' : 'en'),
  isOnTop: () => ipcRenderer.invoke('ontop-get'),
  close: () => ipcRenderer.invoke('quit'),
  sysPerm: () => ipcRenderer.invoke('sys-perm'),
  drag: (phase, x, y) => ipcRenderer.send('drag', phase, +x, +y),
  setSize: (w, h, fitScreen) => ipcRenderer.invoke('size', +w, +h, !!fitScreen),
  getBounds: () => ipcRenderer.invoke('bounds-get'),
  setBounds: b => ipcRenderer.invoke('bounds-set', { x: +b.x, y: +b.y, width: +b.width, height: +b.height }),
  sysSettings: () => ipcRenderer.invoke('sys-settings'),
  macIn: on => ipcRenderer.invoke('macin', !!on),
  awake: on => ipcRenderer.invoke('awake', !!on),
  outList: () => ipcRenderer.invoke('out-list'),
  outSet: uid => ipcRenderer.invoke('out-set', String(uid)),
  onMacIn: cb => { ipcRenderer.on('macin-ev', (e, d) => cb(d)); },
  // AUX: two channels of a sound card input (the hi-fi stack)
  lineIn: (on, uid, a, b) => ipcRenderer.invoke('linein', !!on, uid == null ? null : String(uid), a | 0, b | 0),
  lineList: () => ipcRenderer.invoke('linein-list'),
  onLineIn: cb => { ipcRenderer.on('linein-ev', (e, d) => cb(d)); },
  ha: {
    get: () => ipcRenderer.invoke('ha-get'),
    set: v => ipcRenderer.invoke('ha-set', { url: v.url == null ? null : String(v.url), remote: v.remote == null ? null : String(v.remote), power: v.power == null ? null : String(v.power), monitor: v.monitor == null ? null : String(v.monitor), token: v.token == null ? null : String(v.token) }),
    test: () => ipcRenderer.invoke('ha-test'),
    power: (on, which) => ipcRenderer.invoke('ha-power', on === true || on === false ? on : null, which === 'monitor' ? 'monitor' : 'power'),
    ir: (device, command, repeats, gap) => ipcRenderer.invoke('ha-ir', String(device), String(command), +repeats || 1, gap == null ? null : +gap)
  }
});
