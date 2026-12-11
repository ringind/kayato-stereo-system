'use strict';
/* AUX of the A-676 (FR-23): a hi-fi stack plays into an input of a sound card
   (e.g. an audio interface); the input selector on AUX plays it through the amp, tone, GR-777 and level matching.
   A helper (desktop/linein.swift) reads the two chosen channels: any pair, or one channel on both sides.
   The input is open only while the A-676 is on and AUX is selected. */
const Aux = {
  st: store.get('aux', { uid: null, name: '', a: 3, b: 4, vis: false }), // channels counted from 1; a == b: mono; vis: only the GR-777 display, not the speakers
  io: window.kayato && window.kayato.lineIn ? window.kayato : null, // the way to the main process (tests put a stand-in here)
  get avail() { return !!this.io; },
  running: false, active: false, err: null, errT: -1e9, peak: 0, key: '',
  save() { store.set('aux', this.st); },
  attach(ctx) { this.g = ctx.createGain(); this.playG = ctx.createGain(); this.g.connect(this.playG); },
  // plug, not wire: A.init calls every unit's wire(ctx), the A-676 plugs this one into its AUX socket itself
  plug(sock) { this.playG.connect(sock); this.g.connect(EQ.agcIn().auxG); this.mode(); },
  // display only: a microphone next to the speakers would otherwise hear itself and feed back
  mode() { if (this.playG) A.ramp(this.playG.gain, this.st.vis ? 0 : 1); EQ.apply(); },
  setVis(v) { this.st.vis = !!v; this.save(); this.mode(); },
  chLabel(a = this.st.a, b = this.st.b) { return a === b ? _t('Channel {a} (mono)', { a }) : _t('Channels {a}/{b}', { a, b }); },
  want() { const s = Amp.st; return this.avail && !!this.st.uid && s.power && Amp.INPUTS[s.input] === 'aux' && A.ctx && A.ctx.state === 'running'; },
  tick() {
    const w = this.want(), key = [this.st.uid, this.st.a, this.st.b].join('|');
    if (w && this.running && key !== this.key) this.stop(); // another input chosen: start afresh
    if (w && !this.running && performance.now() - this.errT > 10000) this.start(key);
    else if (!w && this.running) this.stop();
  },
  async start(key) {
    this.running = true; this.err = null; this.key = key;
    try {
      if (!this.node) {
        await A.ctx.audioWorklet.addModule('js/macin-worklet.js'); // the same ring buffer as the Mac sound
        this.node = new AudioWorkletNode(A.ctx, 'mac-in', { numberOfInputs: 0, outputChannelCount: [2] });
        this.node.connect(this.g);
      }
      if (!this.running) return;
      await this.io.lineIn(true, this.st.uid, this.st.a, this.st.b);
    } catch (e) { this.fail(e.message || String(e)); }
  },
  stop() { this.running = false; this.active = false; this.peak = 0; this.io.lineIn(false); },
  // the helper speaks English: its message in the app's language
  tr(m) { let r; m = String(m || '');
    if ((r = m.match(/^Channel (\d+) does not exist \(the device has (\d+) inputs\)$/))) return _t('Channel {c} does not exist (the device has {n} inputs)', { c: r[1], n: r[2] });
    if ((r = m.match(/^Input cannot be opened \((.*)\)$/))) return _t('Input cannot be opened ({s})', { s: r[1] });
    return _t(m); },
  fail(msg) { this.running = false; this.active = false; this.err = msg; this.errT = performance.now(); },
  ev(d) {
    if (d.ev === 'start') { this.active = true; this.err = null; }
    else if (d.ev === 'lvl') this.peak = d.peak;
    else if (d.ev === 'err') this.err = Aux.tr(d.msg);
    else if (d.ev === 'exit' && this.running) this.fail(d.msg || _t('Input ended'));
  },
  choose(dev, a, b) {
    if (dev) Object.assign(this.st, { uid: dev.uid, name: dev.name });
    else { this.st.uid = null; this.st.name = ''; }
    if (a) { this.st.a = a; this.st.b = b || a; }
    this.err = null; this.errT = -1e9; this.save(); this.tick();
  },
  setCh(a, b) { this.st.a = a; this.st.b = b; this.err = null; this.errT = -1e9; this.save(); this.tick(); },
  async list() { try { return await this.io.lineList(); } catch (e) { return { err: e.message }; } }
};
A.devices.push(Aux);
if (Aux.avail) {
  window.kayato.onLineIn(d => Aux.ev(d));
  window.addEventListener('message', e => {
    if (e.source === window && e.data === 'kayato-linein' && e.ports[0]) {
      if (Aux.node) Aux.node.port.postMessage({ port: e.ports[0] }, [e.ports[0]]); else e.ports[0].close();
    }
  });
}
