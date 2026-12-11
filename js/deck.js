'use strict';
/* KAYATO CT-737 Mark II: 3-head cassette deck with Dolby B/C, HX PRO, real recording, music search */
const Deck = {
  // C60: 30 min per side; a Spotify playlist gets a tape as long as it needs, all titles on side A
  get LEN() { return (this.cass && this.cass.len) || 1800; },
  cfg: store.get('deck', { timer: 1, dolby: 'B', mpx: false, mon: 'tape', recLevel: .5, recBal: 0, bias: 0, recCal: 0, range: 0, dolbyType: 'B', phLevel: .6, phones: false, counterMode: 0, memory: false }),
  power: false, door: false, mode: 'stop', cass: null, resetAt: 0, angL: 0, angR: 0,
  save() { store.set('deck', this.cfg); },
  setProf(v) { Object.assign(this.cfg, v); for (const [k, kn] of Object.entries(this.kn || {})) kn.set(this.cfg[k] || 0, false); this.save(); this.apply(); this.levels(); this.ui(); }, // a profile's settings
  blank(type) { return { name: (type === 'Metal' ? 'METAL' : type === 'CrO2' ? 'CHROME' : 'NORMAL') + ' C60', blank: true, type, posA: 0, side: 'A', sides: { A: [], B: [] } }; },
  // the cassette in the well last time, same side and tape position, with what was recorded on it (the recordings live on as MP3 files)
  keep() {
    if (!this.media) return;
    const c = this.cass, rec = c && { A: [], B: [] };
    if (c) for (const sd of ['A', 'B']) for (const x of c.sides[sd]) if (x.file) rec[sd].push({ start: x.start, dur: x.dur, off: x.off || 0, file: x.file, dolby: x.dolby, marks: x.marks || [], titles: x.titles || [] });
    Media.save('deck', { ...this.media, name: c ? c.name : undefined, label: c ? c.label : undefined, side: c ? c.side : 'A', posA: c ? Math.round(c.posA * 10) / 10 : 0, rec });
  },
  restore() {
    const r = this.media = Media.load('deck') || { kind: 'none' };
    if (r.kind === 'demo') { r.kind = 'blank'; r.type = 'CrO2'; r.name = r.name || 'MIXTAPE 1989'; } // the demo mixtape is gone: a chrome tape with what was recorded on it
    const c = r.kind === 'none' ? null : r.kind === 'blank' ? this.blank(r.type) : r.kind === 'sp' ? this.spTape(r.p) : null;
    if (c) {
      c.side = r.side || 'A'; c.posA = clamp(r.posA || 0, 0, c.len || 1800);
      if (r.kind === 'blank' && r.name) c.name = r.name;
      if (r.label != null) c.label = r.label;
      for (const sd of ['A', 'B']) for (const x of (r.rec && r.rec[sd]) || []) this.place(c, sd, { ...x, load: () => this.recLoad(x.file) });
    }
    this.cass = c;
  },
  recLoad(file) { return fetch('/api/rec/file?name=' + encodeURIComponent(file)).then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); }).then(b => Media.ctx().decodeAudioData(b)); },
  // a new recording on a side: whatever was there in its time is overwritten
  place(c, side, seg) {
    const a = seg.start, e = a + seg.dur, out = [];
    for (const s of c.sides[side]) {
      const se = s.start + s.dur;
      if (se <= a || s.start >= e) { out.push(s); continue; }
      if (s.start < a) out.push({ ...s, dur: a - s.start });
      if (se > e) out.push({ ...s, start: e, off: (s.off || 0) + (e - s.start), dur: se - e });
    }
    out.push(seg); out.sort((x, y) => x.start - y.start);
    c.sides[side] = out;
  },
  spTape(p) { // every title on side A, 4 s blank between songs for music search; the tape is as long as the list
    const A = []; let t = 6;
    for (const x of p.tracks) { A.push({ start: t, dur: x.dur, off: 0, sp: x.uri, dolby: 'B', title: x.title }); t += x.dur + 4; }
    return { name: p.name.toUpperCase().slice(0, 20), type: 'CrO2', posA: 0, side: 'A', len: Math.max(1800, Math.ceil(t + 6)), sides: { A, B: [] } };
  },
  get segs() { return this.cass.sides[this.cass.side]; },
  get pos() { const c = this.cass; return c ? (c.side === 'A' ? c.posA : this.LEN - c.posA) : 0; },
  set pos(v) { const c = this.cass; if (c) c.posA = c.side === 'A' ? clamp(v, 0, this.LEN) : this.LEN - clamp(v, 0, this.LEN); },
  attach(ctx) {
    const N = () => ctx.createGain();
    this.in = N(); this.recLvl = N(); this.recMute = N();
    const sp = ctx.createChannelSplitter(2), mg = ctx.createChannelMerger(2); this.bL = N(); this.bR = N();
    this.in.connect(this.recMute); this.recMute.connect(this.recLvl); this.recLvl.connect(sp); sp.connect(this.bL, 0); sp.connect(this.bR, 1); this.bL.connect(mg, 0, 0); this.bR.connect(mg, 0, 1);
    this.mpxF = ctx.createBiquadFilter(); this.mpxF.type = 'lowpass'; this.mpxF.Q.value = 2;
    this.biasF = ctx.createBiquadFilter(); this.biasF.type = 'highshelf'; this.biasF.frequency.value = 8000;
    this.sat = ctx.createWaveShaper(); const c = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(x * 1.2) / Math.tanh(1.2); } this.sat.curve = c;
    this.recNode = N();
    mg.connect(this.mpxF); this.mpxF.connect(this.biasF); this.biasF.connect(this.sat); this.sat.connect(this.recNode);
    this.outPre = N();
    this.srcMon = N(); this.recNode.connect(this.srcMon); this.srcMon.connect(this.outPre);
    this.delay = ctx.createDelay(1); this.delay.delayTime.value = .085; // record head -> playback head gap
    this.tapeMon = N(); this.recNode.connect(this.delay); this.delay.connect(this.tapeMon); this.tapeMon.connect(this.outPre);
    this.pbIn = N(); this.dolbyF = ctx.createBiquadFilter(); this.dolbyF.type = 'highshelf'; this.dolbyF.frequency.value = 3500;
    this.pbG = N(); this.pbIn.connect(this.dolbyF); this.dolbyF.connect(this.pbG); this.pbG.connect(this.outPre);
    this.player = new Timeline(this.pbIn);
    this.hissF = ctx.createBiquadFilter(); this.hissF.type = 'highpass'; this.hissF.frequency.value = 2500;
    this.hissG = N(); this.hissG.gain.value = 0; A.loop(A.noise, this.hissF, 1.3); this.hissF.connect(this.hissG); this.hissG.connect(this.outPre);
    this.outLvl = N(); this.out = N(); this.outPre.connect(this.outLvl); this.outLvl.connect(this.out);
    // winding: heard from the mechanism itself, not through the amp: the tape hissing over the guides and the
    // whirr of the reels, both rising as they turn faster
    this.wnd = N(); this.wnd.gain.value = 0; this.wnd.connect(ctx.destination);
    this.wndF = ctx.createBiquadFilter(); this.wndF.type = 'bandpass'; this.wndF.frequency.value = 1500; this.wndF.Q.value = .7;
    A.loop(A.noise, this.wndF, 2.1); const nG = N(); nG.gain.value = .55; this.wndF.connect(nG); nG.connect(this.wnd);
    this.whir = ctx.createOscillator(); this.whir.type = 'sawtooth'; this.whir.frequency.value = 300;
    const wLp = ctx.createBiquadFilter(); wLp.type = 'lowpass'; wLp.frequency.value = 900; this.whirG = N(); this.whirG.gain.value = .22;
    this.whir.connect(wLp); wLp.connect(this.whirG); this.whirG.connect(this.wnd); this.whir.start();
    this.flut = ctx.createOscillator(); this.flut.frequency.value = 12; const fG = N(); fG.gain.value = .08; this.flut.connect(fG); fG.connect(this.whirG.gain); this.flut.start(); // the reels' turning, as a flutter
    this.ph = N(); this.outPre.connect(this.ph); Phones.plug(this.ph); // PHONES: headphone output or the normal one
    // meters
    const mk = () => { const a = ctx.createAnalyser(); a.fftSize = 1024; return a; };
    this.mRec = [mk(), mk()]; this.mOut = [mk(), mk()];
    const s1 = ctx.createChannelSplitter(2), s2 = ctx.createChannelSplitter(2);
    this.recNode.connect(s1); s1.connect(this.mRec[0], 0); s1.connect(this.mRec[1], 1);
    this.outPre.connect(s2); s2.connect(this.mOut[0], 0); s2.connect(this.mOut[1], 1);
    this.mbuf = new Float32Array(1024);
    // recorder: the sound at the record head, lossless (an AudioWorklet hands over the samples), saved as MP3 on the side
    ctx.audioWorklet.addModule('js/rec-worklet.js').then(() => {
      this.tap = new AudioWorkletNode(ctx, 'rec-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
      this.recNode.connect(this.tap);
      this.tap.port.onmessage = e => this.onRec(e.data);
    }).catch(e => console.warn('recorder', e));
    this.apply();
  },
  apply() {
    if (!A.ctx) return;
    const c = this.cfg;
    this.recLvl.gain.value = (c.recLevel * 2.2) ** 1.5;
    this.bL.gain.value = c.recBal > 0 ? 1 - c.recBal : 1; this.bR.gain.value = c.recBal < 0 ? 1 + c.recBal : 1;
    this.mpxF.frequency.value = c.mpx ? 15000 : 22000;
    this.biasF.gain.value = -c.bias * 4;
    this.recLvl.gain.value *= 10 ** (c.recCal * 4 / 20); // REC CALIBRATION LEVEL: ±4 dB
    this.outLvl.gain.value = 1;
    this.levels();
  },
  levels() {
    if (!A.ctx) return;
    const c = this.cfg, p = this.power, m = this.mode;
    const recMode = m === 'rec' || m === 'recpause';
    A.ramp(this.srcMon.gain, p && ((recMode && c.mon === 'source') || (m === 'stop' && c.mon === 'source')) ? 1 : 0);
    A.ramp(this.tapeMon.gain, p && m === 'rec' && c.mon === 'tape' ? .95 : 0);
    A.ramp(this.pbG.gain, p && m === 'play' ? 1 : 0);
    const type = this.cass ? this.cass.type : 'Normal';
    const moving = p && (m === 'play' || (m === 'rec' && c.mon === 'tape'));
    const h = { off: .02, B: .0065, C: .0022 }[c.dolby] * (type === 'Metal' ? .7 : type === 'CrO2' ? .85 : 1);
    A.ramp(this.hissG.gain, moving ? h : 0, .05);
    A.ramp(this.ph.gain, p && c.phones ? c.phLevel ** 2 * 1.4 : 0); Phones.apply();
    A.ramp(this.out.gain, p ? 1 : 0);
    const st = !p ? 'off' : m === 'play' || m === 'rec' ? 'run' : m === 'pause' || m === 'recpause' ? 'hold' : m === 'ff' || m === 'rew' ? 'wind' : 'idle';
    if (this.mechSt && st !== this.mechSt) this.mech(this.mechSt, st); this.mechSt = st;
    const winding = st === 'wind';
    if (!winding) this.windX = 0;
    const g = this.wnd.gain, t = A.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(winding && !A.hush ? .1 : 0, t, winding ? .08 : .04); // motor spins up, runs down
  },
  // the mechanism: solenoids and cams click, the head block and pinch roller land with a dull thud, the brakes grab the reels
  mech(from, to) {
    if (from === 'off' || to === 'off') return; // power switch clicks on its own
    const hard = this.hardStop; this.hardStop = false;
    const fast = from === 'wind' ? Math.min(1, (this.windX || 30) / 60) : 0;
    const P = [], click = (t, f, v, d = .018) => P.push(['c', t, f, v, d]), thud = (t, f, v, d = .06) => P.push(['t', t, f, v, d]);
    const engage = (t, pinch) => { click(t, 3200, .16); thud(t + .012, 95, .5); if (pinch) { click(t + .085, 2100, .09, .012); thud(t + .09, 140, .28, .04); } };
    const lift = t => { click(t, 2800, .14); thud(t + .008, 120, .32, .05); click(t + .05, 4200, .05, .008); };
    const brake = t => { click(t, 2400 + 800 * fast, .12 + .08 * fast); thud(t + .005, 80, .35 + .25 * fast + (hard ? .35 : 0), hard ? .09 : .06); };
    const solenoid = t => { click(t, 3600, .15); thud(t + .01, 110, .35); click(t + .045, 1800, .05, .01); };
    if (from === 'idle' && to === 'run') engage(0, true);
    else if (from === 'idle' && to === 'hold') engage(0, false);
    else if (from === 'hold' && to === 'run') { click(0, 2100, .1, .012); thud(.005, 140, .3, .04); }
    else if (from === 'run' && to === 'hold') { click(0, 2600, .1, .012); thud(.004, 130, .2, .035); }
    else if ((from === 'run' || from === 'hold') && to === 'idle') lift(0);
    else if (from === 'idle' && to === 'wind') solenoid(0);
    else if (from === 'wind' && to === 'idle') brake(0);
    else if (from === 'wind' && to === 'run') { brake(0); engage(.22, true); } // LIST and music search: stop, then play
    else if (from === 'wind' && to === 'wind') { brake(0); solenoid(.18); }
    else if ((from === 'run' || from === 'hold') && to === 'wind') { lift(0); solenoid(.12); }
    else return;
    this.mechPlay(P);
  },
  mechPlay(parts) {
    const ctx = A.ctx; if (!ctx || A.hush) return;
    const t0 = ctx.currentTime + .005, out = this.mechOut || (this.mechOut = ctx.createGain()); out.gain.value = this.mechVol ?? .8; // clearly above the winding, about as loud as the music
    if (!this.mechWired) { out.connect(ctx.destination); this.mechWired = true; }
    for (const [k, dt, f, v, d] of parts) {
      const t = t0 + dt, j = .9 + Math.random() * .2, g = ctx.createGain(); g.connect(out);
      if (k === 'c') { // a click: a short burst of noise in a narrow band
        const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(); s.buffer = A.noise; bp.type = 'bandpass'; bp.frequency.value = f * j; bp.Q.value = 1.4; // crisp and bright: the click carries the sound
        s.connect(bp); bp.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * j * 2.4, t + .0008); g.gain.exponentialRampToValueAtTime(1e-4, t + d);
        s.start(t, Math.random() * 1.5); s.stop(t + d + .01);
      } else { // a thud: a dropping low tone with a touch of dull noise
        const o = ctx.createOscillator(), s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), ng = ctx.createGain();
        o.frequency.setValueAtTime(f * j * 1.6, t); o.frequency.exponentialRampToValueAtTime(f * j * .7, t + d);
        s.buffer = A.noise; lp.type = 'lowpass'; lp.frequency.value = 600; ng.gain.value = .5; s.connect(lp); lp.connect(ng); ng.connect(g); o.connect(g);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * j, t + .002); g.gain.exponentialRampToValueAtTime(1e-4, t + d);
        o.start(t); o.stop(t + d + .01); s.start(t, Math.random() * 1.5); s.stop(t + d + .01);
      }
    }
  },
  windSound(revs) { // revs: turns per second of the faster reel
    if (!A.ctx) return;
    const t = A.ctx.currentTime, f = 80 + 220 * Math.log2(1 + revs / 8);
    this.whir.frequency.setTargetAtTime(f, t, .1); this.wndF.frequency.setTargetAtTime(900 + f * 3, t, .1); this.flut.frequency.setTargetAtTime(Math.min(40, revs), t, .1);
  },
  segAt(pos) { return this.segs.find(s => pos >= s.start && pos < s.start + s.dur); },
  dolbyMatch() { // playing Dolby material without decoding sounds bright, and vice versa
    const s = this.cass && this.segAt(this.pos); const c = this.cfg;
    let g = 0; if (s) { const enc = s.dolby || 'off'; const lv = { off: 0, B: 1, C: 2 }; g = (lv[enc] - lv[c.dolby]) * 4; }
    if (A.ctx) this.dolbyF.gain.value = g;
  },
  // ---- transport ----
  can() { return this.power && this.cass && !this.door; },
  play() {
    // as on the CT-737: PLAY with the door open closes it, and with a cassette inside playback starts once it is shut
    if (this.power && this.door) {
      this.toggleDoor();
      if (this.cass) { clearTimeout(this.doorPlayT); this.doorPlayT = setTimeout(() => { if (!this.door && this.mode === 'stop') this.play(); }, 500); }
      return;
    }
    if (!this.can()) return;
    if (this.mode === 'recpause') { this.startRec(); return; }
    if (this.mode === 'rec') return;
    if (this.pos >= this.LEN - .5) return;
    this.player.segs = this.segs; this.dolbyMatch();
    this.player.play(this.pos); this.mode = 'play'; this.levels(); this.ui();
  },
  stop() {
    if (this.mode === 'rec' || this.mode === 'recpause') this.endRec();
    if (this.player && this.player.playing) { this.player.stop(); this.pos = this.player.pos; }
    const wasSync = CD.sync;
    this.mode = 'stop'; this.ms = 0; this.levels(); this.ui();
    if (wasSync && CD.mode !== 'stop') { CD.sync = false; CD.ui(); }
  },
  wind(dir) {
    if (!this.can()) return;
    if (this.mode === 'rec' || this.mode === 'recpause') return;
    if (this.player.playing) { this.player.stop(); this.pos = this.player.pos; } // FF/REW during play: wind (double click: music search)
    this.mode = dir > 0 ? 'ff' : 'rew'; this.levels(); this.ui();
  },
  // the title at a tape position (as the display shows it)
  titleAt(p) {
    const s = this.segs.find(x => p >= x.start - .5 && p < x.start + x.dur);
    if (!s) return '';
    if (s.titles && s.titles.length) { let t = s.titles[0].text; for (const x of s.titles) if (x.at <= p + .5) t = x.text; return t; }
    return s.title || (s.file ? s.file.replace(/\.mp3$/i, '') : '');
  },
  // LIST: the titles on this side (beginnings found like the music search, plus the title changes noted while recording);
  // a click winds the tape there and plays
  showList() {
    if (!this.power) return;
    if (!this.cass) { this.flash && this.flash('NO TAPE'); return; }
    const at = [...this.starts()];
    for (const s of this.segs) for (const x of s.titles || []) at.push(Math.max(s.start, x.at));
    at.sort((a, b) => a - b);
    const pts = at.filter((p, i) => !i || p - at[i - 1] > 2), end = p => { const s = this.segs.find(x => p >= x.start - .5 && p < x.start + x.dur); return s ? s.start + s.dur : p; };
    const cur = this.pos, side = _t('Side {s}', { s: this.cass.side });
    if (!pts.length) { menu($('#dkList'), _t('{side}: no recordings', { side }), [{ label: _t('This side is empty'), sub: _t('REC and PLAY record'), action: () => {} }]); return; }
    const hms = p => p >= 3600 ? Math.floor(p / 3600) + ':' + fmtTime(p % 3600).padStart(5, '0') : fmtTime(p); // long Spotify tapes: hours
    let now = null;
    const items = pts.map((p, i) => {
      const nx = Math.min(pts[i + 1] ?? Infinity, end(p)), on = cur >= p - .5 && cur < nx; if (on) now = i;
      return { label: (on ? '▶ ' : '') + (i + 1) + '. ' + (this.titleAt(p + .6) || _t('Recording')), sub: _t('at {t}', { t: hms(p) }) + ' · ' + fmtTime(nx - p), action: () => this.goTo(p) };
    });
    listMenu($('#dkList'), (Cass.title(this.cass) || this.cass.name) + ' · ' + side, items, now);
  },
  goTo(p) { // wind to a spot at high speed, then play (as the music search does)
    if (!this.can() || this.mode === 'rec' || this.mode === 'recpause') return;
    this.stop();
    const t = Math.max(0, p - .3);
    if (Math.abs(t - this.pos) < 1) { this.pos = t; this.play(); return; }
    this.ms = 1; this.msTarget = t; this.mode = t > this.pos ? 'ff' : 'rew';
    this.windX = Math.max(30, Math.abs(t - this.pos) / 5); // never longer than 5 s
    this.levels(); this.ui();
  },
  starts() { // beginnings of recordings: after a blank of >= 1.5 s, plus detected pauses inside recordings
    const out = []; let prevEnd = -10;
    for (const s of [...this.segs].sort((a, b) => a.start - b.start)) {
      if (s.start - prevEnd > 1.5) out.push(s.start);
      for (const m of s.marks || []) if (m > s.off && m < s.off + s.dur) out.push(s.start + m - s.off);
      prevEnd = s.start + s.dur;
    }
    return out.sort((a, b) => a - b);
  },
  // FF/REW keys: a click winds, a double click searches the next (FF) or previous (REW) title and plays it
  windKey(dir) {
    const now = performance.now(), k = this.lastKey;
    if (k && k.dir === dir && now - k.t < 450) { this.lastKey = null; this.msSearch(dir, k.pos); return; }
    this.lastKey = { dir, t: now, pos: this.player && this.player.playing ? this.player.position : this.pos };
    this.wind(dir);
  },
  msSearch(dir, from) {
    if (!this.can() || this.mode === 'rec' || this.mode === 'recpause') return;
    if (this.player.playing) { this.player.stop(); this.pos = this.player.pos; }
    const cur = from ?? this.pos, st = this.starts();
    let target;
    if (dir > 0) target = st.find(x => x > cur + 1);
    else { const here = [...st].reverse().find(x => x <= cur + .5); target = here == null ? 0 : [...st].reverse().find(x => x < here - .5); } // the title before this one
    if (target == null) target = dir > 0 ? this.LEN : 0;
    this.ms = dir; this.msTarget = Math.max(0, target - .8); this.mode = this.msTarget > this.pos ? 'ff' : 'rew';
    this.windX = Math.max(30, Math.abs(this.msTarget - this.pos) / 5); // never longer than 5 s
    this.levels(); this.ui();
  },
  pause() {
    if (!this.can()) return;
    if (this.mode === 'play') { this.player.stop(); this.pos = this.player.pos; this.mode = 'pause'; }
    else if (this.mode === 'pause') { this.play(); return; }
    else if (this.mode === 'rec') { this.endRec(); this.mode = 'recpause'; }
    else if (this.mode === 'recpause') { this.startRec(); return; }
    this.levels(); this.ui();
  },
  rec() {
    if (!this.can()) return;
    if (this.mode === 'rec' || this.mode === 'recpause') return;
    if (this.player.playing) { this.player.stop(); this.pos = this.player.pos; }
    this.mode = 'recpause'; this.levels(); this.ui();
  },
  startRec() {
    this.mode = 'rec'; this.recStart = this.pos; this.recT0 = A.now(); this.recDolby = this.cfg.dolby;
    if (this.tap) {
      const c = this.cass, t = new Date(), p2 = n => String(n).padStart(2, '0');
      const name = c.label ? `${c.label} - ${_t('Side')} ${c.side}` : `${c.name} ${_t('Side')} ${c.side} ${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())} ${p2(t.getHours())}-${p2(t.getMinutes())}-${p2(t.getSeconds())}`;
      const r = this.take = { cass: c, side: c.side, chunks: [], pend: [], busy: false, id: null, mp3: null, titles: [] };
      // the MP3 is written while recording: the samples go to the local server in about one-second batches, in order
      r.open = fetch(`/api/rec/start?rate=${A.ctx.sampleRate}&name=${encodeURIComponent(name)}`, { method: 'POST' }).then(x => x.json())
        .then(j => { if (j.id) r.id = j.id; else this.recErr = j.error; }).catch(() => { this.recErr = _t('Server not reachable'); });
      this.tap.port.postMessage('start');
    }
    this.levels(); this.ui();
  },
  onRec(d) {
    const r = this.take; if (!r) return;
    if (d instanceof Float32Array) { r.chunks.push(d); r.pend.push(d); if (r.pend.length >= 12) this.pump(r); }
    else if (d && d.end) { r.done = true; this.pump(r); this.store(r); }
  },
  async pump(r) {
    if (r.busy) return; r.busy = true;
    await r.open;
    while (r.id && r.pend.length) {
      const n = r.pend.reduce((s, x) => s + x.length, 0), b = new Float32Array(n); let o = 0;
      for (const x of r.pend.splice(0)) { b.set(x, o); o += x.length; }
      try { await fetch('/api/rec/data?id=' + r.id, { method: 'POST', body: b }); } catch (e) { r.id = null; }
    }
    r.busy = false;
    if (r.done && !r.pend.length && !r.closed) {
      r.closed = true;
      if (r.id) fetch(`/api/rec/end?id=${r.id}${r.drop ? '&drop=1' : ''}`, { method: 'POST' }).then(x => x.json()).then(j => {
        if (!j.file || !r.seg) return;
        r.seg.file = j.file; // trimmed pieces made since then carry it too
        for (const sd of ['A', 'B']) for (const s of r.cass.sides[sd]) if (s.buf === r.seg.buf) s.file = j.file;
        this.lastFile = j.file; this.keep();
      }).catch(() => {});
    } else if (r.pend.length) this.pump(r);
  },
  endRec() {
    if (this.mode !== 'rec') return;
    this.mode = 'recpause';
    const a = this.recStart, d = Math.min(A.now() - this.recT0, this.LEN - a);
    this.pos = a + d;
    if (this.take && this.tap) { Object.assign(this.take, { a, d, dolby: this.recDolby }); this.tap.port.postMessage('stop'); }
  },
  async store(r) {
    let { a, d, dolby } = r;
    const n = r.chunks.reduce((s, x) => s + x.length, 0) >> 1;
    if (this.take === r) this.take = null;
    if (!n || d < .2) { r.drop = true; return; }
    const b = A.ctx.createBuffer(2, n, A.ctx.sampleRate), L = b.getChannelData(0), Rr = b.getChannelData(1); let o = 0;
    for (const x of r.chunks) { for (let i = 0; i < x.length; i += 2) { L[o] = x[i]; Rr[o++] = x[i + 1]; } }
    r.chunks = null;
    // pauses inside the recording become music-search marks
    const marks = [], ch = b.getChannelData(0), win = Math.floor(b.sampleRate * .05); let quiet = 0;
    for (let i = 0; i + win < ch.length; i += win) {
      let s = 0; for (let j = i; j < i + win; j += 4) s += ch[j] * ch[j];
      if (Math.sqrt(s / (win / 4)) < .004) quiet += .05; else { if (quiet > 1.5 && i / b.sampleRate > 1) marks.push(i / b.sampleRate); quiet = 0; }
    }
    d = Math.min(d, b.duration);
    r.seg = { start: a, dur: d, off: Math.max(0, b.duration - d), buf: b, dolby, marks, titles: r.titles };
    this.place(r.cass, r.side, r.seg);
    if (r.cass === this.cass) this.keep();
  },
  recMuteFn() {
    if (this.mode !== 'rec' || !A.ctx) return;
    A.ramp(this.recMute.gain, 0, .01); this.muting = true; this.ui();
    clearTimeout(this.muteT);
    this.muteT = setTimeout(() => { A.ramp(this.recMute.gain, 1, .01); this.muting = false; if (this.mode === 'rec') { this.endRec(); this.mode = 'recpause'; this.levels(); } this.ui(); }, 4000);
  },
  toggleDoor() {
    if (!this.power) return;
    if (!this.door) this.stop();
    this.door = !this.door; this.anim(); this.ui();
  },
  anim() {
    // the door tips forward about its bottom edge, seen from a normal viewing distance: it gets lower (foreshortened)
    // and only a little wider at the top; a close perspective (700px) made it taller and much wider than when shut
    $('#dkDoor').style.transform = this.door ? 'perspective(2400px) rotateX(-28deg)' : '';
    $('#dkCass').style.display = this.cass ? 'block' : 'none';
    if (this.cass) { Cass.last = null; this.drawCass(0, 0); } // the new cassette (or side) shows at once
  },
  wellMenu() {
    if (!this.power) return;
    if (!this.door) { this.toggleDoor(); return; }
    const put = (c, r) => { this.cass = c; this.resetAt = 0; if (r) this.media = r; this.keep(); this.anim(); this.ui(); };
    menu($('#dkWell'), _t('Cassette well'), [
      ...Recent.rows('deck', e => this.again(e, put)),
      this.cass && { label: _t('Label the cassette…'), sub: Cass.title(this.cass) || _t('not labelled yet · becomes the name of the recording'), action: () => this.labelTape() },
      this.cass && { label: _t('Turn the cassette over'), sub: _t('now side {s}', { s: this.cass.side === 'A' ? 'B' : 'A' }), action: () => { this.cass.side = this.cass.side === 'A' ? 'B' : 'A'; put(this.cass); } },
      { label: _t('Blank cassette Metal C60'), action: () => put(this.blank('Metal'), { kind: 'blank', type: 'Metal' }) },
      { label: _t('Blank cassette Chrome C60'), action: () => put(this.blank('CrO2'), { kind: 'blank', type: 'CrO2' }) },
      { label: _t('Blank cassette Normal C60'), action: () => put(this.blank('Normal'), { kind: 'blank', type: 'Normal' }) },
      { label: _t('Spotify as a cassette…'), sub: _t('Album, playlist or track · all on side A'), action: () => SP.menu($('#dkWell'), _t('Spotify cassette'), p => this.spPut(p, put)) },
      { label: _t('Insert a saved recording…'), sub: _t('MP3 from the recordings folder in Music'), action: () => this.recMenu(put) },
      this.cass && { label: _t('Take out the cassette'), action: () => put(null, { kind: 'none' }) },
      { label: _t('Close the door'), action: () => this.toggleDoor() }
    ]);
  },
  // write on the label: shown in handwriting, and the name of what is recorded on this cassette
  labelTape() {
    const c = this.cass; if (!c) return;
    ask($('#dkWell'), _t('Label the cassette'), Cass.title(c), 40, v => { c.label = v; Cass.last = null; this.keep(); this.anim(); }, true);
  },
  // a Spotify tape or a saved recording goes into the well, and onto the list "Zuletzt gewählt" (blank tapes do not)
  spPut(p, put) { put(this.spTape(p), { kind: 'sp', p: { name: p.name, tracks: p.tracks.map(({ title, dur, uri }) => ({ title, dur, uri })) } }); Recent.add('deck', Recent.sp(p)); },
  async recPut(name, put) {
    let buf; try { buf = await this.recLoad(name); } catch (e) { return false; }
    const c = this.blank('CrO2'); c.name = name.replace(/\.mp3$/i, '').slice(0, 28).toUpperCase(); c.label = name.replace(/\.mp3$/i, '').replace(/ - (Seite|Side) [AB]( \(\d+\))?$/, '');
    this.place(c, 'A', { start: 2, dur: Math.min(buf.duration, 1800 - 2), off: 0, buf, file: name, dolby: this.cfg.dolby, marks: [], title: name.replace(/\.mp3$/i, '') });
    put(c, { kind: 'blank', type: 'CrO2' });
    Recent.add('deck', { id: 'rec:' + name, label: name.replace(/\.mp3$/i, ''), sub: _t('Saved recording'), rec: name });
    return true;
  },
  async again(e, put) { // an earlier choice: the same recording, or the Spotify source fresh
    if (e.rec) { if (!await this.recPut(e.rec, put)) { Recent.drop('deck', e.id); popup($('#dkWell'), _t('Recording no longer there'), () => {}); } return; }
    if (!await SP.ready($('#dkWell'))) return;
    try { const p = await SP.byRef(e.ref); if (p.tracks.length) this.spPut(p, put); } catch (err) { popup($('#dkWell'), 'Spotify: ' + err.message, () => {}); }
  },
  async recMenu(put) {
    let j; try { j = await (await fetch('/api/recs')).json(); } catch (e) { j = null; }
    const fs = (j && j.files) || [];
    menu($('#dkWell'), fs.length ? _t('Saved recordings') : _t('No recordings saved yet'), fs.slice(0, 40).map(f => ({
      label: f.name.replace(/\.mp3$/i, ''), sub: (f.size / 1048576).toFixed(1) + ' MB · ' + new Date(f.mtime * 1000).toLocaleString(I18n.lang === 'de' ? 'de-DE' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' }),
      action: () => this.recPut(f.name, put)
    })).concat(j && j.dir ? [{ label: _t('Folder: ') + j.dir.replace(/^\/Users\/[^/]+/, '~'), sub: j.mp3 ? 'MP3 320 kbit/s' : _t('ffmpeg missing: brew install ffmpeg'), action: () => {} }] : []));
  },
  // CD-deck synchro hooks
  syncReady() { return this.can(); },
  syncArm() { this.stop(); this.rec(); },
  syncGo() { if (this.mode === 'recpause') this.startRec(); },
  syncEnd() { if (this.mode === 'rec' || this.mode === 'recpause') this.stop(); },
  counter() {
    const v = 47.6, c = (27 ** 2 - 11 ** 2) / this.LEN, n = p => .85 * v / (Math.PI * c) * (Math.sqrt(121 + c * p) - 11);
    return n(this.pos) - n(this.resetAt);
  },
  tick(dt) {
    if (!this.power || !this.cass) return;
    const m = this.mode;
    let sp = 0;
    if (m === 'play') { this.pos = this.player.position; sp = 1; if (this.pos >= this.LEN - .05) { this.stop(); this.pos = this.LEN; } this.dolbyMatch(); }
    else if (m === 'rec') { this.pos = this.recStart + (A.now() - this.recT0); sp = 1; if (this.pos >= this.LEN) { this.stop(); if (CD.sync) CD.stop(); } }
    else if (m === 'ff' || m === 'rew') {
      const dir = m === 'ff' ? 1 : -1, x = this.windX || 30 * this.LEN / 1800; sp = dir * x; // 30 times play speed; faster when LIST must arrive in time
      const before = this.counter();
      this.pos = this.pos + dir * x * dt;
      if (this.ms && ((dir > 0 && this.pos >= this.msTarget) || (dir < 0 && this.pos <= this.msTarget))) { this.pos = this.msTarget; this.ms = 0; this.mode = 'stop'; this.play(); this.levels(); }
      else if (dir < 0 && this.cfg.memory && before > 0 && this.counter() <= 0) { this.pos = this.resetAt; this.stop(); }
      else if (this.pos <= 0 || this.pos >= this.LEN) { this.hardStop = true; this.stop(); } // tape end: the reels are yanked to a halt
    }
    this.drawCass(sp, dt);
  },
  drawCass(sp, dt) {
    if (!this.cass) return;
    // tape packs: the take-up one grows with the tape position, the other keeps the rest (same tape area);
    // both hubs turn counter-clockwise in play (tape leaves the left pack and winds onto the right one)
    const h = Cass.HUB, P = Cass.PACK, c = (P * P - h * h) / this.LEN, rT = Math.sqrt(h * h + c * clamp(this.pos, 0, this.LEN)), rS = Math.sqrt(Math.max(h * h, P * P + h * h - rT * rT));
    if (!isFinite(this.angL)) this.angL = 0; if (!isFinite(this.angR)) this.angR = 0;
    const v = 47.6 * sp * dt, rL = this.cass.side === 'A' ? rS : rT, rR = this.cass.side === 'A' ? rT : rS;
    const wL = -v / rL, wR = -v / rR; this.angL += wL; this.angR += wR;
    if (Math.abs(sp) > 1) this.windSound(47.6 * Math.abs(sp) / Math.min(rL, rR) / 6.2832);
    Cass.draw(this.cass, [rL, rR], [this.angL % 6.2832, this.angR % 6.2832], [wL, wR]);
  },
  // the display's text line: during recording what comes in, else the title at the tape position
  ytText() { return !this.power || this.mode === 'rec' || this.mode === 'recpause' ? '' : this.now(); }, // YT SEARCH: the title under the head
  now() {
    if (!this.cass || this.door) return '';
    if (this.mode === 'rec' || this.mode === 'recpause') return Amp.recNow();
    const p = this.pos, s = this.segs.find(x => p >= x.start - .5 && p < x.start + x.dur);
    if (!s) return '';
    if (s.titles && s.titles.length) { let t = s.titles[0].text; for (const x of s.titles) if (x.at <= p + .5) t = x.text; return t; }
    return s.title || (s.file ? s.file.replace(/\.mp3$/i, '') : '');
  },
  ui() {
    const c = this.cfg, p = this.power, m = this.mode;
    if (m === 'rec' && this.take) { const t = Amp.recNow(); if (t !== this.take.lastT) { this.take.lastT = t; if (t) this.take.titles.push({ at: Math.round(this.pos * 10) / 10, text: t }); } }
    if (p) nowLine('#dkNow', this.now());
    $('#deck').classList.toggle('off', !p);
    led('#dkPowerLed', p);
    $('#dkTimerK').style.left = [2, 26, 50][c.timer] + 'px';
    $('#dkPhones').classList.toggle('in', c.phones);
    if (!p) return;
    let txt;
    if (!this.cass) txt = this.door ? 'OPEN' : 'NO CASS';
    else if (c.counterMode === 0) { const n = Math.round(this.counter()); txt = (n < 0 ? '-' + String(-n).padStart(3, '0') : String(n).padStart(4, '0')); }
    else { const t = this.pos - this.resetAt; txt = (t < 0 ? '-' : ' ') + fmtTime(Math.abs(t)).padStart(5, '0'); }
    $('#dkCounter').textContent = txt;
    $('#dkViMode').textContent = c.counterMode === 0 ? 'COUNTER' : 'TAPE TIME';
    led('#dkViMode', true);
    led('#dkViTape', !!this.cass); $('#dkViTape').textContent = this.cass ? ({ Metal: 'METAL', CrO2: 'CrO₂', Normal: 'NORMAL' })[this.cass.type] : '';
    led('#dkViPeak', true); led('#dkViHx', true); led('#dkViFine', !!c.range);
    const sc = $('#dkScale'); if (sc) sc.innerHTML = c.range ? '-20 &nbsp; -10 &nbsp; -7 &nbsp; &nbsp;-5 &nbsp; -4 &nbsp; -3 &nbsp; -2 &nbsp;-1 &nbsp; 0 &nbsp; +1 &nbsp;+2 &nbsp;+4 dB' : '-∞ &nbsp;-30 &nbsp; -20 &nbsp; &nbsp;-10 &nbsp; -6 &nbsp; -4 &nbsp; -2 &nbsp; 0 &nbsp; +2 &nbsp;+4 &nbsp;+6 +8 dB';
    led('#dkViDolby', c.dolby !== 'off'); led('#dkViB', c.dolby === 'B'); led('#dkViC', c.dolby === 'C');
    led('#dkViMpx', c.mpx);
    const blink = Math.floor(performance.now() / 350) % 2;
    led('#dkViRec', m === 'rec' || (m === 'recpause' && blink) || (this.muting && blink));
    led('#dkViPlay', m === 'play' || m === 'rec'); led('#dkViPause', m === 'pause' || m === 'recpause');
    led('#dkViMs', !!this.ms); led('#dkViMem', c.memory);
    $('#dkViMon').textContent = c.mon === 'tape' ? 'TAPE' : 'SOURCE'; led('#dkViMon', true);
    led('#dkViSync', CD.sync);
  },
  meters(dt) {
    const cv = this.mc || (this.mc = $('#dkMeter').getContext('2d'));
    cv.clearRect(0, 0, 300, 34);
    if (!this.power || !A.ctx) return;
    const recMode = this.mode === 'rec' || this.mode === 'recpause' || (this.mode === 'stop' && this.cfg.mon === 'source');
    const an = recMode ? this.mRec : this.mOut;
    if (!this.pk) this.pk = [[-60, 0], [-60, 0]];
    const scale = this.cfg.range ? [-20, -10, -7, -5, -4, -3, -2, -1, 0, 1, 2, 4] : [-99, -30, -20, -10, -6, -4, -2, 0, 2, 4, 6, 8]; // METER RANGE: fine around 0 dB
    for (let ch = 0; ch < 2; ch++) {
      const db = peakDb(an[ch], this.mbuf) + 12; // 0 VU = -12 dBFS
      const pk = this.pk[ch];
      if (db > pk[0]) { pk[0] = db; pk[1] = 0; } else { pk[1] += dt; if (pk[1] > 1.5) pk[0] -= dt * 20; }
      const segs = 24;
      for (let i = 0; i < segs; i++) {
        const k = i / (segs - 1) * (scale.length - 1), lo = Math.floor(k), th = scale[lo] + (scale[Math.min(lo + 1, scale.length - 1)] - scale[lo]) * (k - lo);
        const lit = db >= th, peak = Math.abs(pk[0] - th) < 1.2 && pk[0] > -30;
        cv.fillStyle = lit || peak ? (th > 0 ? '#d6fff6' : '#52f0d4') : 'rgba(80,240,210,.08)';
        cv.fillRect(i * 12.4, ch * 18 + 2, 9.5, 11);
      }
    }
  },
  init() {
    Cass.init($('#dkCassCv'));
    const c = this.cfg;
    on('#dkPower', () => {
      this.power = !this.power; A.click(null, .1);
      if (!this.power) { this.stop(); this.door = false; }
      else if (this.cass && c.timer === 2) setTimeout(() => this.play(), 600); // timer play
      else if (this.cass && c.timer === 0) setTimeout(() => { this.rec(); this.startRec(); }, 600); // timer rec
      this.anim(); this.levels(); this.ui();
    });
    on('#dkTimer', () => { c.timer = (c.timer + 1) % 3; this.save(); this.ui(); });
    on('#dkEject', () => this.toggleDoor());
    on('#dkWell', () => this.wellMenu());
    on('#dkPlay', () => this.play());
    on('#dkStop', () => { this.stop(); if (CD.sync) { CD.sync = false; CD.ui(); } });
    on('#dkPause', () => this.pause());
    on('#dkRec', () => this.rec());
    on('#dkMute', () => this.recMuteFn());
    on('#dkFf', () => this.windKey(1));
    on('#dkRew', () => this.windKey(-1));
    on('#dkReset', () => { this.resetAt = this.pos; this.ui(); });
    on('#dkMode', () => { c.counterMode ^= 1; this.save(); this.ui(); });
    on('#dkReturn', () => { c.memory = !c.memory; this.save(); this.ui(); });
    const dolby = v => { c.dolby = v; if (v !== 'off') c.dolbyType = v; this.save(); this.levels(); this.dolbyMatch(); this.ui(); };
    on('#dkDolby', () => dolby(c.dolby === 'off' ? c.dolbyType || 'B' : 'off')); // ON/OFF
    on('#dkDolbyBC', () => { const t = (c.dolby === 'off' ? c.dolbyType : c.dolby) === 'B' ? 'C' : 'B'; if (c.dolby === 'off') { c.dolbyType = t; this.save(); this.ui(); } else dolby(t); }); // B/C
    on('#dkRange', () => { c.range ^= 1; this.save(); this.ui(); });
    on('#dkMpx', () => { c.mpx = !c.mpx; this.save(); this.apply(); this.ui(); });
    on('#dkList', () => this.showList());
    on('#dkMon', () => { c.mon = c.mon === 'tape' ? 'source' : 'tape'; this.save(); this.levels(); this.ui(); });
    on('#dkPhones', () => { c.phones = !c.phones; this.save(); this.levels(); this.ui(); });
    this.kn = {};
    this.kn.recLevel = Knob($('#dkRecLevel'), { value: c.recLevel, a0: -140, a1: 140, onChange: v => { c.recLevel = v; this.save(); this.apply(); } });
    ringLabels($('#dkRecLevel'), ['0', '', '1', '', '2', '', '3', '', '4', '', '5', '', '6', '', '7', '', '8', '', '9', '', '10'], -140, 140, 11, null, { size: 6, ticks: true }); // 0–10 with half-step ticks as printed
    this.kn.recBal = Knob($('#dkRecBal'), { min: -1, max: 1, value: c.recBal, def: 0, detent: 0, onChange: v => { c.recBal = v; this.save(); this.apply(); } });
    ringLabels($('#dkRecBal'), ['L', '', '', '', '', '', 'R'], -120, 120, 8, null, { ticks: true });
    this.kn.bias = Knob($('#dkBias'), { min: -1, max: 1, value: c.bias, def: 0, detent: 0, onChange: v => { c.bias = v; this.save(); this.apply(); } });
    this.kn.recCal = Knob($('#dkCal'), { min: -1, max: 1, value: c.recCal || 0, def: 0, detent: 0, onChange: v => { c.recCal = v; this.save(); this.apply(); } });
    ['#dkBias', '#dkCal'].forEach(k => ringLabels($(k), ['−', '', '', '', '', '', '+'], -135, 135, 6, null, { ticks: true, size: 7 }));
    this.kn.phLevel = Knob($('#dkPhLevel'), { value: c.phLevel, onChange: v => { c.phLevel = v; this.save(); this.levels(); } });
    this.cass = null; this.restore();
    Media.hooks.push(() => this.keep());
    this.anim(); this.ui();
  }
};
A.devices.push(Deck);
