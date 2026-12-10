// F-550RDS: with the local server running, a station plays its real stream, not the stand-in program.
async T => {
  if (!Tuner.st.power) T.skip('Tuner ist ausgeschaltet');
  if (!Tuner.live) T.skip('kein lokaler Server');
  if (!Tuner.cur || !(Tuner.cur.ti || Tuner.cur.tiId)) T.skip('auf der Frequenz liegt kein echter Sender');
  for (let i = 0; i < 20 && Tuner.el.paused; i++) await T.w(500);
  T.check('echter Stream läuft', !Tuner.el.paused && /\/api\/stream/.test(Tuner.el.src), Tuner.el.src.slice(0, 60));
  T.check('kein Ersatzprogramm', !Tuner.src);
  T.check('Server liefert Senderdaten', (await fetch('/api/ping')).ok);
}
