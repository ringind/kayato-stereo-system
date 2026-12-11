'use strict';
/* KAYATO A-676 integrated amplifier: selectors, tone, loudness, direct, ADPT loop, phono MM/MC, speaker relay */
const Amp = {
  INPUTS: ['tape1', 'cd', 'phono', 'tape2', 'line', 'tuner', 'aux'], // SPOTIFY (TAPE 2), PRACTICE (LINE) and TUNER side by side; AUX : the hi-fi stack through a sound card input
  OLD_INPUTS: ['tape2', 'tape1', 'cd', 'phono', 'tuner', 'line'], // the order before (stored settings and profiles carry the position)
  migrateIn(a) { if (a && !a.inV) { const i = this.INPUTS.indexOf(this.OLD_INPUTS[a.input]); if (i >= 0) a.input = i; a.inV = 2; } return a; },
  // VOLUME CONTROL as printed on the A-676: attenuation in dB, evenly spread from ∞ (left) to 0 (right)
  VOL_DB: [Infinity, 80, 70, 62, 56, 52, 48, 44, 40, 36, 32, 28, 24, 21, 18, 16, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
  volGain(v) { // knob 0..1 → gain; at 0 dB +2.3 dB of headroom as before
    const T = this.VOL_DB, x = Math.max(0, Math.min(1, v)) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x)), f = x - i;
    const g = db => db === Infinity ? 0 : 10 ** ((2.3 - db) / 20);
    return g(T[i]) + (g(T[i + 1]) - g(T[i])) * f;
  },
  RECS: ['spotify', 'practice', 'source', 'off', 'cd', 'tuner'], // the printed TAPE 2▸1 / TAPE 1▸2: TAPE 2 carries the N-737 now, LINE the PDL-50
  st: store.get('amp', { power: false, input: 2, rec: 2, /* input: position in OLD_INPUTS until migrateIn */  vol: .4, spk: 1, bass: 0, treble: 0, bal: 0, loud: false, adpt: false, direct: false, phono: 2, phones: false, compact: false }),
  relay: false,
  save() { store.set('amp', this.st); },
  attach(ctx) {
    const N = () => ctx.createGain();
    this.sock = {}; this.sel = {}; this.recG = {}; this.inj = {};
    this.pre = N(); this.recBus = N();
    // phono preamp
    this.phonoIn = N(); this.phonoGain = N(); this.subsonic = ctx.createBiquadFilter(); this.subsonic.type = 'highpass'; this.subsonic.Q.value = .7;
    this.shaper = ctx.createWaveShaper(); const c = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); } this.shaper.curve = c; this.shaper.oversample = '2x';
    this.phonoIn.connect(this.phonoGain); this.phonoGain.connect(this.subsonic); this.subsonic.connect(this.shaper);
    for (const k of this.INPUTS) {
      const s = this.sock[k] = k === 'phono' ? this.shaper : N();
      const g = this.sel[k] = N(); g.gain.value = 0; s.connect(g); g.connect(this.pre);
      const r = this.recG[k] = N(); r.gain.value = 0; s.connect(r); r.connect(this.recBus);
      const j = this.inj[k] = N(); j.connect(g); j.connect(r); // Mac sound fed in behind a source's socket (a device that plays Spotify)
    }
    // ADPT / tape-3 loop (equalizer)
    this.dry = N(); this.send = N(); this.ret = N(); this.toneIn = N();
    // level matching: every source comes out about equally loud (learned per input, slowly), recordings are not touched
    this.lvl = N(); this.pre.connect(this.lvl);
    this.lvlHp = ctx.createBiquadFilter(); this.lvlHp.type = 'highpass'; this.lvlHp.frequency.value = 100; // roughly how loud it sounds
    this.lvlAn = ctx.createAnalyser(); this.lvlAn.fftSize = 4096; this.pre.connect(this.lvlHp); this.lvlHp.connect(this.lvlAn);
    this.lvlBuf = new Float32Array(4096); this.lvlMem = store.get('ampLevel', {});
    setInterval(() => this.matchLevel(), 100);
    this.lvl.connect(this.dry); this.dry.connect(this.toneIn);
    this.lvl.connect(this.send); this.ret.connect(this.toneIn);
    // tone
    const bq = (type, f) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; return b; };
    this.bass = bq('lowshelf', 120); this.treble = bq('highshelf', 9000); this.lLow = bq('lowshelf', 110); this.lHigh = bq('highshelf', 8000); // loudness: where small speakers still show it
    this.toneG = N(); this.directG = N(); this.balIn = N();
    this.toneIn.connect(this.bass); this.bass.connect(this.treble); this.treble.connect(this.lLow); this.lLow.connect(this.lHigh); this.lHigh.connect(this.toneG); this.toneG.connect(this.balIn);
    this.lvl.connect(this.directG); this.directG.connect(this.balIn); // DIRECT: straight from the selector, past the ADPT loop (GR-777) too
    const sp = ctx.createChannelSplitter(2), mg = ctx.createChannelMerger(2);
    this.gL = N(); this.gR = N();
    this.balIn.connect(sp); sp.connect(this.gL, 0); sp.connect(this.gR, 1); this.gL.connect(mg, 0, 0); this.gR.connect(mg, 0, 1);
    this.volG = N(); this.spkG = N(); this.spkG.gain.value = 0;
    this.swG = N(); // a short fade while SPEAKERS switches the Mac's output
    mg.connect(this.volG); this.volG.connect(this.spkG); this.spkG.connect(this.swG); this.swG.connect(A.out);
    Dual.attach(ctx, this.spkG);
  },
  wire() {
    if (typeof Aux !== 'undefined' && Aux.g) Aux.plug(this.sock.aux);
    Deck.out.connect(this.sock.tape1); CD.out.connect(this.sock.cd); TT.out.connect(this.phonoIn); Tuner.out.connect(this.sock.tuner);
    this.send.connect(EQ.in); EQ.out.connect(this.ret);
    this.recBus.connect(Deck.in);
    this.apply(true);
  },
  // level matching: measures what comes from the selected input and evens it out to TARGET (dB, mean power above 100 Hz).
  // Each input keeps its learned loudness (also across restarts), so switching sources lands at the same volume at once.
  LVL_TARGET: -18,
  matchLevel() {
    const s = this.st; if (!A.ctx || !s.power) return;
    const key = this.INPUTS[s.input], b = this.lvlBuf; this.lvlAn.getFloatTimeDomainData(b);
    let e = 0, pk = 0; for (const x of b) { e += x * x; const a = Math.abs(x); if (a > pk) pk = a; }
    const db = 10 * Math.log10(e / b.length + 1e-12), m = this.lvlMem[key] || (this.lvlMem[key] = { db: this.LVL_TARGET, n: 0, pk: .5 });
    if (db > -50) { // music, not a pause: learn, quickly at first, then over about 20 s
      const a = m.n < 40 ? .08 : .005; m.db += (db - m.db) * a; m.n++; m.pk = Math.max(pk, m.pk * .999);
      if (m.n % 100 === 0) store.set('ampLevel', this.lvlMem);
    }
    let trim = Math.max(-12, Math.min(9, this.LVL_TARGET - m.db));
    trim = Math.min(trim, -20 * Math.log10(Math.max(m.pk, .05))); // never push the peaks past full scale
    const g = 10 ** (trim / 20), switched = key !== this.lvlKey; this.lvlKey = key; this.lvlTrim = trim;
    A.ramp(this.lvl.gain, g, switched ? .02 : .8);
  },
  // does the REC OUT selector send this input to the deck?
  records(k) {
    const s = this.st, cur = this.INPUTS[s.input], rec = this.RECS[s.rec];
    if (!s.power) return false;
    if (rec === 'source') return k === cur && k !== 'tape1'; // a deck never records itself
    if (rec === 'cd' || rec === 'tuner') return k === rec;
    return (rec === 'spotify' && k === 'tape2') || (rec === 'practice' && k === 'line');
  },
  // title – artist of what REC OUT sends to the deck now (kept with the recording for the deck's display)
  recNow() {
    const k = this.INPUTS.find(x => this.records(x));
    try {
      if (k === 'cd') return CD.power ? CD.now() : '';
      if (k === 'tuner') return Tuner.st.power ? $('#tuNow')._t || '' : '';
      if (k === 'line') return LT.st.power && LT.playing ? npText(LT.track()) : '';
      if (k === 'tape2') return typeof NP !== 'undefined' && NP.st.power && NP.playing ? npText(NP.track()) : '';
      if (k === 'phono') { const sd = TT.side, p = TT.player && TT.player.playing ? TT.player.position : -1, s = sd && sd.segs.find(x => p >= x.start && p < x.start + x.dur); return s ? npText(s) : ''; }
    } catch (e) {}
    return '';
  },
  apply(instant) {
    if (!A.ctx) return;
    const s = this.st, R = (p, v) => instant ? p.value = v : A.ramp(p, v);
    const cur = this.INPUTS[s.input];
    for (const k of this.INPUTS) {
      R(this.sel[k].gain, s.power && k === cur ? 1 : 0);
      R(this.recG[k].gain, this.records(k) ? 1 : 0);
    }
    R(this.phonoGain.gain, s.phono <= 1 ? 7 : 1); // MC head amp on an MM cartridge overloads
    this.subsonic.frequency.value = (s.phono === 0 || s.phono === 3) ? 22 : 5;
    R(this.dry.gain, s.adpt ? 0 : 1); R(this.send.gain, s.adpt ? 1 : 0); R(this.ret.gain, s.adpt ? 1 : 0);
    this.bass.gain.value = s.bass * 10; this.treble.gain.value = s.treble * 10;
    const lf = s.loud ? .4 + .6 * Math.sqrt(1 - s.vol) : 0; // stronger the quieter; never gone, since the Mac's own volume sets the real level too
    this.lLow.gain.value = lf * 16; this.lHigh.gain.value = lf * 9;
    R(this.toneG.gain, s.direct ? 0 : 1); R(this.directG.gain, s.direct ? 1 : 0);
    const bal = s.direct ? 0 : s.bal;
    R(this.gL.gain, bal > 0 ? 1 - bal : 1); R(this.gR.gain, bal < 0 ? 1 + bal : 1);
    R(this.volG.gain, this.volGain(s.vol));
    const audible = this.relay && s.power && (s.spk > 0 || s.phones);
    R(this.spkG.gain, audible ? 1 : 0);
    MacOut.follow(this.relay && s.power ? s.spk : 0); // overlay: SPEAKERS A / B / A+B picks the Mac's sound output
  },
  ui() {
    const s = this.st;
    led('#ampPowerLed', s.power); $('#ampPowerLed').classList.toggle('blink', s.power && !this.relay);
    led('#ampLoudLed', s.power && s.loud); led('#ampAdptLed', s.power && s.adpt); led('#ampDirectLed', s.power && s.direct);
    $('#ampPhones').classList.toggle('in', s.phones);
    this.cui();
  },
  // ---- compact view : the same controls in one low row, keys and sliders for the mouse
  dbText(v) {
    const T = this.VOL_DB, x = clamp(v, 0, 1) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x)), f = x - i;
    if (T[i] === Infinity && f < .5) return '−∞ dB';
    const a = T[i] === Infinity ? 90 : T[i], db = a + (T[i + 1] - a) * f;
    return db < .05 ? '0 dB' : '−' + (db < 10 ? db.toFixed(1).replace('.', ',') : Math.round(db)) + ' dB';
  },
  view(relayout = true) { // show the chosen view; the window keeps its scale and follows the new height
    $('#amp').classList.toggle('compact', !!this.st.compact);
    if (relayout && window.relayout) window.relayout();
  },
  cui() {
    const s = this.st; if (!this.cEls) return;
    led('#ampCPowerLed', s.power); $('#ampCPowerLed').classList.toggle('blink', s.power && !this.relay);
    this.cEls.inp.forEach((b, i) => b.classList.toggle('down', s.input === i));
    this.cEls.rec.forEach((b, i) => b.classList.toggle('down', s.rec === i));
    const kv = { loud: s.loud, adpt: s.adpt, direct: s.direct, sp1: s.spk === 1, sp2: s.spk === 2, sp3: s.spk === 3 };
    for (const [k, b] of Object.entries(this.cEls.keys)) b.classList.toggle('down', !!kv[k]);
    const set = (id, v) => { const e = $(id); if (document.activeElement !== e || !e.matches(':active')) e.value = v; };
    set('#ampCVol', s.vol); set('#ampCBass', s.bass); set('#ampCTreble', s.treble); set('#ampCBal', s.bal);
    const sg = v => v > 0 ? '+' + (v * 10).toFixed(0) : v < 0 ? '−' + (-v * 10).toFixed(0) : '0';
    $('#ampCDb').textContent = this.dbText(s.vol);
    $('#ampCBassV').textContent = sg(s.bass) + ' dB'; $('#ampCTrebleV').textContent = sg(s.treble) + ' dB';
    $('#ampCBalV').textContent = Math.abs(s.bal) < .025 ? 'CENTER' : (s.bal < 0 ? 'L ' : 'R ') + Math.round(Math.abs(s.bal) * 100);
    for (const id of ['#ampCVol', '#ampCBass', '#ampCTreble', '#ampCBal']) { const e = $(id); e.style.setProperty('--p', ((e.value - e.min) / (e.max - e.min) * 100) + '%'); }
  },
  cinit(ch) {
    const s = this.st, mk = (box, labels, cls, fn, tips) => labels.map((l, i) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = l; if (tips) b.title = tips[i]; on(b, () => fn(i)); $(box).append(b); return b; });
    const knob = (k, v) => { ch(k)(v); if (this.k[k]) this.k[k].set(v, false); };
    this.cEls = {
      inp: mk('#ampCIn', ['TAPE 1', 'CD', 'PHONO', 'SPOTIFY', 'PRACTICE', 'TUNER', 'AUX'], 'ci', i => { knob('input', i); A.click && A.click(null, .05); }),
      rec: mk('#ampCRec', ['SPOTIFY', 'PRACTICE', 'SOURCE', 'OFF', 'CD', 'TUNER'], 'cr', i => knob('rec', i), [_t('REC: Spotify (N-737) to the cassette deck'), _t('REC: Practice (PDL-50) to the cassette deck'), _t('REC: source'), _t('REC: off'), 'REC: CD', 'REC: Tuner']),
      keys: {}
    };
    const keys = [['loud', 'LOUDNESS', () => ch('loud')(!s.loud)], ['adpt', 'ADPT', () => ch('adpt')(!s.adpt)], ['direct', 'DIRECT', () => ch('direct')(!s.direct)],
      // SPEAKERS like the selector: one of A, B, A+B (each with its own output under ⚙); the lit key again = OFF
      ...[[1, 'SP A'], [2, 'SP B'], [3, 'A+B']].map(([p, l]) => ['sp' + p, l, () => { knob('spk', s.spk === p ? 0 : p); A.click(null, .2); }])];
    for (const [k, l, fn] of keys) { const b = document.createElement('button'); b.className = 'btn ck'; b.textContent = l; on(b, fn); $('#ampCKeys').append(b); this.cEls.keys[k] = b; }
    const rng = (id, k, def) => {
      const e = $(id); e.classList.add('ctl'); e.value = s[k];
      e.addEventListener('input', () => { A.init(); let v = +e.value; if (def != null && Math.abs(v - def) < .04) v = def; knob(k, v); });
      if (def != null) e.addEventListener('dblclick', () => knob(k, def));
      e.addEventListener('wheel', ev => { ev.preventDefault(); const st = k === 'vol' ? (ev.shiftKey ? .002 : .01) : .05; knob(k, clamp(Math.round((s[k] + (ev.deltaY < 0 ? st : -st)) * 1000) / 1000, +e.min, +e.max)); }, { passive: false });
    };
    rng('#ampCVol', 'vol'); rng('#ampCBass', 'bass', 0); rng('#ampCTreble', 'treble', 0); rng('#ampCBal', 'bal', 0);
    on('#ampCPower', () => this.setPower(!s.power));
    const tog = () => { s.compact = !s.compact; this.save(); this.view(); if (window.onSetup) window.onSetup(); };
    on('#ampView', tog); on('#ampCView', tog);
    this.view(false);
  },
  setPower(v) {
    const s = this.st; s.power = v; this.relay = false; clearTimeout(this._rt);
    if (v) this._rt = setTimeout(() => { this.relay = true; A.click(null, .35); this.apply(); this.ui(); }, 3000);
    else A.click(null, .2);
    this.apply(); this.ui(); this.save();
  },
  init() {
    const s = this.st;
    const ch = k => v => { s[k] = v; this.apply(); this.ui(); this.save(); if ((k === 'input' || k === 'rec') && window.onSetup) window.onSetup(); }; // profiles show whether they still match
    on('#ampPower', () => this.setPower(!s.power));
    this.k = {
      rec: Knob($('#ampRec'), { steps: 6, value: s.rec, a0: -90, a1: 60, onChange: ch('rec') }), // 30° per position, as on the original
      input: Knob($('#ampIn'), { steps: 7, value: s.input, a0: -60, a1: 120, onChange: ch('input') }),
      vol: Knob($('#ampVol'), { min: 0, max: 1, value: s.vol, a0: -150, a1: 150, sens: 260, onChange: ch('vol') }),
      spk: Knob($('#ampSpk'), { steps: 4, value: s.spk, a0: -40, a1: 80, onChange: v => { ch('spk')(v); A.click(null, .2); } }),
      bass: Knob($('#ampBass'), { min: -1, max: 1, value: s.bass, def: 0, detent: 0, onChange: ch('bass') }),
      treble: Knob($('#ampTreble'), { min: -1, max: 1, value: s.treble, def: 0, detent: 0, onChange: ch('treble') }),
      bal: Knob($('#ampBal'), { min: -1, max: 1, value: s.bal, def: 0, detent: 0, onChange: ch('bal') }),
      phono: Knob($('#ampPhono'), { steps: 4, value: s.phono, a0: -40, a1: 65, onChange: ch('phono') })
    };
    ringLabels($('#ampRec'), ['SPOTIFY', 'PRACTICE', 'SOURCE', 'OFF', 'CD', 'TUNER'], -90, 60, 20, i => this.k.rec.set(i), { out: 11 });
    ringLabels($('#ampIn'), ['DAT/TAPE 1', 'CD', 'PHONO', 'SPOTIFY', 'PRACTICE', 'TUNER', 'AUX'] /* TAPE 2 carries the N-737, LINE the PDL-50, AUX the hi-fi stack */, -60, 120, 22, i => this.k.input.set(i), { out: 11 });
    ringLabels($('#ampVol'), this.VOL_DB.map(d => d === Infinity ? '∞' : String(d)), -150, 150, 14, null, { size: 7, cls: 'gold' });
    ringLabels($('#ampSpk'), ['OFF', 'A', 'B', 'A+B'], -40, 80, 14, i => this.k.spk.set(i)); // A straight up, as printed
    // fine scales as printed on the A-676: 21 ticks from − to + (L to R), the name of the middle above
    const scale = (a, m, b) => Array.from({ length: 21 }, (_, i) => i === 0 ? a : i === 10 ? m : i === 20 ? b : '');
    for (const id of ['#ampBass', '#ampTreble']) { ringLabels($(id), scale('', '0', ''), -140, 140, 13, null, { ticks: true }); ringLabels($(id), ['−', '+'], -140, 140, 13, null, { size: 9 }); } // − and + printed larger
    ringLabels($('#ampBal'), scale('L', 'CENTER', 'R'), -140, 140, 14, null, { ticks: true });
    ringLabels($('#ampPhono'), ['MC\nSUBSONIC', 'MC', 'MM', 'MM\nSUBSONIC'], -40, 65, 22, i => this.k.phono.set(i), { size: 5.5, out: 5 }); // two lines, as printed
    on('#ampLoud', () => ch('loud')(!s.loud));
    on('#ampAdpt', () => ch('adpt')(!s.adpt));
    on('#ampDirect', () => ch('direct')(!s.direct));
    on('#ampPhones', () => ch('phones')(!s.phones));
    this.cinit(ch);
    if (s.power) { s.power = false; } // always start switched off (power needs a user gesture for audio)
    this.ui();
  }
};
Amp.migrateIn(Amp.st); // settings stored with the old order of the INPUT SELECTOR
A.devices.push(Amp);

