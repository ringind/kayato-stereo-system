'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get(k, d) { try { const v = localStorage.getItem('kayato.' + k); if (v == null) return d; const p = JSON.parse(v); return d && typeof d === 'object' && p && typeof p === 'object' ? Object.assign(Array.isArray(d) ? [] : {}, d, p) : p; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('kayato.' + k, JSON.stringify(v)); } catch (e) {} }
};
/* ---------- the stack's logo (⚙ Einstellungen → Gerätelogo): one picture on every front, the cover and the N-737 big view.
   The owner's own picture is scaled to at most 1040 x 320 px and kept as WebP, with its transparency, in kayato.logo. */
const Logo = {
  DEF: 'assets/kayato-badge.webp', W: 1040, H: 320,
  src() { return store.get('logo', null) || this.DEF; },
  own() { return !!store.get('logo', null); },
  apply() { const s = this.src(); for (const i of $$('img.badge, #lidBadge img, #npBig .brand img')) i.src = s; },
  // a picture file (SVG too) -> scaled data URL; rejects what the browser cannot read
  async read(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const w0 = img.naturalWidth || this.W, h0 = img.naturalHeight || this.H / 2, k = Math.min(1, this.W / w0, this.H / h0);
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/webp', .92);
    } finally { URL.revokeObjectURL(url); }
  },
  set(data) { // null: back to the standard logo
    store.set('logo', data);
    if (data != null && store.get('logo', null) !== data) { store.set('logo', null); this.apply(); throw new Error(_t('Picture too large to keep')); }
    this.apply();
  }
};
const fmtTime = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- Audio core ---------- */
const A = {
  ctx: null, devices: [],
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    this.ctx = new C({ latencyHint: 'interactive' });
    const ctx = this.ctx;
    const n = ctx.sampleRate * 4;
    this.noise = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = this.noise.getChannelData(c); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
    // vinyl crackle: sparse pops + faint surface noise
    this.crackle = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = this.crackle.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * .012;
      for (let k = 0; k < 90; k++) { const p = Math.floor(Math.random() * (n - 200)), a = (Math.random() < .1 ? .5 : .12) * (Math.random() < .5 ? -1 : 1); for (let j = 0; j < 40; j++) d[p + j] += a * Math.exp(-j / 6) * (j % 2 ? -.6 : 1); }
    }
    this.out = ctx.createGain(); this.out.connect(ctx.destination);
    for (const d of this.devices) d.attach(ctx);
    for (const d of this.devices) try { if (d.wire) d.wire(ctx); } catch (e) { console.error('wire', e); } // one unit's fault must not leave the others unplugged
    ctx.resume();
  },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  ramp(param, v, tc = .015) { if (!this.ctx) return; const t = this.ctx.currentTime; param.cancelScheduledValues(t); param.setTargetAtTime(v, t, tc); },
  loop(buf, dest, offset = 0) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dest); s.start(0, offset % buf.duration); return s; },
  click(dest, vol = .25) { // relay / mechanical click
    const ctx = this.ctx; if (!ctx || this.hush) return;
    const s = ctx.createBufferSource(); s.buffer = this.noise; const g = ctx.createGain(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500;
    s.connect(f); f.connect(g); g.connect(dest || ctx.destination);
    const t = ctx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .03); s.start(t, Math.random()); s.stop(t + .05);
  }
};
document.addEventListener('pointerdown', () => A.init(), { capture: true });
document.addEventListener('keydown', () => A.init(), { capture: true });

/* Timeline player: plays a list of segments {start,dur,off,load()|buf} placed on a timeline.
   Used by vinyl sides, cassette sides and CD tracks. */
