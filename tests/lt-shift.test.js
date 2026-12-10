// PDL-50 pitch shifter: a 330 Hz tone at ratio 4/3 (TEMPO 75 %) comes out at 440 Hz, without the level fluttering at the seams.
async T => {
  const ctx = A.ctx;
  if (!LT.shift) T.skip('Shifter nicht geladen');
  const sh = new AudioWorkletNode(ctx, 'pitch-shift', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
  const osc = ctx.createOscillator(), an = ctx.createAnalyser(), mute = ctx.createGain();
  osc.frequency.value = 330; an.fftSize = 32768; mute.gain.value = 0;
  sh.parameters.get('ratio').value = 4 / 3;
  osc.connect(sh); sh.connect(an); an.connect(mute); mute.connect(ctx.destination); osc.start();
  try {
    await T.w(1200);
    const f = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(f);
    let k = 0; for (let i = 1; i < f.length; i++) if (f[i] > f[k]) k = i;
    T.near('Ton angehoben auf 440 Hz', k * ctx.sampleRate / an.fftSize, 440, 3);
    const lv = [], b = new Float32Array(256);
    for (let i = 0; i < 40; i++) { an.getFloatTimeDomainData(b); let m = 0; for (const x of b) m = Math.max(m, Math.abs(x)); lv.push(m); await T.w(23); }
    const lo = Math.min(...lv), hi = Math.max(...lv);
    T.check('Pegel gleichmäßig (keine Einbrüche an den Nahtstellen)', lo > .85 * hi, [lo, hi]);
  } finally { osc.stop(); osc.disconnect(); sh.disconnect(); an.disconnect(); mute.disconnect(); }
}
