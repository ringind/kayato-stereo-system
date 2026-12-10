// A-676 level matching: a loud and a quiet test tone on an input end up near the same level behind the selector.
// Runs silently: the speakers are muted, the selected input and the learned levels are restored.
async T => {
  const s = Amp.st, ctx = A.ctx;
  if (!s.power) T.skip('A-676 ist ausgeschaltet');
  const keep = { input: s.input, mem: JSON.parse(JSON.stringify(Amp.lvlMem)), spk: Amp.spkG.gain.value };
  Amp.spkG.gain.value = 0;
  const an = ctx.createAnalyser(); an.fftSize = 4096; const b = new Float32Array(4096); Amp.lvl.connect(an);
  const rms = () => { an.getFloatTimeDomainData(b); let e = 0; for (const x of b) e += x * x; return 10 * Math.log10(e / b.length + 1e-12); };
  const osc = ctx.createOscillator(), og = ctx.createGain(); osc.frequency.value = 440; osc.connect(og); osc.start();
  try {
    s.input = Amp.INPUTS.indexOf('line'); Amp.apply(); // the PDL-50 input
    // other sources stay silent on LINE only if the PDL-50 is quiet: use a fresh key so its history does not count
    delete Amp.lvlMem.line;
    og.connect(Amp.sock.line);
    og.gain.value = .1; await T.w(5000); const quiet = rms();
    delete Amp.lvlMem.line; og.gain.value = .5; await T.w(5000); const loud = rms(); // as if a louder source were learned afresh
    T.check('Pegelangleichung aktiv', typeof Amp.lvlTrim === 'number');
    T.check('leiser und lauter Ton landen nahe beieinander (< 3 dB statt 14 dB)', Math.abs(loud - quiet) < 3, [quiet.toFixed(1), loud.toFixed(1)]);
    T.near('nahe am Zielpegel', loud, Amp.LVL_TARGET, 3);
  } finally {
    osc.stop(); og.disconnect(); Amp.lvl.disconnect(an);
    Amp.lvlMem = keep.mem; store.set('ampLevel', keep.mem); s.input = keep.input; Amp.apply(); Amp.ui();
    await T.w(300); Amp.spkG.gain.value = keep.spk;
  }
}