class Timeline {
  constructor(out) { this.out = out; this.segs = []; this.playing = false; this.pos = 0; this.rate = 1; this.srcs = []; this.gen = 0; }
  get position() { return this.playing ? this.p0 + Math.max(0, A.now() - this.t0) * this.rate : this.pos; }
  setRate(r) { // the speed changes while playing (turntable 33/45): no new start, the pitch glides with it
    if (!this.playing || Math.abs(r - this.rate) < .001) return;
    const now = A.now(); this.p0 = this.position; this.t0 = Math.max(now, this.t0); this.rate = r;
    for (const s of this.srcs) s.playbackRate.setValueAtTime(r, A.ctx.currentTime);
  }
  play(pos, rate = 1) {
    this.stop(); this.pos = pos; this.p0 = pos; this.t0 = A.now() + .03; this.rate = rate; this.playing = true;
    this._sched(++this.gen);
  }
  async _sched(g) {
    for (const s of this.segs) {
      if (s.start + s.dur <= this.p0) continue;
      if (s.sp || (s.buf && s.buf.sp)) continue; // Spotify segment: played by SP, not Web Audio
      let buf = s.buf;
      if (!buf) { try { buf = s.buf = await s.load(); } catch (e) { continue; } }
      if (g !== this.gen) return;
      const ctx = A.ctx, now = ctx.currentTime, cur = this.position;
      if (s.start + s.dur <= cur) continue;
      const off = Math.max(0, cur - s.start);
      const when = Math.max(now + .01, this.t0 + (s.start + off - this.p0) / this.rate);
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = this.rate;
      src.connect(this.out);
      const bo = (s.off || 0) + off, bd = Math.min(s.dur - off, buf.duration - bo);
      if (bd <= 0) continue;
      src.start(when, bo, bd);
      this.srcs.push(src);
    }
  }
  stop() {
    if (this.playing) this.pos = this.position;
    this.gen++; this.playing = false;
    for (const s of this.srcs) { try { s.stop(); } catch (e) {} s.disconnect(); }
    this.srcs = [];
  }
  windDown(sec = 1.4) { // turntable motor spinning down
    const t = A.now();
    for (const s of this.srcs) { s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(s.playbackRate.value, t); s.playbackRate.linearRampToValueAtTime(.05, t + sec); try { s.stop(t + sec); } catch (e) {} }
    this.pos = this.position; this.gen++; this.playing = false; this.srcs = [];
  }
}

/* ---------- Controls ---------- */
function Knob(el, o) {
  const cap = el.querySelector('.cap') || el;
  const steps = o.steps || 0, min = o.min ?? 0, max = o.max ?? 1;
  const a0 = o.a0 ?? -135, a1 = o.a1 ?? 135;
  let v = o.value ?? min;
  const frac = () => steps ? (steps > 1 ? v / (steps - 1) : 0) : (v - min) / (max - min);
  const draw = () => { cap.style.transform = `rotate(${a0 + (a1 - a0) * frac()}deg)`; el.setAttribute('aria-valuenow', v); };
  const set = (nv, fire = true) => {
    nv = steps ? Math.round(clamp(nv, 0, steps - 1)) : clamp(nv, min, max);
    if (o.detent != null && !steps && Math.abs(nv - o.detent) < (o.detentW ?? (max - min) * .025)) nv = o.detent;
    const ch = nv !== v; v = nv; draw();
    if (ch && fire) { if (steps) A.click(null, .06); o.onChange && o.onChange(v); if (o.fmt) knobTip(el, o.fmt(v)); }
  };
  const fromFrac = f => steps ? f * (steps - 1) : min + f * (max - min);
  el.tabIndex = 0; el.setAttribute('role', 'slider');
  let sy, sx, sf;
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); sy = e.clientY; sx = e.clientX; sf = frac(); el.classList.add('grab'); el.focus({ preventScroll: true }); });
  el.addEventListener('pointermove', e => {
    if (sy == null) return;
    if (e.shiftKey !== !!el._fine) { el._fine = e.shiftKey; sy = e.clientY; sx = e.clientX; sf = frac(); } // Shift: fine adjustment from here on
    const d = (sy - e.clientY + (e.clientX - sx) * .6) / ((o.sens || 160) * (e.shiftKey && o.step ? 10 : 1)); set(fromFrac(clamp(sf + d, 0, 1)));
  });
  const end = () => { sy = null; el.classList.remove('grab'); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  const inc = e => o.step ? o.step * (e.shiftKey ? .1 : 1) : (max - min) / 60; // o.step: own step size, Shift = a tenth of it
  el.addEventListener('wheel', e => { e.preventDefault(); const dir = e.deltaY < 0 ? 1 : -1; set(steps ? v + dir : Math.round((v + dir * inc(e)) * 1e4) / 1e4); }, { passive: false });
  el.addEventListener('keydown', e => {
    const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); set(steps ? v + k : o.step ? Math.round((v + k * inc(e)) * 1e4) / 1e4 : v + k * (max - min) / 40); }
  });
  el.addEventListener('dblclick', () => { if (o.def != null) set(o.def); });
  draw();
  return { get value() { return v; }, set };
}

