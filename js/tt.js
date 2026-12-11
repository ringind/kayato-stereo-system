'use strict';
/* KAYATO PL-333: belt-drive turntable with auto lead-in, auto return, cueing, 33/45 rpm, dust cover */
const TT = {
  // arm geometry after the real PL-333 (pivot about 211 mm from the spindle, effective length about 226 mm; 1.5 units per mm)
  // K, O: the drawing is scaled up and moved inside the plinth, so the platter fills it as on the photos (these units stay);
  // the pivot stands further right, at the same distance from the spindle; SL: where the sleeve lies
  W: 1140, H: 560, K: 1, O: { x: -170, y: 0 }, C: { x: 430, y: 280 }, P: { x: 710, y: 132 }, L: 339, REST: 90, SL: { x: 1050, y: 282 }, SLV_BLEND: 'normal', SLV_OP: 1,
  R0: 224, RK: 129, D25: 1500, RUN: 78, // an LP reaches the platter's silver rim
  cfg: store.get('tt', { speed: 33, size: 30, lid: false, print: true }), // lid: the dust cover, open or shut; print: TITLE switch (artist and title on sleeve and label)
  WEAR: 5, // sleeve wear pictures per size: the first one (sleeve-lp.webp) and four more (sleeve-lp-1 … -4.webp)
  get print() { return this.cfg.print !== false; },
  power: false, motor: false, cueUp: false, rpm: 0, rot: 0, theta: 90, lift: 0, liftT: 0, auto: null, autoTarget: null, lidOpen: false, t: 0, runout: 0, wasDown: false, // theta starts at REST
  get noise() { return typeof this.cfg.noise === 'number' ? clamp(this.cfg.noise, 0, 1) : .5; }, // NOISE slider : surface noise level
  save() { store.set('tt', this.cfg); },
  setProf(v) { const { lid, ...rest } = v; Object.assign(this.cfg, rest); this.save(); this.ui(); }, // a profile's settings (the dust cover stays as it is)
  fileLP(t) { const sd = x => ({ segs: [{ start: 2, dur: x.dur, buf: x.buf, title: x.title }], dur: x.dur + 2 }); const ar = [...new Set(t.map(x => x.artist).filter(Boolean))]; const pic = x => x && x.pic ? this.picUrl(x) : '', covers = { A: pic(t[0]), B: pic(t[1]) }; return { title: t[0].title, name: t[0].title, artist: ar.length > 1 ? 'Various Artists' : ar[0] || '', cover: covers.A || covers.B, covers, color: '#1f4f8f', rpm: t.length === 1 ? 45 : 33.33, size: t.length === 1 ? 17 : 30, side: 'A', sides: { A: sd(t[0]), B: t[1] ? sd(t[1]) : { segs: [], dur: 0 } } }; },
  // the cover inside an own MP3 file (ID3 APIC) as a picture address, one per file and kept while the app runs
  picUrl(x) { const m = this._pics || (this._pics = new Map()); if (!m.has(x.key)) m.set(x.key, URL.createObjectURL(x.pic)); return m.get(x.key); },
  keep(r) { if (r) this.media = r; if (this.media) Media.save('tt', { ...this.media, side: this.rec ? this.rec.side : 'A', wear: this.rec ? this.rec.wear : 0 }); },
  // the record goes on the platter, and onto the list "Zuletzt gewählt"
  fileRec(t) { this.putOn(this.fileLP(t), () => { this.keep({ kind: 'files', files: t }); Recent.add('tt', Recent.files(t)); }); },
  spRec(a) { this.putOn(this.spLP(a), () => { this.keep({ kind: 'sp', album: { name: a.name, artist: a.artist, cover: a.cover, tracks: a.tracks.map(({ title, dur, uri }) => ({ title, dur, uri })) } }); Recent.add('tt', Recent.sp(a)); }); },
  async spSingle(a) { // one song: a single, in the single's sleeve if Spotify has it as a single, else in the album's
    if (a.ref && a.ref.kind === 'track') { try { a.cover = (await SP.singleCover(a.ref.id)) || a.cover; } catch (e) {} }
    this.spRec(a);
  },
  async again(e) { // an earlier record: the same files, or the Spotify album fresh
    if (e.files) { const t = await Media.files(e.files); if (t.length) this.fileRec(t); else { Recent.drop('tt', e.id); popup($('#ttPlate'), _t('Files no longer there'), () => {}); } return; }
    if (!await SP.ready($('#ttPlate'))) return;
    try { const a = await SP.byRef(e.ref); if (a.tracks.length) e.ref.kind === 'track' ? this.spSingle(a) : this.spRec(a); } catch (err) { popup($('#ttPlate'), 'Spotify: ' + err.message, () => {}); }
  },
  restore() { // the record that lay on the platter last time, on the same side
    const r = this.media = Media.load('tt') || { kind: 'none' };
    const side = rec => { if (rec && r.side) rec.side = r.side; if (rec) rec.wear = r.wear | 0; return rec; };
    if (r.kind === 'none' || r.kind === 'demo') this.rec = null; // the demo LP is gone
    else if (r.kind === 'sp') this.rec = side(this.spLP(r.album));
    else if (r.kind === 'files') { this.rec = null; Media.files(r.files).then(t => { if (t.length && !this.rec) { this.rec = side(this.fileLP(t)); this.drawRecord(); } }); }
  },
  spLP(a) { // split the album over two sides by running time; what does not fit on vinyl is left off
    const total = a.tracks.reduce((s, t) => s + t.dur, 0), mk = list => { let t = 2; const segs = list.map(x => { const s = { start: t, dur: x.dur, sp: x.uri, title: x.title }; t += x.dur + 3; return s; }); return { segs, dur: Math.max(0, t - 3) }; };
    const A = [], B = []; let acc = 0, one = a.tracks.length <= 2; // up to two songs: a single, the first on side A, the second on side B
    if (one) { A.push(a.tracks[0]); if (a.tracks[1]) B.push(a.tracks[1]); }
    else for (const t of a.tracks) { if (acc + t.dur / 2 <= total / 2 && acc + t.dur <= 1680) { A.push(t); acc += t.dur; } else if (B.reduce((s, x) => s + x.dur, 0) + t.dur <= 1680) B.push(t); }
    if (!A.length) A.push(a.tracks[0]);
    const ar = [...new Set(a.tracks.map(t => (t.title.split(' – ')[1] || '').split(',')[0].trim()).filter(Boolean))];
    return { title: a.name.toUpperCase().slice(0, 18), name: a.name, artist: a.artist || (ar.length === 1 ? ar[0] : ar.length ? 'Various Artists' : ''), cover: a.cover, color: '#1db954', rpm: one ? 45 : 33.33, size: one ? 17 : 30, side: 'A', sides: { A: mk(A), B: mk(B) } };
  },
  get side() { return this.rec && this.rec.sides[this.rec.side]; },
  // the needle sits under the black mark in the middle of the stylus guard; HS: the cartridge plate's frame (at L + x, turned a°), needle at (nx, ny) in it
  HS: { x: -34, a: 27, nx: 38.6, ny: -15 },
  get tip() { const h = this.HS, a = h.a * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { x: this.L + h.x + h.nx * c - h.ny * s, y: h.nx * s + h.ny * c }; },
  stylus(th) { const a = th * Math.PI / 180, T = this.tip, c = Math.cos(a), s = Math.sin(a); return { x: this.P.x + T.x * c - T.y * s, y: this.P.y + T.x * s + T.y * c }; },
  radius(th) { const s = this.stylus(th); return Math.hypot(s.x - this.C.x, s.y - this.C.y); },
  thetaOf(r) { let a = this.REST, b = this.REST + 65; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (this.radius(m) > r) a = m; else b = m; } return (a + b) / 2; },
  // the record's size: one or two songs (Spotify) are a 17 cm single (out to the third ring of the mat from inside, big hole), anything else a 30 cm LP (out to the silver rim)
  // the grooves fill each side from the lead-in to just before the run-out, as cut: the bare vinyl is never wider than the platter's rim
  get g() { const D = this.side ? this.side.dur : 0; return this.rec && this.rec.size === 17 ? { R0: 151, K: (151 - 74) / Math.max(60, D), RUN: 70, OUT: 156, LBL: 60 } : { R0: this.R0, K: (this.R0 - this.RUN - 4) / Math.max(60, D), RUN: this.RUN, OUT: 230, LBL: 72 }; },
  rOf(t) { const D = this.side ? this.side.dur : 0, G = this.g; if (t <= D) return G.R0 - t * G.K; const rEnd = G.R0 - D * G.K; return Math.max(G.RUN, rEnd - (t - D) / 3 * (rEnd - G.RUN)); },
  tOf(r) { const G = this.g; return (G.R0 - r) / G.K; },
  attach(ctx) {
    this.out = ctx.createGain();
    this.prog = ctx.createGain(); this.prog.connect(this.out);
    this.player = new Timeline(this.prog);
    this.crG = ctx.createGain(); this.crG.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
    A.loop(A.crackle, lp); lp.connect(this.crG); this.crG.connect(this.out);
    // Spotify heard through the Mac tap (as with the PDL-50): it enters here and runs through a pitch shifter,
    // so the wrong speed sounds four semitones off with Spotify too (its tempo cannot change, only the pitch)
    this.mac = ctx.createGain(); this.macDry = ctx.createGain(); this.macWet = ctx.createGain(); this.macWet.gain.value = 0;
    this.mac.connect(this.macDry);
    ctx.audioWorklet.addModule('js/pitch-worklet.js').then(() => {
      this.shift = new AudioWorkletNode(ctx, 'pitch-shift', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
      this.mac.connect(this.shift); this.shift.connect(this.macWet);
    }).catch(e => console.warn('PL-333 pitch', e));
  },
  wire() { this.macDry.connect(Amp.inj.phono); this.macWet.connect(Amp.inj.phono); }, // behind the PHONO socket, like the Mac sound of other units
  pitch(r) { // Spotify through the shifter: 1 = straight through (the shifter colours the sound a little)
    if (!this.shift || Math.abs(r - (this._pr || 1)) < .002) return;
    this._pr = r; const on = Math.abs(r - 1) > .002;
    this.shift.parameters.get('ratio').value = r; A.ramp(this.macDry.gain, on ? 0 : 1); A.ramp(this.macWet.gain, on ? 1 : 0);
  },
  thump(v = .5) {
    if (!A.ctx) return;
    const ctx = A.ctx, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + .12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .18);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + .2);
  },
  start() {
    if (!this.power || this.fx) return; // not while a record is being put on
    if (this.motor) { this.stopArm(); return; }
    this.motor = true;
    if (Math.abs(this.theta - this.REST) < 1 && this.rec) { // auto lead-in
      // SIZE right: the needle lands just before the first track (a short lead-in, then the music); set wrong, it misses the record
      const s0 = this.side && this.side.segs[0], fits = this.cfg.size === this.rec.size && s0;
      this.auto = 'lead'; this.liftT = 1; this.cueT = fits ? Math.max(0, s0.start - .4) : null;
      this.autoTarget = fits ? this.thetaOf(this.rOf(this.cueT)) : this.thetaOf((this.cfg.size === 17 ? 151 : this.R0) + 3);
    }
    this.ui();
  },
  stopArm() { // stop: lift, return to rest, motor off
    this.motor = false; this.cueT = null;
    if (Math.abs(this.theta - this.REST) > .5) { this.auto = 'ret'; this.liftT = 1; this.autoTarget = this.REST; }
    this.ui();
  },
  curTrack() { // the track under the needle while it is down on the record (in the pause before a track: that track); -1 otherwise
    const segs = this.side ? this.side.segs : [], r = this.radius(this.theta), G = this.g;
    if (!this.rec || this.lift > .04 || r > G.OUT + 2 || r < G.RUN - 2 || this.t > this.side.dur) return -1;
    let i = -1; segs.forEach((s, k) => { if (this.t >= s.start - 3) i = k; }); return i;
  },
  ytText() { // YT SEARCH: the track under the needle, else the record
    const r = this.rec; if (!r) return '';
    const i = this.curTrack(), s = i >= 0 && this.side.segs[i];
    return npText({ title: s ? s.title || r.name : r.name, artist: r.artist });
  },
  playTrack(i) { // a track chosen in the menu: the arm lifts, swings to the start of that track and goes down there
    const s = this.side && this.side.segs[i]; if (!s) return;
    if (!this.power) { notice(_t('PL-333: the stack is off')); return; }
    this.motor = true; this.cueT = s.start; this.auto = 'lead'; this.liftT = 1; this.autoTarget = this.thetaOf(this.rOf(s.start));
    this.ui();
  },
  ui() {
    $('#ttSpeed').classList.toggle('r', this.cfg.speed === 45); $('#ttSize').classList.toggle('r', this.cfg.size !== 17); $('#ttCue').classList.toggle('r', !!this.cueUp); // !!: toggle(name, undefined) would flip the lever on every redraw (SPEED, SIZE …) $('#ttPrintLed').classList.toggle('on', this.print);
    $('#lid').classList.toggle('open', this.lidOpen); $('#lid').title = this.lidOpen ? _t('Close the lid') : _t('Open the lid');
    $('#tt').classList.toggle('top', this.lidOpen); // lid open: seen straight from above
    const nz = $('#ttNoise'); if (nz) { nz.value = this.noise; nz.style.setProperty('--p', this.noise * 100 + '%'); } // also after a profile
    $('#lid').title = this.lidOpen ? _t('Close the lid') : _t('Open the lid');
    this.drawRecord();
  },
  coverUrl(u) { return typeof u === 'string' && (/^https:\/\/i\.scdn\.co\/image\/[A-Za-z0-9]+$/.test(u) || (u.startsWith('blob:' + location.origin + '/') && [...(this._pics || new Map()).values()].includes(u))) ? u : ''; }, // only Spotify's picture server, or a cover made here from an own file
  recSvg(id) { // the record lying on the spindle: vinyl, grooves, the gaps between the tracks, label (the cover picture, or the colour with the title)
    const { x, y } = this.C, rec = this.rec, cov = this.coverUrl((rec.covers && rec.covers[rec.side]) || rec.cover), G = this.g, L = G.LBL, k = L / 72;
    let h = `<circle cx="${x}" cy="${y}" r="${G.OUT}" fill="#0b0b0c"/>`;
    // the bare ring round the label: a single's twice as wide as an LP's
    for (let r = L + (rec.size === 17 ? 36 : 18); r < G.OUT - 1; r += 3) h += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="rgba(255,255,255,.025)" stroke-width="1"/>`;
    if (this.side) {
      const end = this.rOf(this.side.dur);
      h += `<circle cx="${x}" cy="${y}" r="${(end + L + 8) / 2}" fill="none" stroke="#050505" stroke-width="${Math.max(0, end - L - 8)}"/>`;
      for (const s of this.side.segs.slice(1)) h += `<circle cx="${x}" cy="${y}" r="${this.rOf(s.start - 1.5)}" fill="none" stroke="rgba(200,200,210,.16)" stroke-width="3"/>`;
    }
    h += `<circle cx="${x}" cy="${y}" r="${L}" fill="${rec.color}"/>`;
    if (cov) h += `<clipPath id="${id}L"><circle cx="${x}" cy="${y}" r="${L}"/></clipPath><image href="${cov}" x="${x - L}" y="${y - L}" width="${2 * L}" height="${2 * L}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}L)"/>`;
    else if (this.print) { const tt = rec.title.replace(/[<&>]/g, '').slice(0, 18); h += `<text x="${x}" y="${y - 30 * k}" text-anchor="middle" font-family="Archivo Black" font-size="${Math.min(15 * k, 1.5 * L / (tt.length * .74)).toFixed(1)}" fill="#fff">${tt}</text>`; } // the title stays on the label
    h += `<circle cx="${x}" cy="${y}" r="${L - 2}" fill="none" stroke="rgba(255,255,255,.35)"/>`;
    if (this.print) h += `<text x="${x}" y="${y + 42 * k}" text-anchor="middle" font-family="Archivo Narrow" font-size="${13 * k}" fill="#fff" stroke="rgba(0,0,0,.6)" stroke-width="3" paint-order="stroke">SIDE ${rec.side} · ${rec.rpm > 40 ? 45 : '33⅓'} RPM</text>`;
    if (rec.size === 17) h += `<circle cx="${x}" cy="${y}" r="20" fill="url(#puck)"/><circle cx="${x}" cy="${y}" r="7" fill="#26272a" stroke="#6d7074"/>`; // the big hole: the 45 adapter sits on the spindle
    return h;
  },
  drawRecord() {
    const g = $('#ttRec'); if (!g) return;
    const fly = !!this.fx;
    g.innerHTML = this.rec && !fly ? this.recSvg('ttR') : '';
    $('#ttFly').innerHTML = this.rec && fly ? this.recSvg('ttF') : '';
    $('#ttSheen').style.display = this.rec && !fly ? '' : 'none';
    $('#ttPuck').style.display = this.rec && this.rec.size === 17 ? 'none' : ''; // on the single's spindle
    $('#ttFlyShadow circle').setAttribute('r', this.g.OUT + 1);
    const k = this.g.OUT / 225, { x, y } = this.C; $('#ttSheen').setAttribute('transform', `translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`); // the reflection lies on the record, whatever its size
    this.drawSleeve();
  },
  drawSleeve() { // the record's sleeve lies beside the deck while the record is on: the cover, or one made from colour and title
    const g = $('#ttSleeve'), r = this.rec; if (!g) return;
    if (!r) { g.innerHTML = ''; return; }
    const { x, y } = this.SL, cov = this.coverUrl(r.cover);
    const single = r.size === 17, w = single ? 330 : 470, k = w / 200, X = x - w / 2, Y = y - w / 2; // true to the records on the platter: 31 cm for an LP, 18 cm for a single
    // the print on the sleeve: artist and title (album, playlist or song), always, as on a real record sleeve
    const esc = v => String(v || '').replace(/[<&>"]/g, ''), nm = esc(r.name || r.title), ar = esc(r.artist).toUpperCase();
    const fit = (txt, base, wd) => Math.min(base, wd / Math.max(1, txt.length * .62));
    const tf = fit(nm, w * .085, w * .8), af = fit(ar, w * .045, w * .8 / 1.25), ty = Y + w * .12 + af + tf;
    const ink = 'fill="#fff" stroke="rgba(0,0,0,.55)" stroke-width="' + (w * .006).toFixed(2) + '" paint-order="stroke"';
    const print = `<g font-family="Archivo Black, Arial Black, sans-serif">
        ${ar ? `<text x="${X + w * .09}" y="${Y + w * .12}" font-size="${af}" letter-spacing="${af * .25}" ${ink}>${ar}</text>` : ''}
        <text x="${X + w * .09}" y="${ty}" font-size="${tf}" ${ink}>${nm}</text></g>`; // shown with TITLE on
    // the wear is the user's own picture of an old sleeve (assets/sleeve-lp.webp, sleeve-single.webp), a thin layer
    // (alpha about 10-50 inside): its outline, made opaque, cuts the cover (frayed edges, worn corners), the picture lies over it
    // five pictures per size, one picked at random for each record that is put on (r.wear)
    const wi = clamp(r.wear | 0, 0, this.WEAR - 1), ov = `assets/sleeve-${single ? 'single' : 'lp'}${wi ? '-' + wi : ''}.webp`;
    g.innerHTML = `<g transform="rotate(-2 ${x} ${y})" style="filter:drop-shadow(${(6 * k).toFixed(1)}px ${(8 * k).toFixed(1)}px ${(5 * k).toFixed(1)}px rgba(0,0,0,.6))">
      <filter id="slvA" x="0" y="0" width="1" height="1"><feComponentTransfer><feFuncA type="linear" slope="80" intercept="-.75"/></feComponentTransfer></filter>
      <mask id="slvMask" maskUnits="userSpaceOnUse" x="${X}" y="${Y}" width="${w}" height="${w}" style="mask-type:alpha"><image href="${ov}" x="${X}" y="${Y}" width="${w}" height="${w}" filter="url(#slvA)"/></mask>
      <g mask="url(#slvMask)">
        <rect x="${X}" y="${Y}" width="${w}" height="${w}" fill="${r.color}"/>
        ${cov ? `<image href="${cov}" x="${X}" y="${Y}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid slice"/>`
          : `<rect x="${X}" y="${Y}" width="${w}" height="${w}" fill="url(#slv)"/>`} <!-- no picture: colour and print only, the wear comes from the overlay -->
        ${this.print ? print : ''}
        <image href="${ov}" x="${X}" y="${Y}" width="${w}" height="${w}" style="mix-blend-mode:${this.SLV_BLEND}" opacity="${this.SLV_OP}"/>
      </g></g>`;
  },
  // putting a record on, turning it over, taking it off: by hand and without hurry, as one does with a real one.
  // The dust cover goes up first; the record floats down onto the spindle and settles with a soft thud.
  ceremony(kind, mid, done) {
    const wait = this.lidOpen ? 0 : 1.3; // the cover swings up while the view turns to above
    if (wait) { this.lidOpen = this.cfg.lid = true; this.save(); this.ui(); }
    this.fx = { kind, t: -wait, dur: kind === 'put' ? 2.4 : kind === 'off' ? 1.8 : 1.7, mid, done };
    this.drawRecord(); this.fxStep(0);
  },
  putOn(rec, after) { // a new record: the one on the platter goes back into its sleeve first
    const go = () => { this.rec = rec; rec.wear = Math.floor(Math.random() * this.WEAR); const sp = rec.rpm > 40 ? 45 : 33; if (this.cfg.size !== rec.size || this.cfg.speed !== sp) { this.cfg.size = rec.size; this.cfg.speed = sp; this.save(); A.click(null, .05); } after(); this.ui(); this.ceremony('put'); }; // SIZE and SPEED set to the record (a single plays at 45)
    if (this.rec) this.ceremony('off', null, () => { this.rec = null; go(); }); else go();
  },
  fxStep(dt) {
    const f = this.fx, C = this.C; f.t += dt;
    const p = clamp(f.t / f.dur, 0, 1), ease = q => 1 - Math.pow(1 - q, 3);
    let h = 0, sx = 1, op = 1, slide = 0;
    if (f.kind === 'put') { const q = clamp((p - .25) / .75, 0, 1); h = 1 - ease(q); op = clamp(q * 4, 0, 1); slide = 1 - ease(Math.min(1, p / .35)); }
    else if (f.kind === 'off') { h = ease(Math.min(1, p / .7)); op = 1 - clamp((p - .5) / .3, 0, 1); slide = ease(clamp((p - .72) / .28, 0, 1)); }
    else { h = Math.sin(Math.PI * p); sx = Math.max(.02, Math.abs(Math.cos(Math.PI * p))); if (p >= .5 && !f.turned) { f.turned = true; if (f.mid) f.mid(); this.drawRecord(); } }
    const s = 1 + .1 * h, around = (t, k = C) => `translate(${k.x} ${k.y}) ${t} translate(${-k.x} ${-k.y})`;
    const fl = $('#ttFly'), sh = $('#ttFlyShadow');
    fl.setAttribute('transform', `translate(0 ${(-60 * h).toFixed(1)}) ` + around(`rotate(${(-25 * h).toFixed(2)}) scale(${(sx * s).toFixed(3)} ${s.toFixed(3)})`));
    fl.setAttribute('opacity', op.toFixed(3));
    sh.setAttribute('transform', `translate(${(6 + 30 * h).toFixed(1)} ${(8 + 44 * h).toFixed(1)}) ` + around(`scale(${(sx * s).toFixed(3)} ${s.toFixed(3)})`));
    sh.setAttribute('opacity', (op * (.6 - .3 * h)).toFixed(3));
    $('#ttSleeve').setAttribute('transform', `translate(${(slide * 560).toFixed(1)} 0)`);
    if (f.t >= f.dur) {
      this.fx = null; sh.setAttribute('opacity', 0); fl.removeAttribute('transform'); $('#ttSleeve').removeAttribute('transform');
      if (f.kind !== 'off') { this.thump(.22); A.click(this.out, .05); }
      if (f.done) f.done();
      this.drawRecord();
    }
  },
  build() {
    const s = $('#ttSvg'), { x, y } = this.C, P = this.P, K = this.K, O = this.O, D = Math.PI / 180;
    // rubber mat with raised concentric rings, close together near the edge, as on the user's PL-333
    let rings = ''; for (const r of [227, 219, 211, 203, 195, 187, 156, 118, 82]) rings += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#252527" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="${r - 1.8}" fill="none" stroke="#070708" stroke-width="1"/>`;
    const ar = { x: P.x + (this.L - 80) * Math.cos(this.REST * D), y: P.y + (this.L - 80) * Math.sin(this.REST * D) }; // arm rest under the tube
    // the sticker under the arm (a grey plate with white print), drawn as lines of print
    // the print as on the user's PL-333 (photo), readable in the view from above
    const stk = ['TONE ARM:', 'ON THE REST-STAND BY', 'RELEASE FROM', 'THE REST-ON', 'BRAS DE LECTURE', 'SUR LE PORTE-', 'BRAS--MISE EN ATTENTE', 'ECARTER DU PORTE-', 'BRAS--MISE EN SERVICE'];
    // centred under the arm at rest and turned with it
    const sc = { x: P.x + 134 * Math.cos(this.REST * D), y: P.y + 134 * Math.sin(this.REST * D) };
    let sticker = `<g transform="rotate(${this.REST - 90} ${sc.x} ${sc.y})"><rect x="${sc.x - 42}" y="${sc.y - 32}" width="84" height="64" rx="2.5" fill="url(#stk)" stroke="rgba(255,255,255,.12)" stroke-width=".6"/>
      <text font-family="Helvetica Neue, Arial, sans-serif" font-size="5.1" letter-spacing=".15" fill="rgba(244,244,240,.88)" text-anchor="middle">`;
    stk.forEach((l, i) => { sticker += `<tspan x="${sc.x}" y="${sc.y - 23 + i * 6.55}">${l}</tspan>`; });
    sticker += '</text></g>';
    // dust-cover hinges at the back edge (plinth units): chrome brackets with their springs
    const hinge = hx => `<g transform="translate(${hx} 0)"><rect x="-30" y="0" width="60" height="22" rx="2" fill="url(#chr)"/><rect x="-20" y="4" width="40" height="11" fill="#7c7f83"/><path d="${[-14, -9, -4, 1, 6, 11].map(v => `M${v} 15v6`).join('')}" stroke="#d9dbdd" stroke-width="2"/></g>`;
    s.innerHTML = `
      <defs><radialGradient id="alu" cx=".5" cy=".5" r=".5"><stop offset=".955" stop-color="#3b3d40"/><stop offset=".97" stop-color="#f2f3f4"/><stop offset=".985" stop-color="#9da0a4"/><stop offset="1" stop-color="#4a4c50"/></radialGradient>
      <linearGradient id="tube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4a4e"/><stop offset=".4" stop-color="#1c1c1e"/><stop offset="1" stop-color="#0b0b0c"/></linearGradient>
      <linearGradient id="cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121214"/><stop offset=".3" stop-color="#3e3e42"/><stop offset=".55" stop-color="#18181a"/><stop offset="1" stop-color="#070708"/></linearGradient>
      <linearGradient id="chr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d9094"/><stop offset=".45" stop-color="#eef0f1"/><stop offset="1" stop-color="#7d8084"/></linearGradient>
      <pattern id="knurl" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="#0d0d0e"/><rect width="2" height="1" fill="#2c2c2f"/></pattern>
      <linearGradient id="stk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#77797c"/><stop offset="1" stop-color="#5a5c5f"/></linearGradient>
      <linearGradient id="slv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(255,255,255,.12)"/><stop offset="1" stop-color="rgba(0,0,0,.55)"/></linearGradient>
      <linearGradient id="brk" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#868a8e"/><stop offset=".5" stop-color="#b8bbbf"/><stop offset="1" stop-color="#6c6f73"/></linearGradient>
      <radialGradient id="puck" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f4f5f6"/><stop offset=".6" stop-color="#a9acb0"/><stop offset="1" stop-color="#5d6064"/></radialGradient></defs>
      ${hinge(330)}${hinge(836)}
      <g transform="translate(${O.x} ${O.y}) scale(${K})">
      <!-- 45 rpm adapter in its well, top left: silver, in a black ring -->
      <circle cx="246" cy="70" r="27" fill="#050506"/><circle cx="246" cy="70" r="24" fill="#18181a"/><g id="ttPuck"><circle cx="244" cy="66" r="20" fill="url(#puck)"/><circle cx="244" cy="66" r="7" fill="#26272a" stroke="#6d7074"/></g>
      ${sticker}<!-- under the platter: its edge covers the sticker -->
      <circle cx="${x + 4}" cy="${y + 9}" r="242" fill="rgba(0,0,0,.6)"/>
      <g id="ttPlatter"><circle cx="${x}" cy="${y}" r="240" fill="url(#alu)"/><circle cx="${x}" cy="${y}" r="231" fill="#141415"/>${rings}
        <g id="ttRec"></g></g>
      <g id="ttSheen" pointer-events="none"><path d="M${x - 200} ${y - 70} A 212 212 0 0 1 ${x - 60} ${y - 202}" stroke="rgba(255,255,255,.12)" stroke-width="40" fill="none"/><path d="M${x + 196} ${y + 80} A 212 212 0 0 1 ${x + 90} ${y + 192}" stroke="rgba(255,255,255,.05)" stroke-width="30" fill="none"/></g>
      <circle cx="${x}" cy="${y}" r="6" fill="#e3e5e7" stroke="#55585c" pointer-events="none"/>
      <!-- arm base: round black plate with a recessed ring, the bearing yoke rides on it; anti-skate knob beside -->
      <circle cx="${P.x + 3}" cy="${P.y + 5}" r="66" fill="rgba(0,0,0,.5)"/>
      <circle cx="${P.x}" cy="${P.y}" r="64" fill="#101011" stroke="#2a2a2c" stroke-width="2.5"/>
      <circle cx="${P.x}" cy="${P.y}" r="44" fill="#0c0c0d" stroke="#1f1f21" stroke-width="1.6"/>
      <path d="M${P.x + 36 * Math.cos(118 * D)} ${P.y + 36 * Math.sin(118 * D)} A 36 36 0 0 1 ${P.x + 36 * Math.cos(162 * D)} ${P.y + 36 * Math.sin(162 * D)}" stroke="#030304" stroke-width="7" stroke-linecap="round" fill="none"/>
      <circle cx="${P.x - 53}" cy="${P.y - 6}" r="4.4" fill="#070708" stroke="#2e2e31" stroke-width="1.2"/><circle cx="${P.x + 53}" cy="${P.y - 6}" r="4.4" fill="#070708" stroke="#2e2e31" stroke-width="1.2"/>
      <g transform="translate(${P.x + 37} ${P.y + 31})"><circle r="12.5" fill="#050506"/><circle r="11.3" fill="#151517" stroke="#2c2c2f" stroke-width=".7"/><circle cx="${10 * Math.cos(28 * D)}" cy="${10 * Math.sin(28 * D)}" r=".55" fill="#e6e3da"/>
        <text transform="rotate(70)" font-family="Helvetica Neue, Arial, sans-serif" font-size="3.1" font-weight="500" fill="#d9c08a" text-anchor="middle"><tspan x="1" y="-2.6">ANTI</tspan><tspan x="1" y="1.4">-SKATE</tspan></text>
        ${[-95, -142, 176, 128].map((a, v) => `<text transform="translate(${7.6 * Math.cos(a * D)} ${7.6 * Math.sin(a * D)}) rotate(70)" y="1.1" font-family="Helvetica Neue, Arial, sans-serif" font-size="2.9" fill="#d9c08a" text-anchor="middle">${v}</text>`).join('')}</g>
      <!-- arm rest: round post with the clip lever reaching to the tube, a small stop on the other side -->
      <rect x="${ar.x - 15}" y="${ar.y - 9}" width="7" height="14" rx="1" fill="#151517" stroke="#333336" stroke-width=".8"/>
      <rect x="${ar.x}" y="${ar.y - 12}" width="15" height="10" rx="1.5" fill="#111113" stroke="#38383b" stroke-width=".8"/><path d="M${ar.x + 5} ${ar.y - 12.5}v11" stroke="#a3a6aa" stroke-width="1.4"/>
      <circle cx="${ar.x + 16}" cy="${ar.y}" r="8.5" fill="#121214" stroke="#333336"/><circle cx="${ar.x + 16}" cy="${ar.y}" r="5.5" fill="#070708" stroke="#26262a"/>
      <g id="ttArmShadow" opacity=".45" pointer-events="none"></g>
      <path id="ttAim" d="" fill="none" stroke="rgba(235,235,240,.55)" stroke-width="1.6" stroke-linecap="round" pointer-events="none"/><!-- the groove the needle lands in -->
      <g id="ttArm" style="cursor:grab"></g>
      <g id="ttFlyShadow" opacity="0" pointer-events="none"><circle cx="${x}" cy="${y}" r="226" fill="#000"/></g>
      <g id="ttFly" pointer-events="none"></g>
      </g>
      <g transform="translate(${O.x} ${O.y}) scale(${K})"><g id="ttSleeve" pointer-events="none"></g></g>`;
    // matte black straight arm after the photos of the user's PL-333: counterweight with knurled ring and marked end stub, bearing block
    // between two brushed aluminium brackets (bearing pins in their notches), tapering yoke, hexagonal collar, tube, connector with
    // its knurled lock nut on top, broad straight neck, offset cartridge plate with slotted screws, cream stylus guard, finger lift, wires
    const f = (c, n) => n || c, L = this.L, HS = this.HS, arm = n => `
      <rect x="-80" y="-6.5" width="19" height="13" rx="2.5" fill="${f('url(#cw)', n)}" stroke="${n ? 'none' : '#333336'}" stroke-width=".6"/>
      ${n ? '' : '<path d="M-78 -1H-67" stroke="#e6e6e0" stroke-width=".9"/>'}
      <rect x="-63" y="-22.5" width="9" height="45" rx="1.5" fill="${f('url(#knurl)', n)}"/>
      <rect x="-55" y="-22" width="27" height="44" rx="2.5" fill="${f('url(#cw)', n)}" stroke="${n ? 'none' : '#3a3a3d'}"/>
      ${n ? '' : '<path d="M-55 -21.5V21.5" stroke="#050506" stroke-width="1"/>'}
      <rect x="-30" y="-6.5" width="9" height="13" fill="${f('#101012', n)}"/>
      <path d="M-20 42H-20V14H27V34H10.5V25H-6.5V42Z M-20 -42V-14H27V-34H10.5V-25H-6.5V-42Z" fill="${f('url(#brk)', n)}" stroke="${n ? 'none' : '#5d6064'}" stroke-width=".6"/>
      ${n ? '' : '<rect x="-3" y="24.5" width="10" height="4" rx="1" fill="url(#chr)"/><rect x="-3" y="-28.5" width="10" height="4" rx="1" fill="url(#chr)"/>'}
      <rect x="-22" y="-14" width="44" height="28" fill="${f('#131315', n)}" stroke="${n ? 'none' : '#323235'}"/>
      ${n ? '' : '<circle r="7.2" fill="#060607"/><circle r="5.4" fill="url(#puck)" stroke="#45454a" stroke-width=".6"/><path d="M1.5 -.6h3" stroke="#f4f5f6" stroke-width=".6"/>'}
      <path d="M22 -22L58 -12V12L22 22Z" fill="${f('#131315', n)}" stroke="${n ? 'none' : '#323235'}"/>
      ${n ? '' : '<rect x="22" y="-7" width="36" height="14" fill="#060607"/>'}
      <rect x="22" y="-4.5" width="${L - 56}" height="9" rx="4.5" fill="${f('url(#tube)', n)}"/>
      <path d="M57 -10L60 -13H81L84 -10V10L81 13H60L57 10Z" fill="${f('#141416', n)}" stroke="${n ? 'none' : '#3a3a3d'}"/>
      ${n ? '' : '<path d="M57 -9.5H84M57 9.5H84" stroke="#29292c" stroke-width=".8"/>'}
      ${n ? '' : [['#d8d8d2', -25, -12], ['#36c', -22, -13], ['#c33', -19.5, -10], ['#3a3', -17.5, -8]].map(([c, b, e]) => `<path d="M${L - 22} ${e}C${L - 28} ${b} ${L - 42} ${b} ${L - 40} -6" stroke="${c}" stroke-width="1" fill="none"/>`).join('')}
      <path d="M${L - 78} -5.5L${L - 64} -7.5V7.5L${L - 78} 5.5Z" fill="${f('url(#tube)', n)}"/>
      <rect x="${L - 64}" y="-8" width="19" height="16" rx="2" fill="${f('url(#tube)', n)}" stroke="${n ? 'none' : '#333'}"/>
      ${n ? '' : `<path d="M${L - 62.5} -8V8" stroke="#050506" stroke-width="1"/><circle cx="${L - 54}" cy="0" r="6.6" fill="#0d0d0e" stroke="#3a3a3e" stroke-width="1.3" stroke-dasharray=".7 .7"/><circle cx="${L - 54}" cy="0" r="5" fill="url(#cw)"/><path d="M${L - 56} -2.5h3" stroke="#555" stroke-width=".6"/>`}
      <path d="M${L - 46} 12L${L - 8.7} 14.6V-6L${L - 46} -8Z" fill="${f('#121213', n)}" stroke="${n ? 'none' : '#3a3a3d'}"/>
      <g transform="translate(${L + HS.x},0) rotate(${HS.a})"><!-- the plate as on the photo: hangs to the finger-lift side, its back corner on the neck -->
        <rect x="37" y="-20.8" width="4.6" height="11.6" rx=".8" fill="${f('#e3dcc6', n)}"/>${n ? '' : `<circle cx="39.6" cy="-18.4" r=".8" fill="#8e8878"/><circle cx="39.6" cy="-11.6" r=".8" fill="#8e8878"/><path d="M37 ${HS.ny}h3" stroke="#000" stroke-width=".8"/>`}<!-- stylus guard; the needle sits under the black aiming mark -->
        <path d="M10.1 1.4L37.3 1.4L37.3 -30.6L15.2 -30.6Z" fill="${f('#121213', n)}" stroke="${n ? 'none' : '#3e3e42'}"/>
        <path d="M15.2 -29L19.6 -29L15.9 -62.5L11.7 -62.5Z" fill="${f('#141416', n)}" stroke="${n ? 'none' : '#38383b'}" stroke-width=".6"/>
        ${n ? '' : `<path d="M13.3 1V-30" stroke="#060607" stroke-width=".8" transform="skewX(-9.5)"/><path d="M14.6 1V-30" stroke="#303034" stroke-width=".7" transform="skewX(-9.5)"/>
          <rect x="18.5" y="-7.1" width="14" height="4.6" rx="2.3" fill="#050506"/><rect x="19" y="-26.5" width="14" height="4.6" rx="2.3" fill="#050506"/>
          <circle cx="25.5" cy="-4.8" r="2.6" fill="url(#puck)" stroke="#6b6e72" stroke-width=".5"/><path d="M24.6 -6.2l1.8 2.8" stroke="#55585c" stroke-width=".6"/>
          <circle cx="25.8" cy="-24.2" r="2.6" fill="url(#puck)" stroke="#6b6e72" stroke-width=".5"/><path d="M24.9 -25.6l1.8 2.8" stroke="#55585c" stroke-width=".6"/>`}</g>
      <rect x="-60" y="-30" width="${this.L + 40}" height="60" fill="transparent"/>`;
    this.armG = $('#ttArm'); this.shG = $('#ttArmShadow');
    this.armG.innerHTML = arm(); this.shG.innerHTML = arm('#000');
    this.drawRecord();
  },
  // the arm, moved by hand, catches at the start of a track (within a few grooves); elsewhere it stays where it is let go
  snap() {
    this.snapT = null; if (!this.side) return;
    const r = this.radius(this.theta), G = this.g; if (r > G.OUT + 1 || r < G.RUN) return;
    let best = null;
    for (const s of this.side.segs) { const rs = this.rOf(s.start), d = Math.abs(r - rs); if (d < 3.5 && (!best || d < best.d)) best = { d, rs, t: s.start }; }
    if (best) { this.theta = this.thetaOf(best.rs); this.snapT = best.t; }
  },
  local(e) { const r = $('#ttPlate').getBoundingClientRect(), K = this.K, O = this.O; return { x: ((e.clientX - r.left) / r.width * this.W - O.x) / K, y: ((e.clientY - r.top) / r.height * this.H - O.y) / K }; },
  init() {
    this.build();
    this.rec = null; this.restore();
    this.drawRecord();
    on('#ttPower', () => { this.power = !this.power; if (!this.power) this.stopArm(); A.click(null, .1); this.ui(); });
    on('#ttSpeed', () => { this.cfg.speed = this.cfg.speed === 45 ? 33 : 45; A.click(null, .05); this.save(); this.ui();
      if (this.rec && this.side && this.side.segs.some(s => s.sp) && !(typeof Mac !== 'undefined' && Mac.carries('com.spotify.client'))) notice(_t('SPEED: Spotify changes pitch only when the Mac sound runs through the stack')); });
    const nz = $('#ttNoise'), nzShow = () => nz.style.setProperty('--p', this.noise * 100 + '%');
    nz.value = this.noise; nzShow();
    nz.addEventListener('input', () => { this.cfg.noise = +nz.value; this.save(); nzShow(); });
    nz.addEventListener('dblclick', () => { nz.value = this.cfg.noise = .5; this.save(); nzShow(); });
    on('#ttSize', () => { this.cfg.size = this.cfg.size === 17 ? 30 : 17; A.click(null, .05); this.save(); this.ui(); });
    on('#ttPrint', () => { this.cfg.print = !this.print; A.click(null, .05); this.save(); this.ui(); }); // TITLE : print on sleeve and label
    on('#ttCue', () => { this.cueUp = !this.cueUp; A.click(null, .05); if (!this.auto) this.liftT = this.cueUp ? 1 : 0; this.ui(); }); // ARM-ELEVATION lever
    on('#ttStart', () => this.start());
    this.lidOpen = !!this.cfg.lid;
    on('#lid', () => { this.lidOpen = this.cfg.lid = !this.lidOpen; this.save(); this.ui(); });
    // tonearm drag
    let drag = false;
    this.armG.addEventListener('pointerdown', e => { if (!this.lidOpen || this.fx) return; e.stopPropagation(); e.preventDefault(); A.init(); drag = true; this.cueT = null; this.snapT = null; this.armG.setPointerCapture(e.pointerId); this.auto = null; this.liftT = 1; this.lift = Math.max(this.lift, .6); this.armG.style.cursor = 'grabbing'; });
    this.armG.addEventListener('pointermove', e => { if (!drag) return; const p = this.local(e); let th = Math.atan2(p.y - this.P.y, p.x - this.P.x) * 180 / Math.PI; this.theta = clamp(th, this.REST, this.thetaOf(60)); this.snap(); });
    const up = () => {
      if (!drag) return; drag = false; this.armG.style.cursor = 'grab';
      const r = this.radius(this.theta);
      if (this.theta - this.REST < 4) { this.theta = this.REST; this.liftT = 0; }
      else if (this.rec && r < this.g.OUT + 1 && r > this.g.RUN) { this.liftT = 0; this.cueT = this.snapT; } // put the needle down where it was released (caught at a track: its start)
    };
    this.armG.addEventListener('pointerup', up); this.armG.addEventListener('pointercancel', up);
    // the whole platter takes the click, with or without a record on it (the empty mat too)
    $('#ttPlatter').classList.add('ctl');
    $('#ttPlatter').addEventListener('click', e => {
      if (!this.lidOpen) return;
      if (this.fx) return;
      // the tracks of the side facing up: a click plays one from its start; the one under the needle is marked
      const cur = this.curTrack();
      const tr = this.side && this.side.segs.length ? [{ head: _t('Side {s}', { s: this.rec.side }) + ' · ' + _t.n(this.side.segs.length, '{n} track', '{n} tracks') },
        ...this.side.segs.map((s, i) => ({ label: `${i === cur && this.player.playing ? '▶ ' : ''}${i + 1}. ${String(s.title || this.rec.name || _t('Track')).split(' – ')[0]}`, sub: fmtTime(s.dur), cur: i === cur, action: () => this.playTrack(i) }))] : [];
      if (this.motor || Math.abs(this.theta - this.REST) > 1) { if (tr.length) menu($('#ttPlate'), _t('Platter'), tr); return; } // while it plays: only the tracks
      const flip = this.rec && { label: _t('Turn the record over'), sub: _t('to side {s}', { s: this.rec.side === 'A' ? 'B' : 'A' }), action: () => this.ceremony('flip', () => { this.rec.side = this.rec.side === 'A' ? 'B' : 'A'; this.keep(); }) };
      menu($('#ttPlate'), _t('Platter'), [...tr, tr.length && { head: _t('Record') }, flip, ...Recent.rows('tt', e => this.again(e)),
        { label: _t('Own audio file as an LP…'), sub: _t('one file per side'), action: async () => { const f = await pickFiles(true); if (!f.length) return; const t = await decodeFiles(f.slice(0, 2)); if (t.length) this.fileRec(t); } },
        { label: _t('Spotify album as an LP…'), sub: _t('Spotify Premium'), action: async () => { if (!await SP.ready($('#ttPlate'))) return; const a = await SP.pick($('#ttPlate'), 'album'); if (a && a.tracks.length) this.spRec(a); } },
        { label: _t('Spotify song as a single…'), sub: _t('liked songs or search, with the single’s cover'), action: async () => { if (!await SP.ready($('#ttPlate'))) return; const a = await SP.pick($('#ttPlate'), 'track'); if (a && a.tracks.length) this.spSingle(a); } },
        this.rec && { label: _t('Take off the record'), action: () => this.ceremony('off', null, () => { this.rec = null; this.keep({ kind: 'none' }); }) }
      ]);
    });
    this.ui();
  },
  tick(dt) {
    const target = this.power && this.motor ? this.cfg.speed === 45 ? 45 : 33.33 : 0;
    this.rpm += (target - this.rpm) * Math.min(1, dt * (target > this.rpm ? 1.6 : 1.1));
    if (Math.abs(this.rpm - target) < .02) this.rpm = target;
    this.rot = (this.rot + this.rpm / 60 * 360 * dt) % 360;
    // cueing (damped)
    const ls = this.liftT > this.lift ? 3 : 1.1;
    this.lift += clamp(this.liftT - this.lift, -ls * dt, ls * dt);
    // automatic arm movement
    if (this.auto && this.lift > .97) {
      const d = this.autoTarget - this.theta, st = 22 * dt;
      if (Math.abs(d) <= st) {
        this.theta = this.autoTarget;
        if (this.auto === 'lead') { this.liftT = this.cueUp ? 1 : 0; } // with ARM-ELEVATION at UP the arm hovers until it is lowered
        else if (this.auto === 'ret') { this.liftT = 0; this.motor = false; this.ui(); }
        this.auto = null;
      } else this.theta += Math.sign(d) * st;
    }
    const r = this.radius(this.theta);
    const G = this.g, onRec = this.rec && r < G.OUT + 2 && r > G.RUN - 2;
    const down = onRec && this.lift < .04;
    if (down && !this.wasDown) { this.thump(.35); this.t = this.cueT != null ? this.cueT : Math.max(0, this.tOf(Math.min(r, G.R0))); this.cueT = null; this.runout = 0; }
    this.wasDown = down;
    // the wrong speed sounds four semitones off (a single at 33 lower, an LP at 45 higher), not the full 33/45 ratio;
    // the curve follows the platter while it speeds up or slows down
    const pr = Math.pow(this.rpm / (this.rec ? this.rec.rpm : 33.33), 4 / (12 * Math.log2(45 / 33.33)));
    const sp = !!(this.side && this.side.segs.some(s => s.sp)), rate = sp ? 1 : pr; // Spotify keeps its tempo: only its pitch follows (below)
    this.pitch(sp && this.rpm > 1 ? pr : 1);
    const D = this.side ? this.side.dur : 0;
    // the groove only runs on once the platter is up to speed (or the music already plays): the track starts at its beginning
    const spun = this.player.playing || this.rpm >= target * .97 || this.t >= D;
    if (down && this.rpm > .5 && spun) {
      this.t += dt * rate;
      const rr = this.rOf(this.t);
      this.theta = this.thetaOf(rr);
      if (this.t > D + 3) { // locked run-out groove: click per revolution, then auto return
        this.runout += dt;
        if (Math.floor(this.rot / 360 * 1) !== this._lastRev) { this._lastRev = Math.floor(this.rot / 360); }
        if (this.runout > 2.5 && !this.auto) { this.auto = 'ret'; this.liftT = 1; this.autoTarget = this.REST; this.motor = false; }
      }
    }
    // audio
    const want = down && target > 0 && (this.player.playing ? this.rpm > 1 : this.rpm >= target * .97) && this.t < D;
    if (A.ctx) {
      if (want) {
        if (!this.player.playing || Math.abs(this.player.position - this.t) > .35) { this.player.segs = this.side.segs; this.player.play(this.t, rate); }
        else this.player.setRate(rate); // SPEED switched while playing: faster and higher (or slower and lower), gliding with the platter
      } else if (this.player.playing) {
        if (down && target === 0) this.player.windDown(1.6); else this.player.stop();
      }
      // surface noise: quiet, and only while a track is sounding (not in the lead-in, the gaps or the run-out)
      const music = want && this.player.playing && this.side.segs.some(x => this.t >= x.start && this.t < x.start + x.dur);
      const cr = music ? .06 * Math.pow(this.noise / .5, 2.6) * Math.min(1, this.rpm / 33) : 0; // the middle as before, the top three times louder than it used to be
      if (Math.abs(cr - (this._cr || 0)) > .01) { A.ramp(this.crG.gain, cr, .05); this._cr = cr; }
      if (down && this.t > D && this.rpm > 1) { const rev = Math.floor(this.t * this.rpm / 60); if (rev !== this._rev) { this._rev = rev; A.click(this.out, .12); } }
    }
    // draw
    if (this.fx) this.fxStep(dt);
    $('#ttPlatter').setAttribute('transform', `rotate(${this.rot.toFixed(2)} ${this.C.x} ${this.C.y})`);
    // raised, the arm is drawn higher up the picture; its shadow stays exactly where it will land (light from above)
    const ly = -this.lift * 17, so = 1 - this.lift;
    this.armG.setAttribute('transform', `translate(${this.P.x} ${this.P.y + ly}) rotate(${this.theta.toFixed(2)})`);
    this.shG.setAttribute('transform', `translate(${this.P.x + 8 * so} ${this.P.y + 12 * so}) rotate(${this.theta.toFixed(2)})`);
    // and a short light arc marks the groove under the needle while the arm is up over the record
    const aim = this.lift > .15 && onRec && this.lidOpen, ak = aim ? `${this.theta.toFixed(2)}` : '';
    if (ak !== this._aim) { this._aim = ak; const el = $('#ttAim');
      if (!aim) el.setAttribute('d', ''); else { const s = this.stylus(this.theta), C = this.C, rr = Math.hypot(s.x - C.x, s.y - C.y), a0 = Math.atan2(s.y - C.y, s.x - C.x), da = 9 / rr;
        const pt = a => `${(C.x + rr * Math.cos(a)).toFixed(2)} ${(C.y + rr * Math.sin(a)).toFixed(2)}`; el.setAttribute('d', `M${pt(a0 - da)} A ${rr.toFixed(2)} ${rr.toFixed(2)} 0 0 1 ${pt(a0 + da)}`); } }
    $('#ttAim').setAttribute('opacity', aim ? Math.min(1, (this.lift - .15) * 3).toFixed(2) : 0);
  }
};
A.devices.push(TT);
