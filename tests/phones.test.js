// FR-16: PHONES of the PD-7700 and CT-737 on a headphone output of their own (pre-listening); without one as before
async T => {
  if (!A.ctx) T.skip('Ton noch nicht bereit');
  const keep = { dev: Phones.dev, cd: CD.cfg.phones, dk: Deck.cfg.phones };
  try {
    Phones.choose(null); await T.w(50);
    T.check('Ohne Kopfhörer-Ausgabe: PHONES in die normale Ausgabe', CD.ph._to === A.out && Deck.ph._to === A.out);
    T.check('Ohne Kopfhörer-Ausgabe: keine zweite Ausgabe', !Phones.sink.el);
    // a device that is not there: routed to the headphone bus, and the error is shown under ⚙
    CD.cfg.phones = false; Deck.cfg.phones = false; CD.applyPhones(); Deck.levels();
    Phones.choose({ uid: 'test-uid', name: 'Kein solches Gerät' }); await T.w(100);
    T.check('Mit Kopfhörer-Ausgabe: PHONES auf den Kopfhörer-Bus', CD.ph._to === Phones.bus && Deck.ph._to === Phones.bus);
    T.check('PHONES nicht eingesteckt: Ausgabe läuft nicht', !Phones.sink.el && !Phones.err);
    CD.cfg.phones = true; CD.applyPhones(); for (let i = 0; i < 40 && !Phones.err; i++) await T.w(50); // the device list may take a moment
    T.check('Eingesteckt, Gerät fehlt: Meldung', CD.power ? Phones.err.includes('Kein solches Gerät – ' + _t('Device not found')) : true, Phones.err);
    T.check('Gespeichert', JSON.parse(localStorage.getItem('kayato.phonesOut')).uid === 'test-uid');
    // a real output of the Mac (only the stack's own silence or a stopped unit plays there for a moment)
    const r = MacOut.avail ? await MacOut.list() : { devices: [] }, d = (r.devices || []).find(x => x.uid !== r.current) || (r.devices || [])[0];
    if (d && CD.power) {
      Phones.choose(d); await T.w(600);
      T.check('Eingesteckt, echtes Gerät: zweite Ausgabe läuft', !!Phones.sink.el && Phones.sink.dev && Phones.sink.dev.uid === d.uid && !Phones.err, Phones.err || d.name);
      CD.cfg.phones = false; CD.applyPhones(); await T.w(100);
      T.check('Herausgezogen: zweite Ausgabe endet', !Phones.sink.el);
    }
  } finally {
    CD.cfg.phones = keep.cd; Deck.cfg.phones = keep.dk; CD.save(); Deck.save();
    Phones.choose(keep.dev); CD.applyPhones(); Deck.levels();
  }
}