// value readout next to a knob while it turns (e.g. KEY in cents)
function knobTip(el, txt) {
  const t = document.getElementById('tip') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tip' }));
  const r = el.getBoundingClientRect();
  t.textContent = txt; t.style.left = (r.left + r.width / 2) + 'px'; t.style.top = r.top + 'px'; t.style.display = 'block';
  clearTimeout(knobTip.t); knobTip.t = setTimeout(() => { t.style.display = 'none'; }, 1500);
}
function Slider(el, o) { // vertical fader, value -1..1
  const knob = el.querySelector('.fk');
  let v = o.value || 0;
  const draw = () => { knob.style.top = (50 - v * 42) + '%'; };
  const set = (nv, fire = true) => { nv = clamp(nv, -1, 1); if (Math.abs(nv) < .04) nv = 0; v = nv; draw(); if (fire) o.onInput && o.onInput(v); };
  el.tabIndex = 0;
  let sy, sv;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); el.setPointerCapture(e.pointerId); sy = e.clientY; sv = v;
    if (e.target !== knob) { const r = el.getBoundingClientRect(); sv = clamp((r.top + r.height / 2 - e.clientY) / (r.height * .42), -1, 1); set(sv, true); }
    o.onGrab && o.onGrab(e);
  });
  el.addEventListener('pointermove', e => { if (sy == null) return; const r = el.getBoundingClientRect(); set(sv + (sy - e.clientY) / (r.height * .84) * 2); });
  const end = () => sy = null;
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', e => { e.preventDefault(); set(v + (e.deltaY < 0 ? .1 : -.1)); }, { passive: false });
  el.addEventListener('keydown', e => { const k = { ArrowUp: .1, ArrowDown: -.1 }[e.key]; if (k) { e.preventDefault(); set(v + k); } });
  el.addEventListener('dblclick', () => set(0));
  draw();
  return { get value() { return v; }, set };
}

// Button with tap and hold behaviour (tuning, CD search, ...)
function holdable(el, { press, hold, release, delay = 420 }) {
  let t, down = false;
  el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} down = true; el.classList.add('down'); let held = false; el._held = () => held; press && press(); t = setTimeout(() => { held = true; hold && hold(); }, delay); });
  const up = () => { if (!down) return; down = false; el.classList.remove('down'); clearTimeout(t); release && release(el._held()); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press && press(); release && release(false); } });
}
const on = (sel, fn) => { const el = typeof sel === 'string' ? $(sel) : sel; el.classList.add('ctl'); el.addEventListener('click', e => { A.init(); fn(e); }); return el; }; // .ctl: a control (the overlay is not dragged from it)
const led = (sel, v) => { const el = typeof sel === 'string' ? $(sel) : sel; if (el) el.classList.toggle('on', !!v); };

