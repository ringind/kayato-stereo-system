// CT-737 mechanism sounds: every change of the transport (play, stop, pause, wind) clicks and thuds, a tape end while
// winding thuds harder. Runs silently: the mechanism and winding outputs are taken off the speakers meanwhile.
async T => {
  const D = Deck, ctx = A.ctx;
  if (!D.power) T.skip('CT-737 ist ausgeschaltet');
  const keep = { mode: D.mode, pos: D.pos, play: D.mechPlay };
  if (keep.mode !== 'stop') T.skip('Deck läuft gerade');
  D.mechPlay([]); // makes the output node
  const an = ctx.createAnalyser(); an.fftSize = 2048; const b = new Float32Array(2048);
  D.mechOut.disconnect(); D.mechOut.connect(an); D.wnd.disconnect();
  D.levels(); D.pos = D.LEN / 2; // in step with the transport; mid-tape, so winding cannot reach an end
  const seen = [], parts = [];
  D.mechPlay = function (p) { parts.push(p); return keep.play.call(this, p); };
  const go = async m => { const from = D.mechSt; D.pos = D.LEN / 2; D.mode = m; D.levels(); seen.push(from + '>' + D.mechSt); await T.w(150); };
  try {
    let peak = 0; const watch = setInterval(() => { an.getFloatTimeDomainData(b); for (const x of b) peak = Math.max(peak, Math.abs(x)); }, 10);
    await go('ff'); await go('stop'); await go('play'); await go('pause'); await go('play'); await go('rew'); await go('play'); await go('stop');
    clearInterval(watch);
    T.check('Übergänge erkannt', seen.join(' ') === 'idle>wind wind>idle idle>run run>hold hold>run run>wind wind>run run>idle', seen);
    T.check('jeder Übergang macht ein Geräusch', parts.length === 8, parts.length);
    T.check('hörbar (Klacken am Ausgang)', peak > .02, peak);
    const thud = p => Math.max(...p.filter(x => x[0] === 't').map(x => x[3]));
    D.mode = 'ff'; D.levels(); D.hardStop = true; D.mode = 'stop'; D.levels();
    const hard = parts[parts.length - 1]; parts.length = 0;
    D.mode = 'ff'; D.levels(); D.mode = 'stop'; D.levels();
    T.check('Bandende: härterer Schlag', thud(hard) > thud(parts[1]) + .2, [thud(hard), thud(parts[1])]);
    D.mode = 'stop'; D.levels(); const n = parts.length; D.levels();
    T.check('ohne Wechsel kein Geräusch', parts.length === n);
  } finally {
    D.mechPlay = keep.play; D.mode = keep.mode; D.levels(); D.pos = keep.pos; await T.w(400);
    an.disconnect(); D.mechOut.disconnect(); D.mechOut.connect(ctx.destination); D.wnd.connect(ctx.destination); D.ui();
  }
}
