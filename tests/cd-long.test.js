// A Spotify playlist of hundreds of titles as a CD: all titles loaded, >20 takes three digits, the display fits.
// Nothing plays: the titles go into the program (PROGRAM mode); disc, program and state are restored afterwards.
async T => {
  if (!CD.power) T.skip('CD-Spieler aus');
  if (CD.mode !== 'stop') T.skip('CD läuft gerade');
  const keep = { disc: CD.disc, toc: CD.toc, open: CD.open, pgm: [...CD.pgm], pgmEdit: CD.pgmEdit, queue: CD.queue };
  try {
    CD.disc = CD.spDisc({ title: 'Lang', tracks: Array.from({ length: 650 }, (_, i) => ({ title: 'Song ' + (i + 1), dur: 200, uri: 'spotify:track:t' + i })) });
    CD.open = false; CD.toc = true; CD.pgm = []; CD.queue = []; CD.msg = null; CD.ui();
    T.check('alle 650 Titel geladen', CD.disc.tracks.length === 650);
    T.check('Anzeige: Titelzahl', $('#cdTrack').textContent === '650', $('#cdTrack').textContent);
    T.check('Anzeige: Gesamtzeit in Stunden', /^\s*36h06$/.test($('#cdTime').textContent), $('#cdTime').textContent);
    CD.pgmEdit = true; CD.ent = []; CD.number(6); CD.ui();
    T.check('>20 6: drei Stellen', $('#cdTrack').textContent === '6--', $('#cdTrack').textContent);
    CD.number(1); CD.number(2);
    T.check('>20 6 1 2 = Titel 612', CD.pgm.join() === '612', CD.pgm);
    CD.disc = { title: 'Kurz', tracks: CD.disc.tracks.slice(0, 30) }; CD.pgm = []; CD.ent = []; CD.number(2); CD.number(3);
    T.check('kurze CD: zwei Stellen wie im Original', CD.pgm.join() === '23', CD.pgm);
  } finally { Object.assign(CD, keep); CD.ent = null; CD.msg = null; CD.ui(); }
}
