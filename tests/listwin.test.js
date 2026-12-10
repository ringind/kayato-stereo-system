// FR-18: the PDL-50's list in a window of its own: marked title, click plays, scrolls, size kept (playback not touched)
async T => {
  if (!LT.st.power || !LT.st.list || !LT.st.list.tracks.length) T.skip('am PDL-50 erst eine Liste laden');
  const go = LT.go, calls = [], size = localStorage.getItem('kayato.listWin'); // the user's window size: put back at the end
  let w = null;
  try {
    LT.go = i => calls.push(i); // a click must ask the player; here it only notes the call
    w = LT.listWin(); T.check('Fenster geöffnet', !!w);
    for (let i = 0; i < 40 && !(w.document && w.document.querySelectorAll('#list li').length); i++) await T.w(100);
    const d = w.document, rows = d.querySelectorAll('#list li'), l = LT.st.list;
    T.check('Alle Titel in der Liste', rows.length === l.tracks.length, rows.length + ' / ' + l.tracks.length);
    T.check('Listenname als Überschrift', d.querySelector('#name').textContent === l.name);
    await T.w(500);
    const cur = d.querySelector('#list li.cur');
    T.check('Laufender Titel markiert', cur === rows[LT.st.idx] && cur.getAttribute('aria-current') === 'true', cur && cur.textContent);
    const list = d.querySelector('#list');
    if (rows.length > 15) T.check('Lange Liste scrollt', list.scrollHeight > list.clientHeight && getComputedStyle(list).overflowY === 'auto');
    const j = (LT.st.idx + 1) % rows.length; rows[j].querySelector('button').click();
    T.check('Klick spielt den Titel', calls[0] === j, calls.join());
    T.check('Player bleibt bedienbar (kein modales Fenster)', !document.querySelector('.pop') && typeof LT.play === 'function');
    // the marking follows the player
    const i0 = LT.st.idx, i1 = (i0 + 2) % rows.length; LT.st.idx = i1; await T.w(600);
    T.check('Markierung folgt dem Player', d.querySelector('#list li.cur') === rows[i1]);
    LT.st.idx = i0; await T.w(500);
    w.resizeTo(360, 300); await T.w(300);
    T.check('Fenstergröße frei', Math.abs(w.outerWidth - 360) < 40, w.outerWidth + ' × ' + w.outerHeight);
    T.check('Zweiter Aufruf öffnet kein zweites Fenster', LT.listWin() === w);
  } finally {
    LT.go = go; // own method of LT: put back, never deleted
    if (w) { w.close(); await T.w(1200); } // its last size is written as it closes
  }
  const g = JSON.parse(localStorage.getItem('kayato.listWin') || 'null');
  T.check('Größe und Lage gemerkt', g && g.w > 150, JSON.stringify(g));
  if (size == null) localStorage.removeItem('kayato.listWin'); else localStorage.setItem('kayato.listWin', size);
}
