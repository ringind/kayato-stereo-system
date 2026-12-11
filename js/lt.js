'use strict';
/* PDL-50 practice loop player (an extra unit, on the amp's LINE input): plays Spotify playlists or albums and
   the user's own audio files. CUE IN and CUE OUT mark a passage while the song plays, which then repeats until LOOP
   is switched off. KEY (semitones) and FINE (cents) shift the pitch without changing the tempo, remembered per title.
   SLOW plays slower (TEMPO 50-100 %) at the same pitch: the source runs slower and the pitch shifter lifts it back.
   - Files play here, in the browser: the loop is sample-exact and the pitch always works.
   - Spotify cannot loop by itself: at the loop end the player sends a jump back to IN early enough to land on
     time (the delay is measured and learned). Its sound reaches the stack only with "Mac-Ton über den Verstärker"
     (desktop overlay): then the PDL-50 takes it over, shifts its pitch and fades over the loop seam.
     Spotify cannot play slower either: with SLOW in a loop the PDL-50 listens to the passage once at normal speed
     (from a little before IN), keeps it, pauses Spotify and loops the kept passage itself, slowed down.
   - YouTube videos play in their own window (yt.js): CUE, the A-B loop and TEMPO steer the player (jumps and
     YouTube's own speed). KEY and FINE stay off there: the video's sound never passes this unit. */
