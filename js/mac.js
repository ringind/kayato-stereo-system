'use strict';
/* The Mac's whole sound through the A-676 (desktop overlay only): a helper taps every other app's output, macOS mutes
   their own playback meanwhile, and the stack plays it through volume, tone, loudness, balance and the GR-777 (ADPT).
   It runs while the amplifier is switched on; switched off or closed, the Mac plays as usual again. */
const Mac = {
  st: store.get('mac', { on: true }),
  avail: !!(window.kayato && window.kayato.macIn),
  running: false, active: false, errT: -1e9, apps: [], seen: new Set(), err: null,
  save() { store.set('mac', this.st); },
  attach(ctx) { // the volume control's top end (×1.3) leaves the Mac sound at its own level, never above
    this.g = ctx.createGain(); this.g.gain.value = 1 / 1.3; this.direct = ctx.createGain(); this.g.connect(this.direct);
  },
  wire() { this.direct.connect(Amp.pre); }, // behind the input selector: whatever source is chosen, the Mac sound is added
  // a unit that plays Spotify itself (PDL-50) takes the Mac sound over: then it runs through that unit (its pitch, its input)
  route(node) {
    if (!this.g || node === this.to) return;
    if (this.to) try { this.g.disconnect(this.to); } catch (e) {}
    this.to = node; if (node) this.g.connect(node);
    A.ramp(this.direct.gain, node ? 0 : 1);
  },
  // while a unit plays Spotify, the Mac sound enters behind that unit's input: heard when it is selected, recorded when REC OUT takes it
  follow() {
    const w = typeof SP !== 'undefined' && SP.target ? SP.target() : null;
    // the PL-333 shifts the pitch at the wrong speed; the CT-737 plays it through its playback stage (meters, Dolby, PHONES)
    this.route(!w ? null : w.dev === LT ? LT.mix : w.dev === TT && TT.mac ? TT.mac : w.dev === Deck && Deck.pbIn ? Deck.pbIn : Amp.inj[w.inp] || null);
  },
  // apps whose sound goes through the stack now (e.g. Spotify: then its own volume stays full, the amp sets the level)
  resync() { if (this.node) this.node.port.postMessage({ resync: true }); }, // back to the short delay (the output was switched)
  carries(bundle) { return this.active && [...this.seen].some(b => b === bundle || b.startsWith(bundle + '.')); },
  want() { return this.avail && this.st.on && Amp.st.power && A.ctx && A.ctx.state === 'running'; },
  tick() {
    const w = this.want();
    if (w && !this.running && performance.now() - this.errT > 10000) this.start(); // after a failure: try again in 10 s
    else if (!w && this.running) this.stop();
    if (this.g) this.follow();
  },
  async start() {
    this.running = true; this.err = null;
    try {
      if (!this.node) {
        await A.ctx.audioWorklet.addModule('js/macin-worklet.js');
        this.node = new AudioWorkletNode(A.ctx, 'mac-in', { numberOfInputs: 0, outputChannelCount: [2] });
        this.node.connect(this.g);
        this.node.port.onmessage = e => { if (e.data && e.data.stat) this.stat = e.data.stat; };
      }
      if (!this.running) return;
      await window.kayato.macIn(true);
    } catch (e) { this.err = e.message || String(e); this.running = false; }
  },
  stop() { this.running = false; this.active = false; this.seen.clear(); window.kayato.macIn(false); },
  ev(d) {
    if (d.ev === 'start') { this.active = true; this.err = null; }
    else if (d.ev === 'lvl') {
      this.apps = d.apps || []; this.apps.forEach(a => this.seen.add(a)); this.frames = d.frames; this.peak = d.peak;
    } else if (d.ev === 'exit') {
      this.active = false;
      if (this.running) {
        this.running = false; this.err = d.msg ? _t(d.msg) : _t('Capture ended'); this.errT = performance.now();
        if (/Permission missing|Tap not possible/.test(d.msg || '')) { this.st.on = false; this.save(); this.hint(); } // no endless retries: on again under ⚙ Einstellungen
      }
    }
  },
  hint() {
    menu($('#ampVol'), _t('Mac sound: macOS permission missing'), [
      { label: _t('Open System Settings'), sub: _t('“Screen & System Audio Recording” → at the bottom under “System Audio Recording Only” turn on “KAYATO Stereo System”, then turn Mac sound on again under ⚙ Settings'), action: () => window.kayato.sysSettings() },
      { label: _t('Later'), sub: _t('until then the Mac plays as usual, bypassing the amp'), action: () => {} }
    ]);
  },
  setOn(v) { this.st.on = v; this.save(); if (!v && this.running) this.stop(); }
};
if (Mac.avail) {
  A.devices.push(Mac);
  window.kayato.onMacIn(d => Mac.ev(d));
  // the main process hands over a direct line for the sound: passed on to the audio thread
  window.addEventListener('message', e => {
    if (e.source === window && e.data === 'kayato-macin' && e.ports[0]) {
      if (Mac.node) Mac.node.port.postMessage({ port: e.ports[0] }, [e.ports[0]]); else e.ports[0].close();
    }
  });
}
