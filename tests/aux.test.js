// FR-23: AUX at the A-676 plays a sound card input (the hi-fi stack). A stand-in takes the place of the way to the
// main process (Aux.io): no input is opened. Checks the seventh selector position and when the input opens and closes.
async T => {
  const keep = { io: Aux.io, st: JSON.stringify(Aux.st), amp: JSON.stringify(Amp.st), errT: Aux.errT, running: Aux.running, key: Aux.key };
  const calls = [];
  try {
    T.check('INPUT SELECTOR hat sieben Stellungen, die letzte AUX', Amp.INPUTS.length === 7 && Amp.INPUTS[6] === 'aux' && [...$('#amp').querySelectorAll('.ring')].some(e => e.textContent === 'AUX'));
    T.check('Kompaktansicht hat die Taste AUX', [...$('#ampCIn').children].some(b => b.textContent === 'AUX'));
    if (!A.ctx) A.init();
    Aux.io = { lineIn: async (on, uid, a, b) => { calls.push(on ? ['on', uid, a, b] : ['off']); }, lineList: async () => ({ devices: [{ uid: 'X', name: 'Testkarte', ch: 6 }] }) };
    Aux.running = false; Aux.errT = -1e9; Amp.st.input = 1; // the app may stand on AUX: start from CD
    Aux.choose({ uid: 'X', name: 'Testkarte' }, 3, 4);
    Amp.st.power = true; Amp.st.input = 1; Aux.tick(); await T.w(300);
    T.check('Auf CD bleibt der Eingang zu', !calls.length);
    Amp.st.input = 6; Aux.tick(); await T.w(300);
    T.check('Auf AUX öffnet er mit den gewählten Kanälen', JSON.stringify(calls[0]) === '["on","X",3,4]', JSON.stringify(calls));
    Aux.setCh(1, 1); await T.w(300);
    T.check('Anderer Kanal: neu geöffnet (mono)', JSON.stringify(calls.slice(1)) === '[["off"],["on","X",1,1]]', JSON.stringify(calls));
    calls.length = 0; Amp.st.input = 1; Aux.tick();
    T.check('Wieder weg von AUX: Eingang geschlossen', JSON.stringify(calls) === '[["off"]]', JSON.stringify(calls));
    calls.length = 0; Amp.st.input = 6; Aux.choose(null); Aux.tick();
    T.check('Ohne gewähltes Gerät: nichts geöffnet', !calls.length && !Aux.running);
    // display only: AUX feeds the GR-777's spectrum and nothing reaches the speakers (a microphone would feed back)
    const eqPow = EQ.st.power; EQ.st.power = true;
    Aux.choose({ uid: 'X', name: 'Testkarte' }, 1, 1); Amp.st.input = 6; Aux.setVis(true); Aux.tick(); EQ.feed(); await T.w(200);
    const ctxOn = A.ctx.state === 'running';
    T.check('Nur Anzeige: kein Ton zum Verstärker', Aux.playG.gain.value < .01, Aux.playG.gain.value);
    T.check('Nur Anzeige: Spektrum zeigt AUX', !ctxOn || (EQ.src() === EQ.vis && EQ.auxG.gain.value > .99 && EQ.sysG.gain.value < .01), [ctxOn, EQ.auxG.gain.value]);
    Aux.setVis(false); EQ.feed(); await T.w(200);
    T.check('Spielen: Ton wieder zum Verstärker, Anzeige vom eigenen Signal', Aux.playG.gain.value > .99 && EQ.auxG.gain.value < .01 && EQ.src() === EQ.main, Aux.playG.gain.value);
    EQ.st.power = eqPow; Aux.choose(null);
    T.check('Kanalnamen', Aux.chLabel(3, 4) === _t('Channels {a}/{b}', { a: 3, b: 4 }) && Aux.chLabel(2, 2) === _t('Channel {a} (mono)', { a: 2 }));
  } finally {
    Aux.running = keep.running; // the stand-in never touched the real input: it is still as it was
    Object.assign(Aux, { io: keep.io, errT: keep.errT, key: keep.key }); Object.assign(Aux.st, JSON.parse(keep.st)); Aux.save(); Aux.mode();
    Object.assign(Amp.st, JSON.parse(keep.amp)); Amp.apply(); Amp.save(); Amp.ui();
    Aux.running = false; Aux.tick();
  }
}