const LT = {
  st: { slow: false, speed: .75, ...store.get('lt', { power: false, list: null, idx: 0, a: null, b: null, loop: false, lat: .25 }) },
  // the last choices of each source key, newest first (at most 10 each; files by their keys in IndexedDB, Spotify and YouTube by id)
  recent: store.get('ltRecent', { playlist: [], album: [], track: [], file: [], yt: [] }),
  RECENT: 10,
  addRecent(src, e) {
    const l = (this.recent[src] || []).filter(x => x.id !== e.id); l.unshift(e);
    this.recent = { ...this.recent, [src]: l.slice(0, this.RECENT) }; store.set('ltRecent', this.recent);
  },
  keys: store.get('ltPitch', {}), // song (Spotify URI or file) -> { semi, cents, a, b, loop, slow, speed, mem: [4 presets of the same] }, whatever list it is played from
  playing: false, p: 0, jumpUntil: 0, semi: 0, cents: 0,
  save() { // own files: names and keys here, the files themselves in IndexedDB (Media)
    this.remember();
    const s = this.st, l = s.list || this.pending;
    store.set('lt', { ...s, list: l && l.files ? { name: l.name, files: true, keys: l.keys || l.tracks.map(({ key, title, artist }) => ({ key, title, artist })) } : l });
    Media.prune();
  },
  ytText() { return this.st.power ? npText(this.track()) : ''; }, // YT SEARCH
  track() { const l = this.st.list; return l && l.tracks[this.st.idx] || null; },
  key(t) { return t ? (t.uri || t.key || (t.yt ? 'yt:' + t.yt : 'file:' + t.title)) : null; },
  isFile(t) { return !!(t && t.buf); },
  isYt(t) { return !!(t && t.yt); },
  isSp(t) { return !!(t && t.uri); },
  dur(t) { return t ? t.dur || (this.isYt(t) ? 36000 : 0) : 0; }, // a video's length is known once its player has it
  rate() { return this.st.slow ? this.st.speed : 1; }, // playback speed of what plays here (files, a kept Spotify loop)
  local() { return this.isFile(this.track()) || !!(this.cap && this.cap.phase === 'play'); },

  // ---- audio: files -> mix; Spotify via the Mac tap -> mix; mix -> pitch shifter (or straight) -> LINE
  attach(ctx) {
    const N = () => ctx.createGain();
    this.mix = N(); this.lane = N(); this.dry = N(); this.wet = N(); this.wet.gain.value = 0; this.out = N();
    this.mix.connect(this.dry); this.lane.connect(this.dry); this.dry.connect(this.out); this.wet.connect(this.out); // lane: a kept Spotify loop
    ctx.audioWorklet.addModule('js/pitch-worklet.js').then(() => {
      this.shift = new AudioWorkletNode(ctx, 'pitch-shift', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
      this.mix.connect(this.shift); this.lane.connect(this.shift); this.shift.connect(this.wet); this.apply();
    }).catch(e => console.warn('PDL-50 pitch', e));
    ctx.audioWorklet.addModule('js/rec-worklet.js').then(() => { // listens to Spotify once to keep a loop for SLOW
      this.tap = new AudioWorkletNode(ctx, 'rec-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
      this.mix.connect(this.tap); this.tap.port.onmessage = e => this.onCap(e.data);
    }).catch(e => console.warn('PDL-50 tap', e));
  },
  wire() { this.out.connect(Amp.sock.line); },
  apply() {
    if (!A.ctx) return;
    const shift = this.semi + this.cents / 100, r = this.playing && this.local() ? this.rate() : 1;
    const ratio = 2 ** (shift / 12) / r, on = Math.abs(ratio - 1) > 1e-4 && !!this.shift; // slower source: lifted back up
    if (this.shift) this.shift.parameters.get('ratio').value = ratio;
    A.ramp(this.dry.gain, on ? 0 : 1); A.ramp(this.wet.gain, on ? 1 : 0); // at 0 the shifter is bypassed (its read heads colour the sound)
    // Spotify heard through the Mac tap: route it through this unit while it plays Spotify here
    const t = this.track();
    if (typeof Mac !== 'undefined' && Mac.follow && Mac.g) Mac.follow();
  },
  // what the PDL-50 remembers per song: cue points, loop, tempo and pitch
  snap() { const s = this.st; return { semi: this.semi, cents: this.cents, a: s.a, b: s.b, loop: s.loop, slow: s.slow, speed: s.speed }; },
  remember() { // the last state of the song, kept as it is left
    const k = this.key(this.track()); if (!k) return;
    const m = this.snap(), mem = this.keys[k] && this.keys[k].mem;
    if (mem && mem.some(Boolean)) m.mem = mem;
    const plain = !m.mem && !m.semi && !m.cents && m.a == null && m.b == null && !m.slow && m.speed === .75;
    const old = JSON.stringify(this.keys[k] || null);
    if (plain) delete this.keys[k]; else this.keys[k] = m;
    if (JSON.stringify(this.keys[k] || null) !== old) store.set('ltPitch', this.keys);
  },
  setAll(m) { // cue points, loop, tempo and pitch from a remembered state
    const s = this.st, d = { semi: 0, cents: 0, a: null, b: null, loop: false, slow: false, speed: .75, ...m };
    this.semi = d.semi; this.cents = d.cents; s.a = d.a; s.b = d.b; s.loop = !!(d.loop && d.a != null && d.b != null); s.slow = d.slow; s.speed = d.speed;
    if (this.k) { this.k.semi.set(this.semi + 6, false); this.k.cents.set(this.cents, false); this.k.speed.set(Math.round((s.speed - .5) / .05), false); }
  },
  // a song comes up: its own settings back (keep = the song was already on before this version, keep what is set)
  loadPitch(keep) {
    const m = this.keys[this.key(this.track())];
    if (!m && keep) this.remember(); else this.setAll(m);
    this.apply();
  },
  // MEMORY 1-4 per song: a long press stores the state, a short press brings it back
  mems() { const r = this.keys[this.key(this.track())]; return r && r.mem || []; },
  memSave(i) {
    const k = this.key(this.track()); if (!k) return;
    const r = this.keys[k] || (this.keys[k] = this.snap());
    r.mem = r.mem || [null, null, null, null]; r.mem[i] = this.snap(); store.set('ltPitch', this.keys);
    A.click(null, .08); this.say('MEM ' + (i + 1) + ' STORED');
  },
  memLoad(i) {
    const m = this.mems()[i]; if (!this.track()) return;
    if (!m) { this.say('MEM ' + (i + 1) + ' EMPTY'); return; }
    this.dropCap(); this.setAll(m); this.save();
    if (this.playing) { const s = this.st; if (s.loop) this.seek(s.a); else if (this.isFile(this.track())) this.filePlay(this.pos()); }
    this.apply(); this.say('MEM ' + (i + 1));
  },
  say(t) { this.note = { t, at: performance.now() }; this.ui(); },
  setPitch(semi, cents) {
    if (this.isYt(this.track()) && (semi || cents)) { // the video's sound stays YouTube's own
      this.k.semi.set(6, false); this.k.cents.set(0, false); semi = cents = 0; this.say('KEY: NOT WITH YOUTUBE');
    }
    this.semi = semi; this.cents = cents; this.remember();
    this.apply(); this.ui();
  },

  // ---- position and transport
  heard(t) { const c = SP.cur; return t && c && !c.paused && c.uris.includes(t.uri); },
  pos() {
    const t = this.track();
    if (!this.playing || !t) return this.p;
    const c = this.cap;
    if (c && c.phase === 'play') return c.src ? c.a + (c.p0 + (A.now() - c.t0) * c.r) % (c.b - c.a) : this.p;
    if (this.isYt(t)) return YTW.id === t.yt ? YTW.time(this.p) : this.p;
    if (this.isFile(t)) { // own clock; inside a running loop the position wraps from OUT back to IN
      const f = this.fb; if (!f) return this.p;
      let x = f.p0 + (A.now() - f.t0) * f.r;
      if (f.loop && f.p0 < f.b && x >= f.b) x = f.a + (x - f.b) % (f.b - f.a);
      return Math.min(x, t.dur);
    }
    return this.heard(t) ? Math.max(0, SP.curMs() / 1000) : this.p;
  },
  filePlay(from) { // (re)start the file source at `from`, with the loop set as it stands
    this.fileStop();
    const t = this.track(), s = this.st; if (!this.isFile(t) || !A.ctx) return;
    const src = A.ctx.createBufferSource(); src.buffer = t.buf;
    const loop = s.loop && s.a != null && s.b != null && from < s.b;
    if (loop) { src.loop = true; src.loopStart = s.a; src.loopEnd = s.b; }
    const r = this.rate(); src.playbackRate.value = r;
    src.connect(this.mix); src.start(0, Math.min(from, t.dur));
    src.onended = () => { if (this.src === src && this.playing) this.step(1, true); };
    this.src = src; this.fb = { t0: A.now(), p0: from, loop, a: s.a, b: s.b, r };
  },
  // ---- SLOW with Spotify: keep the loop once, then loop it here
  spSlow() {
    const t = this.track(), s = this.st;
    return !!(s.slow && this.isSp(t) && s.loop && s.a != null && s.b != null && typeof Mac !== 'undefined' && Mac.carries('com.spotify.client'));
  },
  startCap() {
    const s = this.st, sr = A.ctx.sampleRate, pre = Math.min(1, s.a), lead = s.lat + pre;
    this.cap = { phase: 'rec', a: s.a, b: s.b, chunks: [], n: 0, skip: Math.round(lead * sr), len: Math.round((s.b - s.a) * sr) };
    this.cap.need = this.cap.skip + this.cap.len + Math.round(.02 * sr);
    this.tap.port.postMessage('start'); this.seek(s.a - pre); // from a little before IN, so the seam fade stays outside
    this.ui();
  },
  onCap(d) {
    const c = this.cap; if (!c || c.phase !== 'rec' || d.end) return;
    c.chunks.push(d); c.n += d.length / 2; if (c.n < c.need) return;
    this.tap.port.postMessage('stop');
    const sr = A.ctx.sampleRate, buf = A.ctx.createBuffer(2, c.len, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
    let f = 0;
    for (const ch of c.chunks) for (let i = 0; i < ch.length; i += 2, f++) { const k = f - c.skip; if (k >= 0 && k < c.len) { L[k] = ch[i]; R[k] = ch[i + 1]; } }
    const F = Math.min(Math.round(.006 * sr), c.len >> 2); // a short fade at both ends: no click where the loop closes
    for (let k = 0; k < F; k++) { const g = k / F; L[k] *= g; R[k] *= g; L[c.len - 1 - k] *= g; R[c.len - 1 - k] *= g; }
    c.chunks = null; c.buf = buf; c.phase = 'play';
    this.capPlay(c.a);
  },
  capPlay(at) { // (re)start the kept loop at song position `at`
    const c = this.cap; this.capStop(); if (!c || !c.buf || !A.ctx) return;
    const src = A.ctx.createBufferSource(), r = this.rate(); src.buffer = c.buf; src.loop = true; src.playbackRate.value = r;
    const off = clamp(at - c.a, 0, c.b - c.a - .01);
    src.connect(this.lane); src.start(0, off);
    Object.assign(c, { src, t0: A.now(), p0: off, r });
    const g = this.mix.gain; g.cancelScheduledValues(A.ctx.currentTime); A.ramp(g, 0); // Spotify itself is paused (spTarget)
    this.apply(); this.ui();
  },
  capStop() { const c = this.cap; if (c && c.src) { const s = c.src; c.src = null; try { s.stop(); } catch (e) {} } },
  dropCap() {
    const c = this.cap; if (!c) return;
    if (c.phase === 'play' && this.playing) this.p = this.pos();
    if (c.phase === 'rec' && this.tap) this.tap.port.postMessage('stop');
    this.capStop(); this.cap = null;
    if (A.ctx) { this.mix.gain.cancelScheduledValues(A.ctx.currentTime); A.ramp(this.mix.gain, 1); }
    this.apply();
  },
  setSlow(v) {
    this.st.slow = v; this.save();
    if (!v) this.dropCap();
    this.retime(); A.click(null, .06); this.ui();
  },
  setProf(v) { if (v.speed) { this.k.speed.set(Math.round((v.speed - .5) / .05), false); this.setSpeed(v.speed); } if (v.slow != null && !!v.slow !== !!this.st.slow) this.setSlow(!!v.slow); }, // a profile's settings
  setSpeed(v) { this.st.speed = v; this.save(); if (this.st.slow) this.retime(); this.ui(); },
  retime() { // the new speed takes effect at the current spot
    if (!this.playing) { this.apply(); return; }
    const c = this.cap;
    if (c && c.phase === 'play') this.capPlay(this.pos());
    else if (this.isFile(this.track())) this.filePlay(this.pos());
    this.apply();
  },
  fileStop() { if (this.src) { const s = this.src; this.src = null; s.onended = null; try { s.stop(); } catch (e) {} } },
  // what Spotify should play: the amp follows it like the other sources (SP.target)
  spTarget() {
    const t = this.track();
    if (!this.st.power || !this.playing || !this.isSp(t) || (this.cap && this.cap.phase === 'play')) return null;
    return { uri: t.uri, dur: t.dur, ms: this.pos() * 1000, rate: 1 };
  },
  seek(sec) {
    const t = this.track(); if (!t) return;
    sec = clamp(sec, 0, this.dur(t) - .05);
    const c = this.cap;
    if (c && c.phase === 'play' && sec >= c.a && sec < c.b) { if (this.playing) this.capPlay(sec); else this.p = sec; return; } // inside the kept loop
    if (c && c.phase === 'play') this.dropCap();
    if (this.isYt(t)) { this.p = sec; if (YTW.id === t.yt) YTW.seek(sec); this.jumpUntil = performance.now() + 250; return; }
    if (!this.playing) { this.p = sec; return; }
    if (this.isFile(t)) { this.filePlay(sec); return; }
    const lat = this.st.lat;
    SP.jump(sec * 1000, lat); this.p = sec; this.jumpUntil = performance.now() + 500;
    if (typeof Mac !== 'undefined' && Mac.carries('com.spotify.client') && A.ctx) { // fade over the seam
      const g = this.mix.gain, at = A.ctx.currentTime;
      g.cancelScheduledValues(at); g.setValueAtTime(1, at + Math.max(0, lat - .05)); g.linearRampToValueAtTime(0, at + lat);
      g.setValueAtTime(0, at + lat + .08); g.linearRampToValueAtTime(1, at + lat + .14);
    }
  },
  learn(err) { this.st.lat = clamp(this.st.lat + err * .5, .02, .8); this.save(); }, // err > 0: the jump landed later than assumed
  frame() {
    if (!this.st.power || !this.playing) return;
    const t = this.track(); if (!t || this.isFile(t)) return; // files loop by themselves
    const s = this.st, now = performance.now();
    if (this.isYt(t)) { // the video: jump back to IN just before OUT (YouTube's jumps land within a frame or two)
      YTW.sync(this.rate(), YTW.level());
      const p = this.pos(); this.p = p;
      if (s.loop && s.a != null && s.b != null && now > this.jumpUntil && p >= s.b - .03 && p < s.b + 2) this.seek(s.a);
      return;
    }
    if (this.cap && (!this.spSlow() || this.cap.a !== s.a || this.cap.b !== s.b)) this.dropCap(); // loop or SLOW changed: listen again
    if (this.cap) { this.p = this.pos(); return; }
    if (this.spSlow() && this.tap && this.heard(t) && now > this.jumpUntil) { this.startCap(); return; }
    const p = this.pos(); this.p = p;
    if (s.loop && s.a != null && s.b != null && this.heard(t) && now > this.jumpUntil && p >= s.b - s.lat && p < s.b + 2) { this.seek(s.a); return; }
    if (p >= t.dur - .3 && now > this.jumpUntil) this.step(1, true); // song over: on to the next (Spotify plays one at a time)
  },
  step(d, auto) {
    const l = this.st.list; if (!l) return;
    if (d < 0 && this.pos() > 3) { this.seek(0); return; } // |◀◀ restarts the song first
    const i = this.st.idx + d;
    if (i < 0 || i >= l.tracks.length) { if (auto) { this.stop(); this.st.idx = 0; this.p = 0; this.loadPitch(); this.save(); } return; }
    this.dropCap(); this.st.idx = i; this.p = 0; this.jumpUntil = performance.now() + 800; this.loadPitch(); this.save();
    this.begin(0);
    this.ui();
  },
  begin(from) { // the title now on starts here: a file from its buffer, a video in its window
    const t = this.track();
    if (this.playing && this.isFile(t)) this.filePlay(from); else this.fileStop();
    if (this.isYt(t)) { if (!YTW.show(t.yt, from, this.playing)) { this.playing = false; this.say('ALLOW POPUP'); } }
    else if (YTW.id) YTW.pause();
  },
  // the whole list: the playing title marked, remembered pitch shown, a click plays that title
  showList() {
    const l = this.st.list;
    if (!this.st.power) return;
    if (!l) { this.load('playlist'); return; }
    const sg = v => (v > 0 ? '+' : '−') + Math.abs(v);
    listMenu($('#ltShow'), l.name + ' · ' + _t.n(l.tracks.length, '{n} track', '{n} tracks'), l.tracks.map((t, i) => {
      const k = this.keys[this.key(t)] || {}, x = [];
      if (k.semi || k.cents) x.push('KEY ' + (k.semi ? sg(k.semi) : '±0') + (k.cents ? ' ' + sg(k.cents) + ' Cent' : ''));
      if (k.a != null) x.push('LOOP ' + fmtTime(k.a) + (k.b != null ? '–' + fmtTime(k.b) : ''));
      if (k.slow) x.push('TEMPO ' + Math.round(k.speed * 100) + ' %');
      if (k.mem && k.mem.some(Boolean)) x.push('MEM ' + k.mem.map((m, j) => m ? j + 1 : '').filter(Boolean).join(' '));
      return { label: (i === this.st.idx ? '▶ ' : '') + (i + 1) + '. ' + t.title,
        sub: [fmtTime(t.dur), ...x].join(' · '), action: () => this.go(i) };
    }), this.st.idx, [{ label: _t('List in a window of its own ⧉'), sub: _t('stays open beside the stack, any size (also: hold LIST)'), action: () => this.listWin() }]);
  },
  // the list in a window of its own (list.html, FR-18): beside the stack, freely sized, the player stays in use
  listWin() {
    if (this.lw && !this.lw.closed) { this.lw.focus(); return this.lw; }
    let g = store.get('listWin', null); if (!g || !(g.w > 150)) g = { w: 420, h: 560 };
    const f = 'popup=yes,width=' + Math.round(g.w) + ',height=' + Math.round(g.h) + (Number.isFinite(g.x) ? ',left=' + Math.round(g.x) + ',top=' + Math.round(g.y) : '');
    const w = this.lw = window.open('list.html', 'kayato-list', f);
    clearInterval(this.lwT); // the window has no opener: tell it where the player is, once its page has loaded
    this.lwT = setInterval(() => { if (!w || w.closed) { clearInterval(this.lwT); return; } try { if (w.document.readyState !== 'loading' && w.host !== window) { w.player = this; w.host = window; } } catch (e) {} }, 100);
    return w;
  },
  go(i) {
    const l = this.st.list; if (!l || i < 0 || i >= l.tracks.length) return;
    this.dropCap(); this.st.idx = i; this.p = 0; this.jumpUntil = performance.now() + 800; this.loadPitch(); this.save();
    this.playing = true; this.begin(0);
    this.apply(); this.ui();
  },
  stop() { // a kept Spotify loop stays kept over a pause
    this.p = this.pos(); const c = this.cap;
    if (c && c.phase === 'rec') this.dropCap(); else this.capStop();
    this.playing = false; this.fileStop(); if (this.isYt(this.track())) YTW.pause(); this.apply();
  },
  clear() { this.st.a = this.st.b = null; this.st.loop = false; this.save(); },
  play() {
    if (!this.st.power) return;
    const t = this.track();
    if (!t) { this.load('playlist'); return; }
    A.init();
    if (this.playing) this.stop();
    else {
      if (this.isSp(t) && !SP.device) { SP.ready($('#ltPlay')).then(ok => { if (ok && !this.playing) this.play(); }); return; } // Spotify not connected yet (e.g. after a restart)
      this.playing = true;
      if (this.isYt(t)) { this.begin(this.p); this.ui(); return; }
      if (this.isFile(t)) this.filePlay(this.p);
      else if (this.cap && this.cap.phase === 'play' && this.spSlow() && this.p >= this.cap.a && this.p < this.cap.b) this.capPlay(this.p);
      else this.dropCap();
      this.apply();
    }
    this.ui();
  },
  use(list, idx = 0) { // a new playlist, album, set of files or videos
    this.pending = null;
    this.fileStop(); this.dropCap();
    this.st.list = list; this.st.idx = idx; this.p = 0; this.loadPitch();
    this.playing = true; this.begin(0);
    this.save(); this.apply(); this.ui();
  },
  async load(kind) {
    if (!this.st.power) return;
    const anchor = $('#ltDisplay');
    if (!await SP.ready(anchor)) return;
    const l = await SP.pick(anchor, kind, undefined, this.recent[kind]);
    if (l && l.ref) this.addRecent(kind, { ...l.ref, id: l.ref.kind + ':' + l.ref.id, sid: l.ref.id, sub: l.ref.sub || l.artist || '' });
    if (l && l.tracks.length) this.use({ name: l.name, artist: l.artist || '', kind, tracks: l.tracks }); // kind: which source key lights
  },
  // FILES: with earlier choices a menu (they stay in IndexedDB), else straight to the file dialog
  files() {
    if (!this.st.power) return;
    A.init();
    const rc = this.recent.file || [];
    if (!rc.length) { this.filesPick(); return; }
    const n = l => _t.n(l.length, '{n} file', '{n} files');
    searchMenu($('#ltFiles'), _t('Own files'), {
      ownTitle: _t('New'), placeholder: _t('Search for a title'),
      recent: rc.map(r => ({ label: r.name, sub: n(r.keys) + (r.keys.length > 1 ? ' · ' + r.keys.slice(1, 3).map(k => k.title).join(', ') + (r.keys.length > 3 ? ' …' : '') : ''), action: () => this.filesAgain(r) })),
      load: () => Promise.resolve([{ label: _t('Choose files …'), sub: _t('MP3, WAV, OGG … (several at once)'), action: () => this.filesPick() }])
    });
  },
  async filesPick() {
    const f = await pickFiles(true); if (!f.length) return;
    this.msg = 'LOADING ' + f.length + ' FILE' + (f.length > 1 ? 'S' : ''); this.ui();
    const t = await decodeFiles(f); this.msg = null;
    if (t.length) { t.forEach(x => Media.put(x.key, x.file)); this.pending = null; this.fileRecent(t); this.use({ name: 'MY FILES', files: true, kind: 'file', tracks: t }); } else this.ui();
  },
  fileRecent(t) { const keys = t.map(({ key, title, artist }) => ({ key, title, artist })); this.addRecent('file', { id: keys.map(k => k.key).join('|'), name: t[0].title + (t.length > 1 ? ' …' : ''), keys }); },
  async filesAgain(r) {
    this.msg = 'LOADING ' + r.keys.length + ' FILE' + (r.keys.length > 1 ? 'S' : ''); this.ui();
    const t = await Media.files(r.keys); this.msg = null;
    if (!t.length) { this.recent.file = this.recent.file.filter(x => x.id !== r.id); store.set('ltRecent', this.recent); this.ui(); return; } // the files are gone
    this.fileRecent(t); this.use({ name: 'MY FILES', files: true, kind: 'file', tracks: t });
  },
  // YOUTUBE: a pasted link, the favourites (☆/★ on every row) or a search (with the user's own API key)
  ytPick() {
    if (!this.st.power) return;
    const sub = v => [v.dur ? fmtTime(v.dur) : '', v.channel || '', v.link ? 'Link' : ''].filter(Boolean).join(' · ');
    const item = (v, label) => ({ label: label || v.title || v.yt, sub: sub(v), action: () => this.ytUse(v), star: { on: YTW.isFav(v.yt), toggle: () => YTW.toggleFav(v) } });
    const t = this.track(), cur = this.isYt(t) && !YTW.isFav(t.yt) ? [item(t, _t('Playing: ') + (t.title || t.yt))] : null;
    const k = YTW.key();
    searchMenu($('#ltYt'), _t('YouTube video'), {
      ownTitle: _t('Favourites'), searchTitle: 'YouTube', placeholder: k ? _t('Paste a YouTube link or search') : _t('Paste a YouTube link'),
      load: () => Promise.resolve(YTW.favs.map(v => item(v))), top: cur, recent: (this.recent.yt || []).map(r => item(r.v)),
      search: q => YTW.search(q).then(l => l.map(v => item(v))),
      foot: [{ label: k ? _t('YouTube search: change the API key') : _t('Set up YouTube search …'), sub: _t('your own key for the YouTube Data API v3 (Google Cloud); without a key: paste a link'),
        action: () => ask($('#ltYt'), _t('YouTube API key (empty: none)'), k, 80, v => store.set('ytKey', v), true) }]
    });
  },
  ytUse(v) { // a favourite plays within the favourites (◀◀ ▶▶ step through them), anything else on its own
    A.init();
    this.addRecent('yt', { id: v.yt, v: { yt: v.yt, title: /^Video /.test(v.title || '') ? '' : v.title || '', dur: v.dur || 0, channel: v.channel || '' } });
    const i = YTW.favs.findIndex(f => f.yt === v.yt);
    if (i >= 0) this.use({ name: 'YouTube favourites', kind: 'yt', tracks: YTW.favs.map(f => ({ ...f })) }, i);
    else this.use({ name: 'YouTube', kind: 'yt', tracks: [{ yt: v.yt, title: /^Video /.test(v.title) ? '' : v.title, dur: v.dur || 0 }] });
  },
  ytInfo() { // title and length from the player
    const t = this.track(); if (!this.isYt(t) || YTW.id !== t.yt) return;
    const title = YTW.title(), dur = YTW.dur();
    if ((title && title !== t.title) || (dur && Math.abs(dur - (t.dur || 0)) > .5)) {
      if (title) t.title = title; if (dur) t.dur = dur;
      YTW.learn(t); this.save(); this.ui();
      const r = (this.recent.yt || []).find(x => x.id === t.yt); if (r) { r.v = { ...r.v, title: t.title || r.v.title, dur: t.dur || r.v.dur }; store.set('ltRecent', this.recent); }
    }
  },
  ytState(d) { // the video window: its own play/pause keys count too; the end of the video moves on
    const t = this.track(); if (!this.isYt(t) || YTW.id !== t.yt) return;
    if (d === 1 || d === 2 || d === 5) this.ytInfo();
    if (d === 1 && !this.st.power) YTW.pause(); // the PDL-50 is off: its video stays still
    else if (d === 1 && !this.playing) { this.playing = true; this.ui(); }
    else if (d === 2 && this.playing && performance.now() > this.jumpUntil) { this.p = this.pos(); this.playing = false; this.ui(); }
    else if (d === 0 && this.playing) this.step(1, true);
    else if (d === -2) { this.playing = false; this.say(YTW.err === 101 || YTW.err === 150 ? 'VIDEO NOT EMBEDDABLE' : 'VIDEO NOT AVAILABLE'); }
    else if (d === -3 && this.playing) { this.p = this.pos(); this.playing = false; this.ui(); }
  },
  cueIn() {
    if (!this.track()) return;
    const s = this.st; s.a = Math.round(this.pos() * 100) / 100;
    if (s.b != null && s.b <= s.a + .2) { s.b = null; s.loop = false; }
    this.save(); if (this.playing && this.isFile(this.track()) && this.fb.loop) this.filePlay(this.pos()); this.ui();
  },
  cueOut() {
    const s = this.st; if (s.a == null) { this.say('CUE IN FIRST'); return; } // IN first
    const p = Math.round(this.pos() * 100) / 100; if (p <= s.a + .2) return;
    s.b = p; s.loop = true; this.save();
    if (this.playing) this.seek(s.a);
    this.ui();
  },
  toggleLoop() {
    const s = this.st; if (s.a == null || s.b == null) return;
    s.loop = !s.loop; this.save();
    if (this.playing) { if (s.loop) this.seek(s.a); else if (this.isFile(this.track())) this.filePlay(this.pos()); } // RELOOP: back to IN; EXIT: play on
    this.ui();
  },
  nudge(k, d) {
    const s = this.st, t = this.track(); if (s[k] == null || !t) return;
    const v = clamp(Math.round((s[k] + d) * 100) / 100, 0, this.dur(t));
    if (k === 'a' ? s.b != null && v > s.b - .2 : v < s.a + .2) return;
    s[k] = v; this.save();
    if (this.playing && this.isFile(t) && this.fb && this.fb.loop) this.filePlay(this.pos()); // the file loop takes the new point at once
    this.ui();
  },
  setPower(v) { this.st.power = v; if (!v) this.stop(); A.click(null, .1); this.save(); this.apply(); this.ui(); },

  ui() {
    const s = this.st, t = this.track(), p = this.pos(), on = s.power;
    $('#lt').classList.toggle('off', !on);
    led('#ltPowerLed', on); led('#ltLoopLed', on && s.loop); led('#ltSlowLed', on && s.slow);
    const f = x => fmtTime(x) + '.' + Math.floor((x % 1) * 10);
    $('#ltTrack').textContent = t ? String(s.idx + 1).padStart(2, '0') : '--';
    $('#ltTime').textContent = t ? fmtTime(p).padStart(5, ' ') : '-:--';
    $('#ltTitle').textContent = this.msg || (t ? t.title || (this.isYt(t) ? 'VIDEO ' + t.yt : '') : (on ? 'SELECT SOURCE' : ''));
    $('#ltList').textContent = s.list ? s.list.name + (s.list.artist ? ' · ' + s.list.artist : '') + ' · ' + s.list.tracks.length + (s.list.kind === 'yt' ? ' VIDEO' + (s.list.tracks.length > 1 ? 'S' : '') : ' TRACKS') : 'SPOTIFY · FILES · YOUTUBE';
    $('#ltA').textContent = s.a != null ? 'IN ' + f(s.a) : 'IN -:--.-';
    $('#ltB').textContent = s.b != null ? 'OUT ' + f(s.b) : 'OUT -:--.-';
    const sg = (v, u) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v) + u;
    const yt = this.isYt(t), spotNoTap = this.isSp(t) && this.semi + this.cents && !(typeof Mac !== 'undefined' && Mac.active);
    const sp = this.isSp(t), mac = typeof Mac !== 'undefined' && Mac.active, slow = s.slow;
    const note = spotNoTap || (slow && sp && !mac) ? 'MAC SOUND ONLY' : slow && sp && !(s.loop && s.a != null && s.b != null) ? 'SLOW: SET A LOOP'
      : this.cap && this.cap.phase === 'rec' ? 'LEARNING LOOP' : t && (this.semi || this.cents) ? 'REMEMBERED' : yt && YTW.id === t.yt && !YTW.alive() ? 'WINDOW CLOSED' : '';
    const tempo = yt ? (YTW.player() ? YTW.rate : 1) : s.speed; // YouTube may round the speed: shown as it plays
    const nt = this.note && performance.now() - this.note.at < 2000 ? this.note.t : '';
    $('#ltKey').textContent = 'KEY ' + sg(this.semi, '') + '  FINE ' + sg(this.cents, ' CENT') + (slow || (yt && Math.abs(tempo - 1) > .01) ? '  TEMPO ' + Math.round(tempo * 100) + '%' : '') + (nt || note ? '  · ' + (nt || note) : '');
    const vi = (id, v) => $(id).classList.toggle('on', on && !!v);
    vi('#ltViPlay', this.playing); vi('#ltViPause', t && !this.playing); vi('#ltViLoop', s.loop);
    vi('#ltViA', s.a != null); vi('#ltViB', s.b != null);
    // the source keys: a red LED behind the key of the source the list came from
    const src = s.list ? (s.list.files ? 'file' : s.list.kind) : null;
    [['#ltPlaylist', 'playlist'], ['#ltAlbum', 'album'], ['#ltSong', 'track'], ['#ltFiles', 'file'], ['#ltYt', 'yt']].forEach(([id, k]) => $(id).classList.toggle('lit', on && src === k));
    vi('#ltViSp', t ? this.isSp(t) : SP.auth); vi('#ltViFile', this.isFile(t)); vi('#ltViYt', yt); vi('#ltViLine', Amp.INPUTS[Amp.st.input] === 'line'); vi('#ltViSlow', s.slow);
    const mm = this.mems(); for (let i = 0; i < 4; i++) vi('#ltViM' + (i + 1), mm[i]); vi('#ltViMem', mm.some(Boolean));
    // position bar with the loop marked
    const c = this.cv || (this.cv = $('#ltBar').getContext('2d')), W = $('#ltBar').width, H = 14;
    c.clearRect(0, 0, W, H);
    if (!on) return;
    const dur = t ? t.dur || Math.max(1, p * 1.25) : 1, x = v => Math.round(clamp(v / dur, 0, 1) * (W - 2)) + 1;
    c.fillStyle = 'rgba(80,240,210,.1)'; for (let i = 0; i < W; i += 4) c.fillRect(i, 5, 2, 4);
    c.shadowColor = 'rgba(40,230,200,.8)'; c.shadowBlur = 4; c.fillStyle = '#52f0d4';
    if (t) for (let i = 0; i < x(p); i += 4) c.fillRect(i, 5, 2, 4);
    if (s.a != null) c.fillRect(x(s.a) - 1, 0, 2, H);
    if (s.b != null) { c.fillRect(x(s.b) - 1, 0, 2, H); if (s.loop) c.fillRect(x(s.a), 0, x(s.b) - x(s.a), 2); }
    c.shadowBlur = 0;
  },
  init() {
    on('#ltPower', () => this.setPower(!this.st.power));
    on('#ltPlaylist', () => this.load('playlist'));
    on('#ltAlbum', () => this.load('album'));
    on('#ltSong', () => this.load('track'));
    on('#ltFiles', () => this.files());
    on('#ltYt', () => this.ytPick());
    { // LIST: short = the list with a search field, held 0.8 s = the list in a window of its own
      const el = $('#ltShow'); let tm = null, done = false; el.classList.add('ctl');
      el.addEventListener('pointerdown', e => { if (e.button) return; A.init(); done = false; tm = setTimeout(() => { tm = null; done = true; this.listWin(); }, 800); });
      el.addEventListener('pointerup', () => { if (tm) { clearTimeout(tm); tm = null; if (!done) this.showList(); } });
      el.addEventListener('pointerleave', () => { if (tm) { clearTimeout(tm); tm = null; } });
    }
    on('#ltPrev', () => this.st.power && this.step(-1));
    on('#ltNext', () => this.st.power && this.step(1));
    on('#ltPlay', () => this.play());
    on('#ltIn', () => this.st.power && this.cueIn());
    on('#ltOut', () => this.st.power && this.cueOut());
    on('#ltLoop', () => this.st.power && this.toggleLoop());
    on('#ltSlow', () => this.st.power && this.setSlow(!this.st.slow));
    for (let i = 0; i < 4; i++) { // short: recall, held 0.8 s: store
      const el = $('#ltMem' + (i + 1)); let tm = null, done = false;
      el.classList.add('ctl');
      el.addEventListener('pointerdown', e => { if (!this.st.power || e.button) return; A.init(); done = false; tm = setTimeout(() => { tm = null; done = true; this.memSave(i); }, 800); });
      el.addEventListener('pointerup', () => { if (tm) { clearTimeout(tm); tm = null; if (!done) this.memLoad(i); } });
      el.addEventListener('pointerleave', () => { if (tm) { clearTimeout(tm); tm = null; } });
    }
    on('#ltClear', () => { if (!this.st.power) return; this.clear(); if (this.playing && this.isFile(this.track())) this.filePlay(this.pos()); this.ui(); });
    on('#ltInL', () => this.nudge('a', -.05)); on('#ltInR', () => this.nudge('a', .05));
    on('#ltOutL', () => this.nudge('b', -.05)); on('#ltOutR', () => this.nudge('b', .05));
    on('#ltBar', e => { const t = this.track(); if (!this.st.power || !t || !t.dur) return; const r = e.currentTarget.getBoundingClientRect(); this.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * t.dur); this.ui(); });
    // KEY: whole semitones ±6; FINE: cents ±50 (wheel/arrows 1 cent, dragging with Shift ten times finer)
    const sg = v => v > 0 ? '+' : v < 0 ? '−' : '±';
    this.k = {
      semi: Knob($('#ltSemi'), { steps: 13, value: 6, def: 6, onChange: v => this.setPitch(v - 6, this.cents), fmt: v => 'KEY ' + sg(v - 6) + Math.abs(v - 6) + _t(' semitones') }),
      cents: Knob($('#ltCents'), { min: -50, max: 50, value: 0, def: 0, detent: 0, detentW: .5, step: 1, sens: 400, onChange: v => this.setPitch(this.semi, Math.round(v)), fmt: v => 'FINE ' + sg(v) + Math.abs(Math.round(v)) + ' Cent' })
    };
    this.k.speed = Knob($('#ltSpeed'), { steps: 11, value: Math.round((this.st.speed - .5) / .05), def: 5, onChange: v => this.setSpeed(Math.round(50 + v * 5) / 100), fmt: v => 'TEMPO ' + (50 + v * 5) + ' %' });
    ringLabels($('#ltSpeed'), ['50', '', '', '', '', '75', '', '', '', '', '100'], -135, 135, 11, i => this.k.speed.set(i), { ticks: true, size: 6 });
    ringLabels($('#ltSemi'), ['−6', '', '', '−3', '', '', '0', '', '', '+3', '', '', '+6'], -135, 135, 13, i => this.k.semi.set(i), { ticks: true, size: 6.5 });
    ringLabels($('#ltCents'), ['−50', '', '0', '', '+50'], -135, 135, 11, i => this.k.cents.set((i - 2) * 25), { ticks: true, size: 6 });
    if (this.st.power) this.st.power = false; // like the other units: starts switched off
    const l = this.st.list; // own files from last time: decoded again from IndexedDB
    if (l && l.files && !l.tracks) {
      this.pending = l; this.st.list = null;
      Media.files(l.keys).then(t => { if (!t.length || this.st.list) return; this.st.list = { name: l.name, files: true, tracks: t }; this.pending = null; this.st.idx = Math.min(this.st.idx, t.length - 1); this.loadPitch(true); this.ui(); });
    }
    this.loadPitch(true); this.ui();
  }
};
A.devices.push(LT);
