// CT-737 FF/REW: a click winds, a double click is the music search to the next (FF) or previous (REW) title.
// Runs silently: mechanism and winding sound are taken off the speakers, the deck stops before it plays.
async T => {
  const D = Deck, ctx = A.ctx;
  if (!D.power || !D.cass) T.skip('CT-737 aus oder keine Kassette');
  if (D.mode !== 'stop') T.skip('Deck läuft gerade');
  const st = D.starts();
  if (st.length < 3) T.skip('weniger als 3 Titel auf dieser Seite');
  const keep = { pos: D.pos };
  D.mechPlay([]); D.mechOut.disconnect(); D.wnd.disconnect();
  const halt = () => { D.ms = 0; D.stop(); };
  try {
    const mid = st[1] + 5; // inside the second title
    D.pos = mid; D.windKey(1); T.check('ein Klick: spulen', D.mode === 'ff' && !D.ms, [D.mode, D.ms]); halt();
    D.pos = mid; D.windKey(1); D.windKey(1);
    T.check('Doppelklick ▶▶: Music Search zum nächsten Titel', D.ms === 1 && Math.abs(D.msTarget - (st[2] - .8)) < .5, [D.ms, D.msTarget, st[2]]);
    T.check('höchstens 5 s Spulzeit', Math.abs(D.msTarget - D.pos) / (D.windX || 30) <= 5.05, D.windX); halt();
    D.pos = mid; D.windKey(-1); D.windKey(-1);
    T.check('Doppelklick ◀◀: Music Search zum vorigen Titel', D.ms === -1 && Math.abs(D.msTarget - Math.max(0, st[0] - .8)) < .5, [D.msTarget, st[0]]); halt();
    D.pos = mid; D.windKey(1); await T.w(600); D.windKey(1);
    T.check('zwei langsame Klicks: kein Music Search', !D.ms, D.ms); halt();
  } finally {
    halt(); D.lastKey = null; D.pos = keep.pos; D.ui(); await T.w(300);
    D.mechOut.connect(ctx.destination); D.wnd.connect(ctx.destination);
  }
}
