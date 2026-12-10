// PD-7700 RESERVE: the key cycles OFF → OPEN → ALL → SINGLE → RND → SCAN; on switching on the player does that by itself.
// Runs silently: the CD output is muted, settings and the tray are restored, and it skips while the CD plays.
async T => {
  const C = CD;
  if (!C.power || !C.disc || !C.toc) T.skip('PD-7700 aus oder keine CD');
  if (C.mode !== 'stop' || C.open) T.skip('CD-Spieler läuft gerade');
  const keep = { ...C.cfg }, g = C.fade.gain.value;
  C.fade.gain.value = 0;
  try {
    C.cfg.reserve = 0; const seen = [];
    for (let i = 0; i < 6; i++) { C.reserveKey(); seen.push(C.msg); }
    T.check('RESERVE schaltet durch alle Modi', seen.join() === 'OPEN,ALL,SINGLE,RND,SCAN,OFF', seen);
    C.cfg.reserve = 1; T.check('OPEN: Lade öffnet beim Einschalten', C.powerOnReserve() && C.open);
    C.cfg.reserve = 0; T.check('OFF: nichts passiert', !C.powerOnReserve());
    C.close(); await T.w(1800);
    C.cfg.reserve = 3; C.powerOnReserve(); await T.w(2600);
    T.check('SINGLE: spielt mit REPEAT 1', (C.mode === 'play' || C.mode === 'read') && C.cfg.repeat === 2, [C.mode, C.cfg.repeat]);
  } finally {
    C.stop(); C.scan = false; Object.assign(C.cfg, keep); C.save(); C.ui();
    await T.w(300); C.fade.gain.value = g;
  }
}
