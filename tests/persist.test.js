// FR-12 to FR-14: recent choices in the PDL-50, settings kept across a restart, profiles with every device's settings
async T => {
  // FR-12: newest first, no duplicates, at most 10 per source, kept in localStorage (the user's own list is put back)
  const keep = JSON.stringify(LT.recent);
  try {
    for (let i = 0; i < 12; i++) LT.addRecent('album', { kind: 'album', id: 'album:t' + i, sid: 't' + i, name: 'Test-Album ' + i, sub: '' });
    LT.addRecent('album', { kind: 'album', id: 'album:t5', sid: 't5', name: 'Test-Album 5', sub: '' });
    const l = LT.recent.album;
    T.check('Zuletzt gewählt: höchstens 10', l.length === 10, l.length);
    T.check('Zuletzt gewählt: zuletzt gewähltes vorn', l[0].id === 'album:t5', l[0].id);
    T.check('Zuletzt gewählt: keine Doppelten', new Set(l.map(x => x.id)).size === l.length);
    T.check('Zuletzt gewählt: gespeichert', JSON.parse(localStorage.getItem('kayato.ltRecent')).album[0].id === 'album:t5');
    // shown on top of the choice, with its own heading
    const m = searchMenu(document.body, 'Test', { ownTitle: 'Eigene', load: () => Promise.resolve([{ label: 'Eigenes', action() {} }]),
      recent: l.slice(0, 3).map(r => ({ label: r.name, action() {} })) });
    await T.w(50);
    const rows = [...m.querySelectorAll('.srch-list > *')].map(e => e.textContent);
    T.check('Zuletzt gewählt steht oben', rows[0] === _t('Recently chosen') && rows[1] === 'Test-Album 5', rows.slice(0, 3).join(' | '));
    closePop();
    // a file choice keeps its files: the keys are in the stored list, so Media.prune leaves them in IndexedDB
    LT.addRecent('file', { id: 'file:x|file:y', name: 'x …', keys: [{ key: 'file:x', title: 'x' }, { key: 'file:y', title: 'y' }] });
    T.check('Dateiauswahl hält ihre Dateien', /"key":"file:x"/.test(localStorage.getItem('kayato.ltRecent')));
  } finally { LT.recent = JSON.parse(keep); store.set('ltRecent', LT.recent); }

  // FR-15: the same for the other players (one shared helper), shown on top of their menus with a heading
  const keepR = {}; for (const k of ['cd', 'deck', 'tt', 'np.album']) keepR[k] = localStorage.getItem('kayato.recent.' + k);
  try {
    for (const k of ['cd', 'deck', 'tt', 'np.album']) localStorage.removeItem('kayato.recent.' + k);
    for (let i = 0; i < 12; i++) Recent.add('cd', { id: 'x' + i, label: 'CD ' + i });
    Recent.add('cd', { id: 'x4', label: 'CD 4' });
    const l = Recent.list('cd');
    T.check('Andere Player: höchstens 10, neuestes vorn, keine Doppelten', l.length === 10 && l[0].id === 'x4' && new Set(l.map(x => x.id)).size === 10, l.map(x => x.id).join());
    Recent.drop('cd', 'x4'); T.check('Andere Player: Eintrag entfernbar', !Recent.list('cd').some(x => x.id === 'x4'));
    const sp = Recent.sp({ name: 'Album X', artist: 'Band', ref: { kind: 'album', id: 'abc', name: 'Album X' } });
    T.check('Spotify-Eintrag mit Quelle', sp.id === 'sp:album:abc' && sp.ref.id === 'abc' && /Band/.test(sp.sub), JSON.stringify(sp));
    const fe = Recent.files([{ key: 'file:a', title: 'A', buf: {} }, { key: 'file:b', title: 'B' }]);
    T.check('Datei-Eintrag ohne Audiodaten', fe.files.length === 2 && !('buf' in fe.files[0]) && fe.sub === _t.n(2, '{n} file', '{n} files') + ' · B', fe.sub);
    T.check('Leere Liste: keine Überschrift', Recent.rows('tt', () => {}).length === 0);
    const m = menu(document.body, 'Test', [...Recent.rows('cd', () => {}), { label: 'Neu …', action() {} }]);
    const rows = [...m.children].map(e => e.textContent);
    T.check('Menü: „Zuletzt gewählt“ oben, dann „Neu“', rows.includes(_t('Recently chosen')) && rows.indexOf(_t('Recently chosen')) < rows.indexOf(_t('New')) && rows.indexOf(_t('New')) < rows.indexOf('Neu …'), rows.slice(0, 4).join(' | '));
    closePop();
    T.check('N-737 merkt Alben', (NP.remember({ name: 'Album Y', ref: { kind: 'album', id: 'y', name: 'Album Y' }, tracks: [] }), Recent.list('np.album')[0].id === 'sp:album:y'));
    T.check('N-737: Verlauf RECENT zählt nicht', (NP.remember({ name: 'Zuletzt gehört', ref: { kind: 'recent' }, tracks: [] }), !Recent.list('np.recent').length));
    T.check('Player laden frühere Wahl', [CD.again, Deck.again, TT.again].every(f => typeof f === 'function') && typeof SP.byRef === 'function');
  } finally { for (const k in keepR) { if (keepR[k] == null) localStorage.removeItem('kayato.recent.' + k); else localStorage.setItem('kayato.recent.' + k, keepR[k]); } }

  // FR-13: the dust cover and the CD program are stored
  const lid0 = TT.lidOpen;
  $('#lid').click(); const lid1 = JSON.parse(localStorage.getItem('kayato.tt')).lid;
  $('#lid').click(); const lid2 = JSON.parse(localStorage.getItem('kayato.tt')).lid;
  T.check('PL-333 Haube gespeichert', lid1 === !lid0 && lid2 === lid0 && TT.lidOpen === lid0, [lid0, lid1, lid2].join());
  T.check('PD-7700 Programm wird gemerkt', typeof CD.keepPgm === 'function' && Media.hooks.length >= 2);

  // FR-14: a profile holds every device's settings and takes them back, power and media untouched
  const before = Prof.devSnap(), pw = [EQ.st.power, Tuner.st.power, CD.power, Deck.power, TT.power, LT.st.power, NP.st.power], disc = CD.disc;
  T.check('Profil enthält alle Geräte', ['eq', 'tuner', 'cd', 'deck', 'tt', 'lt', 'np', 'mac', 'spk', 'phones', 'surface'].every(k => k in before), Object.keys(before).join(','));
  try {
    const other = JSON.parse(JSON.stringify(before));
    other.eq.L = other.eq.L.map((v, i) => i < 10 ? (i % 2 ? .3 : -.3) : v);
    other.tuner.band = 'FM'; other.tuner.fm = before.tuner.fm === 101.3 ? 94.7 : 101.3;
    other.cd.level = before.cd.level > .5 ? .3 : .8;
    other.deck.phLevel = before.deck.phLevel > .5 ? .3 : .8;
    other.tt.speed = before.tt.speed === 45 ? 33 : 45;
    other.np.repeat = (before.np.repeat + 1) % 3;
    other.surface = { ...before.surface, b: before.surface.b === 110 ? 100 : 110 };
    Prof.devApply(other);
    const now = Prof.devSnap();
    T.check('Profil: EQ-Kurve übernommen', JSON.stringify(now.eq.L) === JSON.stringify(other.eq.L));
    T.check('Profil: Sender übernommen', now.tuner.fm === other.tuner.fm && now.tuner.band === 'FM', now.tuner.fm);
    T.check('Profil: CD-Pegel übernommen', now.cd.level === other.cd.level);
    T.check('Profil: Kassetten-Kopfhörerpegel übernommen', now.deck.phLevel === other.deck.phLevel);
    T.check('Profil: Drehzahl übernommen', now.tt.speed === other.tt.speed);
    T.check('Profil: N-737 Repeat übernommen', now.np.repeat === other.np.repeat);
    T.check('Profil: Oberfläche übernommen', now.surface.b === other.surface.b);
    T.check('Profil: gespeichert wie sonst auch', JSON.parse(localStorage.getItem('kayato.cd')).level === other.cd.level);
    T.check('Profil: Netzschalter unverändert', JSON.stringify([EQ.st.power, Tuner.st.power, CD.power, Deck.power, TT.power, LT.st.power, NP.st.power]) === JSON.stringify(pw));
    T.check('Profil: CD bleibt eingelegt', CD.disc === disc);
  } finally { Prof.devApply(before); }
  const back = Prof.devSnap();
  T.check('Profil: Ausgangszustand wiederhergestellt', JSON.stringify(back) === JSON.stringify(before));

  // FR-14a: the IR keys of PD-7700 and GR-777 travel with a profile. Stand-ins take irSet's place, so nothing goes to the units
  T.check('Profil enthält IR von PD-7700 und GR-777', 'ir' in before.cd && 'ir' in before.eq, JSON.stringify([before.cd.ir, before.eq.ir]));
  const irKeep = { cd: CD.irSet, eq: EQ.irSet, send: HA.send }, calls = [], sent = [];
  try {
    HA.send = (...a) => { sent.push(a); return Promise.resolve(true); }; // with IR on, a new curve would go out
    CD.irSet = on => { calls.push(['cd', !!on]); CD.cfg.ir = !!on; }; EQ.irSet = on => { calls.push(['eq', !!on]); EQ.st.ir = !!on; };
    const on = JSON.parse(JSON.stringify(before)); on.cd.ir = !before.cd.ir; on.eq.ir = !before.eq.ir;
    Prof.devApply(on);
    T.check('Profil schaltet IR um', JSON.stringify(calls) === JSON.stringify([['eq', on.eq.ir], ['cd', on.cd.ir]]) && CD.cfg.ir === on.cd.ir && EQ.st.ir === on.eq.ir, JSON.stringify(calls));
    calls.length = 0; const old = JSON.parse(JSON.stringify(before)); delete old.cd.ir; delete old.eq.ir;
    Prof.devApply(old);
    T.check('Älteres Profil ohne IR: IR bleibt, wie es ist', !calls.length && CD.cfg.ir === on.cd.ir && EQ.st.ir === on.eq.ir, JSON.stringify(calls));
    CD.cfg.ir = before.cd.ir; EQ.st.ir = before.eq.ir; clearTimeout(EQ.irT); await T.w(400);
  } finally { clearTimeout(EQ.irT); CD.irSet = irKeep.cd; EQ.irSet = irKeep.eq; CD.cfg.ir = before.cd.ir; EQ.st.ir = before.eq.ir; Prof.devApply(before); HA.send = irKeep.send; }
}