/* ---------- Popover menus ---------- */
let curPop = null;
function closePop() { if (curPop) { curPop.remove(); curPop = null; } }
function popup(anchor, title, build) {
  closePop();
  const m = document.createElement('div'); m.className = 'pop';
  const h = document.createElement('div'); h.className = 'pop-t'; h.textContent = title; m.append(h);
  build(m);
  document.body.append(m); curPop = m;
  const r = anchor.getBoundingClientRect(), w = m.offsetWidth; // fixed to the window: below the control, or above it when there is more room there; long lists scroll
  const below = innerHeight - r.bottom - 14, above = r.top - 14, down = below >= m.offsetHeight || below >= above;
  m.style.maxHeight = Math.max(160, down ? below : above) + 'px';
  m.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
  if (down) m.style.top = (r.bottom + 6) + 'px'; else m.style.bottom = (innerHeight - r.top + 6) + 'px';
  setTimeout(() => document.addEventListener('pointerdown', function f(e) { if (curPop !== m) { document.removeEventListener('pointerdown', f, true); return; } if (!m.contains(e.target)) { closePop(); document.removeEventListener('pointerdown', f, true); } }, true), 0);
  return m;
}
// a short message at the bottom of the window that goes away by itself (e.g. „Profil gespeichert“)
function notice(text, ms = 2200) {
  let n = $('#notice');
  if (!n) { n = document.createElement('div'); n.id = 'notice'; n.setAttribute('role', 'status'); document.body.append(n); }
  n.textContent = text; n.classList.add('show');
  clearTimeout(notice.t); notice.t = setTimeout(() => n.classList.remove('show'), ms);
}
// a question in the page, not a system dialog: a system dialog halts the main process, and with it the radio stream
function askYes(anchor, title, yes) {
  return new Promise(res => {
    let done = false; const end = v => { if (!done) { done = true; res(v); } };
    const m = menu(anchor, title, [{ label: yes, action: () => end(true) }, { label: _t('Cancel'), action: () => end(false) }]);
    new MutationObserver((_, o) => { if (!m.isConnected) { o.disconnect(); end(false); } }).observe(document.body, { childList: true, subtree: true }); // closed by a click elsewhere
  });
}
function menu(anchor, title, items) {
  return popup(anchor, title, m => items.forEach(it => {
    if (!it) return;
    if (it.head) { const h = document.createElement('div'); h.className = 'srch-h'; h.textContent = it.head; m.append(h); return; } // a small heading between groups
    const b = document.createElement('button'); b.textContent = it.label; if (it.sub) { const s = document.createElement('small'); s.textContent = it.sub; b.append(s); }
    if (it.cur) { b.classList.add('cur'); b.setAttribute('aria-current', 'true'); } // the one playing now, marked as in the track lists
    b.addEventListener('click', () => { closePop(); it.action(); }); m.append(b);
  }));
}
// a choice with a search field: the own list (loaded once) is filtered while typing; from two letters on,
// `search` also asks the catalogue (after a short pause) and its hits follow below; `recent` (the last choices) stands above all
function searchMenu(anchor, title, o) {
  let own = null, hits = [], q = '', t = 0, seq = 0, busy = false, err = '';
  const m = popup(anchor, title, m => {
    const f = document.createElement('form'); f.className = 'srch';
    const i = document.createElement('input'); i.type = 'search'; i.placeholder = o.placeholder || _t('Search…'); i.spellcheck = false; i.setAttribute('aria-label', o.placeholder || _t('Search'));
    f.append(i); m.append(f);
    const box = document.createElement('div'); box.className = 'srch-list'; m.append(box);
    m._i = i; m._box = box;
    f.addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); run(true); });
    i.addEventListener('input', () => { q = i.value.trim(); draw(); clearTimeout(t); t = setTimeout(() => run(), 450); });
    setTimeout(() => i.focus(), 30);
  });
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const row = it => { const b = document.createElement('button'); b.textContent = it.label; if (it.sub) { const s = document.createElement('small'); s.textContent = it.sub; b.append(s); } b.addEventListener('click', () => { m._chosen = true; closePop(); it.action(); });
    if (it.star) { // ☆/★ at the right: kept as a favourite or not, the menu stays open
      const st = document.createElement('span'), set = v => { st.textContent = v ? '★' : '☆'; st.classList.toggle('on', v); st.title = v ? _t('Remove from favourites') : _t('Keep as a favourite'); };
      st.className = 'star'; st.setAttribute('role', 'button'); set(it.star.on); b.prepend(st);
      st.addEventListener('click', e => { e.stopPropagation(); set(it.star.toggle()); });
    }
    return b; };
  const head = txt => { const h = document.createElement('div'); h.className = 'srch-h'; h.textContent = txt; return h; };
  const draw = () => {
    if (curPop !== m) return;
    const box = m._box, n = norm(q), words = n.split(/\s+/).filter(Boolean); box.replaceChildren();
    const fit = it => words.every(w => norm(it.label + ' ' + (it.sub || '')).includes(w));
    const rc = (o.recent || []).filter(fit); if (rc.length) { box.append(head(_t('Recently chosen'))); rc.forEach(it => box.append(row(it))); }
    if (!q && o.top) o.top.forEach(it => box.append(row(it)));
    if (own === null) box.append(head(_t('Loading …')));
    else { const l = own.filter(fit); if (l.length) { box.append(head(o.ownTitle)); l.forEach(it => box.append(row(it))); } else box.append(head(q ? _t('{l}: nothing found', { l: o.ownTitle }) : _t('{l}: empty', { l: o.ownTitle }))); }
    const S = o.searchTitle || 'Spotify';
    if (o.search && q.length >= 2) { box.append(head(busy ? _t('{s} search …', { s: S }) : err ? S + ': ' + err : hits.length ? _t('{s} search', { s: S }) : _t('{s} search: nothing found', { s: S }))); hits.forEach(it => box.append(row(it))); }
    (o.foot || []).forEach(it => { if (!q) box.append(row(it)); });
  };
  const run = async () => {
    if (!o.search || q.length < 2) { hits = []; draw(); return; }
    const my = ++seq; busy = true; err = ''; draw();
    try { const r = await o.search(q); if (my !== seq) return; hits = r; } catch (e) { if (my !== seq) return; hits = []; err = e.message; }
    busy = false; draw();
  };
  o.load().then(l => { own = l; draw(); }, e => { own = []; err = e.message; draw(); });
  draw();
  return m;
}
// the LIST key of every device: all titles with a search field (part of a title or artist jumps to it);
// in long lists the playing title stands on top as well
function listMenu(anchor, title, items, cur, foot) {
  const now = cur != null && items[cur];
  return searchMenu(anchor, title, {
    ownTitle: _t.n(items.length, '{n} track', '{n} tracks'), placeholder: _t('Search for a title or artist'), load: () => Promise.resolve(items), foot,
    top: now && items.length > 12 ? [{ ...now, label: _t('Playing: ') + now.label.replace(/^▶ /, '') }] : null
  });
}
function ask(anchor, title, value, max, cb, keepCase) {
  popup(anchor, title, m => {
    const f = document.createElement('form');
    const i = document.createElement('input'); i.value = value; i.maxLength = max; i.spellcheck = false;
    const b = document.createElement('button'); b.textContent = _t('Save');
    f.append(i, b); m.append(f);
    f.addEventListener('submit', e => { e.preventDefault(); closePop(); cb(keepCase ? i.value.trim() : i.value.toUpperCase()); });
    setTimeout(() => i.focus(), 30);
  });
}
function pickFiles(multiple) {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'audio/*'; i.multiple = multiple;
    i.addEventListener('change', () => res([...i.files]));
    i.click();
  });
}
/* "Zuletzt gewählt" of the players: per list (key) the last 10 choices, newest first, kept in localStorage.
   An entry is { id, label, sub } plus what loads it again: `files` (their keys: the files stay in IndexedDB, see
   Media.prune) or `ref` (a Spotify source, fetched anew, see SP.byRef). The PDL-50 keeps its own (LT.recent). */
