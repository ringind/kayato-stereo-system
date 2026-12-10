// CT-737: PLAY with the door open closes it and starts playback, as on the original.
// Runs silently: the deck output is muted, the deck stops again and the position is restored.
async T => {
  const D = Deck;
  if (!D.power || !D.cass) T.skip('CT-737 aus oder keine Kassette');
  if (D.mode !== 'stop' || D.door) T.skip('Deck läuft gerade oder Klappe offen');
  const keep = { pos: D.pos, g: D.outLvl.gain.value };
  D.outLvl.gain.value = 0; const mech = D.mechOut; if (mech) mech.disconnect(); // made on first use
  try {
    D.toggleDoor(); T.check('Klappe offen', D.door);
    D.play(); T.check('PLAY schließt die Klappe', !D.door);
    await T.w(800); T.check('danach läuft die Wiedergabe', D.mode === 'play', D.mode);
  } finally {
    D.stop(); D.pos = keep.pos; D.ui(); await T.w(300);
    D.outLvl.gain.value = keep.g; if (mech) mech.connect(A.ctx.destination);
  }
}
