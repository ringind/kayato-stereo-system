// CT-737 playing Spotify: the Mac sound (Spotify's own output) enters the deck's playback stage, so the meters,
// Dolby and the deck's PHONES see it; other units keep their way. SP.target is replaced for the test.
async T => {
  if (!Mac.g) T.skip('Mac sound only in the Mac app');
  const t0 = SP.target;
  try {
    SP.target = () => ({ dev: Deck, inp: 'tape1' }); Mac.follow();
    T.check('deck plays Spotify: Mac sound goes into the deck playback stage', Mac.to === Deck.pbIn, Mac.to === Amp.inj.tape1 ? 'Amp.inj.tape1' : String(Mac.to));
    SP.target = () => ({ dev: CD, inp: 'cd' }); Mac.follow();
    T.check('CD plays Spotify: behind its socket as before', Mac.to === Amp.inj.cd);
    // the meter reads the playback stage: a test tone into pbIn shows up there (deck and PHONES muted meanwhile, no mechanism moved)
    const o = A.ctx.createOscillator(), g = A.ctx.createGain(); g.gain.value = .25; o.connect(g); g.connect(Deck.pbIn);
    const hold = n => { n.gain.cancelScheduledValues(0); };
    try {
      for (const n of [Deck.pbG, Deck.out, Deck.ph]) hold(n);
      Deck.pbG.gain.value = 1; Deck.out.gain.value = 0; Deck.ph.gain.value = 0;
      o.start(); await T.w(400);
      const db = peakDb(Deck.mOut[0], Deck.mbuf);
      T.check('meter sees the sound of the playback stage', db > -30, db.toFixed(1));
    } finally { o.stop(); g.disconnect(); Deck.levels(); }
  } finally { SP.target = t0; Mac.follow(); }
}
