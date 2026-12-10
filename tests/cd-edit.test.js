// PD-7700 EDIT: once COMPU (disc order over side A and B), twice AUTO (each side as full as it gets), three times off.
// Nothing plays: the CD must be stopped; its program is restored afterwards.
async T => {
  if (!CD.power || !CD.toc || CD.open) T.skip('keine CD bereit');
  if (CD.mode !== 'stop') T.skip('CD läuft gerade');
  const keep = { pgm: [...CD.pgm], edit: CD.edit };
  const L = 1800 - 8, gap = CD.cfg.space ? 4 : 2;
  const dur = n => Math.ceil(CD.disc.tracks[n - 1].dur || (CD.disc.tracks[n - 1].buf && CD.disc.tracks[n - 1].buf.duration) || 0) + gap;
  const sum = l => l.reduce((s, n) => s + dur(n), 0);
  try {
    CD.edit = null; $('#cdEdit').click();
    const c = CD.edit;
    T.check('einmal: COMPU', c && c.mode === 'COMPU', c && c.mode);
    T.check('COMPU: Seite A passt auf die Kassette', sum(c.A) <= L, [sum(c.A), L]);
    T.check('COMPU: Seite B passt', sum(c.B) <= L, [sum(c.B), L]);
    T.check('COMPU: CD-Reihenfolge, kein Titel doppelt', [...c.A, ...c.B].every((n, i, a) => !i || n > a[i - 1]));
    T.check('Programm = Seite A', CD.pgm.join() === c.A.join());
    $('#cdEdit').click(); const a = CD.edit;
    T.check('zweimal: AUTO', a && a.mode === 'AUTO', a && a.mode);
    T.check('AUTO: Seite A mindestens so voll wie bei COMPU', sum(a.A) >= sum(c.A) && sum(a.A) <= L, [sum(a.A), sum(c.A)]);
    T.check('AUTO: Seiten überschneiden sich nicht', a.B.every(n => !a.A.includes(n)));
    CD.stop(true); // side A done
    T.check('nach Seite A: Programm = Seite B', CD.edit.side === 'B' && CD.pgm.join() === a.B.join(), CD.pgm);
    CD.edit = { mode: 'AUTO' }; $('#cdEdit').click();
    T.check('dreimal: aus', !CD.edit && !CD.pgm.length);
  } finally { CD.edit = keep.edit; CD.pgm = keep.pgm; CD.queue = []; CD.msg = null; CD.ui(); }
}