const Recent = {
  N: 10,
  list(k) { const l = store.get('recent.' + k, null); return Array.isArray(l) ? l : []; },
  add(k, e) { if (e && e.id) store.set('recent.' + k, [e, ...this.list(k).filter(x => x.id !== e.id)].slice(0, this.N)); },
  drop(k, id) { store.set('recent.' + k, this.list(k).filter(x => x.id !== id)); },
  sp(a) { const r = a && a.ref; return r && { id: 'sp:' + r.kind + ':' + (r.id || ''), label: a.name || r.name, sub: 'Spotify' + (r.sub || a.artist ? ' · ' + (r.sub || a.artist) : ''), ref: { kind: r.kind, id: r.id, name: r.name, sub: r.sub || a.artist || '' } }; },
  files(t, label) {
    const files = t.map(({ key, title, artist }) => ({ key, title, artist }));
    return { id: 'files:' + files.map(f => f.key).join('|'), label: label || files[0].title + (files.length > 1 ? ' …' : ''), sub: _t.n(files.length, '{n} file', '{n} files') + (files.length > 1 ? ' · ' + files.slice(1, 3).map(f => f.title).join(', ') + (files.length > 3 ? ' …' : '') : ''), files };
  },
  // rows for menu(): a heading, the entries, then a heading for the usual choices; nothing while the list is empty
  rows(k, use) { const l = this.list(k); return l.length ? [{ head: _t('Recently chosen') }, ...l.map(e => ({ label: e.label, sub: e.sub, action: () => use(e) })), { head: _t('New') }] : []; },
  items(k, use) { return this.list(k).map(e => ({ label: e.label, sub: e.sub, action: () => use(e) })); } // for searchMenu's `recent`
};

