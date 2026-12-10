// tags: spotify
// PDL-50 with Spotify: PLAY starts the song on the remembered device; SLOW in a loop keeps the passage and loops it slowed down.
// Plays a few seconds quietly (VOLUME is lowered meanwhile) and stops again.
async T => {
  if (!LT.st.power) T.skip('PDL-50 ist ausgeschaltet');
  const t = LT.track(); if (!t || LT.isFile(t)) T.skip('kein Spotify-Song im PDL-50');
  if (!SP.device) T.skip('kein Spotify-Gerät verbunden');
  const keep = { vol: Amp.st.vol, keys: JSON.stringify(LT.keys), st: { a: LT.st.a, b: LT.st.b, loop: LT.st.loop, slow: LT.st.slow, speed: LT.st.speed } };
  Amp.st.vol = .12; Amp.apply();
  try {
    SP.claim(); LT.play(); await T.w(6000);
    T.check('Spotify spielt den Song', SP.cur && !SP.cur.paused && SP.cur.uris.includes(t.uri), SP.cur);
    if (!(typeof Mac !== 'undefined' && Mac.carries('com.spotify.client'))) { LT.stop(); T.skip('ohne Mac-Ton kein SLOW mit Spotify'); }
    LT.cueIn(); await T.w(3000); LT.cueOut(); LT.setSpeed(.75); LT.setSlow(true); await T.w(7000);
    T.check('Loop gelernt und lokal abgespielt', LT.cap && LT.cap.phase === 'play', LT.cap && LT.cap.phase);
    T.check('Spotify dabei pausiert', SP.cur && SP.cur.paused);
    const p1 = LT.pos(), t1 = performance.now(); await T.w(2000);
    let d = LT.pos() - p1; if (d < 0) d += LT.st.b - LT.st.a;
    T.near('Tempo 75 %', d / ((performance.now() - t1) / 1000), .75, .05);
    LT.setSlow(false); await T.w(4000);
    T.check('SLOW aus: Spotify spielt wieder', SP.cur && !SP.cur.paused, SP.cur);
  } finally {
    LT.stop(); Object.assign(LT.st, keep.st); LT.keys = JSON.parse(keep.keys); store.set('ltPitch', LT.keys); LT.loadPitch(); LT.save();
    Amp.st.vol = keep.vol; Amp.apply(); LT.ui();
  }
}
