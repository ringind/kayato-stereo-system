// PDL-50: every song keeps its own cue points, loop, tempo and pitch; MEMORY 1-4 store on a long press and recall on a short one.
// Runs on two silent test songs instead of the loaded list; list, position and memory are put back afterwards.
async T => {
  if (!LT.st.power) T.skip('PDL-50 ist ausgeschaltet');
  const keep = { list: LT.st.list, idx: LT.st.idx, p: LT.p, keys: JSON.stringify(LT.keys), prune: Media.prune };
  const ctx = A.ctx, song = (title, key) => ({ title, artist: 'Test', dur: 60, buf: ctx.createBuffer(2, ctx.sampleRate, ctx.sampleRate), key });
  const S = () => JSON.stringify([LT.st.a, LT.st.b, LT.st.loop, LT.st.slow, LT.st.speed, LT.semi, LT.cents]);
  const press = async (i, ms) => { const el = $('#ltMem' + i); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); await T.w(ms); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); };
  const to = i => { LT.p = 0; while (LT.st.idx !== i) LT.step(LT.st.idx < i ? 1 : -1); };
  const neutral = JSON.stringify([null, null, false, false, .75, 0, 0]);
  LT.stop(); Media.prune = () => {}; // own files of the real list must not be swept while the test list is in
  try {
    LT.st.list = { name: 'Test', tracks: [song('Eins', 'test:eins'), song('Zwei', 'test:zwei')] }; LT.st.idx = 0; LT.p = 0; LT.loadPitch();
    T.check('neuer Song startet neutral', S() === neutral, S());
    LT.p = 10; LT.cueIn(); LT.p = 14; LT.cueOut(); LT.setSlow(true); LT.setSpeed(.6); LT.setPitch(2, -15);
    const a = S();
    await press(1, 1000);
    T.check('langer Druck speichert MEM 1', !!LT.mems()[0] && /MEM 1 GESPEICHERT/.test($('#ltKey').textContent), $('#ltKey').textContent);
    T.check('Anzeige MEM 1 leuchtet', $('#ltViM1').classList.contains('on'));
    LT.p = 30; LT.cueIn(); LT.p = 33; LT.cueOut(); LT.setSlow(false); LT.setPitch(-1, 10);
    await press(2, 100);
    T.check('leerer Platz meldet LEER', /MEM 2 LEER/.test($('#ltKey').textContent), $('#ltKey').textContent);
    await press(1, 100);
    T.check('kurzer Druck ruft MEM 1 ab', S() === a, S());
    LT.p = 50; LT.cueIn(); LT.p = 52; LT.cueOut(); const last = S();
    to(1); T.check('anderer Song: neutral', S() === neutral, S());
    to(0); T.check('zurück: letzter Stand wieder da', S() === last, S());
    T.check('Speicherplätze bleiben', LT.mems()[0] && LT.mems()[0].a === 10, LT.mems());
    T.check('gespeichert im Browser-Speicher', !!store.get('ltPitch', {})['test:eins']);
  } finally {
    LT.stop(); LT.keys = JSON.parse(keep.keys); store.set('ltPitch', LT.keys);
    LT.st.list = keep.list; LT.st.idx = keep.idx; LT.p = keep.p; LT.loadPitch(); LT.save();
    Media.prune = keep.prune; LT.ui();
  }
}