/* What each unit last held (disc, record, cassette, list) survives a restart: a small recipe in localStorage
   (Spotify titles, blank type, side, tape position), the user's own audio files in IndexedDB. */
const Media = {
  db() {
    return this._db || (this._db = new Promise((res, rej) => {
      const r = indexedDB.open('kayato-media', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async tx(mode, fn) {
    const db = await this.db();
    return new Promise((res, rej) => { const t = db.transaction('files', mode), q = fn(t.objectStore('files')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); });
  },
  put(key, blob) { return this.tx('readwrite', s => s.put(blob, key)).catch(e => console.warn('Media.put', e)); },
  get(key) { return this.tx('readonly', s => s.get(key)).catch(() => null); },
  // a unit's recipe; its files (still carrying the picked File) go to IndexedDB
  save(unit, r) {
    if (r && r.files) for (const f of r.files) if (f.file) this.put(f.key, f.file);
    store.set('media.' + unit, r && { ...r, files: r.files && r.files.map(({ key, title, artist }) => ({ key, title, artist })) });
    this.prune();
  },
  load(unit) { return store.get('media.' + unit, null); },
  ctx() { return A.ctx || this.oc || (this.oc = new OfflineAudioContext(2, 1, 48000)); }, // decoding needs no running audio
  async files(list) {
    const out = [];
    for (const f of list || []) {
      const b = await this.get(f.key); if (!b) continue;
      try { const buf = await this.ctx().decodeAudioData(await b.arrayBuffer()); out.push({ title: f.title, artist: f.artist, buf, dur: buf.duration, key: f.key, pic: await fileCover(b) }); } catch (e) { console.warn('Media decode', f.key, e); }
    }
    return out;
  },
  // drop stored files no unit refers to any more (remembered pitches alone do not keep a file)
  prune() {
    clearTimeout(this.pt);
    this.pt = setTimeout(async () => {
      const keep = new Set();
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); if (!k.startsWith('kayato.') || k === 'kayato.ltPitch') continue;
        for (const m of (localStorage.getItem(k) || '').matchAll(/"key":"(file:[^"]+)"/g)) keep.add(m[1]);
      }
      try { const keys = await this.tx('readonly', s => s.getAllKeys()); for (const k of keys || []) if (!keep.has(k)) this.tx('readwrite', s => s.delete(k)); } catch (e) {}
    }, 3000);
  },
  hooks: [], // positions (tape, side) are taken now and then and when the page goes
  snap() { for (const f of this.hooks) try { f(); } catch (e) {} }
};
addEventListener('pagehide', () => Media.snap());
setInterval(() => Media.snap(), 5000);
// the running title in a display: one dot-matrix line, scrolling slowly back and forth when it is longer than the line
function nowLine(el, text) {
  if (typeof el === 'string') el = $(el);
  text = text || '';
  if (!el || (el._t === text && el._w)) return;
  el._t = text; el._w = el.clientWidth; // hidden unit: measured again once it is shown
  const s = document.createElement('span'); s.textContent = text; el.replaceChildren(s);
  const d = s.scrollWidth - el.clientWidth;
  if (el._w && d > 2) { s.style.setProperty('--d', -(d + 6) + 'px'); s.style.animation = `npScroll ${(Math.max(7, d / 14 + 5)).toFixed(1)}s linear infinite alternate`; }
}
// "title – artist" (titles from playlists carry the artist already)
const npText = o => !o ? '' : (o.artist && !(o.title || '').includes(' – ') ? (o.title || '') + ' – ' + o.artist : o.title || '');
// YT SEARCH on the players : artist and the running title, searched on YouTube in the browser
// (the Mac app hands every page that is not its own to the default browser); returns the address, for the tests
// (without remaster notes like " - 2023 Remaster" or "(Remastered 2011)", and without the stars of radio texts)
const ytQuery = text => String(text || '').replace(/\s*(?:[-–—]\s*|[(\[]\s*)(?:\d{4}\s+)?(?:digital(?:ly)?\s+)?remaster(?:ed)?\b(?:\s+(?:version|\d{4}))*[)\]]?/gi, '').replace(/\*+/g, ' ').replace(/\s+[–—-]\s+/g, ' ').replace(/\bVarious Artists\b/gi, '').replace(/\s+/g, ' ').trim();
function ytSearch(text) {
  const q = ytQuery(text); if (!q) { notice(_t('YT SEARCH: no track is playing')); return null; }
  const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  window.open(url, '_blank'); return url;
}
// LYRICS on the same players (FR-35): a web search for the lyrics of the running title, in the browser;
// the app shows no lyrics itself (they are licensed), it only opens the search
function lyricsSearch(text) {
  const q = ytQuery(text); if (!q) { notice(_t('LYRICS: no track is playing')); return null; }
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(q + ' lyrics');
  window.open(url, '_blank'); return url;
}
// TABS on the PDL-50 (FR-36): a web search for guitar tabs of the running title, in the browser
function tabsSearch(text) {
  const q = ytQuery(text); if (!q) { notice(_t('TABS: no track is playing')); return null; }
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(q + ' guitar tabs');
  window.open(url, '_blank'); return url;
}
// title and artist from an MP3's ID3v2 tag, else from a file name like "Artist - Title"
async function fileTags(f) {
  let title = f.name.replace(/\.[^.]+$/, ''), artist = '';
  try {
    const b = new Uint8Array(await f.slice(0, 256 * 1024).arrayBuffer());
    if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 && b[3] >= 3) {
      const v = b[3], size = (b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]; let i = 10;
      const tx = (o, n) => { const e = b[o], d = b.subarray(o + 1, o + n); const t = e === 1 || e === 2 ? new TextDecoder(e === 2 ? 'utf-16be' : 'utf-16').decode(d) : new TextDecoder(e === 3 ? 'utf-8' : 'latin1').decode(d); return t.replace(/\0+$/, '').split('\0')[0].trim(); };
      const got = {};
      while (i + 10 < Math.min(size + 10, b.length)) {
        const id = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]); if (!/^[A-Z0-9]{4}$/.test(id)) break;
        const n = v === 4 ? (b[i + 4] << 21) | (b[i + 5] << 14) | (b[i + 6] << 7) | b[i + 7] : (b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7];
        if (id === 'TIT2' || id === 'TPE1') got[id] = tx(i + 10, n);
        i += 10 + n;
      }
      if (got.TIT2) title = got.TIT2; if (got.TPE1) artist = got.TPE1;
    }
  } catch (e) {}
  if (!artist) { const m = title.match(/^(.+?)\s+[-–]\s+(.+)$/); if (m) { artist = m[1]; title = m[2]; } }
  return { title, artist };
}
// the front cover picture of an MP3 (ID3v2.3/2.4 APIC frame, the front cover if there are several), as a Blob, else null
async function fileCover(f) {
  try {
    const h = new Uint8Array(await f.slice(0, 10).arrayBuffer());
    if (!(h[0] === 0x49 && h[1] === 0x44 && h[2] === 0x33 && h[3] >= 3)) return null;
    const v = h[3], size = (h[6] << 21) | (h[7] << 14) | (h[8] << 7) | h[9];
    const b = new Uint8Array(await f.slice(0, Math.min(size + 10, 16 * 1024 * 1024)).arrayBuffer());
    let i = 10, best = null;
    while (i + 10 < b.length) {
      const id = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]); if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const n = v === 4 ? (b[i + 4] << 21) | (b[i + 5] << 14) | (b[i + 6] << 7) | b[i + 7] : (b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7];
      if (n <= 0 || i + 10 + n > b.length) break;
      if (id === 'APIC') { // encoding, MIME type\0, picture type, description\0 (two zero bytes in UTF-16), picture data
        const o = i + 10, enc = b[o]; let p = o + 1; while (p < o + n && b[p]) p++;
        let mime = new TextDecoder('latin1').decode(b.subarray(o + 1, p)).toLowerCase(); p++;
        const type = b[p++];
        if (enc === 1 || enc === 2) { while (p + 1 < o + n && (b[p] || b[p + 1])) p += 2; p += 2; } else { while (p < o + n && b[p]) p++; p++; }
        if (!/^image\//.test(mime)) mime = mime === 'png' ? 'image/png' : 'image/jpeg';
        if (p < o + n && (!best || type === 3)) best = new Blob([b.slice(p, o + n)], { type: mime }); // 3 = front cover
      }
      i += 10 + n;
    }
    return best;
  } catch (e) { return null; }
}
async function decodeFiles(files) {
  const out = [];
  for (const f of files) {
    try { const buf = await A.ctx.decodeAudioData(await f.arrayBuffer()); const tg = await fileTags(f); out.push({ title: tg.title, artist: tg.artist, buf, dur: buf.duration, key: 'file:' + f.name + ':' + f.size, file: f, pic: await fileCover(f) }); } catch (e) { console.warn('decode failed', f.name, e); }
  }
  return out;
}
// Level meter helper: peak dBFS of an analyser
function peakDb(an, arr) { an.getFloatTimeDomainData(arr); let p = 0; for (let i = 0; i < arr.length; i++) { const a = Math.abs(arr[i]); if (a > p) p = a; } return 20 * Math.log10(p + 1e-6); }

