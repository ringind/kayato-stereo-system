// N-737 network player: order of titles with |◀◀ ▶▶|, SHUFFLE, REPEAT and the queue. Nothing plays (playing stays off),
// the unit's state is restored afterwards.
async T => {
  const keep = { st: JSON.parse(JSON.stringify(NP.st)), playing: NP.playing, p: NP.p, queue: NP.queue, qcur: NP.qcur, order: NP.order };
  const fetch0 = NP.fetchMeta; NP.fetchMeta = () => {}; // no Spotify requests for the fake titles
  try {
    NP.playing = false; NP.st.power = true; NP.st.shuffle = false; NP.st.repeat = 0;
    NP.use({ name: 'Test', tracks: Array.from({ length: 5 }, (_, i) => ({ title: 'T' + (i + 1), dur: 100, uri: 'spotify:track:t' + i })) }, false);
    T.check('Liste geladen, erster Titel', NP.st.idx === 0 && NP.track().title === 'T1');
    NP.step(1); NP.step(1); T.check('▶▶ zweimal: Titel 3', NP.st.idx === 2, NP.st.idx);
    NP.p = 10; NP.step(-1); T.check('|◀◀ nach 10 s: Titelanfang', NP.st.idx === 2 && NP.p === 0);
    NP.step(-1); T.check('|◀◀ am Anfang: voriger Titel', NP.st.idx === 1, NP.st.idx);
    NP.go(4); NP.step(1, true); T.check('Ende der Liste ohne REPEAT: Stopp', NP.st.idx === 0 && !NP.playing, NP.st.idx);
    NP.st.repeat = 1; NP.go(4); NP.step(1, true); T.check('REPEAT ALLE: wieder von vorn', NP.st.idx === 0, NP.st.idx);
    NP.st.repeat = 2; NP.go(3); NP.p = 99; NP.step(1, true); T.check('REPEAT 1: derselbe Titel von vorn', NP.st.idx === 3 && NP.p === 0);
    NP.st.repeat = 0; NP.go(1); NP.queue = [{ title: 'Q1', dur: 50, uri: 'spotify:track:q1' }, { title: 'Q2', dur: 50, uri: 'spotify:track:q2' }];
    NP.step(1); T.check('Warteschlange zuerst', NP.track().title === 'Q1');
    NP.step(1); T.check('dann der zweite Titel der Warteschlange', NP.track().title === 'Q2');
    NP.step(1); T.check('danach geht die Liste weiter', !NP.qcur && NP.st.idx === 2, NP.st.idx);
    NP.st.shuffle = true; NP.order = null; NP.go(0);
    const seen = new Set([NP.st.idx]); for (let i = 0; i < 4; i++) { NP.step(1); seen.add(NP.st.idx); }
    T.check('SHUFFLE: jeder Titel einmal', seen.size === 5, [...seen]);
    T.check('TAPE 2 ist die Quelle des N-737', (() => { NP.playing = true; const t = SP.target(); NP.playing = false; return !t || t.dev !== NP || t.inp === 'tape2'; })());
  } finally { NP.fetchMeta = fetch0; Object.assign(NP, keep); NP.save(); NP.ui(); }
}
