// CT-737: a cassette can be labelled in the well menu; the label is written on the drawn cassette, kept, and names the recording.
// Uses a blank test cassette and catches the recording request, so no file is written; the loaded cassette is put back.
async T => {
  if (!Deck.power) T.skip('Kassettendeck ist ausgeschaltet');
  const keep = { cass: Deck.cass, media: JSON.stringify(Media.load('deck')), door: Deck.door, fetch: window.fetch };
  try {
    Deck.cass = Deck.blank('Normal'); Deck.media = { kind: 'blank', type: 'Normal' }; Deck.anim();
    T.check('Leerkassette ist unbeschriftet', Cass.title(Deck.cass) === '');
    if (!Deck.door) Deck.toggleDoor(); await T.w(500);
    Deck.wellMenu(); await T.w(200);
    const item = [...document.querySelectorAll('.pop button')].find(b => b.textContent.includes(_t('Label the cassette…')));
    T.check('Menü bietet „Kassette beschriften…“', !!item);
    item.click(); await T.w(200);
    document.querySelector('.pop input').value = 'Probe Mix 1991'; document.querySelector('.pop form').requestSubmit(); await T.w(300);
    T.check('Beschriftung übernommen', Deck.cass.label === 'Probe Mix 1991', Deck.cass.label);
    T.check('auf der Kassette gezeichnet', Cass.key === 'Normal|Probe Mix 1991|A', Cass.key);
    T.check('gespeichert', Media.load('deck').label === 'Probe Mix 1991');
    let url = null;
    window.fetch = (u, o) => /rec\/start/.test(u) ? (url = decodeURIComponent(u), Promise.resolve(new Response('{"error":"test"}'))) : keep.fetch(u, o);
    Deck.startRec(); await T.w(300);
    T.check('Aufnahme heißt wie die Kassette', url && url.endsWith('name=Probe Mix 1991 - ' + _t('Side') + ' A'), url);
  } finally {
    window.fetch = keep.fetch; if (Deck.tap) Deck.tap.port.postMessage('stop'); Deck.take = null; Deck.mode = 'stop'; Deck.levels(); Deck.recErr = null;
    Deck.cass = keep.cass; const m = JSON.parse(keep.media); Deck.media = m; Media.save('deck', m);
    if (Deck.door !== keep.door) Deck.toggleDoor(); Cass.last = null; Deck.anim(); Deck.ui();
  }
}