// Print labels (and optional ticks) around a knob; labels are clickable to jump to that position
function ringLabels(knobEl, labels, a0, a1, extra, onPick, opt = {}) {
  const unit = knobEl.parentElement;
  // from the inline position: a unit hidden at start has no layout yet (offsets 0)
  const st = knobEl.style, kw = parseFloat(st.width) || knobEl.offsetWidth, kh = parseFloat(st.height) || knobEl.offsetHeight;
  const cx = (parseFloat(st.left) || knobEl.offsetLeft) + kw / 2, cy = (parseFloat(st.top) || knobEl.offsetTop) + kh / 2;
  const r = kw / 2 + (opt.out != null ? opt.out : extra); // opt.out: gap from the knob to the label's near edge (wide words stay out of the knob)
  labels.forEach((txt, i) => {
    const a = (a0 + (a1 - a0) * (labels.length > 1 ? i / (labels.length - 1) : 0)) * Math.PI / 180;
    if (txt !== '') {
      const s = document.createElement('div'); s.className = 't ring' + (opt.cls ? ' ' + opt.cls : '');
      s.textContent = txt; if (txt.includes('\n')) { s.style.whiteSpace = 'pre'; s.style.textAlign = 'left'; s.style.lineHeight = '1.1'; } // two-line labels
      s.style.left = (cx + Math.sin(a) * r) + 'px'; s.style.top = (cy - Math.cos(a) * r) + 'px';
      s.style.transform = opt.out != null ? `translate(${-50 + 50 * Math.sin(a)}%,${-50 - 50 * Math.cos(a)}%)` : 'translate(-50%,-50%)';
      if (opt.size) s.style.fontSize = opt.size + 'px';
      // opt.out, once the label has a size: at a slant the near corner of a word can reach into the knob; the label then
      // moves out along its direction just as far as needed for the whole box to clear radius r (a unit hidden at start: when shown)
      if (opt.out != null && typeof ResizeObserver !== 'undefined') new ResizeObserver(() => {
        const w = s.offsetWidth, h = s.offsetHeight; if (!w) return;
        const sx = Math.sin(a), cyA = Math.cos(a);
        const clear = d => { // nearest point of the box (anchored as the translate above places it) to the knob's centre
          const mx = sx * d + sx * w / 2, my = -cyA * d - cyA * h / 2;
          return Math.hypot(Math.max(Math.abs(mx) - w / 2, 0), Math.max(Math.abs(my) - h / 2, 0)) >= r;
        };
        let d = r; while (d < r + 40 && !clear(d)) d += .5;
        s.style.left = (cx + sx * d) + 'px'; s.style.top = (cy - cyA * d) + 'px';
      }).observe(s);
      if (onPick) { s.classList.add('ctl'); s.addEventListener('click', () => { A.init(); onPick(i); }); } else s.style.pointerEvents = 'none';
      unit.append(s);
    }
    if (opt.ticks) {
      const k = document.createElement('div'); k.className = 'tick rtick';
      const rr = kw / 2 + 3;
      k.style.left = (cx + Math.sin(a) * rr) + 'px'; k.style.top = (cy - Math.cos(a) * rr) + 'px';
      k.style.transform = `rotate(${a * 180 / Math.PI + 180}deg)`;
      unit.append(k);
    }
  });
}
