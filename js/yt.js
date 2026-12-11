'use strict';
/* YouTube for the PDL-50: the video plays in its own window (yt.html, the official YouTube player), sized and
   placed freely. The PDL-50 steers it like its other sources: play/pause, jumps for CUE and the A-B loop, TEMPO
   as YouTube's own playback speed. The sound stays YouTube's own (it never passes the amp, EQ or pitch shifter,
   as YouTube's terms ask); the amp's volume and power only set the player's volume.
   Favourites (id, title, length) are kept in the browser. */
var YTW = { // var: the video window reaches it as opener.YTW
  win: null, id: null, state: -1, raw: 0, at: 0, rate: 1, sentRate: null, sentVol: null, err: 0,
  favs: store.get('ytFav', []),
  // a video id from a link (watch, youtu.be, shorts, embed, live) or a bare id
  idOf(s) {
    s = (s || '').trim();
    const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
    if (m) return m[1];
    return /^[\w-]{11}$/.test(s) && /[\d_-]|[A-Z]/.test(s) ? s : null;
  },
  alive() { try { return !!(this.win && !this.win.closed); } catch (e) { return false; } },
  player() { try { const w = this.win; return w && !w.closed && w.W && w.W.ready ? w.W.player : null; } catch (e) { return null; } },
  // the window with this video: opened (needs a click, like any popup) or the open one reused
  show(id, from, play) {
    this.err = 0;
    const p = this.player();
    if (p && this.id === id) { if (Math.abs(this.time(from) - from) > .3) this.seek(from); play ? p.playVideo() : p.pauseVideo(); return true; }
    if (p) { this.id = id; this.mark(from); this.sentRate = this.sentVol = null; const o = { videoId: id, startSeconds: from }; play ? p.loadVideoById(o) : p.cueVideoById(o); return true; }
    if (!play && !this.alive()) { this.id = null; return true; } // no window yet: it opens with PLAY
    let g = store.get('ytWin', null);
    if (!g || !(g.w > 100)) g = { w: 720, h: 405 };
    const f = 'popup=yes,width=' + Math.round(g.w) + ',height=' + Math.round(g.h) + (Number.isFinite(g.x) ? ',left=' + Math.round(g.x) + ',top=' + Math.round(g.y) : '');
    const w = window.open('yt.html?v=' + encodeURIComponent(id) + '&t=' + Math.floor(from) + '&play=' + (play ? 1 : 0), 'kayato-yt', f);
    if (!w) return false; // popup blocked
    this.win = w; this.id = id; this.state = -1; this.sentRate = this.sentVol = null; this.mark(from); this.link(w);
    return true;
  },
  mark(t) { this.raw = t; this.at = performance.now(); },
  // the window has no opener in Electron: tell it where the stack is, once its page has loaded (it then reports back)
  link(w) {
    clearInterval(this.linkT);
    this.linkT = setInterval(() => { if (!w || w.closed) { clearInterval(this.linkT); return; } try { if (w.document.readyState !== 'loading' && w.host !== window) w.host = window; } catch (e) {} }, 100);
  },
  // where the video is: the player's time, carried on between its updates
  time(fallback) {
    const p = this.player(); if (!p) return fallback;
    let r; try { r = p.getCurrentTime(); } catch (e) { return fallback; }
    if (!Number.isFinite(r)) return fallback;
    const now = performance.now();
    if (Math.abs(r - this.raw) > 1e-3 && now > this.hold) this.mark(r);
    return this.state === 1 ? this.raw + (now - this.at) / 1000 * this.rate : this.raw;
  },
  hold: 0,
  seek(sec) {
    const p = this.player(); if (!p) return;
    try { p.seekTo(sec, true); } catch (e) { return; }
    this.mark(sec); this.hold = performance.now() + 150; // the player still reports the old spot for a moment
  },
  play() { const p = this.player(); if (p) try { p.playVideo(); } catch (e) {} },
  pause() { const p = this.player(); if (p) try { p.pauseVideo(); } catch (e) {} },
  dur() { const p = this.player(); try { return p ? p.getDuration() || 0 : 0; } catch (e) { return 0; } },
  title() { const p = this.player(); try { const d = p && p.getVideoData(); return d && d.title || ''; } catch (e) { return ''; } },
  // every frame: speed and volume as the PDL-50 and the amp want them (sent only when they change, so a speed
  // picked in YouTube's own menu stays until TEMPO or SLOW change)
  sync(rate, vol) {
    const p = this.player(); if (!p) return;
    try {
      if (this.sentRate !== rate) { this.sentRate = rate; p.setPlaybackRate(rate); }
      const v = Math.round(clamp(vol, 0, 1) * 100);
      if (this.sentVol !== v) { this.sentVol = v; p.setVolume(v); if (v && p.isMuted()) p.unMute(); }
    } catch (e) {}
  },
  // what the amp lets through to the PDL-50 (LINE): as the player's volume
  level() {
    const s = Amp.st;
    if (!LT.st.power || !s.power || !Amp.relay || (s.spk === 0 && !s.phones) || Amp.INPUTS[s.input] !== 'line') return 0;
    return clamp(Amp.volGain(s.vol), 0, 1);
  },
  ev(ev, d, w) { // from the video window
    if (ev === 'hello') { // the stack was reloaded while the window stayed open: take it over again
      if (this.win !== w && !this.alive()) { this.win = w; this.id = d.id; this.sentRate = this.sentVol = null; this.state = d.state; LT.ytState(d.state); }
      return;
    }
    if (w && this.win !== w) return; // a window this page no longer steers
    if (ev === 'ready') { this.state = -1; this.sentRate = this.sentVol = null; LT.ytInfo(); }
    else if (ev === 'state') {
      this.state = d;
      try { this.mark(this.player().getCurrentTime()); } catch (e) {}
      LT.ytState(d);
    } else if (ev === 'rate') { this.rate = d; }
    else if (ev === 'error') { this.err = d; LT.ytState(-2); }
    else if (ev === 'closed') { this.state = -1; setTimeout(() => { if (!this.alive()) { LT.ytState(-3); this.win = null; this.id = null; } }, 300); }
  },
  isFav(id) { return this.favs.some(f => f.yt === id); },
  toggleFav(v) {
    const i = this.favs.findIndex(f => f.yt === v.yt);
    if (i >= 0) this.favs.splice(i, 1); else this.favs.push({ yt: v.yt, title: v.title || v.yt, dur: v.dur || 0 });
    store.set('ytFav', this.favs);
    return i < 0;
  },
  learn(v) { // title and length once the player knows them: into the favourites too
    const f = this.favs.find(x => x.yt === v.yt);
    if (f && (f.title !== v.title || f.dur !== v.dur)) { f.title = v.title; f.dur = v.dur; store.set('ytFav', this.favs); }
  },
  key() { return store.get('ytKey', ''); },
  // search needs the user's own YouTube Data API key; a pasted link always works
  async search(q) {
    const id = this.idOf(q);
    if (id) { // a link: title and channel from YouTube's oEmbed (no key needed)
      const f = this.favs.find(x => x.yt === id); if (f) return [{ ...f }];
      const v = { yt: id, title: 'Video ' + id, dur: 0, link: true };
      try {
        const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
        if (r.ok) { const j = await r.json(); v.title = j.title || v.title; v.channel = j.author_name || ''; }
        else if (r.status === 401 || r.status === 403) v.channel = _t('not embeddable');
        else if (r.status === 404 || r.status === 400) v.channel = _t('not found');
      } catch (e) {}
      return [v];
    }
    const k = this.key();
    if (!k) throw new Error(_t('Search only with an API key (set up below); a link always works'));
    const u = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=20&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(k);
    const r = await fetch(u), j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message || 'HTTP ' + r.status).replace(/<[^>]+>/g, ''));
    const txt = s => { const e = document.createElement('textarea'); e.innerHTML = s || ''; return e.value; }; // titles come HTML-escaped
    return (j.items || []).filter(x => x.id && x.id.videoId).map(x => ({ yt: x.id.videoId, title: txt(x.snippet.title), channel: txt(x.snippet.channelTitle), dur: 0 }));
  }
};
