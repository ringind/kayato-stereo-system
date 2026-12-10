// FR-24: the Z-5500 unit sends the codes of its remote (device z5500). A stand-in takes the place of the way to the
// main process (HA.io): nothing reaches the real speakers. Checks the extra press that wakes a level on the control pod.
async T => {
  const keep = { io: HA.io, cfg: HA.cfg, st: JSON.stringify(ZS.st), shown: ZS.shown };
  const calls = [];
  const idle = async () => { await T.w(450); for (let i = 0; i < 40 && HA.busy; i++) await T.w(50); };
  try {
    HA.io = { ir: async (d, c, n, g) => { calls.push(d + '/' + c + '×' + n); return true; }, get: async () => ({ hasToken: true }) };
    HA.cfg = { hasToken: true }; HA.err = ''; ZS.shown = null; Object.assign(ZS.st, { sub: 0, cen: 0, sur: 0, vol: 0, show: 4 });
    const ids = ['#zsPower', '#zsDirect', '#zsOptical', '#zsCoax', '#zsEffect', '#zsSettings', '#zsTest', '#zsMute', '#zsSubUp', '#zsSubDn', '#zsCenUp', '#zsCenDn', '#zsSurUp', '#zsSurDn', '#zsVolUp', '#zsVolDn', '#zsVolK'];
    T.check('Alle 16 Tasten und der Lautstärkeknopf sind da', ids.every(id => $(id)), ids.filter(id => !$(id)).join());
    $('#zsSubUp').click(); await idle();
    T.check('Erster Druck auf einen Pegel: ein Druck mehr zum Aufwecken', calls.join() === 'z5500/sub_up×2', calls.join());
    calls.length = 0; $('#zsSubUp').click(); await idle();
    T.check('Solange der Pegel angezeigt wird: genau ein Druck', calls.join() === 'z5500/sub_up×1', calls.join());
    calls.length = 0; $('#zsSubDn').click(); $('#zsSubDn').click(); await idle();
    T.check('Schnelle Drücke werden zusammengefasst', calls.join() === 'z5500/sub_down×2' && ZS.st.sub === 0, calls.join() + ' sub ' + ZS.st.sub);
    calls.length = 0; $('#zsCenUp').click(); await idle();
    T.check('Anderer Pegel: wieder aufwecken', calls.join() === 'z5500/center_up×2', calls.join());
    calls.length = 0; $('#zsEffect').click(); await idle(); $('#zsVolUp').click(); await idle();
    T.check('Nach einer anderen Taste: Lautstärke wieder aufwecken', calls.join() === 'z5500/effect×1,z5500/vol_up×2', calls.join());
    calls.length = 0; $('#zsOptical').click(); $('#zsMute').click(); await idle();
    T.check('Eingang und MUTE senden ihren Code, Anzeige folgt', calls.join() === 'z5500/optical×1,z5500/mute×1' && ZS.st.input === 'optical' && $('#zsViOptical').classList.contains('on'), calls.join());
    calls.length = 0; HA.cfg = { hasToken: false }; $('#zsTest').click(); await idle();
    T.check('Ohne Home Assistant: nichts gesendet, Hinweis', !calls.length && /HA FEHLT/.test($('#zsMain').textContent));
  } finally {
    Object.assign(HA, { io: keep.io, cfg: keep.cfg }); Object.assign(ZS.st, JSON.parse(keep.st)); ZS.save(); ZS.shown = keep.shown; ZS.ui();
  }
}