// SPEAKERS A / B / A+B → the Mac's sound output (overlay only), chosen under ⚙ Einstellungen per position.
// A+B may also be "A and B at once": the Mac switches to A's output and the stack plays on B's output as well.
// It switches when the speaker relay closes and whenever the selector moves while the amp is on; OFF ends a second
// output, and positions without a choice leave the Mac's output as it is.
const MacOut = {
  avail: !!(window.kayato && window.kayato.outSet),
  map: store.get('spkOut', { 1: null, 2: null, 3: null }), // {uid, name}, {kind: 'both'} (A+B only) or null
  last: 0, err: '',
  LABEL: { 1: 'A', 2: 'B', 3: 'A+B' },
  list() { return this.avail ? window.kayato.outList() : Promise.resolve({ err: _t('only in the Mac app') }); },
  follow(pos) {
    if (pos === this.last) return; this.last = pos;
    const d = pos && this.map[pos];
    if (!d || d.kind !== 'both') Dual.stop();
    return d ? this.set(pos) : Promise.resolve();
  },
  async set(pos) {
    const d = this.map[pos]; if (!d || !this.avail) return;
    this.err = '';
    const out = async (dev, label) => { // the Mac's output: faded out, switched, faded in again (no click, no jump)
      // set again even when it should be there already (it may have been changed in macOS); faded only for a real change
      const g = this.uid !== dev.uid && Amp.swG && Amp.swG.gain, wait = ms => new Promise(r => setTimeout(r, ms));
      if (g) A.ramp(g, 0, .03); // faded out long before the helper (about 0.5 s) has switched
      const r = await window.kayato.outSet(dev.uid);
      this.uid = r && r.err ? null : dev.uid;
      if (r && r.err) this.err = 'SPEAKERS ' + label + ': ' + dev.name + ' – ' + r.err;
      if (g) { // wait until the sound runs steadily on the new device (Chromium pauses it while it moves), at most 1.5 s
        let ok = 0, t = performance.now(), c = A.ctx.currentTime;
        for (let i = 0; i < 30 && ok < 4; i++) {
          await wait(50); const t1 = performance.now(), c1 = A.ctx.currentTime;
          ok = Math.abs((c1 - c) * 1000 - (t1 - t)) < 15 ? ok + 1 : 0; t = t1; c = c1;
        }
        if (typeof Mac !== 'undefined') Mac.resync(); A.ramp(g, 1, .12);
      }
    };
    if (d.kind === 'both') {
      const a = this.map[1], b = this.map[2];
      if (!a || !b) { this.err = _t('A+B together: first choose an output for A and one for B'); Dual.stop(); }
      else {
        await out(a, 'A');
        if (this.last !== pos) return; // the selector moved on meanwhile
        const e = a.uid === b.uid ? (Dual.stop(), '') : await Dual.start(b);
        if (e) this.err = _t('A+B together: ') + b.name + ' – ' + e;
      }
    } else await out(d, this.LABEL[pos]);
    if (this.err) console.warn(this.err);
  },
  setMap(m) { m = { 1: null, 2: null, 3: null, ...m }; if (JSON.stringify(m) === JSON.stringify(this.map)) return; this.map = m; store.set('spkOut', this.map); if (this.last) { const p = this.last; this.last = 0; this.follow(p); } }, // a profile's outputs
  choose(pos, d) {
    this.map = { ...this.map, [pos]: d }; store.set('spkOut', this.map);
    const now = this.last && this.map[this.last];
    if (this.last === pos || (now && now.kind === 'both' && pos < 3)) { if (!now || now.kind !== 'both') Dual.stop(); this.set(this.last); }
  }
};

