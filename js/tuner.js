'use strict';
/* KAYATO F-550RDS: FM/AM synthesizer tuner with RDS, 36 presets (3 classes x 12), PTY search, auto seek */
const Tuner = {
  STATIONS: [
    { band: 'FM', f: 87.80, ps: 'SWR4 BW', ti: 'SWR4 Baden-Württemberg', pty: 'LIGHT M', a: .8, b: .6},
    { band: 'FM', f: 89.50, ps: 'SWR1 BW', ti: 'SWR1 Baden-Württemberg', pty: 'POP M', a: .9, b: .7},
    { band: 'FM', f: 91.30, ps: 'DLF', ti: 'Deutschlandfunk', pty: 'CULTURE', a: .7, b: .85},
    { band: 'FM', f: 93.10, ps: 'SWR2', ti: 'SWR2', pty: 'CLASSICS', a: .85, b: .6},
    { band: 'FM', f: 94.70, ps: 'SWR3', ti: 'SWR3', pty: 'POP M', a: .95, b: .8},
    { band: 'FM', f: 96.60, ps: 'DASDING', ti: 'DASDING', pty: 'POP M', a: .6, b: .75},
    { band: 'FM', f: 98.10, ps: 'BIGFM', ti: 'bigFM', pty: 'POP M', a: .75, b: .55},
    { band: 'FM', f: 100.40, ps: 'ANTENNE1', ti: 'Antenne 1', pty: 'POP M', a: .8, b: .7},
    { band: 'FM', f: 101.30, ps: 'JAZZ FM', ti: 'Jazz Radio Berlin', pty: 'JAZZ', a: .45, b: .7},
    { band: 'FM', f: 104.10, ps: 'ROCKANT', ti: 'ROCK ANTENNE', pty: 'ROCK M', a: .65, b: .5},
    { band: 'FM', f: 106.80, ps: 'RADIO 7', ti: 'Radio 7', pty: 'POP M', a: .7, b: .6},
    { band: 'FM', f: 107.70, ps: 'AMBIENT', ti: 'SomaFM Drone Zone', pty: 'EASY M', a: .3, b: .5}
  ],
  PTYS: ['NEWS', 'INFORM', 'SPORT', 'CULTURE', 'POP M', 'ROCK M', 'EASY M', 'LIGHT M', 'CLASSICS', 'JAZZ'],
  st: store.get('tuner', {
    power: false, band: 'FM', fm: 94.70, am: 549, mono: false, ant: 0, att: false, disp: 1, cls: 0, narrow: false,
    presets: [
      [['FM', 89.5], ['FM', 93.1], ['FM', 94.7], ['FM', 87.8], ['FM', 91.3], ['FM', 96.6], ['FM', 98.1], ['FM', 100.4], ['FM', 104.1], ['FM', 106.8], ['FM', 101.3], ['AM', 549]],
      Array(12).fill(null), Array(12).fill(null)],
    names: {}, preset: 3
  }),
  save() { store.set('tuner', this.st); },
  setProf(v) { const { band, fm, am, preset, ...rest } = v; Object.assign(this.st, rest, { fm, am }); this.tune(band === 'AM' ? am : fm, band); if (preset != null) this.st.preset = preset; this.levels(); this.ui(); this.save(); }, // a profile's settings and station
  ytText() { return this.st.power ? this.meta || (this.streamUrl && this.cur && this.cur.now) || '' : ''; }, // YT SEARCH: the title on air (from the stream)
  freq() { return this.st.band === 'FM' ? this.st.fm : this.st.am; },
  attach(ctx) {
    this.out = ctx.createGain();
    this.sig = ctx.createGain(); // station program
    this.amLp = ctx.createBiquadFilter(); this.amLp.type = 'lowpass'; this.amLp.frequency.value = 4200;
    this.stereoG = ctx.createGain(); this.monoG = ctx.createGain(); this.monoG.channelCount = 1; this.monoG.channelCountMode = 'explicit';
    this.sig.connect(this.amLp); this.amLp.connect(this.stereoG); this.amLp.connect(this.monoG);
    this.dist = ctx.createWaveShaper(); const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * 3) / Math.tanh(3); } this.dist.curve = c;
    this.cleanG = ctx.createGain(); this.distG = ctx.createGain(); this.distG.gain.value = 0;
    this.mix = ctx.createGain();
    this.stereoG.connect(this.mix); this.monoG.connect(this.mix);
    this.mix.connect(this.cleanG); this.mix.connect(this.dist); this.dist.connect(this.distG);
    this.mute = ctx.createGain();
    this.cleanG.connect(this.mute); this.distG.connect(this.mute);
    this.noiseF = ctx.createBiquadFilter(); this.noiseF.type = 'highpass'; this.noiseF.frequency.value = 900;
    this.noiseG = ctx.createGain(); this.noiseG.gain.value = 0;
    this.noiseSrc = A.loop(A.noise, this.noiseF); this.noiseF.connect(this.noiseG); this.noiseG.connect(this.mute);
    this.mute.connect(this.out);
    this.el = new Audio(); this.el.crossOrigin = 'anonymous'; this.el.preload = 'none';
    ctx.createMediaElementSource(this.el).connect(this.sig);
    this.el.addEventListener('error', () => { if (this.live && this.playing && this.el.src) { this.playing.tiFail = performance.now(); this.playing = undefined; this.retune(); } });
    // a station that stops sending (the connection dropped) does not come back by itself: after 6 s without progress, tune again
    this.wd = { t: -1, at: performance.now() };
    setInterval(() => {
      const e = this.el, on = this.st.power && e.getAttribute('src') && !e.paused;
      if (!on || e.currentTime !== this.wd.t) { this.wd = { t: e.currentTime, at: performance.now() }; return; }
      if (performance.now() - this.wd.at > 6000 && this.playing) { this.wd.at = performance.now(); this.playing = undefined; this.retune(); }
    }, 1000);
    this.epoch = ctx.currentTime - 37;
    this.retune();
  },
  station() { // nearest station within capture range + signal strength 0..1
    const s = this.st, f = this.freq();
    let best = null, sig = 0;
    for (const st of this.STATIONS) {
      if (st.band !== s.band) continue;
      const w = s.band === 'FM' ? .13 : 6;
      const d = Math.abs(st.f - f);
      if (d < w) {
        let v = (s.ant ? st.b : st.a) * (1 - (d / w) ** 1.6);
        if (s.att) v *= .55;
        if (v > sig) { sig = v; best = st; }
      }
    }
    return { st: best, sig };
  },
  async retune() {
    const s = this.st;
    this.rdsAt = performance.now() + 900;
    if (!A.ctx) return;
    const { st, sig } = this.station();
    this.cur = st; this.sigv = sig;
    const ctx = A.ctx;
    // program source
    if (st !== this.playing) {
      const tok = this.tok = (this.tok || 0) + 1; // a later tuning wins: an older one still waiting must not start a second source
      const quiet = () => { this.streamUrl = null; this.meta = ''; if (this.src) { try { this.src.stop(); } catch (e) {} this.src.disconnect(); this.src = null; } };
      quiet();
      this.el.pause(); this.el.removeAttribute('src'); this.el.load();
      this.playing = st;
      if (st && s.power && this.live && (st.ti || st.tiId) && !(st.tiFail && performance.now() - st.tiFail < 30000)) { // real station via TuneIn (local server)
        try {
          if (!st.tiId) { const r = await (await fetch('/api/search?q=' + encodeURIComponent(st.ti))).json(); if (!r.length) throw 0; st.tiId = r[0].id; st.now = r[0].sub; }
          const t = await (await fetch('/api/tune?id=' + st.tiId)).json();
          if (!t.url) throw 0;
          if (tok !== this.tok || !this.st.power) return;
          quiet(); this.el.src = '/api/stream?u=' + encodeURIComponent(t.url); this.streamUrl = t.url; this.metaT = 0;
          await this.el.play();
          this.levels(); return;
        } catch (e) { if (tok !== this.tok) return; st.tiFail = performance.now(); this.el.pause(); this.el.removeAttribute('src'); }
      }
    }
    this.levels();
  },
  levels() {
    if (!A.ctx) return;
    const s = this.st, sig = this.sigv || 0, st = this.cur;
    const am = s.band === 'AM';
    this.stereo = !am && !s.mono && sig > .42;
    const muted = !s.power || (!s.mono && sig < .2); // auto mode: inter-station muting
    A.ramp(this.mute.gain, muted ? 0 : 1, .03);
    A.ramp(this.sig.gain, st ? Math.min(1, sig * 1.6) : 0);
    this.amLp.frequency.value = am ? 4200 : s.narrow ? 12500 : 18000; // IF BAND SUPER NARROW: less treble, no neighbour
    A.ramp(this.stereoG.gain, this.stereo ? 1 : 0); A.ramp(this.monoG.gain, this.stereo ? 0 : 1);
    let n = (1 - sig) ** 2 * (am ? .05 : .16);
    if (!this.stereo && !am) n *= .35; // mono reception is quieter
    A.ramp(this.noiseG.gain, n);
    this.noiseF.frequency.value = am ? 300 : 900;
    const over = st && !s.att && sig > .9 ? .5 : 0; // very strong local station overloads the front end without RF ATT
    A.ramp(this.distG.gain, over); A.ramp(this.cleanG.gain, 1 - over * .6);
  },
  tune(f, band, quiet) {
    const s = this.st;
    if (band) s.band = band;
    if (s.band === 'FM') s.fm = Math.round(clamp(f, 87.5, 108) * 20) / 20; else s.am = Math.round((clamp(f, 531, 1602) - 531) / 9) * 9 + 531;
    s.preset = 0; if (!quiet) this.retune(); this.ui(); this.save();
  },
  step(dir, quiet) { const s = this.st; this.tune(s.band === 'FM' ? (s.fm + dir * .05 > 108 ? 87.5 : s.fm + dir * .05 < 87.5 ? 108 : s.fm + dir * .05) : s.am + dir * 9, null, quiet); },
  seek(dir, pty) { // auto search to next station with a usable signal
    clearInterval(this.seekT);
    const s = this.st; let n = 0;
    this.seeking = true; this.ui(); if (A.ctx) A.ramp(this.mute.gain, 0, .01);
    this.seekT = setInterval(() => {
      for (let k = 0; k < 3; k++) {
        this.step(dir, true); n++;
        const { st, sig } = this.station();
        if (st && sig > .5 && Math.abs(st.f - this.freq()) < .01 && (!pty || st.pty === pty)) { this.stopSeek(); return; }
        if (n > (s.band === 'FM' ? 420 : 125)) { this.stopSeek(); if (pty) this.flash('NO PTY'); return; }
      }
    }, 28);
  },
  stopSeek() { clearInterval(this.seekT); this.seeking = false; this.retune(); this.ui(); },
  // HOMEPAGE (addition, FR-34): the website TuneIn lists for the station on air, opened in the browser
  async homeUrl(st) {
    if (!st || !this.live || !(st.tiId || st.ti)) return '';
    if (st.home != null) return st.home;
    try {
      if (!st.tiId) { const r = await (await fetch('/api/search?q=' + encodeURIComponent(st.ti))).json(); if (!r.length) return ''; st.tiId = r[0].id; }
      return (st.home = (await (await fetch('/api/ti/home?id=' + st.tiId)).json()).url || '');
    } catch (e) { return ''; }
  },
  async home() {
    const st = this.st.power && this.sigv > .2 ? this.cur : null;
    const url = await this.homeUrl(st);
    if (!/^https?:\/\//i.test(url)) { this.flash('NO SITE'); return ''; }
    window.open(url, '_blank'); return url;
  },
  flash(txt, ms = 1600) { this.msg = txt; clearTimeout(this.msgT); this.msgT = setTimeout(() => { this.msg = null; this.ui(); }, ms); this.ui(); },
  pressPreset(i) {
    const s = this.st;
    if (!s.power) return;
    if (this.memo) {
      s.presets[s.cls][i] = [s.band, this.freq()]; this.memo = false; s.preset = i + 1;
      this.flash('MEMO ' + 'ABC'[s.cls] + (i + 1), 1000); this.save(); return;
    }
    if (s.preset === i + 1) s.cls = (s.cls + 1) % 3; // STATION CALL: the same key again steps 1 → 13 → 25 → 1, empty classes included
    const p = s.presets[s.cls][i];
    if (!p) { s.preset = i + 1; this.flash('ABC'[s.cls] + (i + 1) + ' ---', 1500); this.save(); return; }
    this.msg = null; clearTimeout(this.msgT); this.tune(p[1], p[0]); s.preset = i + 1; this.save(); this.ui();
  },
  // the station keys carry the name of what is stored on them: own name, else the station's RDS name, else the frequency
  presetName(i) {
    const s = this.st, p = s.presets[s.cls][i];
    if (!p) return '';
    const own = s.names[s.cls + ':' + (i + 1)];
    if (own) return own;
    const st = this.STATIONS.find(o => o.band === p[0] && Math.abs(o.f - p[1]) < .01);
    if (st && st.ps) return st.ps;
    return p[0] === 'FM' ? p[1].toFixed(2) : p[1] + ' AM';
  },
  labels() {
    if (!this.presetBtns) return;
    const names = this.presetBtns.map((b, i) => this.presetName(i)), key = this.st.cls + '|' + names.join('|');
    if (key === this.labelKey) return;
    this.labelKey = key;
    this.presetBtns.forEach((b, i) => { b.querySelector('.pl').textContent = names[i] || '–'; b.classList.toggle('stored', !!names[i]); /* a stored station: its name instead of the key number */ b.title = _t('Station key ') + 'ABC'[this.st.cls] + (i + 1) + (names[i] ? ': ' + names[i] : _t(' (empty)')); });
  },
  ui() {
    const s = this.st;
    this.labels();
    $('#tuner').classList.toggle('off', !s.power);
    led('#tuPowerLed', s.power);
    if (!s.power) return;
    const { st, sig } = this.station();
    const rds = st && st.ps && sig > .35 && performance.now() > this.rdsAt && !this.seeking;
    const pkey = s.cls + ':' + s.preset;
    let main;
    const fs = s.band === 'FM' ? s.fm.toFixed(2).padStart(6, ' ') : String(s.am).padStart(6, ' ');
    if (this.msg) main = this.msg;
    else if (this.ptySel != null) main = this.PTYS[this.ptySel];
    else if (s.disp === 1 && rds) main = st.ps;
    else if (s.disp === 1 && s.preset && s.names[pkey]) main = s.names[pkey];
    else if (s.disp === 2 && rds) main = st.pty;
    else main = fs;
    $('#tuMain').textContent = main.padEnd(8, ' ').slice(0, 8);
    $('#tuMain').style.fontSize = /\d\.\d\d/.test(main) && main === fs ? '44px' : '40px';
    $('#tuNum').textContent = s.preset ? String(s.preset) : '';
    $('#tuViClass').textContent = 'ABC'[s.cls];
    led('#tuViClass', true); led('#tuViStation', !!s.preset);
    led('#tuViAnt', true); $('#tuViAnt').textContent = 'ANT-' + 'AB'[s.ant];
    $('#tuViNormal').textContent = s.narrow ? 'SUPER NARROW' : 'NORMAL'; led('#tuViNormal', true); led('#tuViAuto', !s.mono);
    $('#tuViAuto').textContent = s.mono ? 'MONO' : 'AUTO'; led('#tuViAuto', true);
    led('#tuViTuned', st && sig > .3 && !this.seeking);
    led('#tuViStereo', this.stereo && !this.seeking);
    led('#tuViRds', rds); led('#tuViMemo', this.memo); $('#tuViMemo').classList.toggle('blink', !!this.memo);
    // radio text: the title on air (from the station's stream), else what the station said it plays, else its full name
    const now = performance.now(), u = this.streamUrl;
    const cs = this.cur; // a real station on the stand-in program (stream failed): try the stream again every 30 s
    if (s.power && this.live && !this.seeking && cs && cs === this.playing && !this.streamUrl && (cs.ti || cs.tiId) && cs.tiFail && now - cs.tiFail > 30000) { this.playing = undefined; this.retune(); }
    if (u && now - (this.metaT || 0) > 15000) { this.metaT = now; fetch('/api/meta?u=' + encodeURIComponent(u)).then(r => r.json()).then(j => { if (this.streamUrl === u) this.meta = j.title || ''; }).catch(() => {}); }
    nowLine('#tuNow', rds && !this.msg ? this.meta || (u && st.now) || st.ti || '' : '');
    led('#tuViAtt', s.att); led('#tuViPty', this.ptySel != null || s.disp === 2);
    $('#tuViBand').textContent = s.band === 'FM' ? 'FM  MHz' : 'AM  kHz'; led('#tuViBand', true);
    led('#tuViSig', true);
    const c = this.sc || (this.sc = $('#tuSig').getContext('2d'));
    c.clearRect(0, 0, 150, 10);
    const bars = Math.round((this.seeking ? 0 : sig) * 10);
    for (let i = 0; i < 10; i++) { c.fillStyle = i < bars ? '#52f0d4' : 'rgba(80,240,210,.08)'; c.fillRect(i * 15, 10 - 3 - i * .7, 12, 3 + i * .7); }
  },
  // TuneIn search (SEARCH key, or a click on the display): genre and country optional, then the name; the chosen station
  // is put on the current frequency and MEMORY is armed, so a station key stores it
  search() {
    const s = this.st;
    if (!s.power) return;
    if (!this.live) { this.flash('NO NET'); return; }
    const f = this.tiq || (this.tiq = Object.assign({ genre: null, country: null, q: '', res: null }, store.get('tunerFind', {}), { res: null }));
    const keep = () => store.set('tunerFind', { genre: f.genre, country: f.country, q: f.q });
    const anchor = $('#tuSearch');
    const pick = (what, url, all) => searchMenu(anchor, what === 'genre' ? _t('Choose a genre') : _t('Choose a country'), {
      ownTitle: what === 'genre' ? (f.country ? _t('Genres in {c}', { c: f.country.name }) : 'Genres') : _t('Countries'), placeholder: what === 'genre' ? _t('Search for a genre') : _t('Search for a country'),
      top: [{ label: all, action: () => { f[what] = null; f.res = null; keep(); this.search(); } }],
      load: async () => (await (await fetch(url)).json()).map(o => ({ label: o.name, action: () => { f[what] = o; if (what === 'country') f.genre = null; f.res = null; keep(); this.search(); } }))
    });
    popup(anchor, _t('Find TuneIn stations'), m => {
      m.classList.add('tifind');
      const opt = (label, val, fn) => { const b = document.createElement('button'); b.className = 'opt'; b.innerHTML = '<span></span><b></b>'; b.firstChild.textContent = label; b.lastChild.textContent = val; b.addEventListener('click', fn); m.append(b); };
      opt(_t('Country'), f.country ? f.country.name : _t('all'), () => pick('country', '/api/ti/countries', _t('All countries')));
      opt('Genre', f.genre ? f.genre.name : _t('all'), () => pick('genre', '/api/ti/genres' + (f.country ? '?country=' + f.country.id : ''), _t('All genres')));
      const fm = document.createElement('form'); fm.className = 'srch';
      const i = document.createElement('input'); i.type = 'search'; i.placeholder = _t('Station name (optional)'); i.value = f.q; i.spellcheck = false; i.setAttribute('aria-label', _t('Station name'));
      const go = document.createElement('button'); go.textContent = _t('Search');
      fm.append(i, go); m.append(fm);
      const box = document.createElement('div'); box.className = 'srch-list'; m.append(box);
      const head = txt => { const h = document.createElement('div'); h.className = 'srch-h'; h.textContent = txt; box.append(h); };
      const draw = () => {
        box.replaceChildren();
        if (!f.res) { head(f.genre || f.country || f.q ? _t('Press Search') : _t('Choose a country, genre or name')); return; }
        if (f.res === 'busy') { head(_t('Searching TuneIn …')); return; }
        if (f.res.err) { head('TuneIn: ' + f.res.err); return; }
        head(f.res.length ? _t('{n} stations · choose, then a station key', { n: f.res.length }) : _t('No stations found'));
        f.res.forEach(x => {
          const b = document.createElement('button'); b.textContent = x.name;
          const sub = [x.sub, x.bitrate && x.bitrate + ' kbit/s'].filter(Boolean).join(' · ');
          if (sub) { const sm = document.createElement('small'); sm.textContent = sub; b.append(sm); }
          b.addEventListener('click', () => { closePop(); this.putStation(x); }); box.append(b);
        });
      };
      fm.addEventListener('submit', async e => {
        e.preventDefault(); f.q = i.value.trim(); keep();
        if (!f.q && !f.genre && !f.country) { i.focus(); return; }
        const my = this.tiSeq = (this.tiSeq || 0) + 1; f.res = 'busy'; draw();
        let r;
        try { r = await (await fetch('/api/ti/find?' + new URLSearchParams({ q: f.q, genre: f.genre ? f.genre.id : '', country: f.country ? f.country.id : '' }))).json(); } catch (err) { r = { err: _t('not reachable') }; }
        if (my !== this.tiSeq) return;
        f.res = Array.isArray(r) ? r : { err: r.error || _t('Error') }; if (curPop === m) draw();
      });
      draw();
      setTimeout(() => { i.focus(); if (!f.res && (f.genre || f.country) && !f.q) fm.requestSubmit(); }, 30);
    });
  },
  putStation(x) { // a TuneIn station on the current frequency (or the next free one, so no stored station is lost), then MEMORY armed: the next station key stores it
    const s = this.st, fm = s.band === 'FM', near = (a, b) => Math.abs(a - b) < .01;
    const used = f => this.STATIONS.some(o => o.band === s.band && near(o.f, f) && (o.tiId || o.ti) && o.tiId !== x.id) || s.presets.some(c => c.some(p => p && p[0] === s.band && near(p[1], f)));
    let f = this.freq();
    if (used(f)) for (let k = 1; k < 400; k++) { const g = fm ? Math.round((87.5 + ((f - 87.5 + k * .05) % 20.55)) * 20) / 20 : 531 + ((f - 531 + k * 9) % 1080); if (!used(g)) { f = g; break; } }
    if (!near(f, this.freq())) this.tune(f, s.band, true);
    let st = this.STATIONS.find(o => o.band === s.band && Math.abs(o.f - f) < .01);
    if (!st) { st = { band: s.band, f, a: .95, b: .95}; this.STATIONS.push(st); }
    Object.assign(st, { ps: x.name.toUpperCase().replace(/[^A-Z0-9 ÄÖÜ.]/g, '').slice(0, 8), pty: 'POP M', ti: null, tiId: x.id, tiFail: false, now: x.sub, home: undefined, custom: true });
    this.saveCustom(); this.playing = undefined; this.retune(); this.memo = true; this.flash('MEMO ?', 2500);
  },
  saveCustom() { store.set('tunerTI', { list: this.STATIONS.filter(o => o.custom).map(({ band, f, ps, tiId }) => ({ band, f, ps, tiId })) }); },
  init() {
    const s = this.st;
    s.power = false;
    for (const c of store.get('tunerTI', { list: [] }).list) {
      let st = this.STATIONS.find(o => o.band === c.band && Math.abs(o.f - c.f) < .01);
      if (!st) { st = { band: c.band, f: c.f, a: .95, b: .95}; this.STATIONS.push(st); }
      Object.assign(st, { ps: c.ps, pty: 'POP M', ti: null, tiId: c.tiId, home: undefined, custom: true });
    }
    this.live = false;
    fetch('/api/ping').then(r => r.ok ? r.json() : null).then(j => { if (j && j.ok) { this.live = true; $('#tuDisplay').style.cursor = 'pointer'; $('#tuDisplay').title = _t('Click: find TuneIn stations (like SEARCH)'); if (s.power) { this.playing = undefined; this.retune(); } this.ui(); } }).catch(() => {}); // switched on before the server answered: now the real station
    on('#tuDisplay', () => this.search());
    on('#tuSearch', () => this.search());
    on('#tuHome', () => this.home());
    on('#tuPower', () => { s.power = !s.power; this.playing = undefined; this.retune(); this.ui(); this.save(); });
    on('#tuMpx', () => { s.mono = !s.mono; this.levels(); this.ui(); this.save(); });
    on('#tuAnt', () => { s.ant ^= 1; this.retune(); this.ui(); this.save(); });
    on('#tuAtt', () => { s.att = !s.att; this.retune(); this.ui(); this.save(); });
    on('#tuDisp', () => { s.disp = (s.disp + 1) % 3; this.ui(); this.save(); });
    on('#tuFM', () => this.tune(s.fm, 'FM'));
    on('#tuAM', () => this.tune(s.am, 'AM'));
    on('#tuIf', () => { if (!s.power) return; s.narrow = !s.narrow; this.levels(); this.ui(); this.save(); });
    on('#tuMem', () => { if (!s.power) return; this.memo = !this.memo; clearTimeout(this.memoT); this.memoT = setTimeout(() => { this.memo = false; this.ui(); }, 6000); this.ui(); });
    on('#tuName', () => {
      if (!s.power) return;
      if (s.disp === 2 || this.ptySel != null) { this.ptySearch(); return; } // display on PTY: the key searches by programme type
      if (!s.preset) { this.flash('NO PRESET'); return; }
      const k = s.cls + ':' + s.preset;
      ask($('#tuName'), _t('Name for memory {m} (max. 8 characters)', { m: 'ABC'[s.cls] + s.preset }), s.names[k] || '', 8, v => { if (v.trim()) s.names[k] = v; else delete s.names[k]; s.disp = 1; this.save(); this.ui(); });
    });
    this.ptySearch = () => {
      if (this.ptySel == null) { const cur = this.cur && this.cur.pty; this.ptySel = Math.max(0, this.PTYS.indexOf(cur || 'POP M')); this.ui(); clearTimeout(this.ptyT); this.ptyT = setTimeout(() => { this.ptySel = null; this.ui(); }, 8000); }
      else { const p = this.PTYS[this.ptySel]; this.ptySel = null; clearTimeout(this.ptyT); if (s.band !== 'FM') this.tune(s.fm, 'FM'); this.flash('SEARCH', 600); this.seek(1, p); }
    };
    const tb = dir => ({
      press: () => {
        if (!s.power) return;
        if (this.ptySel != null) { this.ptySel = (this.ptySel + dir + this.PTYS.length) % this.PTYS.length; clearTimeout(this.ptyT); this.ptyT = setTimeout(() => { this.ptySel = null; this.ui(); }, 8000); this.ui(); return; }
        if (this.seeking) { this.stopSeek(); return; }
        this.step(dir);
      },
      hold: () => { if (s.power && this.ptySel == null) this.seek(dir); }
    });
    holdable($('#tuDown'), tb(-1)); holdable($('#tuUp'), tb(1));
    const box = $('#tuPresets');
    for (let i = 0; i < 12; i++) {
      const b = document.createElement('button'); b.className = 'btn';
      b.style.cssText = `left:${(i % 6) * 63}px;top:${Math.floor(i / 6) * 40}px;width:61px;height:31px`; // two rows of six, nearly touching, as on the F-550RDS
      b.title = _t('Station key ') + (i + 1);
      b.innerHTML = `<span class="pn">${i + 1}/${i + 13}/${i + 25}</span><span class="pl"></span>`; // printed number, then the stored name
      b.addEventListener('click', () => this.pressPreset(i));
      box.append(b);
    }
    this.presetBtns = [...box.children];
    this.ui();
  },
};
A.devices.push(Tuner);
