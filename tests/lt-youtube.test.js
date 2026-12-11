// PDL-50 YouTube: links are recognised, favourites toggle and stay, KEY stays off for videos, the loop works on
// the player's time. Opens no window (a stand-in player); list, favourites and position are put back afterwards.
async T => {
  if (!LT.st.power) T.skip('PDL-50 ist ausgeschaltet');
  const keep = { list: LT.st.list, idx: LT.st.idx, p: LT.p, a: LT.st.a, b: LT.st.b, loop: LT.st.loop, favs: JSON.stringify(YTW.favs), win: YTW.win, id: YTW.id, keys: JSON.stringify(LT.keys) };
  const ids = ['https://www.youtube.com/watch?v=M7lc1UVf-VE&t=30s', 'youtu.be/M7lc1UVf-VE', 'https://youtube.com/shorts/M7lc1UVf-VE', 'M7lc1UVf-VE'].map(s => YTW.idOf(s));
  T.check('Links und IDs erkannt', ids.every(x => x === 'M7lc1UVf-VE'), ids);
  T.check('gewöhnliches Wort ist kein Video', YTW.idOf('beethovenxy') === null && YTW.idOf('hallo welt') === null);
  LT.stop();
  try {
    const v = { yt: 'test_vid_01', title: 'Testvideo', dur: 0 };
    T.check('Favorit angelegt', YTW.toggleFav(v) === true && YTW.isFav('test_vid_01') && store.get('ytFav', []).some(f => f.yt === 'test_vid_01'));
    // a stand-in player: time runs on, jumps are logged
    let t = 0; const jumps = [];
    const fake = { getCurrentTime: () => t, seekTo: s => { jumps.push(+t.toFixed(2)); t = s; }, playVideo() {}, pauseVideo() {}, setPlaybackRate() {}, setVolume() {}, isMuted: () => false, getDuration: () => 120, getVideoData: () => ({ title: 'Testvideo lang' }) };
    YTW.win = { closed: false, W: { ready: true, player: fake } };
    LT.st.list = { name: 'YouTube', kind: 'yt', tracks: [{ ...v }] }; LT.st.idx = 0; LT.p = 0; LT.loadPitch();
    YTW.id = v.yt; LT.playing = true; YTW.state = 1; LT.ytInfo();
    T.check('Titel und Länge vom Player übernommen', LT.track().dur === 120 && LT.track().title === 'Testvideo lang' && YTW.favs.find(f => f.yt === v.yt).dur === 120, LT.track());
    LT.setPitch(2, 0);
    T.check('KEY bei YouTube gesperrt', LT.semi === 0 && /NOT WITH YOUTUBE/.test($('#ltKey').textContent), $('#ltKey').textContent);
    t = 10; YTW.mark(10); LT.cueIn(); t = 12; YTW.mark(12); LT.cueOut();
    T.check('CUE OUT springt zum IN', t === 10 && LT.st.loop, [t, LT.st.a, LT.st.b]);
    LT.jumpUntil = 0; t = 11.99; YTW.mark(11.99); YTW.hold = 0; LT.frame();
    T.check('Loop-Ende springt zurück', t === 10, jumps);
    YTW.toggleFav(v);
    T.check('Favorit entfernt', !YTW.isFav('test_vid_01'));
  } finally {
    LT.playing = false; YTW.win = keep.win; YTW.id = keep.id;
    YTW.favs.length = 0; JSON.parse(keep.favs).forEach(f => YTW.favs.push(f)); store.set('ytFav', YTW.favs);
    LT.keys = JSON.parse(keep.keys); store.set('ltPitch', LT.keys);
    LT.st.list = keep.list; LT.st.idx = keep.idx; LT.p = keep.p; LT.loadPitch(); Object.assign(LT.st, { a: keep.a, b: keep.b, loop: keep.loop }); LT.save(); LT.ui();
  }
}
