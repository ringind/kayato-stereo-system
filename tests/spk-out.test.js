// A-676 SPEAKERS → Mac sound output (overlay only): the helper lists the outputs, a position with a chosen output
// switches to it while the amp is on, OFF leaves it, and the ⚙ menu shows the three rows. To leave the Mac's real
// output alone, every position is pointed at the output that is active now; the stored choices are restored afterwards.
async T => {
  if (!MacOut.avail) { T.skip('nur im Overlay'); return; }
  const keep = { ...MacOut.map }, last0 = MacOut.last, set0 = MacOut.set;
  try {
    const r = await MacOut.list();
    T.check('Ausgabegeräte gelistet', Array.isArray(r.devices) && r.devices.length > 0, r);
    const cur = r.devices.find(d => d.uid === r.current);
    T.check('aktive Ausgabe erkannt', !!cur, r.current);
    if (!cur) return;
    MacOut.map = { 1: { uid: cur.uid, name: cur.name }, 2: { uid: cur.uid, name: cur.name }, 3: null };
    const calls = []; MacOut.set = function (pos) { calls.push(pos); return set0.call(this, pos); };
    MacOut.last = 0; MacOut.follow(1); MacOut.follow(1); MacOut.follow(2); MacOut.follow(0); MacOut.follow(3);
    T.check('A und B schalten je einmal, OFF und A+B ohne Wahl nicht', calls.join() === '1,2', calls);
    // A+B at once (second output stubbed: nothing plays): A+B starts it on B's device, A and OFF end it
    const st0 = Dual.start, sp0 = Dual.stop, ev = [];
    Dual.start = async d => { ev.push('start ' + d.name); return ''; }; Dual.stop = () => ev.push('stop');
    try {
      MacOut.map = { 1: { uid: cur.uid, name: cur.name }, 2: { uid: 'TEST-B', name: 'Testgerät' }, 3: { kind: 'both' } };
      MacOut.last = 0; await MacOut.follow(3); await MacOut.follow(1); await MacOut.follow(3); await MacOut.follow(0);
      T.check('A+B gleichzeitig: startet B zusätzlich, A und OFF beenden es', ev.join() === 'start Testgerät,stop,start Testgerät,stop', ev);
      MacOut.map = { 1: null, 2: null, 3: { kind: 'both' } }; MacOut.last = 0; await MacOut.follow(3);
      T.check('A+B gleichzeitig ohne Wahl für A/B meldet es', MacOut.err === _t('A+B together: first choose an output for A and one for B'), MacOut.err);
      MacOut.follow(0);
    } finally { Dual.start = st0; Dual.stop = sp0; }
    // the real second output: the active device by name, played for a moment, then stopped
    const e2 = await Dual.start(cur);
    T.check('zweite Ausgabe findet das Gerät per Name und spielt', e2 === '' && Dual.el && !Dual.el.paused, e2);
    Dual.stop();
    T.check('zweite Ausgabe beendet', !Dual.el && !Dual.dev, Dual.el);
    MacOut.map = { 1: { uid: cur.uid, name: cur.name }, 2: null, 3: null };
    await set0.call(MacOut, 1);
    T.check('Umschalten auf die aktive Ausgabe ohne Fehler', MacOut.err === '', MacOut.err);
    const after = await MacOut.list();
    T.check('Mac-Ausgabe unverändert', after.current === cur.uid, after.current);
    $('#setBtn').click();
    const rows = [...document.querySelectorAll('.pop.settings button.opt:not(.chk)')].map(b => b.innerText.replace(/\s+/g, ' '))
      .filter((r, i, all) => i >= all.findIndex(x => x.startsWith('SPEAKERS'))); // the logo rows come first
    const mt = document.querySelector('.pop.settings button.chk');
    T.check('Einstellungen zeigen „Mac-Ton über den Verstärker“', !!mt && mt.textContent.includes(_t('Mac sound through the amplifier')) && mt.getAttribute('aria-checked') === String(Mac.st.on), mt && mt.textContent);
    T.check('Einstellungen zeigen SPEAKERS A, B, A+B', rows.filter(r => r.startsWith('SPEAKERS')).length === 3 && /A\b/.test(rows[0]) && rows[2].includes('A+B'), rows);
    T.check('Einstellungen zeigen den PHONES-Kopfhörer', /^SPEAKERS A/i.test(rows[0]) && rows[3].toUpperCase().startsWith(_t('Headphones').toUpperCase()), rows);
  } finally {
    closePop(); MacOut.set = set0; MacOut.map = keep; store.set('spkOut', keep); MacOut.last = last0; Dual.stop();
  }
}
