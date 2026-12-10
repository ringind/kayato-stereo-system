// PDL-50 SLOW with a file: it plays at TEMPO speed and the pitch shifter lifts it back to the original pitch.
async T => {
  if (!LT.st.power) T.skip('PDL-50 ist ausgeschaltet');
  const keep = { list: LT.st.list, idx: LT.st.idx, p: LT.p, keys: JSON.stringify(LT.keys), prune: Media.prune };
  const ctx = A.ctx, buf = ctx.createBuffer(2, ctx.sampleRate * 10, ctx.sampleRate);
  LT.stop(); Media.prune = () => {};
  try {
    LT.st.list = { name: 'Test', tracks: [{ title: 'Stille', artist: 'Test', dur: 10, buf, key: 'test:stille' }] }; LT.st.idx = 0; LT.p = 0; LT.loadPitch();
    LT.setSpeed(.5); LT.setSlow(true);
    LT.play(); await T.w(2000);
    T.near('Tempo 50 %: Position läuft halb so schnell', LT.pos() / 2, .5, .05);
    T.near('Tonhöhe ausgeglichen (Shifter × 2)', LT.shift.parameters.get('ratio').value, 2, .01);
    LT.setSlow(false); const p0 = LT.pos(); await T.w(1000);
    T.near('SLOW aus: wieder normales Tempo', LT.pos() - p0, 1, .1);
    T.near('Shifter wieder neutral', LT.shift.parameters.get('ratio').value, 1, .001);
  } finally {
    LT.stop(); LT.keys = JSON.parse(keep.keys); store.set('ltPitch', LT.keys);
    LT.st.list = keep.list; LT.st.idx = keep.idx; LT.p = keep.p; LT.loadPitch(); LT.save();
    Media.prune = keep.prune; LT.ui();
  }
}
