// FR-31: a single song from Spotify plays as a single in the single's sleeve; albums of up to two songs are singles
// with side A and B. Only builds records in memory and opens the platter menu; the turntable is left as it was.
async T => {
  const keep = { rec: TT.rec, motor: TT.motor, theta: TT.theta, lid: TT.lidOpen };
  const sp = n => TT.spLP({ name: 'Probe', artist: 'Band', tracks: Array.from({ length: n }, (_, i) => ({ title: 'Song ' + (i + 1), dur: 200 + i, uri: 'u' + i })) });
  try {
    const s1 = sp(1), s2 = sp(2), lp = sp(3);
    T.check('Ein Song: Single, 45 U/min, nur Seite A', s1.size === 17 && s1.rpm === 45 && s1.sides.A.segs.length === 1 && !s1.sides.B.segs.length);
    T.check('Zwei Songs: Single mit A- und B-Seite', s2.size === 17 && s2.rpm === 45 && s2.sides.A.segs.length === 1 && s2.sides.B.segs.length === 1 && s2.sides.A.segs[0].title === 'Song 1' && s2.sides.B.segs[0].title === 'Song 2');
    T.check('Drei Songs: LP mit 33', lp.size === 30 && lp.rpm === 33.33);
    T.check('Gleicher Song trotz Zusatz', SP.sameName('Bohemian Rhapsody - Remastered 2011', 'Bohemian Rhapsody') && SP.sameName('Hey Jude (Remastered 2015)', 'Hey Jude') && !SP.sameName('Hey', 'Hey Jude'));
    // the platter menu offers a song as a single
    TT.rec = null; TT.motor = false; TT.theta = TT.REST; TT.lidOpen = true; TT.drawRecord();
    $('#ttPlatter').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    T.check('Menü: Spotify-Song als Single', !!curPop && curPop.textContent.includes(_t('Spotify song as a single…')), curPop ? curPop.textContent.slice(0, 120) : 'kein Menü');
    closePop();
  } finally { Object.assign(TT, { rec: keep.rec, motor: keep.motor, theta: keep.theta, lidOpen: keep.lid }); TT.drawRecord(); TT.ui(); }
}
