// A-676 DIRECT: bypasses tone, loudness, balance and the ADPT loop (GR-777), the LED follows the button.
async T => {
  const s = Amp.st, keep = { adpt: s.adpt, direct: s.direct, power: s.power };
  if (!s.power) T.skip('A-676 ist ausgeschaltet');
  const ctx = A.ctx, an = ctx.createAnalyser(); an.fftSize = 2048; const buf = new Float32Array(2048);
  const lvl = () => { an.getFloatTimeDomainData(buf); let m = 0; for (const x of buf) m = Math.max(m, Math.abs(x)); return m; };
  const osc = ctx.createOscillator(), og = ctx.createGain(); og.gain.value = .001; osc.connect(og);
  const eqGain = EQ.out.gain.value;
  try {
    s.direct = false; Amp.apply(); Amp.ui(); await T.w(300);
    T.check('ohne DIRECT: Klangweg offen, Direktweg zu', Amp.toneG.gain.value > .99 && Amp.directG.gain.value < .01, [Amp.toneG.gain.value, Amp.directG.gain.value]);
    $('#ampDirect').click(); await T.w(300);
    T.check('Klick schaltet DIRECT ein', s.direct === true);
    T.check('LED an', $('#ampDirectLed').classList.contains('on'));
    T.check('mit DIRECT: Klangweg zu, Direktweg offen', Amp.toneG.gain.value < .01 && Amp.directG.gain.value > .99, [Amp.toneG.gain.value, Amp.directG.gain.value]);
    // a test tone at the selector: with ADPT on and the equalizer silenced it gets through only with DIRECT
    Amp.balIn.connect(an); og.connect(Amp.pre); osc.start();
    s.adpt = true; EQ.out.gain.value = 0;
    s.direct = false; Amp.apply(); await T.w(400); const via = lvl();
    s.direct = true; Amp.apply(); await T.w(400); const dir = lvl();
    T.check('ADPT + stummer EQ: ohne DIRECT kein Ton', via < 1e-4, via);
    T.check('ADPT + stummer EQ: mit DIRECT Ton', dir > 5e-4, dir);
  } finally {
    try { osc.stop(); } catch (e) {} og.disconnect(); try { Amp.balIn.disconnect(an); } catch (e) {}
    EQ.out.gain.value = eqGain; Object.assign(s, keep); Amp.apply(); Amp.ui();
  }
}
