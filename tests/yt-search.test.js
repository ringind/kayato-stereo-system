// FR-29: YT SEARCH on the players opens a YouTube search for artist and running title in the browser.
// window.open is replaced for the test and given back in finally (reassigned, never deleted); the turntable is left as it was.
async T => {
  const open0 = window.open, opened = [];
  const keep = { rec: TT.rec, theta: TT.theta, lift: TT.lift, liftT: TT.liftT, t: TT.t, auto: TT.auto };
  try {
    window.open = (u, n) => { opened.push(u); return null; };
    T.check('Titel – Interpret wird zu „Titel Interpret“', ytQuery('Highway to Hell – AC/DC') === 'Highway to Hell AC/DC', ytQuery('Highway to Hell – AC/DC'));
    T.check('Radio „Interpret - Titel“ ohne Bindestrich', ytQuery('Queen - Bohemian Rhapsody') === 'Queen Bohemian Rhapsody');
    T.check('Remaster-Hinweise fallen weg', ytQuery('Hotel Illness - 2023 Remaster – The Black Crowes') === 'Hotel Illness The Black Crowes' && ytQuery('Let It Be (Remastered 2009) – The Beatles') === 'Let It Be The Beatles', ytQuery('Hotel Illness - 2023 Remaster – The Black Crowes'));
    T.check('Sternchen aus Radiotexten fallen weg', ytQuery('*** Verkehr') === 'Verkehr');
    T.check('„Various Artists“ fällt weg', ytQuery('Song – Various Artists') === 'Song');
    const u = ytSearch('Thunderstruck – AC/DC');
    T.check('Suche öffnet YouTube mit der Anfrage', u === 'https://www.youtube.com/results?search_query=Thunderstruck%20AC%2FDC' && opened.at(-1) === u, opened.at(-1));
    const n0 = opened.length; ytSearch('');
    T.check('Ohne Titel: nichts geöffnet, Hinweis', opened.length === n0 && $('#notice').textContent.includes(_t('YT SEARCH: no track is playing')));
    // the turntable: the track under the needle, with the record's artist
    const lp = TT.spLP({ name: 'Back in Black', artist: 'AC/DC', tracks: [['Hells Bells', 312], ['Shoot to Thrill', 317], ['What Do You Do for Money Honey', 215]].map(([title, dur], i) => ({ title, dur, uri: 'x' + i })) });
    TT.rec = lp; TT.auto = null; TT.lift = TT.liftT = 0; const s = lp.sides.A.segs[1]; TT.t = s.start + 20; TT.theta = TT.thetaOf(TT.rOf(TT.t));
    T.check('PL-333: Titel unter der Nadel und Interpret', TT.ytText() === s.title + ' – AC/DC', TT.ytText());
    TT.lift = 1; T.check('PL-333: Arm oben → das Album', TT.ytText() === 'Back in Black – AC/DC', TT.ytText()); TT.lift = 0;
    // every player has the key, and it searches what that player reports
    for (const [id, d] of [['ttYt', TT], ['cdYt', CD], ['tuYt', Tuner], ['dkYt', Deck], ['ltYs', LT], ['npYt', NP]]) {
      const el = $('#' + id), f = d.ytText, n = opened.length;
      d.ytText = () => 'Probe – Test'; el.click(); d.ytText = f; // own property in place of the method, then the method back
      T.check(`${id}: Taste sucht den Titel des Geräts`, !!el && opened.length === n + 1 && /search_query=Probe%20Test$/.test(opened.at(-1)), opened.at(-1));
    }
  } finally {
    window.open = open0;
    Object.assign(TT, keep); TT.drawRecord();
  }
}
