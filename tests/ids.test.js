// Every element id once: with an id twice, $('#…') finds the first one and a key may get no handler (N-737 ALBUM once did).
async T => {
  const seen = new Map();
  for (const e of document.querySelectorAll('[id]')) seen.set(e.id, (seen.get(e.id) || 0) + 1);
  const twice = [...seen].filter(([, n]) => n > 1).map(([id]) => id);
  T.check('keine doppelten IDs', !twice.length, twice);
}
