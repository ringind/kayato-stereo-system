'use strict';
/* KAYATO GR-777: 2 x 10-band graphic equalizer (±10 dB) with double spectrum analyzer */
const EQ = {
  F: [32, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  FL: ['32', '63', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'],
  st: store.get('eq', { power: false, on: true, sub: false, peak: true, disp: 0, ana: .6, out: .5, L: Array(11).fill(0), R: Array(11).fill(0), mode: 'preset', prog: [null, null, null, null, null], sel: null, mon: false, link: false }),
  // factory curves of the memory keys (both channels, 32 Hz … 16 kHz, ±1 = ±10 dB), after the manual's descriptions
  PRESETS: [
    ['HEAVY', 'strong, heavy bass', [.6, .7, .5, .2, 0, -.1, 0, .1, .2, .2]],
    ['CLEAR', 'bright, clear sound', [0, 0, -.1, -.1, 0, .1, .3, .5, .6, .5]],
    ['SOFT', 'soft sound without harshness', [.1, .2, .1, 0, 0, -.1, -.2, -.3, -.4, -.5]],
    ['VISUAL', 'for video and TV sound', [-.3, -.1, .1, .2, .3, .4, .4, .2, 0, -.2]],
    ['VOCAL', 'more presence for voices', [-.2, -.1, 0, .1, .3, .5, .5, .3, .1, 0]]
  ],
  save() { store.set('eq', this.st); this.irSched(); },
  // IR (FR-22): the GR-777 follows this curve in +/− steps (1 dB each, both channels: SET L&R on the unit).
  // IR has no way back: irDev is what the unit should show now (steps −10…+10 per band), null = not known (ABGLEICH)
  irDev: store.get('eqIrDev', null),
  irCmd(i) { return 'b' + this.FL[i].toLowerCase(); },
  irTarget() { return this.st.L.slice(0, 10).map(v => clamp(Math.round(v * 10), -10, 10)); },
  // st.irOwn (kept over a restart): the unit plays one of its own memories (A–E, PRESET/PROGRAM sent), its curve is not known. The app's
  // curve then stays put on the unit until it is changed by hand: that brings the unit back with an ABGLEICH.
  irSched() {
    if (!this.st.ir || this.gliding) return;
    if (this.st.irOwn) {
      const c = this.irTarget().join();
      if (this.irOwnCurve == null) { this.irOwnCurve = c; return; }
      if (c === this.irOwnCurve) return;
      clearTimeout(this.irT); this.irT = setTimeout(() => this.irSync(), 350); return;
    }
    if (!this.irDev) return;
    clearTimeout(this.irT); this.irT = setTimeout(() => this.irPush(), 350);
  },
  // the unit keeps its settings while IR is off: remember what it has, and put the app back to that when IR
  // comes on again; whatever was changed meanwhile in the app alone is dropped. Sends nothing.
  unitSave() {
    const s = this.st;
    s.irUnit = { on: s.on, mode: s.mode, sel: s.sel, L: s.L.slice(), R: s.R.slice(), dev: this.irDev && this.irDev.slice(), own: !!this.st.irOwn };
    store.set('eq', s);
  },
  unitLoad() {
    const s = this.st, u = s.irUnit; if (!u) return;
    clearTimeout(this.irT); cancelAnimationFrame(this.glide); this.gliding = false;
    Object.assign(s, { on: u.on, mode: u.mode, sel: u.sel ?? null });
    if (u.L) { s.L = u.L.slice(); s.R = u.R.slice(); }
    if ('dev' in u) { this.irDev = u.dev && u.dev.slice(); this.st.irOwn = u.own; this.irOwnCurve = null; store.set('eqIrDev', this.irDev); }
    this.apply(); store.set('eq', s); this.ui();
  },
  irMemory(cmd) { // a key that makes the unit use its own memory
    HA.send('gr777', cmd);
    clearTimeout(this.irT); this.st.irOwn = true; this.irOwnCurve = null; this.irDev = null; store.set('eqIrDev', null);
  },
  irPush() {
    const s = this.st; if (!s.ir || !this.irDev || !s.power) return;
    const to = this.irTarget();
    to.forEach((v, i) => {
      const d = v - this.irDev[i]; if (!d) return;
      this.irDev[i] = v;
      HA.send('gr777', this.irCmd(i) + (d > 0 ? '_up' : '_down'), Math.abs(d)).then(ok => { if (!ok) { this.irDev = null; store.set('eqIrDev', null); this.ui(); } });
    });
    store.set('eqIrDev', this.irDev); this.ui();
  },
  // bring the unit to a known curve first: memory E holding a flat curve, or every band pressed down to −10 dB
  irSync() {
    const s = this.st; if (!s.ir) return;
    clearTimeout(this.irT); this.st.irOwn = false; store.set('eq', s);
    if (HA.st.base === 'floor') { this.irDev = Array(10).fill(-10); this.F.forEach((_, i) => HA.send('gr777', this.irCmd(i) + '_down', 20)); }
    else { // memory E holds the flat curve in PROGRAM mode
      if (s.mode === 'preset') { HA.send('gr777', 'preset_program'); s.mode = 'program'; s.sel = null; store.set('eq', s); }
      this.irDev = Array(10).fill(0); HA.send('gr777', 'mem_e');
    }
    store.set('eqIrDev', this.irDev); this.irPush();
  },
  irSet(on) {
    const s = this.st;
    const back = !s.ir && on;
    if (s.ir && !on) this.unitSave();
    s.ir = !!on; this.st.irOwn = false;
    if (back) this.unitLoad();
    if (s.ir) { s.link = true; ['L', 'R'].forEach(c => { for (let i = 0; i < 10; i++) s.R[i] = s.L[i]; }); this.apply(); }
    this.save(); this.ui();
    if (s.ir && !HA.ready) { this.irErrT = performance.now(); this.ui(); }
    else if (s.ir && !this.irDev && !s.irOwn) this.irSync(); // on its own memory: leave it there
  },
  irMenu() {
    const s = this.st;
    menu($('#eqIr'), _t('GR-777 · infrared'), [
      { label: (s.ir ? _t('Turn IR off') : _t('Turn IR on')), sub: _t('The app’s curve to a Pioneer GR-777 by remote control codes'), action: () => this.irSet(!s.ir) },
      { label: _t('Unit is set to {m}', { m: s.mode === 'preset' ? 'PROGRAM' : 'PRESET' }), sub: _t('switch only the app, send nothing: when the GR-777 shows the other mode'), action: () => { s.mode = s.mode === 'preset' ? 'program' : 'preset'; s.sel = null; store.set('eq', s); this.ui(); } },
      { label: _t('Unit: EQUALIZER is {v}', { v: s.on ? _t('off') : _t('on') }), sub: _t('switch only the app, send nothing: when the EQUALIZER light on the GR-777 differs'), action: () => { s.on = !s.on; this.apply(); store.set('eq', s); this.ui(); } },
      { label: _t('SYNC now'), sub: HA.st.base === 'floor' ? _t('all bands fully down, then to the curve (takes about a minute)') : _t('recall memory E (programmed flat on the unit, PROGRAM mode), then to the curve'), action: () => this.irSync() },
      { label: _t('Basis: memory E flat') + (HA.st.base !== 'floor' ? ' ✓' : ''), sub: _t('fast; store memory E on the GR-777 as a flat curve'), action: () => { HA.st.base = 'mem_e'; HA.save(); } },
      { label: _t('Basis: all bands fully down') + (HA.st.base === 'floor' ? ' ✓' : ''), sub: _t('slow, needs no memory'), action: () => { HA.st.base = 'floor'; HA.save(); } },
      { label: _t('Send EQUALIZER OFF/ON'), sub: _t('if the GR-777 and the app’s EQ are not both on or both off'), action: () => HA.send('gr777', 'eq_onoff') }
    ]);
  },
  // a profile's settings. IR first (switching it puts back what the unit had), then the profile's curve: with IR on it
  // goes out to the GR-777 like a change by hand. Profiles without IR leave it as it is.
  setProf(v) {
    const { ir, irOwn, irUnit, ...rest } = v;
    if (ir != null && !!ir !== !!this.st.ir) this.irSet(ir);
    Object.assign(this.st, rest);
    if (this.st.ir) { this.st.link = true; for (let i = 0; i < 10; i++) this.st.R[i] = this.st.L[i]; }
    this.peaks = null; this.curveT = performance.now(); this.apply(); this.ui(); this.save();
  },
  // one EQ chain: input -> subsonic -> 10 peaking filters + level per channel -> output (with bypass), plus its analyzers
  chain(ctx) {
    const k = { in: ctx.createGain(), out: ctx.createGain(), wet: ctx.createGain(), dryG: ctx.createGain(), f: { L: [], R: [] }, lvl: {} };
    k.in.connect(k.dryG); k.dryG.connect(k.out);
    const sp = ctx.createChannelSplitter(2), mg = ctx.createChannelMerger(2);
    k.sub = ctx.createBiquadFilter(); k.sub.type = 'highpass'; k.sub.Q.value = .7;
    k.in.connect(k.sub); k.sub.connect(sp);
    ['L', 'R'].forEach((c, ci) => {
      let n = null;
      this.F.forEach(f => { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = 1.4; if (n) n.connect(b); else sp.connect(b, ci); n = b; k.f[c].push(b); });
      const lv = k.lvl[c] = ctx.createGain(); n.connect(lv); lv.connect(mg, 0, ci);
    });
    k.outG = ctx.createGain(); mg.connect(k.outG); k.outG.connect(k.wet); k.wet.connect(k.out);
    // analyzers: L/R after EQ, plus input for IN/OUT mode
    const mk = () => { const a = ctx.createAnalyser(); a.fftSize = 4096; a.smoothingTimeConstant = .55; return a; };
    k.aL = mk(); k.aR = mk(); k.aIn = mk(); k.aOut = mk();
    const s2 = ctx.createChannelSplitter(2); k.out.connect(s2); s2.connect(k.aL, 0); s2.connect(k.aR, 1);
    k.in.connect(k.aIn); k.out.connect(k.aOut);
    return k;
  },
  attach(ctx) {
    this.main = this.chain(ctx); this.out = this.main.out;
    // input selector of the unit: the source from the amplifier's ADPT loop, or (TAPE MONITOR) the cassette deck behind it
    this.in = ctx.createGain(); this.in.connect(this.main.in); this.tapeG = ctx.createGain(); this.tapeG.gain.value = 0; this.tapeG.connect(this.main.in);
    // display-only copy for sound that bypasses the amp (Spotify): fed by the overlay's system-audio capture, never reaches the speakers
    this.vis = this.chain(ctx);
    this.apply();
  },
  // Spotify plays outside the browser: in the desktop overlay, listen to the Mac's system output for the analyzer
  sysOn() { return !!(window.kayato && navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia); },
  async sys() {
    if (this.sysSrc || this.sysBusy || this.sysErr || !this.sysOn() || !A.ctx) return;
    this.sysBusy = true;
    try {
      if (window.kayato.sysPerm && await window.kayato.sysPerm() !== 'granted') { this.sysErr = 'perm'; this.sysHint(); return; }
      const st = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1, width: 16, height: 16 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      st.getVideoTracks().forEach(t => { t.enabled = false; }); // stopping the picture would end the macOS capture, sound included: keep it, tiny and unused
      this.sysStream = st;
      const at = st.getAudioTracks()[0];
      if (!at) throw new Error(_t('no system sound (needs macOS 13 or later and the screen recording permission)'));
      at.addEventListener('ended', () => { this.sysSrc = null; });
      this.sysSrc = A.ctx.createMediaStreamSource(new MediaStream([at]));
      this.sysSrc.connect(this.agcIn().sysG);
    } catch (e) { this.sysErr = e.message || String(e); }
    finally { this.sysBusy = false; }
  },
  // the entrance of the display copy: the Mac's output comes after the volume control and a microphone is quiet,
  // while the GR-777 sits in the ADPT loop at line level: a slow automatic gain brings either back up
  agcIn() {
    if (this.agc) return this;
    const ctx = A.ctx;
    this.raw = ctx.createAnalyser(); this.raw.fftSize = 2048; this.rawD = new Float32Array(2048); this.agc = ctx.createGain(); this.agcDb = 20; this.agc.gain.value = 10;
    this.sysG = ctx.createGain(); this.auxG = ctx.createGain(); this.auxG.gain.value = 0;
    for (const g of [this.sysG, this.auxG]) { g.connect(this.raw); g.connect(this.agc); }
    this.agc.connect(this.vis.in);
    return this;
  },
  // AUX in display-only mode (FR-23): the sound card input or microphone feeds only this copy, so nothing reaches the speakers to feed back
  auxVis() { return typeof Aux !== 'undefined' && Aux.st.vis && Aux.want(); },
  feed() { // which of the two feeds the display copy hears; checked every frame, as the input selector may change at any time
    if (!this.agc) return; const v = this.auxVis();
    if (v === this.feedV) return; this.feedV = v;
    A.ramp(this.auxG.gain, v ? 1 : 0); A.ramp(this.sysG.gain, v ? 0 : 1);
  },
  sysHint() { // once per start: say how to let the overlay hear Spotify
    if (this.hinted) return; this.hinted = true;
    menu($('#eqCanL'), _t('Spectrum for Spotify: macOS permission missing'), [
      { label: _t('Open System Settings'), sub: _t('“Screen & System Audio Recording” → turn on “KAYATO Stereo System”, then restart the app'), action: () => window.kayato.sysSettings() },
      { label: _t('Later'), sub: _t('the display stays dark with Spotify'), action: () => {} }
    ]);
  },
  agcStep(dt) {
    this.raw.getFloatTimeDomainData(this.rawD);
    let e = 0; for (const x of this.rawD) e += x * x;
    const rms = Math.sqrt(e / this.rawD.length);
    if (rms < 1e-5) return; // silence or pause: keep the gain
    const want = clamp(-14 - 20 * Math.log10(rms), 0, 60); // aim for about -14 dBFS
    this.agcDb += (want - this.agcDb) * Math.min(1, dt / (want < this.agcDb ? .4 : 2.5)); // fast down, slow up
    this.agc.gain.value = 10 ** (this.agcDb / 20);
  },
  // the analyzers to show: system sound while a Spotify source is the selected input, otherwise the stack's own signal
  src() {
    if (this.st.power && this.auxVis()) return this.vis;
    if (typeof Mac !== 'undefined' && Mac.active) return this.main; // the Mac sound (Spotify too) runs through the amp itself
    const spot = typeof SP !== 'undefined' && SP.device && SP.target && SP.target();
    if (spot && this.st.power && Amp.st.power && Amp.st.adpt) { this.sys(); if (this.sysSrc) return this.vis; } // as on the A-676: the EQ only sees the source in the ADPT loop
    return this.main;
  },
  apply() {
    if (!A.ctx) return;
    const s = this.st, act = s.power && s.on;
    if (!this.tapeWired && typeof Deck !== 'undefined' && Deck.out) { Deck.out.connect(this.tapeG); this.tapeWired = true; }
    const mon = s.power && s.mon; A.ramp(this.in.gain, mon ? 0 : 1); A.ramp(this.tapeG.gain, mon ? 1 : 0);
    this.feed();
    [this.main, this.vis].forEach(k => {
      A.ramp(k.wet.gain, act ? 1 : 0); A.ramp(k.dryG.gain, act ? 0 : 1); // relay bypass when off
      k.sub.frequency.value = s.sub ? 20 : 5;
      ['L', 'R'].forEach(c => {
        k.f[c].forEach((b, i) => b.gain.value = s[c][i] * 10);
        k.lvl[c].gain.value = 10 ** (s[c][10] * 10 / 20);
      });
      k.outG.gain.value = 10 ** ((s.out - .5) * 24 / 20);
    });
  },
  // set a curve (the channel levels stay), gliding there like the unit's display
  setCurve(L, R) {
    const s = this.st, from = { L: s.L.slice(), R: s.R.slice() }, t0 = performance.now();
    cancelAnimationFrame(this.glide); this.gliding = true;
    const go = () => {
      const k = Math.min(1, (performance.now() - t0) / 250);
      ['L', 'R'].forEach(c => { const to = c === 'L' ? L : R; for (let i = 0; i < 10; i++) s[c][i] = from[c][i] + (to[i] - from[c][i]) * k; });
      this.apply();
      if (k < 1) this.glide = requestAnimationFrame(go); else { this.gliding = false; this.save(); }
    };
    go(); this.curveT = performance.now(); // the display shows the curve for a moment
  },
  memKey(i) {
    const s = this.st; if (!s.power) return;
    if (performance.now() - (this.memT || -1e9) < 5000) { // MEMORY flashing: store the curve as program A–E
      if (s.ir && s.mode === 'preset') HA.send('gr777', 'preset_program'); // only the app stores; the unit follows the mode
      s.prog[i] = { L: s.L.slice(0, 10), R: s.R.slice(0, 10) }; this.memT = 0; s.mode = 'program'; s.sel = i; this.save(); this.curveT = performance.now(); this.ui(); return;
    }
    if (s.ir) this.irMemory('mem_' + 'abcde'[i]); // the unit recalls its own memory A–E
    if (s.mode === 'preset') { const c = this.PRESETS[i][2]; this.setCurve(c, c); }
    else if (s.prog[i]) this.setCurve(s.prog[i].L, s.prog[i].R);
    else { this.emptyT = performance.now(); if (s.ir) s.sel = i; this.save(); this.ui(); return; } // nothing stored in the app
    s.sel = i; this.save(); this.ui();
  },
  ui() {
    const s = this.st, p = s.power;
    $('#eq').classList.toggle('off', !p);
    const mem = performance.now() - (this.memT || -1e9) < 5000;
    this.PRESETS.forEach((x, i) => { const b = $('#eqM' + i); b.classList.toggle('down', p && s.sel === i && !mem); b.title = _t('Memory key {k}: ', { k: 'ABCDE'[i] }) + (s.mode === 'preset' ? 'Preset ' + x[0] + ' (' + _t(x[1]) + ')' : s.prog[i] ? _t('own curve {k}', { k: 'ABCDE'[i] }) : _t('slot {k} still empty (MEMORY, then this key)', { k: 'ABCDE'[i] })); });
    led('#eqPowerLed', p);
    led('#eqViMon', p && s.mon); led('#eqViEq', p && s.on); led('#eqPreLed', p && s.mode === 'preset'); led('#eqPrgLed', p && s.mode === 'program');
    this.PRESETS.forEach((_, i) => { led('#eqViP' + i, p && s.on && s.mode === 'preset' && s.sel === i); led('#eqViA' + i, p && s.on && s.mode === 'program' && s.sel === i); });
    led('#eqViLink', p && s.link); led('#eqViDisp', p); $('#eqViDisp').textContent = s.disp === 2 ? 'EQ' : 'SPA';
    $('#eqLink').classList.toggle('down', p && s.link);
    const flat = ['L', 'R'].every(c => s[c].slice(0, 10).every(v => Math.abs(v) < .005));
    $('#eqViName').textContent = !p ? '' : !s.on ? 'BYPASS' : s.sel != null ? (s.mode === 'preset' ? this.PRESETS[s.sel][0] : 'PROGRAM ' + 'ABCDE'[s.sel]) : flat ? 'FLAT' : 'MANUAL';
    const now = performance.now();
    led('#eqIrLed', s.ir);
    $('#eqViSub2').textContent = !p ? '' : s.ir && now - (this.irErrT || -1e9) < 3000 ? 'NO HA' : s.ir && HA.busy ? 'IR SENDING' : s.ir && this.st.irOwn ? 'IR: ' + (s.mode === 'preset' ? 'PRESET' : 'PROGRAM') + (s.sel != null ? ' ' + 'ABCDE'[s.sel] : '') : s.ir && !this.irDev ? 'IR: SYNC' : mem ? 'SELECT A–E' : now - (this.emptyT || -1e9) < 2000 ? 'EMPTY' : s.mon ? 'TAPE MONITOR' : s.mode === 'preset' ? 'PRESET' : 'PROGRAM';
  },
  // a band switch: one step (1 dB) per press, repeating while held; SET L&R moves both channels
  bump(c, i, d) {
    const s = this.st; if (!s.power) return;
    for (const ch of s.link ? ['L', 'R'] : [c]) s[ch][i] = clamp(Math.round((s[ch][i] + d * .1) * 10) / 10, -1, 1);
    s.sel = null; this.curveT = performance.now(); this.apply(); this.save(); this.ui();
  },
  rocker(bank, c, i, x) {
    const el = document.createElement('div'); el.className = 'rocker'; el.style.left = (x - 10) + 'px'; el.style.top = '134px';
    const name = (c === 'L' ? _t('Left ') : _t('Right ')) + this.FL[i] + ' Hz';
    for (const [cls, d, sign] of [['up', 1, '+'], ['dn', -1, '−']]) {
      const b = document.createElement('button'); b.className = 'rk ' + cls; b.title = name + ' ' + sign + _t('1 dB (hold to repeat)'); b.setAttribute('aria-label', name + ' ' + sign);
      let t = 0;
      const halt = () => { clearTimeout(t); clearInterval(t); b.classList.remove('down'); };
      b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); b.classList.add('down'); this.bump(c, i, d); A.click && A.click(null, .03); t = setTimeout(() => { t = setInterval(() => this.bump(c, i, d), 90); }, 400); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, halt);
      b.addEventListener('click', e => { if (e.detail === 0) this.bump(c, i, d); }); // keyboard
      el.append(b);
    }
    bank.append(el);
    const lab = document.createElement('div'); lab.className = 't c d'; lab.style.cssText = `left:${x}px;top:126px;font-size:5px`; lab.textContent = this.FL[i]; bank.append(lab);
  },
  init() {
    const s = this.st;
    on('#eqPower', () => { s.power = !s.power; A.click(null, .1); this.peaks = null; this.apply(); this.ui(); this.save(); });
    on('#eqOn', () => { if (!s.power) return; s.on = !s.on; if (s.ir) HA.send('gr777', 'eq_onoff'); this.apply(); this.ui(); this.save(); });
    { // IR: short = on/off, held 0.8 s or right click = menu (ABGLEICH, how it starts)
      const el = $('#eqIr'); let tm = null, done = false; el.classList.add('ctl');
      el.addEventListener('pointerdown', e => { if (e.button) return; done = false; tm = setTimeout(() => { tm = null; done = true; this.irMenu(); }, 800); });
      el.addEventListener('pointerup', () => { if (tm) { clearTimeout(tm); tm = null; if (!done) this.irSet(!s.ir); } });
      el.addEventListener('pointerleave', () => { if (tm) { clearTimeout(tm); tm = null; } });
      el.addEventListener('contextmenu', e => { e.preventDefault(); this.irMenu(); });
    }
    on('#eqMon', () => { if (!s.power) return; s.mon = !s.mon; this.apply(); this.ui(); this.save(); });
    on('#eqSpa', () => { if (!s.power) return; s.disp = 0; this.curveT = 0; this.peaks = null; this.ui(); this.save(); });
    on('#eqEqd', () => { if (!s.power) return; s.disp = 2; this.peaks = null; this.ui(); this.save(); });
    on('#eqLink', () => { if (!s.power || s.ir) return; s.link = !s.link; this.ui(); this.save(); });
    on('#eqMode', () => { if (!s.power) return; if (s.ir) this.irMemory('preset_program'); s.mode = s.mode === 'preset' ? 'program' : 'preset'; s.sel = null; this.save(); this.ui(); });
    on('#eqMem', () => { if (!s.power) return; this.memT = performance.now(); this.ui(); clearTimeout(this.memTo); this.memTo = setTimeout(() => this.ui(), 5050); });
    this.PRESETS.forEach((_, i) => on('#eqM' + i, () => this.memKey(i)));
    on('#eqFlat', () => { if (!s.power) return; const z = Array(10).fill(0); this.setCurve(z, z); s.sel = null; this.ui(); });
    on('#eqRev', () => { if (!s.power) return; this.setCurve(s.L.slice(0, 10).map(v => -v), s.R.slice(0, 10).map(v => -v)); s.sel = null; this.ui(); });
    if (s.disp === 1) s.disp = 0;
    // band switches, positioned as on the original (left bank under the left display, right bank at the right end)
    const k = 1140 / 1160, bank = $('#eq');
    const mk = (cls, txt, x, y) => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; d.style.left = x + 'px'; d.style.top = y + 'px'; bank.append(d); };
    // each bank spans its channel strip, which is as wide as the display half above it: the outer + / − print ends flush with the display edge
    const vfd = $('#eq .vfd'), vl0 = parseFloat(vfd.style.left), vr0 = vl0 + parseFloat(vfd.style.width), sw = 338, half = 2.1; // half: half the width of a printed + / −
    [['L', vl0, vl0 + sw], ['R', vr0 - sw, vr0]].forEach(([c, a, b]) => {
      const step = (b - a - 2 * half) / 11, col = j => Math.round((a + half + j * step) * 10) / 10; // 12 columns: +/−, ten bands, +/−
      for (let i = 0; i < 10; i++) {
        const x = col(i + 1);
        this.rocker(bank, c, i, x);
        if (i < 9) { const tk = document.createElement('div'); tk.className = 'tick'; tk.style.left = (x + step / 2 - 2) + 'px'; tk.style.top = '155px'; bank.append(tk); }
      }
      for (const px of [col(0), col(11)]) { mk('t c', '+', px, 140); mk('t c', '−', px, 168); }
    });
    // printed on the display glass: band frequencies under the columns, the dB scale beside them
    const vl = 159 * k;
    [['eqScaleL', 222], ['eqScaleR', 822]].forEach(([id, cx]) => {
      const box = $('#' + id);
      [...this.FL, 'LEVEL'].forEach((t, i) => { const d = document.createElement('div'); d.className = 't c d'; d.style.cssText = `left:${(cx - 159) * k + this.colX(i)}px;top:50px;font-size:4.6px;letter-spacing:0`; d.textContent = t; box.append(d); });
      // EQ scale left of each analyzer, SPA scale right of it, as printed on the glass
      const can = $(id === 'eqScaleL' ? '#eqCanL' : '#eqCanR'), l = parseFloat(can.style.left), r = l + parseFloat(can.style.width);
      [['+10', '0', '−10', 'EQ', l - 10], ['+20', '+10', '0', 'SPA', r + 10]].forEach(sc => sc.slice(0, 4).forEach((t, i) => { const d = document.createElement('div'); d.className = 't c d'; d.style.cssText = `left:${sc[4]}px;top:${[4, 24, 44, 52][i]}px;font-size:6px`; d.textContent = t; box.append(d); }));
    });
    this.cL = $('#eqCanL').getContext('2d'); this.cR = $('#eqCanR').getContext('2d');
    this.ui();
  },
  colX(i) { return i < 10 ? 13.8 + i * 19.86 : 217; }, // column centres in a display canvas (10 bands + LEVEL)
  // the analyzer's 10 octave columns (32 Hz … 16 kHz) and an overall LEVEL column, in dB
  bands(an) {
    const ctx = A.ctx, n = an.frequencyBinCount, d = this.fd || (this.fd = new Float32Array(n));
    an.getFloatFrequencyData(d);
    const out = [], hzPer = ctx.sampleRate / 2 / n;
    let tot = 0;
    for (let i = 0; i < 10; i++) {
      const f0 = this.F[i] / Math.SQRT2, f1 = this.F[i] * Math.SQRT2;
      let e = 0; for (let b = Math.max(1, Math.floor(f0 / hzPer)); b <= Math.ceil(f1 / hzPer) && b < n; b++) e += 10 ** (d[b] / 10);
      tot += e; out.push(10 * Math.log10(e + 1e-14) - 6);
    }
    out.push(10 * Math.log10(tot + 1e-14) - 9);
    return out;
  },
  draw(dt) {
    const s = this.st;
    const cs = [this.cL, this.cR];
    if (s.power) { const mem = performance.now() - (this.memT || -1e9) < 5000; led('#eqViMem', mem && (performance.now() % 500) < 250); if (this._mem && !mem) this.ui(); this._mem = mem; }
    if (!s.power || !A.ctx) { cs.forEach(c => c.clearRect(0, 0, 240, 44)); return; }
    let data, curve = s.disp === 2 || performance.now() - (this.curveT || -1e9) < 2000;
    if (curve) data = ['L', 'R'].map(c => s[c].map(v => (v + 1) / 2));
    else {
      this.feed(); const k = this.src(); if (k === this.vis) this.agcStep(dt);
      const range = 30 + s.ana * 50; // dB shown
      data = [k.aL, k.aR].map(a => this.bands(a).map(db => clamp((db + range + 10) / range, 0, 1)));
    }
    if (!this.peaks) this.peaks = [Array(11).fill(0), Array(11).fill(0)], this.pt = [Array(11).fill(0), Array(11).fill(0)];
    const rows = 11;
    cs.forEach((c, ci) => {
      c.clearRect(0, 0, 240, 44);
      for (let i = 0; i < 11; i++) {
        const v = data[ci][i], lit = Math.round(v * rows), x = this.colX(i) - (i < 10 ? 6 : 8), w = i < 10 ? 12 : 16;
        if (lit >= this.peaks[ci][i]) { this.peaks[ci][i] = lit; this.pt[ci][i] = 0; } else { this.pt[ci][i] += dt; if (this.pt[ci][i] > (s.peak ? 1.2 : .05)) this.peaks[ci][i] = Math.max(lit, this.peaks[ci][i] - dt * 14); }
        for (let r = 0; r < rows; r++) {
          const top = Math.round(v * 10), on = curve ? r >= Math.min(5, top) && r <= Math.max(5, top) : r < lit || (r === Math.floor(this.peaks[ci][i]) - 1 && s.peak); // curve: a bar from the 0 dB row up or down
          c.fillStyle = on ? (r >= 9 ? '#ffffff' : '#dff7ff') : 'rgba(210,240,255,.07)';
          if (on) { c.shadowColor = 'rgba(190,235,255,.85)'; c.shadowBlur = 4; } else c.shadowBlur = 0;
          c.fillRect(x, 43 - (r + 1) * 4, w, 2.8);
        }
      }
      c.shadowBlur = 0;
    });
  }
};
A.devices.push(EQ);
