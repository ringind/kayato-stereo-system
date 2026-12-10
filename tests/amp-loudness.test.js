// A-676 LOUDNESS: lifts bass and treble, more the lower VOLUME stands, and some lift stays at full volume.
async T => {
  const s = Amp.st, keep = { loud: s.loud, vol: s.vol };
  const f = new Float32Array([60, 1000, 10000]), m1 = new Float32Array(3), m2 = new Float32Array(3), ph = new Float32Array(3);
  const resp = () => { Amp.apply(); Amp.lLow.getFrequencyResponse(f, m1, ph); Amp.lHigh.getFrequencyResponse(f, m2, ph); return [...f].map((_, i) => 20 * Math.log10(m1[i] * m2[i])); };
  try {
    s.loud = false; s.vol = .5; const off = resp();
    T.check('aus: keine Anhebung', off.every(d => Math.abs(d) < .05), off);
    s.loud = true; s.vol = 1; const full = resp();
    T.check('VOLUME voll: Bass bleibt angehoben (> 4 dB)', full[0] > 4, full[0]);
    T.check('VOLUME voll: Höhen bleiben angehoben (> 2 dB)', full[2] > 2, full[2]);
    T.check('Mitten unverändert', Math.abs(full[1]) < 1, full[1]);
    s.vol = .3; const low = resp();
    T.check('leiser: stärkere Bassanhebung', low[0] > full[0] + 4, [full[0], low[0]]);
    T.check('leiser: stärkere Höhenanhebung', low[2] > full[2] + 2, [full[2], low[2]]);
  } finally { Object.assign(s, keep); Amp.apply(); Amp.ui(); }
}
