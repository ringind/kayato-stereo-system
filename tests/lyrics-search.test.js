// FR-35: LYRICS on the players opens a web search for the lyrics of the running title in the browser.
// window.open is replaced for the test and given back in finally.
async T => {
  const open0 = window.open, opened = [];
  try {
    window.open = (u, n) => { opened.push(u); return null; };
    const u = lyricsSearch('Thunderstruck – AC/DC');
    T.check('search for “title artist lyrics”', u === 'https://www.google.com/search?q=Thunderstruck%20AC%2FDC%20lyrics' && opened.at(-1) === u, opened.at(-1));
    T.check('remaster notes dropped', /q=Let%20It%20Be%20The%20Beatles%20lyrics$/.test(lyricsSearch('Let It Be (Remastered 2009) – The Beatles')), opened.at(-1));
    const n0 = opened.length; lyricsSearch('');
    T.check('without a title: nothing opened, hint', opened.length === n0 && $('#notice').textContent.includes(_t('LYRICS: no track is playing')));
    for (const [id, d] of [['ttLy', TT], ['cdLy', CD], ['tuLy', Tuner], ['dkLy', Deck], ['ltLy', LT], ['npLy', NP]]) {
      const el = $('#' + id), f = d.ytText, n = opened.length;
      d.ytText = () => 'Probe – Test'; el.click(); d.ytText = f;
      T.check(`${id}: key searches the unit's title`, !!el && el.textContent === 'LYRICS' && opened.length === n + 1 && /q=Probe%20Test%20lyrics$/.test(opened.at(-1)), opened.at(-1));
    }
    // TABS on the PDL-50 (FR-36)
    T.check('TABS: search for “title artist guitar tabs”', tabsSearch('Wonderwall – Oasis') === 'https://www.google.com/search?q=Wonderwall%20Oasis%20guitar%20tabs');
    const f = LT.ytText, n = opened.length; LT.ytText = () => 'Probe – Test'; $('#ltTab').click(); LT.ytText = f;
    T.check('ltTab: key searches the PDL-50 title', $('#ltTab').textContent === 'TABS' && opened.length === n + 1 && /q=Probe%20Test%20guitar%20tabs$/.test(opened.at(-1)), opened.at(-1));
    const n1 = opened.length; tabsSearch('');
    T.check('TABS without a title: nothing opened, hint', opened.length === n1 && $('#notice').textContent.includes(_t('TABS: no track is playing')));
  } finally { window.open = open0; }
}
