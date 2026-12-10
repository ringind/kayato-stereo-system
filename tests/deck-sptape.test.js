// A Spotify playlist as a cassette: every title on side A, the tape as long as the list, each title found again.
// Nothing plays and the cassette in the deck stays as it is.
async T => {
  const p = { name: 'Alexa Party', tracks: Array.from({ length: 650 }, (_, i) => ({ title: 'Song ' + (i + 1), dur: 180 + i % 90, uri: 'spotify:track:t' + i })) };
  const c = Deck.spTape(p), keep = Deck.cass;
  T.check('alle 650 Titel auf Seite A', c.sides.A.length === 650, c.sides.A.length);
  T.check('Seite B leer', c.sides.B.length === 0);
  const last = c.sides.A[649];
  T.check('Band lang genug', c.len >= last.start + last.dur, [c.len, last.start + last.dur]);
  T.check('4 s Pause zwischen Titeln', c.sides.A.every((s, i, a) => !i || Math.abs(s.start - (a[i - 1].start + a[i - 1].dur + 4)) < .01));
  try {
    Deck.cass = c;
    T.check('LEN folgt der Kassette', Deck.LEN === c.len, Deck.LEN);
    T.check('Titel 612 wird gefunden', Deck.titleAt(c.sides.A[611].start + 1) === 'Song 612');
  } finally { Deck.cass = keep; }
  T.check('normale Kassette: C60', Deck.cass ? Deck.LEN === (Deck.cass.len || 1800) : Deck.LEN === 1800, Deck.LEN);
}