// the second output of A+B: what reaches the speakers also plays on another device, found by its name
// (Chromium lists the outputs with the same names as macOS, plus the maker's IDs in brackets)
// makeSink(): one extra Mac output fed from a node of the graph (A+B, and the PHONES headphones below)
const makeSink = () => ({
  dest: null, el: null, dev: null,
  attach(ctx, from) { this.ctx = ctx; this.from = from; },
  async start(dev) { // the error text, or '' when it plays
    if (!this.from) return _t('Sound not ready yet');
    if (this.dev && this.dev.uid === dev.uid && this.el) return '';
    const outs = (await navigator.mediaDevices.enumerateDevices()).filter(x => x.kind === 'audiooutput' && x.deviceId !== 'default');
    const m = outs.find(x => x.label === dev.name || x.label.startsWith(dev.name + ' (')) || outs.find(x => x.label.startsWith(dev.name));
    if (!m) return _t('Device not found');
    if (!this.dest) { this.dest = this.ctx.createMediaStreamDestination(); this.from.connect(this.dest); }
    const el = this.el || (this.el = new Audio());
    el.srcObject = this.dest.stream;
    try { await el.setSinkId(m.deviceId); await el.play(); } catch (e) { this.stop(); return e.message || _t('Playback refused'); }
    this.dev = dev; return '';
  },
  stop() {
    this.dev = null;
    if (this.el) { this.el.pause(); this.el.srcObject = null; this.el = null; }
  }
});
const Dual = makeSink();

