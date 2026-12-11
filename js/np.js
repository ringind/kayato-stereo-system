'use strict';
/* N-737 network audio player (an extra unit, on the amp's TAPE 2 input): Spotify with the keys of a KAYATO
   network player. Playlists, albums, songs, the liked songs, an artist's top titles and the recently played
   ones; SHUFFLE, REPEAT (all / one), a queue, ♥ (save the song in the library), six FAVORITE keys for lists,
   a colour screen with the cover, TIME (elapsed / remaining) and DIMMER.
   Like the PDL-50 it keeps its own transport clock: SP.target() makes Spotify follow it while TAPE 2 is chosen. */
const NP = {
  st: { power: false, list: null, idx: 0, shuffle: false, repeat: 0, time: 0, dim: false, fav: [null, null, null, null, null, null], ...store.get('np', {}) },
  playing: false, p: 0, jumpUntil: 0, queue: [], qcur: null, order: null, meta: {}, liked: {}, note: null,
  save() { store.set('np', this.st); },
  setProf(v) { Object.assign(this.st, v); this.order = null; this.save(); this.ui(); }, // a profile's settings
  ytText() { return this.st.power ? npText(this.track()) : ''; }, // YT SEARCH
  track() { const l = this.st.list; return this.qcur || (l && l.tracks[this.st.idx]) || null; },
  id(uri) { return (uri || '').split(':').pop(); },

  // ---- clock and transport
  heard(t) { const c = SP.cur; return t && c && !c.paused && c.uris.includes(t.uri); },
  pos() { const t = this.track(); return this.playing && this.heard(t) ? Math.max(0, SP.curMs() / 1000) : this.p; },
  spTarget() {
    const t = this.track();
    if (!this.st.power || !this.playing || !t) return null;
    return { uri: t.uri, dur: t.dur, ms: this.pos() * 1000, rate: 1 };
  },
  frame() {
    if (!this.st.power || !this.playing) return;
    const t = this.track(); if (!t) return;
    const p = this.pos(); this.p = p;
    if (p >= t.dur - .3 && performance.now() > this.jumpUntil) this.step(1, true); // song over: the next (Spotify plays one at a time)
  },
  seek(sec) {
    const t = this.track(); if (!t) return;
    sec = clamp(sec, 0, t.dur - .5); this.p = sec;
    if (this.playing && this.heard(t)) { SP.jump(sec * 1000, .15); this.jumpUntil = performance.now() + 800; }
  },
  // play order: the list as it stands, or shuffled (the current title first)
  shuffled() {
    const n = this.st.list ? this.st.list.tracks.length : 0, o = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    const k = o.indexOf(this.st.idx); if (k > 0) [o[0], o[k]] = [o[k], o[0]];
    return o;
  },
  seq() {
    const n = this.st.list ? this.st.list.tracks.length : 0;
    if (!this.st.shuffle) return Array.from({ length: n }, (_, i) => i);
    if (!this.order || this.order.length !== n) this.order = this.shuffled();
    return this.order;
  },
  go(i) { // a title of the list, from the start
    const l = this.st.list; if (!l || i < 0 || i >= l.tracks.length) return;
    this.qcur = null; this.st.idx = i; this.p = 0; this.jumpUntil = performance.now() + 800; this.save(); this.fetchMeta(); this.ui();
  },
  step(d, auto) {
    const l = this.st.list;
    if (d < 0 && this.pos() > 3) { this.seek(0); return; } // |◀◀ restarts the song first
    if (auto && this.st.repeat === 2 && this.track()) { this.p = 0; this.jumpUntil = performance.now() + 800; this.ui(); return; } // REPEAT 1: the same song again (Spotify seeks back to 0)
    if (d > 0 && this.queue.length) { this.qcur = this.queue.shift(); this.p = 0; this.jumpUntil = performance.now() + 800; this.fetchMeta(); this.ui(); return; }
    if (!l) { this.qcur = null; if (auto) this.stop(); this.ui(); return; }
    // after a queued song the list goes on behind the title it followed; back from one: that title again
    const o = this.seq(), base = o.indexOf(this.st.idx); let k = this.qcur ? (d > 0 ? base + 1 : base) : base + d;
    if (k >= o.length || k < 0) {
      if (this.st.repeat === 1) { if (this.st.shuffle && d > 0) this.order = this.shuffled(); k = d > 0 ? 0 : o.length - 1; }
      else if (d > 0) { if (auto) { this.stop(); this.qcur = null; this.st.idx = o[0]; this.p = 0; this.save(); this.fetchMeta(); } this.ui(); return; }
      else k = 0;
    }
    this.go(this.seq()[k]);
  },
  play() {
    if (!this.st.power) return;
    if (!this.track()) { this.load('playlist'); return; }
    A.init();
    if (this.playing) { this.stop(); this.ui(); return; }
    if (!SP.device) { SP.ready($('#npPlay')).then(ok => { if (ok && !this.playing) this.play(); }); return; } // Spotify not connected yet (e.g. after a restart)
    this.playing = true; this.jumpUntil = performance.now() + 800; this.fetchMeta(); this.ui();
  },
  stop() { this.p = this.pos(); this.playing = false; },
  halt() { this.stop(); this.p = 0; this.ui(); }, // STOP: back to the start of the song
  // "Zuletzt gewählt": per source key its own list (playlists, albums, songs, artists); the history (RECENT) is not kept
  RK: { playlist: 'playlist', album: 'album', track: 'track', liked: 'track', artist: 'artist' },
  remember(l) {
    const k = l.ref && this.RK[l.ref.kind]; if (!k) return;
    Recent.add('np.' + k, Recent.sp({ ...l, name: l.ref.kind === 'artist' ? l.ref.name : l.name }));
  },
  recentRefs(k) { return Recent.list('np.' + k).map(e => ({ kind: e.ref.kind, id: e.ref.id, name: e.label, sub: e.ref.sub })); }, // for SP.pick
  use(list, play = true) { // a new list: playlist, album, songs, artist, recently played
    this.remember(list);
    this.st.list = { name: list.name, artist: list.artist || '', ref: list.ref || null, kind: list.kind || (list.ref && list.ref.kind) || null, tracks: list.tracks.map(({ title, dur, uri }) => ({ title, dur, uri })) };
    this.qcur = null; this.order = null; this.st.idx = this.st.shuffle ? Math.floor(Math.random() * list.tracks.length) : 0;
    this.p = 0; this.save();
    if (play) { this.playing = !!SP.device; if (!SP.device) this.play(); }
    this.jumpUntil = performance.now() + 800; this.fetchMeta(); this.ui();
  },

  // ---- choosing
  anchor() { return $('#npDisplay'); },
  async load(kind) {
    if (!this.st.power) return;
    if (!await SP.ready(this.anchor())) return;
    const l = await SP.pick(this.anchor(), kind, 2000, this.recentRefs(kind));
    if (l && l.tracks.length) { this.use({ ...l, kind }); this.say(l.tracks.length > 1 ? l.tracks.length + ' TRACKS LOADED' : 'TRACK LOADED'); }
  },
  fail(e) {
    if (/scope|403|Insufficient/i.test(e.message)) { // a login from before this unit lacks ♥ and the history
      menu(this.anchor(), _t('Spotify: new permission needed'), [
        { label: _t('Sign in again'), sub: _t('♥ LIKE and RECENT need a wider permission'), action: () => { SP.logout(); SP.login(this.anchor()); } },
        { label: _t('Later'), action: () => {} }]);
    } else this.say('SPOTIFY: ' + e.message);
  },
  song(t) { return SP.song(t); },
  async topTracks(id, name) {
    const j = await SP.api('/artists/' + id + '/top-tracks?market=from_token');
    return { name: 'TOP TRACKS: ' + name, tracks: (j.tracks || []).filter(t => t && t.is_playable !== false).map(t => this.song(t)), ref: { kind: 'artist', id, name } };
  },
  async recent() {
    const j = await SP.api('/me/player/recently-played?limit=50'), seen = new Set(), tracks = [];
    for (const it of (j && j.items) || []) { const t = it.track; if (t && t.uri && !seen.has(t.uri)) { seen.add(t.uri); tracks.push(this.song(t)); } }
    return { name: 'RECENTLY PLAYED', tracks, ref: { kind: 'recent', name: 'RECENTLY PLAYED' } };
  },
  async artistMenu() {
    if (!this.st.power) return;
    if (!await SP.ready(this.anchor())) return;
    const m = this.meta[this.track() && this.track().uri];
    const take = p => p.then(l => { if (l.tracks.length) { this.use(l); this.say(l.name.toUpperCase()); } else this.say('NOTHING FOUND'); }, e => this.fail(e));
    const again = e => take(this.topTracks(e.ref.id, e.ref.name));
    const search = () => searchMenu(this.anchor(), _t('Choose an artist'), {
      ownTitle: _t('Artists'), placeholder: _t('Search for an artist'), load: () => Promise.resolve([]), recent: Recent.items('np.artist', again),
      search: q => SP.api('/search?type=artist&limit=10&q=' + encodeURIComponent(q)).then(j => ((j.artists || {}).items || []).filter(Boolean).map(a => ({
        label: a.name, sub: (a.genres || []).slice(0, 2).join(', ') || _t('Artist'), action: () => take(this.topTracks(a.id, a.name)) })))
    });
    if (!m) { search(); return; }
    menu(this.anchor(), _t('Artist and album'), [
      ...Recent.rows('np.artist', again),
      ...m.artists.map(a => ({ label: _t('Top tracks: ') + a.name, sub: _t('the most played songs'), action: () => take(this.topTracks(a.id, a.name)) })),
      m.albumId && { label: _t('Whole album: ') + m.album, sub: _t('the album of this song'), action: () => take(SP.tracks('album', m.albumId, m.album, 2000).then(r => ({ ...r, ref: { kind: 'album', id: m.albumId, name: m.album } }))) },
      { label: _t('Search for another artist…'), action: search }
    ]);
  },
  async recentList() {
    if (!this.st.power) return;
    if (!await SP.ready(this.anchor())) return;
    try { const l = await this.recent(); if (l.tracks.length) { this.use(l); this.say('RECENTLY PLAYED'); } else this.say('NOTHING PLAYED YET'); } catch (e) { this.fail(e); }
  },
  // a list again from where it came from (FAVORITE keys): fresh from Spotify, so a changed playlist is current
  async fromRef(r) {
    if (r.kind === 'album' || r.kind === 'playlist') return { ...(await SP.tracks(r.kind, r.id, r.name, 2000)), ref: r };
    if (r.kind === 'artist') return this.topTracks(r.id, r.name);
    if (r.kind === 'recent') return this.recent();
    if (r.kind === 'liked') { const l = await SP.all('/me/tracks?limit=50&market=from_token', 2000); return { name: 'LIKED SONGS', tracks: l.map(i => i.track).filter(t => t && t.uri && t.is_playable !== false).map(t => this.song(t)), ref: r }; }
    if (r.kind === 'track') { const t = await SP.api('/tracks/' + r.id + '?market=from_token'); return { name: t.name, tracks: [this.song(t)], ref: r }; }
    throw new Error(_t('unknown source'));
  },
  favSave(i) {
    const l = this.st.list; if (!l) { this.say('CHOOSE A LIST FIRST'); return; }
    this.st.fav[i] = { name: l.name, ref: l.ref, tracks: l.ref ? null : l.tracks.slice(0, 200) }; this.save();
    A.click(null, .08); this.say('FAVORITE ' + (i + 1) + ' STORED');
  },
  async favLoad(i) {
    const f = this.st.fav[i]; if (!this.st.power) return;
    if (!f) { this.say('FAVORITE ' + (i + 1) + ' EMPTY · HOLD TO STORE'); return; }
    if (!await SP.ready(this.anchor())) return;
    this.say('FAVORITE ' + (i + 1) + ' LOADING');
    try { const l = f.ref ? await this.fromRef(f.ref) : { name: f.name, tracks: f.tracks }; if (l.tracks.length) { this.use(l); this.say('FAVORITE ' + (i + 1) + ': ' + l.name.toUpperCase()); } }
    catch (e) { this.fail(e); }
  },
  // ---- queue: songs that come next, before the list goes on
  queueMenu() {
    if (!this.st.power) return;
    const add = async () => { if (!await SP.ready(this.anchor())) return; const l = await SP.pick(this.anchor(), 'track', 2000); if (l && l.tracks.length) { this.queue.push(...l.tracks); this.say(l.tracks.length + ' IN THE QUEUE'); if (!this.st.list && !this.qcur) this.step(1); } };
    menu(this.anchor(), _t('Queue') + ' · ' + _t.n(this.queue.length, '{n} track', '{n} tracks'), [
      { label: _t('Add tracks…'), sub: _t('search or liked songs, plays after the current song'), action: add },
      ...this.queue.slice(0, 30).map((t, i) => ({ label: (i + 1) + '. ' + t.title, sub: fmtTime(t.dur) + _t(' · click: play now'), action: () => { this.queue.splice(i, 1); this.qcur = t; this.p = 0; this.jumpUntil = performance.now() + 800; this.fetchMeta(); this.ui(); } })),
      this.queue.length && { label: _t('Clear the queue'), action: () => { this.queue = []; this.ui(); } }
    ]);
  },
  showList() {
    if (!this.st.power) return;
    const l = this.st.list; if (!l) { this.load('playlist'); return; }
    const cur = this.qcur ? null : this.st.idx;
    listMenu($('#npList'), l.name + ' · ' + _t.n(l.tracks.length, '{n} track', '{n} tracks'), l.tracks.map((t, i) => ({
      label: (i === cur ? '▶ ' : '') + (i + 1) + '. ' + t.title, sub: fmtTime(t.dur),
      action: () => { this.go(i); if (!this.playing) this.play(); } })), cur);
  },

  // ---- what Spotify knows about the song: names, cover, ♥
  async fetchMeta() {
    const t = this.track(); if (!t || !SP.auth) return;
    const u = t.uri;
    if (!this.meta[u]) {
      this.meta[u] = { pending: true };
      try {
        const j = await SP.api('/tracks/' + this.id(u) + '?market=from_token'), imgs = (j.album && j.album.images) || [];
        const img = (imgs.find(x => x.width && x.width <= 320) || imgs[0] || {}).url || '';
        const al = j.album || {};
        this.meta[u] = { name: j.name, artists: (j.artists || []).map(a => ({ id: a.id, name: a.name })), album: al.name || '', albumId: al.id, year: al.release_date ? al.release_date.slice(0, 4) : '', img,
          imgBig: (imgs[0] || {}).url || img, date: al.release_date || '', albumType: al.album_type || '', no: j.track_number, of: al.total_tracks, disc: j.disc_number, explicit: !!j.explicit };
      } catch (e) { delete this.meta[u]; return; }
    }
    if (this.liked[u] == null) SP.api('/me/tracks/contains?ids=' + this.id(u)).then(r => { this.liked[u] = !!(r && r[0]); this.ui(); }, () => {});
    this.ui();
  },
  async like() {
    const t = this.track(); if (!this.st.power || !t) return;
    const u = t.uri, on = !this.liked[u];
    try { await SP.api('/me/tracks?ids=' + this.id(u), { method: on ? 'PUT' : 'DELETE' }); this.liked[u] = on; this.say(on ? '♥ IN LIKED SONGS' : 'REMOVED FROM LIKED SONGS'); }
    catch (e) { this.fail(e); }
  },

  // ---- click on the colour screen: the cover large over the whole window, with everything about the song (like Spotify's view)
  bigOpen() {
    if (!this.st.power || !this.track()) return;
    let el = $('#npBig');
    if (!el) {
      el = document.createElement('div'); el.id = 'npBig'; el.className = 'ctl'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', _t('Now playing'));
      el.innerHTML = `<div class="bg"></div><div class="top"><div class="from"><small>${_t('PLAYING FROM')}</small><b class="src"></b></div><div class="brand"><img src="${Logo.src()}" alt="KAYATO"> <span>N-737</span></div><button class="x" title="${_t('Close (Esc)')}" aria-label="${_t('Close')}">✕</button></div>
        <div class="main"><div class="cover"><img alt=""></div><div class="info">
          <div class="kind"></div><h1 class="ti"></h1><div class="ar"></div><div class="al"></div>
          <div class="row"><button class="like" title="${_t('Save to / remove from liked songs')}">♥</button><span class="liked"></span></div>
          <div class="prog"><span class="t0"></span><div class="bar"><i></i></div><span class="t1"></span></div>
          <div class="ctlrow"><button class="shuf" title="${_t('Shuffle')}">⇄</button><button class="prev" title="${_t('Back')}">⏮</button><button class="pp" title="${_t('Play / pause')}"></button><button class="next" title="${_t('Next')}">⏭</button><button class="rep" title="${_t('Repeat: off, all, one track')}">↻<sub></sub></button></div>
          <div class="nextup"></div><div class="dev"></div>
        </div></div>`;
      document.body.append(el);
      const q = c => el.querySelector(c), act = fn => e => { e.stopPropagation(); A.init(); fn(); this.bigUi(); };
      q('.x').onclick = act(() => this.bigClose());
      q('.bg').onclick = () => this.bigClose();
      q('.like').onclick = act(() => this.like());
      q('.shuf').onclick = act(() => $('#npShuf').click());
      q('.rep').onclick = act(() => $('#npRep').click());
      q('.prev').onclick = act(() => this.step(-1));
      q('.next').onclick = act(() => this.step(1));
      q('.pp').onclick = act(() => this.play());
      q('.bar').onclick = e => { const t = this.track(); if (!t) return; const r = e.currentTarget.getBoundingClientRect(); this.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * t.dur); this.bigUi(); };
      addEventListener('keydown', e => { if (this.big && e.key === 'Escape') { e.stopPropagation(); this.bigClose(); } }, true);
    }
    this.big = true; el.hidden = false; el.dataset.u = ''; this.bigUi();
  },
  bigClose() { this.big = false; const el = $('#npBig'); if (el) el.hidden = true; },
  // the cover's mean colour tints the background (Spotify's CDN allows reading the pixels)
  tint(url, el) {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { try {
      const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4, k = .55; el.style.setProperty('--tint', `rgb(${Math.round(r / n * k)},${Math.round(gg / n * k)},${Math.round(b / n * k)})`);
    } catch (e) {} };
    img.src = url;
  },
  bigUi() {
    const el = $('#npBig'); if (!el || !this.big) return;
    const t = this.track(); if (!t || !this.st.power) { this.bigClose(); return; }
    const s = this.st, m = this.meta[t.uri] || {}, q = c => el.querySelector(c), p = this.pos(), txt = (c, v) => { const e = q(c); if (e.textContent !== v) e.textContent = v; };
    if (el.dataset.u !== t.uri + '|' + (m.imgBig || '')) { // a new song (or its details arrived)
      el.dataset.u = t.uri + '|' + (m.imgBig || '');
      const src = m.imgBig || m.img || ''; q('.cover img').src = src; q('.cover').classList.toggle('none', !src);
      q('.bg').style.backgroundImage = src ? 'url("' + src + '")' : ''; el.style.removeProperty('--tint'); if (src) this.tint(src, el);
      txt('.ti', m.name || t.title.split(' – ')[0]);
      txt('.ar', m.artists ? m.artists.map(a => a.name).join(', ') : t.title.split(' – ').slice(1).join(' – '));
      const type = { album: 'Album', single: 'Single', compilation: 'Compilation' }[m.albumType] || '';
      txt('.al', [m.album, m.date ? (m.date.length > 4 ? new Date(m.date).toLocaleDateString(I18n.lang === 'de' ? 'de-DE' : 'en-GB', { year: 'numeric', month: 'long', day: m.date.length > 7 ? 'numeric' : undefined }) : m.date) : '', m.no ? _t('Track {n}', { n: m.no }) + (m.of ? _t(' of {n}', { n: m.of }) : '') + (m.disc > 1 ? ' · CD ' + m.disc : '') : ''].filter(Boolean).join(' · '));
      txt('.kind', (type ? type.toUpperCase() : 'SONG') + (m.explicit ? '  ·  🅴 EXPLICIT' : ''));
    }
    const l = s.list, n = l ? l.tracks.length : 0;
    txt('.src', this.qcur ? _t('Queue') : l ? l.name + ' · ' + _t('Track {n}', { n: s.idx + 1 }) + _t(' of {n}', { n }) : 'Spotify');
    const liked = !!this.liked[t.uri]; q('.like').classList.toggle('on', liked); txt('.liked', liked ? _t('In your liked songs') : '');
    txt('.t0', fmtTime(p)); txt('.t1', '-' + fmtTime(Math.max(0, t.dur - p)));
    q('.bar i').style.width = (clamp(p / t.dur, 0, 1) * 100).toFixed(2) + '%';
    txt('.pp', this.playing ? '❚❚' : '▶'); q('.pp').title = this.playing ? _t('Pause') : _t('Play');
    q('.shuf').classList.toggle('on', s.shuffle); q('.rep').classList.toggle('on', s.repeat > 0); txt('.rep sub', s.repeat === 2 ? '1' : '');
    // what comes next
    let nx = this.queue[0];
    if (!nx && l && s.repeat !== 2) { const o = this.seq(), k = this.qcur ? o.indexOf(s.idx) + 1 : o.indexOf(s.idx) + 1; nx = l.tracks[o[k < o.length ? k : s.repeat === 1 ? 0 : -1]]; }
    if (s.repeat === 2) nx = t;
    txt('.nextup', nx ? _t('Next up') + (this.queue.length ? _t(' (queue)') : '') + ': ' + nx.title : _t('End of the list'));
    const amp = Amp.INPUTS[Amp.st.input] !== 'tape2' ? _t(' · select SPOTIFY on the A-676') : '';
    txt('.dev', (SP.remote ? 'Spotify Connect: ' + SP.remote.name : 'Spotify Connect · N-737') + amp);
  },
  say(t) { this.note = { t, at: performance.now() }; this.ui(); },
  setPower(v) { this.st.power = v; if (!v) this.stop(); A.click(null, .1); this.save(); if (v) this.fetchMeta(); this.ui(); },
  ui() {
    if (this.big) this.bigUi();
    const s = this.st, t = this.track(), on = s.power, p = this.pos(), m = t && this.meta[t.uri];
    $('#np').classList.toggle('off', !on); $('#np').classList.toggle('dim', on && s.dim);
    led('#npPowerLed', on);
    [['#npShuf', s.shuffle], ['#npRep', s.repeat > 0], ['#npLike', t && this.liked[t.uri]], ['#npDim', s.dim]].forEach(([id, v]) => $(id).classList.toggle('lit', on && !!v)); // lit like the source keys
    const n = s.list ? s.list.tracks.length : 0, w = n > 99 ? 3 : 2;
    $('#npTrack').textContent = !on ? '' : this.qcur ? 'Q'.padStart(w, ' ') : t ? String(s.idx + 1).padStart(w, '0') : '-'.repeat(w);
    $('#npTime').textContent = !on ? '' : !t ? '-:--' : s.time ? '-' + fmtTime(t.dur - p) : fmtTime(p).padStart(5, ' ');
    const title = m && m.name ? m.name : t ? t.title.split(' – ')[0] : '';
    const artist = m && m.artists ? m.artists.map(a => a.name).join(', ') : t ? t.title.split(' – ').slice(1).join(' – ') : '';
    $('#npTitle').textContent = t ? title : on ? 'SELECT PLAYLIST, ALBUM OR TRACK' : '';
    $('#npArtist').textContent = artist;
    $('#npAlbumTx').textContent = m && m.album ? m.album + (m.year ? ' · ' + m.year : '') : '';
    $('#npSrc').textContent = this.qcur ? 'QUEUE' + (this.queue.length ? ' · ' + this.queue.length + ' MORE' : '') : s.list ? s.list.name + ' · ' + n + (n === 1 ? ' TRACK' : ' TRACKS') : 'SPOTIFY';
    const nt = this.note && performance.now() - this.note.at < 2500 ? this.note.t : '';
    const amp = this.playing && Amp.INPUTS[Amp.st.input] !== 'tape2' ? 'SELECT SPOTIFY ON THE A-676' : '';
    const dev = !SP.auth ? 'SPOTIFY: NOT SIGNED IN' : SP.remote ? 'CONNECT: ' + SP.remote.name : SP.device ? 'SPOTIFY CONNECT · READY' : 'SPOTIFY · CONNECTS ON PLAY';
    $('#npMsg').textContent = nt || amp || dev;
    const vi = (id, v) => $(id).classList.toggle('on', on && !!v);
    vi('#npViPlay', this.playing); vi('#npViPause', t && !this.playing); vi('#npViShuf', s.shuffle); vi('#npViRep', s.repeat > 0); vi('#npViRep1', s.repeat === 2);
    vi('#npViLike', t && this.liked[t.uri]); vi('#npViQ', this.queue.length || this.qcur); vi('#npViSp', SP.auth); vi('#npViCon', SP.remote); vi('#npViIn', Amp.INPUTS[Amp.st.input] === 'tape2');
    vi('#npViRem', s.time); vi('#npViEl', !s.time);
    // the source keys: a red LED behind the key of the source the list came from (liked songs and single titles: TRACK)
    const r = s.list && (s.list.ref ? s.list.ref.kind : s.list.kind), from = r === 'liked' ? 'track' : r;
    [['#npPlaylist', 'playlist'], ['#npAlbum', 'album'], ['#npSong', 'track'], ['#npArtistKey', 'artist'], ['#npRecent', 'recent']].forEach(([id, k]) => $(id).classList.toggle('lit', on && from === k));
    // colour screen: the cover
    const art = $('#npArt'), src = on && m && m.img ? m.img : '';
    if (art.dataset.src !== src) { art.dataset.src = src; art.style.backgroundImage = src ? 'url("' + src + '")' : ''; }
    $('#npScreen').classList.toggle('lit', on); $('#npScreen').classList.toggle('noart', on && !src);
    // position bar
    const c = this.cv || (this.cv = $('#npBar').getContext('2d')), W = $('#npBar').width, H = 10;
    c.clearRect(0, 0, W, H);
    if (!on) return;
    const x = t ? Math.round(clamp(p / t.dur, 0, 1) * W) : 0;
    c.fillStyle = 'rgba(80,240,210,.12)'; for (let i = 0; i < W; i += 4) c.fillRect(i, 3, 2, 4);
    c.shadowColor = 'rgba(40,230,200,.8)'; c.shadowBlur = 4; c.fillStyle = '#52f0d4'; for (let i = 0; i < x; i += 4) c.fillRect(i, 3, 2, 4);
    c.shadowBlur = 0;
  },
  init() {
    on('#npPower', () => this.setPower(!this.st.power));
    on('#npPlaylist', () => this.load('playlist'));
    on('#npAlbum', () => this.load('album'));
    on('#npSong', () => this.load('track'));
    on('#npArtistKey', () => this.artistMenu());
    on('#npRecent', () => this.recentList());
    on('#npList', () => this.showList());
    on('#npPrev', () => this.st.power && this.step(-1));
    on('#npNext', () => this.st.power && this.step(1));
    on('#npPlay', () => this.play());
    on('#npStop', () => this.st.power && this.halt());
    on('#npShuf', () => { if (!this.st.power) return; this.st.shuffle = !this.st.shuffle; this.order = null; this.save(); this.say(this.st.shuffle ? 'SHUFFLE ON' : 'SHUFFLE OFF'); });
    on('#npRep', () => { if (!this.st.power) return; this.st.repeat = (this.st.repeat + 1) % 3; this.save(); this.say(['REPEAT OFF', 'REPEAT ALL', 'REPEAT 1 TRACK'][this.st.repeat]); });
    on('#npLike', () => this.like());
    on('#npQueue', () => this.queueMenu());
    on('#npTimeKey', () => { if (!this.st.power) return; this.st.time = this.st.time ? 0 : 1; this.save(); this.ui(); });
    on('#npDim', () => { if (!this.st.power) return; this.st.dim = !this.st.dim; this.save(); this.ui(); });
    on('#npScreen', () => this.bigOpen()); $('#npScreen').title = _t('Click: the cover large, with all details');
    on('#npBar', e => { const t = this.track(); if (!this.st.power || !t) return; const r = e.currentTarget.getBoundingClientRect(); this.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * t.dur); this.ui(); });
    for (let i = 0; i < 6; i++) { // FAVORITE 1-6: short = load, held 0.8 s = store the list playing now
      const el = $('#npFav' + (i + 1)); let tm = null, done = false;
      el.classList.add('ctl');
      el.addEventListener('pointerdown', e => { if (!this.st.power || e.button) return; A.init(); done = false; tm = setTimeout(() => { tm = null; done = true; this.favSave(i); }, 800); });
      el.addEventListener('pointerup', () => { if (tm) { clearTimeout(tm); tm = null; if (!done) this.favLoad(i); } });
      el.addEventListener('pointerleave', () => { if (tm) { clearTimeout(tm); tm = null; } });
      el.title = 'FAVORITE ' + (i + 1) + _t(': press = load the list, hold = store the running list here');
    }
    if (this.st.power) this.st.power = false; // like the other units: starts switched off
    if (!Array.isArray(this.st.fav) || this.st.fav.length !== 6) this.st.fav = [null, null, null, null, null, null];
    this.ui();
  }
};
