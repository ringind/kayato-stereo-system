'use strict';
/* KAYATO PD-7700 compact disc player */
const CD = {
  cfg: store.get('cd', { level: .6, phones: false, timeMode: 0, repeat: 0, random: false, space: false, dimmer: false, reserve: 0, ir: false }),
  RESERVE: ['OFF', 'OPEN', 'ALL', 'SINGLE', 'RND', 'SCAN'],
  power: false, open: false, disc: null, toc: false, mode: 'stop', track: 1, qi: 0, queue: [], pgm: [], pgmEdit: false, ent: null, scan: false, sync: false,
  save() { store.set('cd', this.cfg); },
  setProf(v) { const { ir, ...rest } = v; Object.assign(this.cfg, rest); if (this.kLevel) this.kLevel.set(this.cfg.level, false); this.applyPhones(); this.save(); this.ui(); if (ir != null && !!ir !== !!this.cfg.ir) this.irSet(ir); }, // IR from the profile; older profiles without it leave it as it is // a profile's settings
  attach(ctx) {
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.fade = ctx.createGain(); this.fade.connect(this.out);
    this.player = new Timeline(this.fade);
    this.ph = ctx.createGain(); this.out.connect(this.ph); Phones.plug(this.ph); // PHONES: headphone output or the normal one
    this.applyPhones();
  },
  applyPhones() { if (!A.ctx) return; A.ramp(this.ph.gain, this.cfg.phones && this.power ? this.cfg.level ** 2 * 1.4 : 0); A.ramp(this.out.gain, this.power ? 1 : 0); Phones.apply(); },
  get tr() { return this.disc && this.disc.tracks[this.track - 1]; },
  get pos() { return this.player ? this.player.position : 0; },
  buf(n, urgent) { const t = this.disc.tracks[n - 1]; if (t.buf) return Promise.resolve(t.buf); return Promise.reject(); },
  makeQueue() {
    const n = this.disc ? this.disc.tracks.length : 0;
    let q = this.pgm.length ? [...this.pgm] : Array.from({ length: n }, (_, i) => i + 1);
    if (this.cfg.random && !this.pgm.length) for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    this.queue = q;
  },
  async startTrack(qi, pos = 0) {
    if (!this.disc || !this.queue.length) return;
    this.qi = qi; this.track = this.queue[qi];
    const tok = this.tok = {};
    this.player.stop();
    this.mode = 'read'; this.ui();
    const b = await this.buf(this.track, true).catch(() => null);
    if (tok !== this.tok || !this.power || this.open) return;
    if (!b) { this.mode = 'stop'; this.ui(); return; }
    this.player.segs = [{ start: 0, dur: b.duration, buf: b }];
    if (this.scan) pos = b.duration * .3;
    this.scanFrom = pos;
    this.player.play(pos);
    this.mode = 'play';
    // CD-DECK SYNCHRO: the deck waits in record pause with the CD on its REC SELECTOR → it records from the first note
    if (typeof Deck !== 'undefined' && Deck.mode === 'recpause' && Amp.records('cd')) { this.sync = true; Deck.syncGo(); }
    this.ui();
    const nx = this.queue[qi + 1]; if (nx) this.buf(nx); // pre-render the next track
  },
  play() {
    if (!this.power) return;
    if (this.open) { this.close(true); return; }
    if (!this.disc || !this.toc) return;
    if (this.pgmEdit) this.pgmEdit = false;
    if (this.mode === 'pause') { if (!this.player.segs.length) { this.startTrack(this.qi, this.player.pos); return; } this.player.play(this.player.pos); this.mode = 'play'; this.fadeIn(); this.ui(); return; }
    if (this.mode === 'play' || this.mode === 'read' || this.mode === 'gap') return;
    this.makeQueue();
    let i = this.queue.indexOf(this.track); if (i < 0 || this.pgm.length || this.cfg.random) i = 0;
    this.startTrack(i);
  },
  pause() {
    if (!this.power || !this.toc || this.open) return;
    if (this.mode === 'play') { this.player.stop(); this.mode = 'pause'; }
    else if (this.mode === 'pause') { if (!this.player.segs.length) { this.startTrack(this.qi, this.player.pos); return; } this.player.play(this.player.pos); this.mode = 'play'; }
    else if (this.mode === 'stop') { this.makeQueue(); this.qi = 0; this.track = this.queue[0] || 1; this.player.pos = 0; this.player.segs = []; this.mode = 'pause'; this.buf(this.track, true).then(b => { if (this.mode === 'pause' && this.tr && this.tr.buf === b) this.player.segs = [{ start: 0, dur: b.duration, buf: b }]; }); }
    this.ui();
  },
  stop(fromEnd) {
    this.tok = {}; clearTimeout(this.gapT);
    if (this.player) { this.player.stop(); this.player.pos = 0; }
    const was = this.mode;
    const ed = this.edit; // EDIT: side A done → side B is the next program (turn the tape over)
    if (fromEnd && ed && ed.side === 'A' && ed.B.length) { ed.side = 'B'; this.pgm = [...ed.B]; this.queue = []; setTimeout(() => this.flash('SIDE B', 2500), 0); }
    this.mode = 'stop'; this.scan = false; this.track = this.pgm.length ? this.pgm[0] : 1; this.qi = 0;
    if (A.ctx) this.fade.gain.value = 1;
    if (this.sync && (fromEnd || was !== 'stop')) { this.sync = false; Deck.syncEnd(); }
    this.ui();
  },
  next(auto) {
    if (!this.queue.length) this.makeQueue();
    let i = this.qi + 1;
    if (auto && this.cfg.repeat === 2 && !this.scan) i = this.qi;
    if (i >= this.queue.length) {
      if (this.cfg.repeat === 1 || (!auto && this.mode !== 'play')) { if (this.cfg.random) this.makeQueue(); i = 0; }
      else { this.stop(true); return; }
    }
    if (auto) { // pause between tracks like on a real disc
      this.player.stop(); this.mode = 'gap'; this.gapNext = this.queue[i]; this.gapEnd = performance.now() + (this.cfg.space ? 4000 : 2000); this.buf(this.queue[i], true);
      clearTimeout(this.gapT); this.gapT = setTimeout(() => this.startTrack(i), this.cfg.space ? 4000 : 2000); this.ui(); return;
    }
    if (this.mode === 'play' || this.mode === 'read' || this.mode === 'gap') { clearTimeout(this.gapT); this.startTrack(i); }
    else { this.qi = i; this.track = this.queue[i]; this.player.pos = 0; this.player.segs = []; this.ui(); }
  },
  prev() {
    if (!this.queue.length) this.makeQueue();
    if ((this.mode === 'play' || this.mode === 'pause') && this.pos > 3) { if (this.mode === 'play') this.player.play(0); else this.player.pos = 0; this.ui(); return; }
    const i = Math.max(0, this.qi - 1);
    if (this.mode === 'play' || this.mode === 'gap') { clearTimeout(this.gapT); this.startTrack(i); }
    else { this.qi = i; this.track = this.queue[i]; this.player.pos = 0; this.player.segs = []; this.ui(); }
  },
  // LIST: all titles of the disc, the current one marked; a click plays that title (like the number keys)
  showList() {
    if (!this.power) return;
    if (!this.disc || !this.toc || this.open) { this.flash(this.open ? 'OPEN' : 'NO DISC'); return; }
    const cur = this.mode === 'stop' ? 0 : this.mode === 'gap' ? this.gapNext : this.track;
    const items = this.disc.tracks.map((t, i) => ({ label: (i + 1 === cur ? '▶ ' : '') + (i + 1) + '. ' + npText(t),
      sub: fmtTime(t.dur || (t.buf && t.buf.duration) || 0) + (this.pgm.length && !this.pgm.includes(i + 1) ? _t(' · not in the programme') : ''),
      action: () => this.number(i + 1) }));
    listMenu($('#cdList'), (this.disc.title || 'CD') + ' · ' + _t.n(this.disc.tracks.length, '{n} track', '{n} tracks'), items, cur ? cur - 1 : null);
  },
  digits() { return this.disc && this.disc.tracks.length > 99 ? 3 : 2; },
  number(d) {
    if (!this.power || !this.toc || this.open) return;
    // >20 as on the original: >20, then the tens digit, then the units digit (10 counts as 0): >20 2 3 = track 23;
    // a Spotify disc of more than 99 titles takes three digits: >20 6 1 2 = track 612
    let nn = d;
    if (this.ent) {
      const need = this.digits();
      if (!this.ent.length && d === 10 && need === 2) { this.ent = null; this.flash('Err'); return; }
      this.ent.push(d % 10); if (this.ent.length < need) { this.ui(); return; }
      nn = +this.ent.join(''); this.ent = null;
    }
    if (nn < 1 || nn > this.disc.tracks.length) { this.flash('Err'); return; }
    if (this.pgmEdit) { if (this.pgm.length < 24) this.pgm.push(nn); this.flash('P-' + String(this.pgm.length).padStart(2, '0'), 900, nn); return; }
    this.makeQueue();
    const i = this.queue.indexOf(nn);
    if (i < 0) { this.flash('Err'); return; }
    this.startTrack(i);
  },
  fadeIn() { if (!A.ctx) return; const g = this.fade.gain, t = A.now(); g.cancelScheduledValues(t); g.setValueAtTime(this.fading ? .001 : g.value, t); g.linearRampToValueAtTime(1, t + (this.fading ? 3 : .01)); this.fading = false; },
  fader() {
    if (!this.power || !A.ctx) return;
    const g = this.fade.gain, t = A.now();
    if (this.mode === 'play') {
      g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.linearRampToValueAtTime(.001, t + 3);
      clearTimeout(this.fT); this.fT = setTimeout(() => { if (this.mode === 'play') { this.player.stop(); this.mode = 'pause'; this.fading = true; this.ui(); } }, 3000);
    } else if (this.mode === 'pause') { this.fading = true; g.setValueAtTime(.001, t); this.player.play(this.player.pos); this.mode = 'play'; this.fadeIn(); this.ui(); }
  },
  async peakSearch() {
    if (!this.toc || this.mode === 'stop' && !this.tr) return;
    const b = await this.buf(this.track, true);
    if (b.sp) { this.flash('Err', 900); return; } // Spotify audio cannot be analysed
    const d = b.getChannelData(0);
    let best = 0, bi = 0; const win = Math.floor(b.sampleRate * .5);
    for (let i = 0; i < d.length - win; i += win) { let m = 0; for (let j = i; j < i + win; j += 4) { const a = Math.abs(d[j]); if (a > m) m = a; } if (m > best) { best = m; bi = i; } }
    if (!this.queue.length) this.makeQueue();
    this.player.stop(); this.player.segs = [{ start: 0, dur: b.duration, buf: b }]; this.player.pos = bi / b.sampleRate; this.mode = 'pause';
    this.flash('PEAK', 900);
  },
  search(dir) { // audible fast cue while the key is held
    if (this.mode !== 'play' && this.mode !== 'pause') return;
    const wasPause = this.mode === 'pause';
    clearInterval(this.sT);
    this.sT = setInterval(() => {
      const t = this.tr; if (!t || !t.buf) return;
      let p = clamp(this.player.position + dir * 2.2, 0, t.buf.duration - .5);
      this.player.play(p); this.ui();
    }, 140);
    this.sPause = wasPause;
  },
  endSearch() { clearInterval(this.sT); this.sT = null; if (this.sPause) { this.player.stop(); } this.ui(); },
  close(thenPlay) {
    this.open = false; this.anim();
    if (!this.disc) { this.toc = false; this.mode = 'stop'; this.flash('NO DISC', 1500); return; }
    this.mode = 'toc'; this.ui();
    clearTimeout(this.tocT);
    this.tocT = setTimeout(() => { this.toc = true; this.mode = 'stop'; this.track = 1; this.pgm = []; this.edit = null; this.queue = []; this.resumePgm(); this.ui(); if (thenPlay) this.play(); }, 1600);
  },
  toggleOpen() {
    if (!this.power) return;
    if (this.open) { this.close(); return; }
    this.stop(); this.open = true; this.toc = false; this.anim(); this.ui();
  },
  anim() { $('#cdTrayIn').style.transform = this.open ? 'translateY(6px) scale(1.03)' : ''; $('#cdTrayIn').style.boxShadow = this.open ? '0 10px 18px rgba(0,0,0,.7)' : ''; $('#cdDisc').style.display = this.open && this.disc ? 'block' : 'none'; },
  spDisc(r) { return { title: r.title, tracks: r.tracks.map(t => ({ title: t.title, dur: t.dur, buf: { duration: t.dur, sp: t.uri } })) }; },
  keep(r) { Media.save('cd', r); },
  // the program (PGM) of the disc in the tray survives a restart: kept with its title, taken back after the TOC is read
  resumePgm() {
    const r = this.pgmKept; this.pgmKept = null; if (!r || !this.disc || r.title !== this.disc.title) return;
    const n = this.disc.tracks.length; this.pgm = (r.pgm || []).filter(x => x >= 1 && x <= n).slice(0, 24); if (this.pgm.length) this.track = this.pgm[0];
  },
  keepPgm() { if (this.disc && this.toc) store.set('cdPgm', { title: this.disc.title, pgm: this.pgm }); },
  restore() { // the disc that was in the tray last time
    this.pgmKept = store.get('cdPgm', null);
    const r = Media.load('cd'); if (!r) return;
    if (r.kind === 'none') this.disc = null;
    else if (r.kind === 'sp') this.disc = this.spDisc(r);
    else if (r.kind === 'files') { this.disc = null; Media.files(r.files).then(t => { if (t.length && !this.disc) { this.disc = { title: r.title === 'Eigene CD' ? 'MY CD' : r.title, tracks: t, own: true }; this.ui(); } }); }
  },
  // the disc goes in the open tray, and onto the list "Zuletzt gewählt"
  fileDisc(t) { this.disc = { title: 'MY CD', tracks: t, own: true }; this.keep({ kind: 'files', title: 'MY CD', files: t }); Recent.add('cd', Recent.files(t)); this.anim(); },
  spotifyDisc(a) { const r = { kind: 'sp', title: a.name, tracks: a.tracks.map(({ title, dur, uri }) => ({ title, dur, uri })) }; this.disc = this.spDisc(r); this.keep(r); Recent.add('cd', Recent.sp(a)); this.anim(); this.flash('SPOTIFY', 1500); },
  async again(e) { // an earlier choice: the same files, or the Spotify source fresh
    if (!this.open) return;
    if (e.files) { this.flash('LOAD', 60000); const t = await Media.files(e.files); this.msg = null; if (t.length) this.fileDisc(t); else { Recent.drop('cd', e.id); this.flash('NO FILE', 1500); } this.ui(); return; }
    if (!await SP.ready($('#cdTray'))) return;
    this.flash('LOAD', 60000);
    try { const a = await SP.byRef(e.ref); this.msg = null; if (a.tracks.length) this.spotifyDisc(a); } catch (err) { this.msg = null; popup($('#cdTray'), 'Spotify: ' + err.message, () => {}); }
    this.ui();
  },
  trayMenu() {
    if (!this.power) return;
    if (!this.open) { this.toggleOpen(); return; }
    menu($('#cdTray'), _t('CD tray'), [
      ...Recent.rows('cd', e => this.again(e)),
      { label: _t('Own audio files as a CD…'), sub: _t('MP3, WAV, OGG … (several at once)'), action: async () => { const f = await pickFiles(true); if (!f.length) return; this.flash('LOAD', 60000); const t = await decodeFiles(f); this.msg = null; if (t.length) this.fileDisc(t); this.ui(); } },
      { label: _t('Spotify as a CD…'), sub: _t('Album, playlist or track · long playlists too'), action: () => SP.menu($('#cdTray'), _t('Spotify CD'), a => this.spotifyDisc(a)) },
      this.disc && { label: _t('Take out the CD'), action: () => { this.disc = null; this.keep({ kind: 'none' }); this.anim(); } },
      { label: _t('Close the tray'), action: () => this.close() }
    ]);
  },
  // EDIT (COMPU / AUTO): split the disc over both sides of the tape in the deck, no title cut off at a side's end
  editTape() {
    if (!this.power || !this.toc || this.mode !== 'stop') return;
    const next = !this.edit ? 'COMPU' : this.edit.mode === 'COMPU' ? 'AUTO' : null;
    this.edit = null; this.pgm = []; this.pgmEdit = false; this.queue = [];
    if (!next) { this.flash('EDIT OFF', 900); return; }
    const L = 1800 - 8, gap = this.cfg.space ? 4 : 2;
    const durs = this.disc.tracks.map(t => Math.ceil(t.dur || (t.buf && t.buf.duration) || 0));
    const fill = (pool) => { // AUTO: the subset of `pool` (disc order kept) that fills the side best
      const cap = L, best = new Int32Array(cap + 1).fill(-1), from = []; best[0] = 0;
      pool.forEach((n, k) => { const d = durs[n - 1] + gap; from[k] = new Int32Array(cap + 1).fill(-1);
        for (let s = cap; s >= d; s--) if (best[s - d] >= 0 && best[s] < 0) { best[s] = 1; from[k][s] = s - d; } });
      let s = cap; while (s > 0 && best[s] < 0) s--;
      const pick = []; for (let k = pool.length - 1; k >= 0 && s > 0; k--) if (from[k][s] >= 0) { pick.push(pool[k]); s = from[k][s]; }
      return pick.reverse();
    };
    const all = durs.map((_, i) => i + 1);
    let A, B;
    if (next === 'COMPU') { // in disc order: side A until the next title does not fit, then side B
      A = []; B = []; let t = 0, side = A;
      for (const n of all) { const d = durs[n - 1] + gap; if (t + d > L) { if (side === B) break; side = B; t = 0; } if (t + d <= L) { side.push(n); t += d; } }
    } else { A = fill(all); B = fill(all.filter(n => !A.includes(n))); }
    const len = l => fmtTime(l.reduce((s, n) => s + durs[n - 1] + gap, 0));
    this.edit = { mode: next, side: 'A', A, B }; this.pgm = [...A]; this.track = A[0] || 1;
    this.flash((next === 'COMPU' ? 'C' : 'A') + '-A ' + len(A), 2200, A.length);
  },
  // RESERVE (original function): what the player does by itself when it is switched on, e.g. by a timer
  reserveKey() {
    if (!this.power) return;
    const c = this.cfg; c.reserve = ((c.reserve || 0) + 1) % this.RESERVE.length; this.save();
    this.flash(this.RESERVE[c.reserve], 1500);
  },
  powerOnReserve() {
    const r = this.RESERVE[this.cfg.reserve || 0], c = this.cfg;
    if (r === 'OPEN') { this.stop(); this.open = true; this.toc = false; this.anim(); this.flash('OPEN', 1200); return true; }
    if (r === 'OFF' || !this.disc) return false;
    if (r === 'ALL') { c.random = false; c.repeat = 0; }
    if (r === 'SINGLE') { c.random = false; c.repeat = 2; }
    if (r === 'RND') c.random = true;
    this.scan = r === 'SCAN';
    this.save(); this.close(true); return true;
  },
  // IR (FR-21): the keys go to a PD-7700 by infrared through Home Assistant; the app's own playback rests meanwhile
  IR: { play: 'play', pause: 'pause', stop: 'stop', prev: 'prev', next: 'next', random: 'random', program: 'pgm', check: 'pgm_call', clear: 'clr' },
  irSet(on) {
    const c = this.cfg; c.ir = !!on; this.save();
    if (c.ir) { this.stop(); this.irMode = 'stop'; this.irTr = ''; if (!HA.ready) this.flash('NO HA', 2500); else this.flash('IR', 900); }
    this.ui();
  },
  // true: the key was meant for the real player (sent, or not on its remote)
  ir(k) {
    if (!this.cfg.ir) return false;
    const cmd = this.IR[k];
    if (!cmd) { this.flash('ON UNIT ONLY', 1500); return true; }
    if (k === 'play' || k === 'pause' || k === 'stop') this.irMode = k;
    HA.send('pd7700', cmd).then(ok => { if (!ok) this.flash('IR ERROR', 2000); });
    this.flash(k.toUpperCase().slice(0, 7), 700); return true;
  },
  // a track number as the CU-AP023 keys it: 1–10 direct (10 = 10/0), above that >10 then tens and units (0 = 10/0)
  irDigits(n) { const d = x => x ? 'num_' + x : 'num_10_0'; return n <= 10 ? [n === 10 ? 'num_10_0' : 'num_' + n] : ['num_gt10', d(Math.floor(n / 10) % 10), d(n % 10)]; },
  irNum(n) {
    if (!this.cfg.ir) return false;
    this.irDigits(n).forEach(c => HA.send('pd7700', c).then(ok => { if (!ok) this.flash('IR ERROR', 2000); }));
    this.irTr = String(n).padStart(2, ' '); this.irMode = 'play'; this.flash('TRACK', 700); return true;
  },
  flash(t, ms = 1200, n) { this.msg = t; this.msgN = n; clearTimeout(this.mT); this.mT = setTimeout(() => { this.msg = null; this.ui(); }, ms); this.ui(); },
  ui() {
    const c = this.cfg;
    $('#cd').classList.toggle('off', !this.power); $('#cd').classList.toggle('dim', c.dimmer);
    led('#cdPowerLed', !this.power); // red standby LED
    $('#cdPhones').classList.toggle('in', c.phones);
    led('#cdIrLed', c.ir);
    if (c.ir) { // the display shows what was sent to the real player (IR has no way back)
      $('#cd').classList.remove('off');
      $('#cdTrack').textContent = this.msg ? '' : this.irTr || ''; $('#cdTime').textContent = this.msg || 'IR';
      led('#cdViPlay', this.irMode === 'play'); led('#cdViPause', this.irMode === 'pause');
      for (const id of ['#cdViRep', '#cdViRep1', '#cdViRnd', '#cdViPgm', '#cdViScan', '#cdViSync', '#cdViSpace', '#cdViIdx', '#cdViTotal', '#cdViRemain', '#cdViEach']) led(id, false);
      this.calEls.forEach(e => e.classList.remove('on')); led(this.calOver, false);
      nowLine('#cdNow', 'PIONEER PD-7700 · INFRARED' + (HA.err ? ' · ' + HA.err : ''));
      return;
    }
    if (!this.power) return;
    let tr = '', tm = '';
    const n = this.disc ? this.disc.tracks.length : 0;
    if (this.msg) { tr = this.msgN ? String(this.msgN).padStart(2, ' ') : ''; tm = this.msg; }
    else if (this.open) tm = 'OPEN';
    else if (this.mode === 'toc') tm = ' ---';
    else if (!this.disc || !this.toc) tm = 'NO DISC';
    else if (this.ent) { tr = (this.ent.join('') + '-'.repeat(this.digits())).slice(0, this.digits()); }
    else if (this.pgmEdit) { tr = String(this.pgm.length ? this.pgm[this.pgm.length - 1] : '').padStart(2, ' '); tm = 'P-' + String(this.pgm.length).padStart(2, '0'); }
    else if (this.mode === 'stop') { tr = String(this.pgm.length || n).padStart(2, ' '); const tot = (this.pgm.length ? this.pgm : this.disc.tracks.map((_, i) => i + 1)).reduce((a, k) => a + this.disc.tracks[k - 1].dur, 0); tm = tot >= 6000 ? (Math.floor(tot / 3600) + 'h' + String(Math.floor(tot % 3600 / 60)).padStart(2, '0')).padStart(5, ' ') : fmtTime(tot).padStart(5, ' '); }
    else if (this.mode === 'gap') { tr = String(this.gapNext).padStart(2, ' '); tm = '-0:0' + Math.max(0, Math.ceil((this.gapEnd - performance.now()) / 1000)); }
    else {
      tr = String(this.track).padStart(2, ' ');
      const p = this.pos, d = this.tr ? (this.tr.buf ? this.tr.buf.duration : this.tr.dur) : 0;
      if (this.mode === 'read') tm = ' -:--';
      else if (c.timeMode === 0) tm = fmtTime(p).padStart(5, ' ');
      else if (c.timeMode === 1) tm = '-' + fmtTime(d - p);
      else { let r = d - p; for (let k = this.qi + 1; k < this.queue.length; k++) r += this.disc.tracks[this.queue[k] - 1].dur; tm = r >= 6000 ? '-' + Math.floor(r / 3600) + 'h' + String(Math.floor(r % 3600 / 60)).padStart(2, '0') : '-' + fmtTime(r); }
    }
    $('#cdTrack').textContent = tr; $('#cdTime').textContent = tm;
    const play = this.mode === 'play' || this.mode === 'read' || this.mode === 'gap';
    led('#cdViPlay', play); led('#cdViPause', this.mode === 'pause');
    led('#cdViRep', c.repeat > 0); led('#cdViRep1', c.repeat === 2); led('#cdViRnd', c.random); led('#cdViPgm', this.pgm.length > 0 || this.pgmEdit);
    led('#cdViScan', this.scan); led('#cdViSync', this.sync); led('#cdViSpace', c.space); led('#cdViIdx', play || this.mode === 'pause');
    led('#cdViTotal', this.mode === 'stop' || c.timeMode === 2); led('#cdViRemain', play && c.timeMode > 0); led('#cdViEach', play && c.timeMode === 1);
    // music calendar
    const cal = this.calEls; const blink = Math.floor(performance.now() / 400) % 2;
    const left = new Set(this.mode === 'stop' ? (this.pgm.length ? this.pgm : Array.from({ length: n }, (_, i) => i + 1)) : this.queue.slice(this.qi));
    cal.forEach((e, i) => { const k = i + 1; e.classList.toggle('on', this.toc && left.has(k) && !(play && k === this.track && blink)); });
    led(this.calOver, this.toc && n > 20);
    nowLine('#cdNow', this.now());
  },
  ytText() { const t = this.tr; if (!this.power || !this.disc || this.open) return ''; return t && this.mode !== 'stop' && this.mode !== 'toc' ? npText(t) : this.disc.own ? '' : this.disc.title || ''; }, // YT SEARCH
  // what the display's text line shows: the running title (title – artist), else the disc's title
  now() {
    if (!this.disc || this.open || !this.toc || this.msg) return '';
    const t = this.mode === 'gap' ? this.disc.tracks[this.gapNext - 1] : this.tr;
    if (this.mode === 'stop' || this.mode === 'toc' || !t) return this.disc.title || '';
    return npText(t);
  },
  init() {
    const c = this.cfg;
    on('#cdPower', () => { this.power = !this.power; A.click(null, .08); if (!this.power) { this.stop(); this.open = false; this.anim(); } else { this.toc = false; if (!this.powerOnReserve()) { if (this.disc) this.close(); else this.mode = 'stop'; } } this.applyPhones(); this.ui(); });
    on('#cdOpen', () => this.ir('open') || this.toggleOpen());
    on('#cdIr', () => this.irSet(!this.cfg.ir));
    on('#cdTray', () => this.trayMenu());
    on('#cdPlay', () => this.ir('play') || this.play());
    on('#cdPause', () => this.ir('pause') || this.pause());
    on('#cdStop', () => { if (this.ir('stop')) return; if (this.pgmEdit) { this.pgmEdit = false; } this.stop(); });
    on('#cdPrev', () => this.ir('prev') || this.power && this.toc && this.prev());
    on('#cdNext', () => this.ir('next') || this.power && this.toc && this.next());
    holdable($('#cdRew'), { press: () => this.ir('search') || this.search(-1), release: () => this.endSearch(), delay: 99999 });
    holdable($('#cdFwd'), { press: () => this.ir('search') || this.search(1), release: () => this.endSearch(), delay: 99999 });
    on('#cdFader', () => this.ir('fader') || this.fader());
    on('#cdPhones', () => { c.phones = !c.phones; this.applyPhones(); this.ui(); this.save(); });
    this.kLevel = Knob($('#cdLevel'), { value: c.level, onChange: v => { c.level = v; this.applyPhones(); this.save(); } });
    // key grid
    // key field as on the PD-7700: 1–10 and 11–20 direct, then PROGRAM DELETE CHECK CLEAR >20; LIST, REPEAT, TIME on the right
    const keys = [
      ...Array.from({ length: 20 }, (_, i) => [String(i + 1), () => this.irNum(i + 1) || this.number(i + 1), _t('Track {n}', { n: i + 1 })]),
      ['PROGRAM', () => { if (this.ir('program')) return; if (!this.power || !this.toc || this.mode !== 'stop') return; this.edit = null; this.pgmEdit = !this.pgmEdit; this.ui(); }, _t('Programming (when stopped)')],
      ['DELETE', () => { if (this.ir('delete')) return; if (this.pgm.length) { this.pgm.pop(); this.flash('P-' + String(this.pgm.length).padStart(2, '0'), 900); } }, _t('Delete the last programme step')],
      ['CHECK', () => { if (this.ir('check')) return; if (!this.pgm.length) return; this.chk = ((this.chk || 0) % this.pgm.length) + 1; this.flash('P-' + String(this.chk).padStart(2, '0'), 1200, this.pgm[this.chk - 1]); }, _t('Check the programme')],
      ['CLEAR', () => { if (this.ir('clear')) return; if (this.pgm.length && this.mode === 'stop') { this.pgm = []; this.pgmEdit = false; this.edit = null; this.flash('CLEAR', 800); } }, _t('Clear the whole programme (when stopped)')],
      ['>20', () => { if (this.ir('>20')) return; if (this.power && this.toc) { this.ent = []; this.ui(); } }, _t('>20: tracks above 20 – first >20, then the tens and the units digit (>20, 2, 3 = track 23; 10 counts as 0). With more than 99 tracks three digits (>20, 6, 1, 2 = track 612)')],
      ['RESERVE', () => this.ir('reserve') || this.reserveKey(), _t('RESERVE: what happens at power-on (e.g. from a timer): OFF · OPEN (tray opens) · ALL (all tracks) · SINGLE (one track repeated) · RND (random) · SCAN (Hi-Lite Scan)')],
      ['REPEAT', () => { if (this.ir('repeat')) return; c.repeat = (c.repeat + 1) % 3; this.save(); this.ui(); }, _t('Repeat: all · one track · off')],
      ['TIME', () => { if (this.ir('time')) return; c.timeMode = (c.timeMode + 1) % 3; this.save(); this.ui(); }, _t('Time display: elapsed · track remaining · total remaining (hold: DIMMER)')]
    ];
    const box = $('#cdKeys');
    keys.forEach(([lab, fn, tip], i) => {
      let x, y, w;
      if (i < 20) { x = (i % 10) * 34.5; y = Math.floor(i / 10) * 28.5; w = 30; }
      else if (i < 25) { x = (i - 20) * 69; y = 57; w = 64.5; }
      else { x = 368; y = (i - 25) * 28.5; w = 56; }
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = lab;
      b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:13px`;
      b.addEventListener('click', () => { A.init(); if (b.dataset.held) { delete b.dataset.held; return; } fn(); }); b.title = tip;
      if (lab === 'RESERVE') b.id = 'cdReserve';
      if (lab === 'TIME') { b.id = 'cdTimeKey'; let t; b.addEventListener('pointerdown', () => { t = setTimeout(() => { c.dimmer = !c.dimmer; this.save(); this.ui(); b.dataset.held = 1; }, 800); }); b.addEventListener('pointerup', () => clearTimeout(t)); }
      box.append(b);
    });
    on('#cdRandom', () => { if (this.ir('random')) return; if (!this.power) return; c.random = !c.random; this.save(); if (c.random && this.mode === 'play') { this.makeQueue(); this.startTrack(0); } this.ui(); });
    on('#cdScan', () => { if (this.ir('scan')) return; if (!this.power || !this.toc) return; this.scan = !this.scan; if (this.scan) { this.makeQueue(); this.startTrack(0); } else this.ui(); });
    on('#cdSpace', () => { if (this.ir('space')) return; c.space = !c.space; this.save(); this.ui(); });
    on('#cdPeak', () => this.ir('peak') || this.power && this.peakSearch());
    on('#cdEdit', () => this.ir('edit') || this.editTape());
    on('#cdList', () => this.showList());
    // calendar 1..20
    const cal = $('#cdCal'); this.calEls = [];
    for (let i = 0; i < 20; i++) { const e = document.createElement('div'); e.className = 'vi'; e.textContent = i + 1; e.style.left = (i % 5) * 22 + 'px'; e.style.top = Math.floor(i / 5) * 15 + 4 + 'px'; e.style.fontSize = '10px'; cal.append(e); this.calEls.push(e); }
    this.calOver = document.createElement('div'); this.calOver.className = 'vi'; this.calOver.textContent = 'OVER'; this.calOver.style.left = '0'; this.calOver.style.top = '66px'; cal.append(this.calOver);
    this.disc = null; this.restore();
    Media.hooks.push(() => this.keepPgm());
    this.ui();
  },
  tick() {
    if (this.mode === 'play' && this.tr && this.tr.buf) {
      const p = this.player.position;
      if (this.scan && p > this.scanFrom + 10) this.next(true);
      else if (p >= this.tr.buf.duration - .02 && !this.sT) this.next(true);
      else if (p >= this.tr.buf.duration - .02) { this.endSearch(); this.next(true); }
    }
    if (this.power) this.ui();
  }
};
A.devices.push(CD);
