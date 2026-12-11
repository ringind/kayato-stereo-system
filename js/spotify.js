'use strict';
/* Spotify for the stack (local version only): albums as CDs and LPs, playlists as cassettes.
   Spotify's audio is DRM protected and never enters Web Audio, so EQ, analyzer and recording
   cannot act on it. Each device keeps its own transport clock (Timeline segments carrying `sp`,
   a track URI); this module makes the Spotify player follow whichever device the amp listens to. */
const SP = {
  SCOPES: 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state user-library-read user-library-modify user-read-recently-played playlist-read-private playlist-read-collaborative',
  cid: store.get('spCid', ''),
  auth: store.get('spAuth', null), // { access, refresh, exp }
  local: false, remote: null, player: null, device: null, cur: null, want: null, busy: false, lastCmd: 0, vol: -1, err: null,

  get redirect() { return location.origin + location.pathname; },
  b64(u8) { return btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },

  async login(anchor) {
    if (location.hostname === 'localhost') { // Spotify accepts only the loopback IP as redirect address
      menu(anchor, _t('Spotify sign-in'), [{ label: _t('Switch to http://127.0.0.1:{p}', { p: location.port }), sub: _t('Spotify does not allow localhost as a redirect address'), action: () => location.href = location.href.replace('//localhost', '//127.0.0.1') }]);
      return;
    }
    if (!this.cid) {
      ask(anchor, _t('Spotify client ID (developer.spotify.com)'), '', 64, v => { v = v.trim().toLowerCase(); if (!/^[0-9a-f]{32}$/.test(v)) { popup(anchor, _t('Invalid client ID'), m => { const p = document.createElement('p'); p.textContent = _t('The client ID has 32 characters 0–9 and a–f.'); m.append(p); }); return; } this.cid = v; store.set('spCid', v); this.share({ cid: v }); this.login(anchor); });
      return;
    }
    const ver = this.b64(crypto.getRandomValues(new Uint8Array(48)));
    const ch = this.b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver))));
    sessionStorage.setItem('spVerifier', ver);
    location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: this.cid, response_type: 'code', redirect_uri: this.redirect, code_challenge_method: 'S256', code_challenge: ch, scope: this.SCOPES });
  },
  logout() { this.noSdk = null; this.auth = null; store.set('spAuth', null); this.share({ auth: null }); if (this.player) this.player.disconnect(); this.player = null; this.device = null; this.sdkP = null; },
  async token(params) {
    const r = await fetch('https://accounts.spotify.com/api/token', { signal: AbortSignal.timeout(10000), method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: this.cid, ...params }) });
    const j = await r.json();
    if (!j.access_token) throw new Error(j.error_description || j.error || _t('Sign-in failed'));
    this.auth = { access: j.access_token, refresh: j.refresh_token || (this.auth && this.auth.refresh), exp: Date.now() + (j.expires_in - 60) * 1000 };
    store.set('spAuth', this.auth); this.share({ auth: this.auth });
  },
  // client ID and login live with the local server, so the browser, the Chrome app and the overlay share one login
  share(part) { if (this.local) fetch('/api/spotify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(part) }).catch(() => {}); },
  async shared() { try { const r = await fetch('/api/spotify', { cache: 'no-store' }); return r.ok ? await r.json() : {}; } catch (e) { return {}; } },
  async access() {
    if (this.local && (!this.auth || Date.now() > this.auth.exp)) { // another window may have refreshed already
      const d = await this.shared();
      if (d.auth && (!this.auth || d.auth.exp > this.auth.exp)) { this.auth = d.auth; store.set('spAuth', d.auth); }
    }
    if (!this.auth) throw new Error(_t('not signed in'));
    if (Date.now() > this.auth.exp) await this.token({ grant_type: 'refresh_token', refresh_token: this.auth.refresh });
    return this.auth.access;
  },
  async api(path, opt = {}) {
    const tok = await this.access(), ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000); // a hung request must not block the player
    let r;
    try { r = await fetch('https://api.spotify.com/v1' + path, { ...opt, signal: ac.signal, headers: { Authorization: 'Bearer ' + tok, ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } }); }
    catch (e) { throw new Error(e.name === 'AbortError' ? _t('Spotify does not answer') : e.message); }
    finally { clearTimeout(t); }
    if (r.status === 204 || r.status === 202) return null;
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error((j && j.error && j.error.message) || 'HTTP ' + r.status);
    return j;
  },

  async drm() { // the Web Playback SDK needs Widevine (Chrome, Edge, Firefox, Safari); Electron and some embedded browsers lack it
    if (this.drmOk !== undefined) return this.drmOk;
    try { await navigator.requestMediaKeySystemAccess('com.widevine.alpha', [{ initDataTypes: ['cenc'], audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }] }]); this.drmOk = true; }
    catch (e) { this.drmOk = false; }
    return this.drmOk;
  },
  async sdk() { // Web Playback SDK: this browser tab becomes a Spotify Connect device
    if (this.noSdk) throw new Error(this.noSdk);
    if (!(await this.drm())) { this.noSdk = _t('no Widevine in this browser'); throw new Error(this.noSdk); }
    if (this.sdkP) return this.sdkP;
    const p = this.sdkP = new Promise((res, rej) => {
      const go = () => {
        const p = this.player = new window.Spotify.Player({ name: 'KAYATO Stereo System', getOAuthToken: cb => this.access().then(cb, () => cb('')), volume: 0 });
        p.addListener('ready', ({ device_id }) => { this.device = device_id; res(); });
        p.addListener('not_ready', () => { this.device = null; });
        p.addListener('player_state_changed', s => this.onState(s));
        const fail = msg => e => { this.err = msg + (e && e.message ? ': ' + e.message : ''); this.noSdk = this.err; rej(new Error(this.err)); };
        p.addListener('initialization_error', fail(_t('Browser not supported')));
        p.addListener('authentication_error', fail(_t('Sign-in expired')));
        p.addListener('account_error', fail(_t('Spotify Premium required')));
        p.connect();
      };
      if (window.Spotify && window.Spotify.Player) { go(); return; }
      window.onSpotifyWebPlaybackSDKReady = go;
      const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js';
      s.onerror = () => { this.sdkP = null; rej(new Error(_t('Spotify player cannot load'))); };
      document.head.append(s);
    });
    // a player that never reports back must not block the menus: give up after 8 s and use Spotify Connect
    const t = new Promise((_, rej) => setTimeout(() => rej(new Error(_t('Spotify player does not answer'))), 8000));
    return Promise.race([p, t]).catch(e => { if (this.sdkP === p) { this.noSdk = e.message; } throw e; });
  },
  onState(s) {
    const t = s && s.track_window && s.track_window.current_track;
    const uris = t ? [t.uri, t.linked_from && t.linked_from.uri].filter(Boolean) : [];
    if (t && this.sent && !uris.includes(this.sent.uri) && this.same(t)) uris.push(this.sent.uri); // another release of the same song
    this.cur = s ? { uris, paused: s.paused, ms: s.position, at: performance.now() } : null;
  },
  curMs() { const c = this.cur; return c ? c.ms + (c.paused ? 0 : performance.now() - c.at) : 0; },

  // ---- choosing media: returns { name, tracks: [{ title, dur, uri }] } or null
  async ready(anchor) {
    if (!this.local) { popup(anchor, 'Spotify', m => { const p = document.createElement('p'); p.textContent = _t('The app’s service does not answer. Please quit the app and start it again.'); m.append(p); }); return false; }
    if (!this.auth) { this.login(anchor); return false; }
    try { if (this.player) this.player.activateElement(); await this.sdk(); if (this.player) this.player.activateElement(); this.remote = null; return true; }
    catch (e) { if (this.noSdk && this.auth) return this.useRemote(anchor); /* useRemote explains itself when no device is found */ popup(anchor, 'Spotify: ' + e.message, m => { const b = document.createElement('button'); b.textContent = _t('Sign in again'); b.onclick = () => { closePop(); this.logout(); this.login(anchor); }; m.append(b); }); return false; }
  },
  async useRemote(anchor) { // no DRM in this browser: steer another Spotify Connect device instead
    let list = [];
    try { list = ((await this.api('/me/player/devices')) || {}).devices || []; } catch (e) {}
    list = list.filter(d => !d.is_restricted);
    if (!list.length) { popup(anchor, _t('No Spotify device found'), m => { const p = document.createElement('p'); p.style.maxWidth = '300px'; p.textContent = _t('This window cannot play Spotify itself (no Widevine). Start the Spotify app on the Mac or phone (play something briefly so that it reports in) and choose the menu item again. Also check that the Spotify app is not muted.'); m.append(p); }); return false; }
    const want = this.remote || store.get('spRemote', null), hit = want && (list.find(d => d.id === want.id) || list.find(d => d.name === want.name));
    if (hit) { this.setRemote(hit); return true; }
    const d = await new Promise(res => menu(anchor, _t('Play via Spotify Connect'), list.map(x => ({ label: x.name, sub: x.type + (x.is_active ? _t(' · active') : ''), action: () => res(x) }))));
    this.setRemote(d);
    return true;
  },
  // the Connect device in use, remembered: after a restart the stack finds it again without asking
  setRemote(d) { this.remote = { id: d.id, name: d.name }; this.device = d.id; this.vol = -1; store.set('spRemote', this.remote); },
  // no device yet (after a restart): the remembered Connect device, if it is there now; quietly, nothing is asked
  async reconnect() {
    if (this.device || !this.auth || !this.local || this.reconBusy) return false;
    this.reconBusy = true;
    try {
      const want = store.get('spRemote', null); if (!want) return false;
      const list = (((await this.api('/me/player/devices')) || {}).devices || []).filter(d => !d.is_restricted);
      const hit = list.find(d => d.id === want.id) || list.find(d => d.name === want.name);
      if (hit && !this.device) { this.setRemote(hit); return true; }
    } catch (e) {} finally { this.reconBusy = false; }
    return false;
  },
  // playback controls: in-browser player or remote Connect device
  ctl(op, arg) {
    if (!this.remote && this.player) return op === 'vol' ? this.player.setVolume(arg) : op === 'pause' ? this.player.pause() : op === 'resume' ? this.player.resume() : this.player.seek(arg);
    const q = '?device_id=' + this.device;
    if (op === 'vol') return this.api('/me/player/volume' + q + '&volume_percent=' + Math.round(arg * 100), { method: 'PUT' });
    if (op === 'pause') { this.cur && (this.cur.ms = this.curMs(), this.cur.paused = true); return this.api('/me/player/pause' + q, { method: 'PUT' }); }
    if (op === 'resume') { this.cur && (this.cur.paused = false, this.cur.at = performance.now()); return this.api('/me/player/play' + q, { method: 'PUT' }); }
    if (this.cur) { this.cur.ms = arg; this.cur.at = performance.now(); }
    return this.api('/me/player/seek' + q + '&position_ms=' + Math.round(arg), { method: 'PUT' });
  },
  // the loop player's jump: at once (no waiting for the next tick); `lat`: seconds until the device really jumps
  jump(ms, lat) {
    const now = performance.now(); this.lastCmd = now; this.jumpT = now;
    if (this.cur) { this.cur.ms = ms; this.cur.at = now + lat * 1000; this.cur.paused = false; }
    if (!this.remote && this.player) return Promise.resolve(this.player.seek(Math.round(ms))).catch(() => {});
    return this.api('/me/player/seek?device_id=' + this.device + '&position_ms=' + Math.round(ms), { method: 'PUT' }).catch(() => {});
  },
  async poll() { // remote devices send no events: read the real state now and then
    try { const t0 = performance.now(), j = await this.api('/me/player'), t1 = performance.now(), mid = (t0 + t1) / 2; if (j && j.device && j.device.id === this.device && j.is_playing && this.vol >= 0 && Math.abs(j.device.volume_percent / 100 - this.vol) > .03) this.vol = -1; // device ignored a volume change: send it again
      if (j && j.device && j.device.id === this.device && j.item) { const uris = [j.item.uri, j.item.linked_from && j.item.linked_from.uri].filter(Boolean); // Spotify may play another release of the same song: same length = same track
        if (this.sent && !uris.includes(this.sent.uri) && this.same(j.item)) uris.push(this.sent.uri);
        if (this.jumpT && t1 - this.jumpT > 900 && t1 - this.jumpT < 4000 && this.cur && !this.cur.paused && j.is_playing && typeof LT !== 'undefined') { // how late did the last loop jump land?
          const err = (this.curMs() - (j.progress_ms + (t1 - mid))) / 1000; if (Math.abs(err) < 1) LT.learn(err); this.jumpT = 0; }
        this.cur = { uris, paused: !j.is_playing, ms: j.progress_ms, at: mid }; } } catch (e) {}
  },
  // one entry point for every device: album, playlist or single song, each with search; calls got({ name, tracks }, kind)
  menu(anchor, title, got, max = 2000) {
    const go = kind => async () => { if (!await this.ready(anchor)) return; const r = await this.pick(anchor, kind, max); if (r && r.tracks.length) got(r, kind); };
    menu(anchor, title, [
      { label: _t('Album…'), sub: _t('saved albums or search'), action: go('album') },
      { label: 'Playlist…', sub: _t('own playlists or search'), action: go('playlist') },
      { label: _t('Single track…'), sub: _t('liked songs or search'), action: go('track') }
    ]);
  },
  // up to `max` entries of a paged library list
  async all(path, max) { const out = []; let j = await this.api(path); while (j) { out.push(...(j.items || [])); j = j.next && out.length < max ? await this.api(j.next.replace('https://api.spotify.com/v1', '')) : null; } return out; },
  pick(anchor, kind, max = 150, recent) { // kind: 'album' | 'playlist' | 'track' (a single song, or the liked songs as a list); recent: earlier refs, shown on top
    return new Promise(done => {
      const fail = e => { popup(anchor, 'Spotify: ' + e.message, () => {}); done(null); };
      const open = (x, k = kind) => this.tracks(k, x.id, x.name, max).then(r => done({ ...r, ref: { kind: k, id: x.id, name: x.name, sub: x.sub || '' } }), fail); // ref: where the list comes from (N-737 favourites)
      const artists = x => (x.artists || []).map(a => a.name).join(', ');
      const cov = x => { const im = (x.album && x.album.images) || []; return (im.find(i => i.width && i.width <= 320) || im[0] || {}).url; }; // a single's sleeve: the song's album picture
      const songItem = x => ({ label: x.name, sub: artists(x) + ' · ' + fmtTime(x.duration_ms / 1000), action: () => done({ name: x.name, artist: artists(x), cover: cov(x), tracks: [this.song(x)], ref: { kind: 'track', id: x.id, name: x.name, sub: artists(x) } }) });
      const logout = { label: _t('Sign out'), sub: _t('Disconnect the Spotify account'), action: () => { this.logout(); done(null); } };
      let liked = [];
      const cfg = kind === 'track' ? {
        ownTitle: _t('My liked songs'), placeholder: _t('Search for a song or artist'),
        load: () => this.all('/me/tracks?limit=50&market=from_token', max).then(l => (liked = l.map(i => i.track).filter(t => t && t.uri && t.is_playable !== false)).map(songItem)),
        top: [{ label: _t('All liked songs as a list'), sub: _t('all saved songs one after another'), action: () => liked.length ? done({ name: 'LIKED SONGS', tracks: liked.map(x => this.song(x)), ref: { kind: 'liked', id: 'liked', name: 'LIKED SONGS', sub: _t('all saved songs') } }) : done(null) }],
        search: q => this.api('/search?type=track&limit=10&market=from_token&q=' + encodeURIComponent(q)).then(j => ((j.tracks || {}).items || []).filter(x => x && x.is_playable !== false).map(songItem))
      } : {
        ownTitle: kind === 'album' ? _t('My saved albums') : _t('My playlists'), placeholder: kind === 'album' ? _t('Search for an album or artist') : _t('Search for a playlist'),
        load: () => (kind === 'album' ? this.all('/me/albums?limit=50', 200).then(l => l.map(i => i.album)) : this.all('/me/playlists?limit=50', 200)).then(l => l.filter(Boolean).map(a => { const e = this.entry(kind, a); return { label: e.name, sub: e.sub, action: () => open(e) }; })),
        search: q => this.api('/search?type=' + kind + '&limit=10&q=' + encodeURIComponent(q)).then(j => ((j[kind + 's'] || {}).items || []).filter(Boolean).map(a => { const e = this.entry(kind, a); return { label: e.name, sub: e.sub, action: () => open(e) }; }))
      };
      cfg.foot = [logout];
      // an earlier choice again: fetched anew, so the list is as it is now on Spotify
      const again = x => this.byRef({ kind: x.kind, id: x.sid || x.id, name: x.name, sub: x.sub || '' }, max).then(l => done(l.tracks.length ? l : null), fail);
      cfg.recent = (recent || []).map(r => ({ label: r.name, sub: r.sub, action: () => again(r) }));
      const m = searchMenu(anchor, kind === 'album' ? _t('Choose a Spotify album') : kind === 'track' ? _t('Choose a Spotify song') : _t('Choose a Spotify playlist'), cfg);
      // closed without a choice: the caller gets null
      const watch = setInterval(() => { if (curPop !== m) { clearInterval(watch); if (!m._chosen) done(null); } }, 300);
    });
  },
  // a list again from where it came from (a ref of pick): fresh from Spotify, so a changed playlist is current
  async byRef(r, max = 2000) {
    if (r.kind === 'album' || r.kind === 'playlist') return { ...(await this.tracks(r.kind, r.id, r.name, max)), ref: r };
    if (r.kind === 'track') { const x = await this.api('/tracks/' + r.id + '?market=from_token'); const im = (x.album && x.album.images) || []; return { name: x.name, artist: (x.artists || []).map(a => a.name).join(', '), cover: (im.find(i => i.width && i.width <= 320) || im[0] || {}).url, tracks: [this.song(x)], ref: r }; }
    if (r.kind === 'liked') { const l = await this.all('/me/tracks?limit=50&market=from_token', max); return { name: 'LIKED SONGS', tracks: l.map(i => i.track).filter(t => t && t.uri && t.is_playable !== false).map(t => this.song(t)), ref: r }; }
    throw new Error(_t('unknown source'));
  },
  // the sleeve of a single song on the PL-333: the single's picture if Spotify has the song as a single (the track's own
  // release, else a single of the first artist with the same name), otherwise null (the caller keeps the album's picture)
  async singleCover(id) {
    const img = al => { const im = (al && al.images) || []; return (im.find(i => i.width && i.width <= 320) || im[0] || {}).url || null; };
    const t = await this.api('/tracks/' + id + '?market=from_token');
    if (t.album && t.album.album_type === 'single' && this.sameName(t.album.name, t.name)) return img(t.album);
    const ar = t.artists && t.artists[0]; if (!ar) return null;
    // a release of type single by the same artist, named like the song (the artist's own list only gives the newest ten)
    const q = 'album:"' + this.sameKey(t.name) + '" artist:"' + ar.name.replace(/"/g, '') + '"';
    const r = await this.api('/search?type=album&limit=10&market=from_token&q=' + encodeURIComponent(q));
    const s = (((r && r.albums) || {}).items || []).find(al => al && al.album_type === 'single' && this.sameName(al.name, t.name) && (al.artists || []).some(x => x.id === ar.id));
    return s ? img(s) : t.album && t.album.album_type === 'single' ? img(t.album) : null;
  },
  sameKey(s) { return String(s || '').toLowerCase().replace(/\s+[-–—]\s+.*$|\s*[(\[].*$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); },
  sameName(a, b) { const k = this.sameKey(a); return !!k && k === this.sameKey(b); }, // "Song - 2011 Remaster", "Song (Radio Edit)" = "Song"
  song(t) { return { title: t.name + ((t.artists || []).length ? ' – ' + t.artists[0].name : ''), dur: t.duration_ms / 1000, uri: t.uri }; },
  entry(kind, a) {
    return kind === 'album'
      ? { id: a.id, name: a.name, sub: (a.artists || []).map(x => x.name).join(', ') + (a.release_date ? ' · ' + a.release_date.slice(0, 4) : '') }
      : { id: a.id, name: a.name, sub: a.owner ? _t('by {n}', { n: a.owner.display_name }) : '' };
  },
  async tracks(kind, id, name, max = 150) {
    let out = [];
    if (kind === 'album') {
      const al = await this.api('/albums/' + id + '?market=from_token'); // market: the IDs Spotify really plays in this country (relinking)
      const artist = (al.artists || []).map(x => x.name).join(', ');
      let page = al.tracks;
      while (page) { out.push(...page.items); page = page.next && out.length < 99 ? await this.api(page.next.replace('https://api.spotify.com/v1', '')) : null; }
      const im = al.images || [], cover = (im.find(i => i.width && i.width <= 320) || im[0] || {}).url; // the sleeve on the turntable
      return { name: al.name, artist, cover, tracks: out.filter(t => t.is_playable !== false).map(t => ({ title: t.name + ((t.artists || []).length ? ' – ' + t.artists.map(x => x.name).join(', ') : ''), dur: t.duration_ms / 1000, uri: t.uri })) };
    }
    let j = await this.api('/playlists/' + id + '/items?limit=50&market=from_token');
    while (j) { out.push(...j.items); j = j.next && out.length < max ? await this.api(j.next.replace('https://api.spotify.com/v1', '')) : null; }
    out = out.map(x => x.item || x.track).filter(t => t && t.uri && !t.is_local && t.type !== 'episode' && t.is_playable !== false);
    return { name, tracks: out.map(t => ({ title: t.name + ((t.artists || []).length ? ' – ' + t.artists[0].name : ''), dur: t.duration_ms / 1000, uri: t.uri })) };
  },

  // ---- following the devices
  same(item) { // Spotify may play another release of the song we sent (no linked_from, other id): same length or same title = same song;
    // otherwise every poll would send the song again and it would restart from the top every few seconds
    const base = n => String(n || '').toLowerCase().split(' - ')[0].replace(/\s*\(.*?\)\s*/g, ' ').trim();
    return Math.abs(item.duration_ms / 1000 - this.sent.dur) < 1.5 || (!!this.sent.name && base(item.name) === base(this.sent.name));
  },
  segAt(tl) {
    if (!tl || !tl.playing) return null;
    const p = tl.position, s = tl.segs.find(x => (x.sp || (x.buf && x.buf.sp)) && p >= x.start && p < x.start + x.dur);
    return s && { uri: s.sp || s.buf.sp, name: (s.title || '').split(' – ')[0], dur: s.buf ? s.buf.duration : s.dur, ms: Math.max(0, (p - s.start + (s.off || 0)) * 1000), rate: tl.rate };
  },
  target() {
    const devs = [['cd', CD], ['phono', TT], ['tape1', Deck]];
    const sel = Amp.INPUTS[Amp.st.input];
    let w = null;
    for (const [inp, d] of devs) { const s = this.segAt(d.player); if (s) { s.inp = inp; s.dev = d; if (!w || inp === sel) w = s; } }
    const lt = typeof LT !== 'undefined' && LT.spTarget(); // the PDL-50 loop player on LINE
    if (lt) { lt.inp = 'line'; lt.dev = LT; if (!w || sel === 'line') w = lt; }
    const np = typeof NP !== 'undefined' && NP.spTarget(); // the N-737 network player on TAPE 2
    if (np) { np.inp = 'tape2'; np.dev = NP; if (!w || sel === 'tape2') w = np; }
    return w;
  },
  level(w) { // what the amp and the device would let through, as a 0..1 Spotify volume
    if (!w) return 0;
    const s = Amp.st, sel = Amp.INPUTS[s.input];
    // Spotify on this Mac playing through the amp (Mac-Ton): Spotify stays at full level, the amp decides what is heard and recorded
    const mac = typeof Mac !== 'undefined' && Mac.carries('com.spotify.client');
    if (mac) { if (!s.power || (sel !== w.inp && !Amp.records(w.inp))) return 0; }
    else if (!s.power || !Amp.relay || (s.spk === 0 && !s.phones) || sel !== w.inp) return 0;
    let v = mac ? 1 : Amp.volGain(s.vol);
    if (w.dev === CD && CD.fade) v *= CD.fade.gain.value;
    return clamp(v, 0, 1);
  },
  async tick() {
    const now = performance.now();
    if (this.local && now - (this.ownT || 0) > 3000) { this.ownT = now; this.shared().then(d => { this.owner = d.owner; }); }
    if (this.remote && this.owner && this.owner !== this.id) return; // another window (browser, Chrome app, overlay) steers the device now
    if (this.busy && now - this.busyT > 15000) this.busy = false; // watchdog: never stay stuck on a lost request
    if (!this.device && this.noSdk && now - (this.reconT || 0) > 5000 && this.target()) { this.reconT = now; this.reconnect(); } // a unit wants Spotify: find the device again
    if (!this.device || (!this.player && !this.remote) || this.busy) return;
    const w = this.target();
    const v = this.level(w);
    const step = this.remote ? .04 : .01; // remote volume goes over the Web API: fewer, coarser steps
    if (Math.abs(v - this.vol) > step || (v === 0 && this.vol > 0)) { if (!this.remote || now - (this.volT || 0) > 800) { this.vol = v; this.volT = now; Promise.resolve(this.ctl('vol', v)).catch(() => {}); } }
    if (this.remote && now - (this.pollT || 0) > ((typeof LT !== 'undefined' && LT.playing) || (typeof NP !== 'undefined' && NP.playing) ? 1500 : 5000)) { this.pollT = now; this.poll(); } // the loop player needs a closer look
    if (now - this.lastCmd < (this.remote ? 1200 : 600)) return;
    const c = this.cur;
    try {
      this.busy = true; this.busyT = now;
      if (!w) { if (c && !c.paused) { this.lastCmd = now; await this.ctl('pause'); } return; }
      const near = Math.abs(w.rate - 1) < .03 ? (this.remote ? 3500 : 2000) : 1e9; // Spotify cannot change speed: follow pitch-shifted transports loosely
      if (!c || !c.uris.includes(w.uri)) {
        this.lastCmd = now;
        await this.api('/me/player/play?device_id=' + this.device, { method: 'PUT', body: JSON.stringify({ uris: [w.uri], position_ms: Math.round(w.ms) }) });
        this.cur = { uris: [w.uri], paused: false, ms: w.ms, at: performance.now() }; this.sent = { uri: w.uri, dur: w.dur, name: w.name };
        this.vol = -1; this.volT = 0; // a device that just started playing may have dropped the earlier volume: send it again
      } else if (Math.abs(this.curMs() - w.ms) > near) { this.lastCmd = now; await this.ctl('seek', w.ms); if (c.paused) { await this.ctl('resume'); this.vol = -1; this.volT = 0; } }
      else if (c.paused) { this.lastCmd = now; await this.ctl('resume'); this.vol = -1; this.volT = 0; } // the device may have dropped the volume while paused
    } catch (e) { if (!/Restriction violated/.test(e.message)) { this.err = e.message; this.lastCmd = now + 2000; } } // "restriction": already paused or playing
    finally { this.busy = false; }
  },

  id: Math.random().toString(36).slice(2),
  claim() { // the window the user works in takes over the Spotify device
    if (!this.local || !this.auth || this.owner === this.id) return;
    this.owner = this.id; this.vol = -1; this.volT = 0; this.cur = null; this.share({ owner: this.id });
  },
  async init() {
    ['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => this.claim(), true));
    try { const r = await fetch('/api/ping'); this.local = r.ok; } catch (e) { this.local = false; }
    if (this.local) { // take over the shared login, or hand this window's login to the server once
      const d = await this.shared();
      if (d.cid) { this.cid = d.cid; store.set('spCid', d.cid); } else if (this.cid) this.share({ cid: this.cid });
      if (d.auth && (!this.auth || d.auth.exp >= this.auth.exp)) { this.auth = d.auth; store.set('spAuth', d.auth); }
      else if (this.auth && !d.auth && !('auth' in d)) this.share({ auth: this.auth });
    }
    const q = new URLSearchParams(location.search), ver = sessionStorage.getItem('spVerifier');
    if (q.get('code') && ver) {
      sessionStorage.removeItem('spVerifier');
      history.replaceState(null, '', this.redirect);
      try { await this.token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: this.redirect, code_verifier: ver }); } catch (e) { this.err = e.message; }
    } else if (q.get('error')) history.replaceState(null, '', this.redirect);
    if (this.local && this.auth) this.sdk().catch(() => this.reconnect()); // reconnect after a reload (in the overlay: the remembered Connect device)
  }
};
