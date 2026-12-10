// CD-DECK SYNCHRO without a key: deck in record pause + REC SELECTOR on the CD → PLAY on the CD starts the recording too.
// Runs silently and records nothing: the deck's start is only noted, the speakers are muted, the CD stops at once.
async T => {
  if (!CD.power || !CD.toc || CD.open) T.skip('keine CD bereit');
  if (CD.mode !== 'stop' || Deck.mode !== 'stop') T.skip('CD oder Deck läuft gerade');
  const keep = { go: Deck.syncGo, rec: Amp.records, mode: Deck.mode, spk: Amp.spkG.gain.value, pgm: [...CD.pgm] };
  let started = 0; Amp.spkG.gain.value = 0;
  Deck.syncGo = () => { started++; };
  try {
    CD.pgm = []; Deck.mode = 'recpause'; Amp.records = k => k === 'cd';
    CD.play(); for (let i = 0; i < 40 && CD.mode !== 'play'; i++) await T.w(150);
    T.check('PLAY startet die Aufnahme mit', started === 1 && CD.sync, [started, CD.sync]);
    CD.stop(); started = 0; Deck.mode = 'recpause'; Amp.records = () => false;
    CD.play(); for (let i = 0; i < 40 && CD.mode !== 'play'; i++) await T.w(150);
    T.check('ohne CD am REC SELECTOR: keine Aufnahme', started === 0 && !CD.sync, [started, CD.sync]);
  } finally {
    Deck.syncGo = keep.go; Amp.records = keep.rec; CD.sync = false; CD.stop(); Deck.mode = keep.mode; Deck.levels(); Deck.ui();
    CD.pgm = keep.pgm; await T.w(300); Amp.spkG.gain.value = keep.spk;
  }
}