// PHONES of the PD-7700 and CT-737: with a headphone output chosen under ⚙ (overlay only), a plugged-in unit is heard
// there at its PHONES level, whatever the A-676 plays (pre-listening); without one, as before, in the normal output.
// Spotify plays once only and enters the A-676 directly: its sound does not reach PHONES.
const Phones = {
  dev: store.get('phonesOut', null), // {uid, name} or null
  sink: makeSink(), nodes: [], err: '',
  plug(node) { // a unit's PHONES level node
    if (!this.bus) { this.bus = A.ctx.createGain(); this.sink.attach(A.ctx, this.bus); }
    this.nodes.push(node); this.route(node);
  },
  route(node) { const to = this.dev ? this.bus : A.out; if (node._to === to) return; try { node.disconnect(); } catch (e) {} node.connect(to); node._to = to; }, // only on a change: no click
  inUse() { return !!(this.dev && ((CD.cfg.phones && CD.power) || (Deck.cfg.phones && Deck.power))); },
  async apply() { // after PHONES in/out, power or a new choice: the headphone output runs only while needed
    this.nodes.forEach(n => this.route(n));
    if (!this.inUse()) { if (this.sink.el) this.sink.stop(); this.err = ''; return; }
    if (this.sink.el && this.sink.dev && this.sink.dev.uid === this.dev.uid) return; // already playing there
    const e = await this.sink.start(this.dev);
    this.err = e ? 'PHONES: ' + this.dev.name + ' – ' + e : '';
    if (e) console.warn(this.err);
  },
  choose(d) { this.dev = d ? { uid: d.uid, name: d.name } : null; store.set('phonesOut', this.dev); this.sink.stop(); this.apply(); }
};
