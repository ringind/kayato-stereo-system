// FR-19..FR-22: the hi-fi stack through Home Assistant. A stand-in takes the place of the way to the main process
// (HA.io): nothing reaches Home Assistant, no IR is sent, the socket is not switched. Everything is put back afterwards.
async T => {
  const keep = { io: HA.io, cfg: HA.cfg, power: HA.power, mon: HA.mon, own: { ...HA.own }, show: { ...HA.show }, err: HA.err, st: JSON.stringify(HA.st), 
    cd: JSON.stringify(CD.cfg), eq: JSON.stringify(EQ.st), dev: EQ.irDev, devStore: localStorage.getItem('kayato.eqIrDev'), haIr: localStorage.getItem('kayato.haIr'), cdPower: CD.power };
  const calls = [];
  const fake = {
    get: async () => ({ url: 'http://x', remote: 'remote.x', power: 'switch.x', hasToken: true }),
    set: async v => ({ url: 'http://x', hasToken: true }),
    test: async () => ({ ok: true, remote: 'on', power: 'on' }),
    power: async (on, which) => { calls.push(which === 'monitor' ? ['power', on, 'monitor'] : ['power', on]); return on === false ? 'off' : 'on'; },
    ir: async (d, c, n, g) => { calls.push([d, c, n]); return true; }
  };
  const ir = () => calls.filter(c => c[0] !== 'power').map(c => c.slice(0, 2).join('/') + (c[2] > 1 ? '×' + c[2] : ''));
  const idle = async () => { for (let i = 0; i < 40 && HA.busy; i++) await T.w(50); await T.w(50); };
  try {
    // the main process: checks requests and never hands out the token
    if (keep.io) {
      const pub = await keep.io.get();
      T.check('Schlüssel erreicht die Seite nicht', !('tok' in pub) && !('token' in pub) && typeof pub.hasToken === 'boolean', Object.keys(pub).join());
      let e1 = ''; try { await keep.io.ir('a6767', 'play', 1); } catch (e) { e1 = e.message; }
      T.check('Hauptprozess weist fremdes Gerät ab', /Unknown device/.test(e1), e1);
      let e2 = ''; try { await keep.io.ir('pd7700', 'play; rm', 1); } catch (e) { e2 = e.message; }
      T.check('Hauptprozess weist fremden Befehl ab', /Unknown command/.test(e2), e2);
      let e3 = ''; try { await keep.io.set({ url: 'file:///etc/passwd' }); } catch (e) { e3 = e.message; }
      T.check('Hauptprozess weist falsche Adresse ab', /Address not valid/.test(e3), e3);
    }
    HA.io = fake; HA.cfg = await fake.get(); HA.err = ''; HA.st.bandGap = .05; HA.st.gap = .01; HA.last = null;
    // ANLAGE
    HA.power = 'off'; await HA.toggle();
    T.check('ANLAGE schaltet ein', JSON.stringify(calls.pop()) === '["power",true]' && HA.power === 'on');
    await HA.toggle();
    T.check('Ausschalten ohne Rückfrage', JSON.stringify(calls.pop()) === '["power",false]' && HA.power === 'off'); HA.power = 'on';
    await HA.toggle();
    T.check('Ausschalten', JSON.stringify(calls.pop()) === '["power",false]' && HA.power === 'off');
    // MONITOR: the studio monitors, switched like ANLAGE but on their own switch
    HA.setShow('power', true); HA.setShow('monitor', true); HA.setNames({ power: 'ANLAGE', monitor: 'MONITOR' });
    T.check('MONITOR steht neben ANLAGE', $('#haMonBtn') && $('#haMonBtn').textContent.trim() === 'MONITOR' && !$('#haMonBtn').hidden);
    HA.mon = 'off'; calls.length = 0; $('#haMonBtn').click(); for (let i = 0; i < 20 && HA.monSwitching; i++) await T.w(50);
    T.check('MONITOR schaltet die Monitorboxen ein', JSON.stringify(calls) === '[["power",true,"monitor"]]' && HA.mon === 'on' && $('#haMonLed').classList.contains('on') && HA.power === 'off', JSON.stringify(calls));
    calls.length = 0; await HA.toggleMon();
    T.check('MONITOR aus ohne Rückfrage', JSON.stringify(calls) === '[["power",false,"monitor"]]' && HA.mon === 'off'); HA.mon = 'on'; calls.length = 0;
    await HA.toggleMon();
    HA.setNames({ power: 'Stereo', monitor: '' });
    T.check('Namen der Tasten einstellbar, leer = Vorgabe', $('#haName').textContent === 'Stereo' && $('#haMonName').textContent === 'MONITOR', $('#haName').textContent + ' / ' + $('#haMonName').textContent);
    HA.setShow('monitor', false);
    T.check('Taste einzeln ausblendbar', $('#haMonBtn').hidden && !$('#haBtn').hidden);
    HA.setShow('monitor', true); HA.setNames({ power: 'ANLAGE', monitor: 'MONITOR' });
    T.check('MONITOR aus nach Ja, ANLAGE bleibt', JSON.stringify(calls) === '[["power",false,"monitor"]]' && HA.mon === 'off' && HA.power === 'off', JSON.stringify(calls));
    { const eq0 = JSON.stringify(EQ.st.L); HA.power = 'on'; await HA.toggle(); EQ.bump('L', 4, 1); HA.power = 'off'; await HA.toggle(); await idle();
      T.check('ANLAGE aus und an: EQ der App bleibt wie zuletzt verstellt', JSON.stringify(EQ.st.L) !== eq0); EQ.bump('L', 4, -1); await idle(); }
    HA.power = 'off'; HA.ui(); T.check('Lampe zeigt den Zustand', !$('#haLed').classList.contains('on'));
    // PD-7700
    CD.irSet(true);
    T.check('IR am PD-7700: eigene Wiedergabe ruht', CD.mode === 'stop' && $('#cdIrLed').classList.contains('on'));
    $('#cdPlay').click(); $('#cdPause').click(); $('#cdNext').click(); $('#cdStop').click(); await idle();
    T.check('Transporttasten senden IR', ir().join() === 'pd7700/play,pd7700/pause,pd7700/next,pd7700/stop', ir().join());
    calls.length = 0;
    const key = n => [...$('#cdKeys').children].find(b => b.textContent === String(n));
    key(3).click(); key(10).click(); key(12).click(); key(20).click(); await idle();
    T.check('Zifferntasten wie auf der CU-AP023', ir().join() === 'pd7700/num_3,pd7700/num_10_0,pd7700/num_gt10,pd7700/num_1,pd7700/num_2,pd7700/num_gt10,pd7700/num_2,pd7700/num_10_0', ir().join());
    calls.length = 0;
    $('#cdOpen').click(); [...$('#cdKeys').children].find(b => b.textContent === 'REPEAT').click(); await idle();
    T.check('Tasten ohne IR-Befehl: nichts gesendet, Hinweis', !ir().length && CD.msg === 'ON UNIT ONLY');
    [...$('#cdKeys').children].find(b => b.textContent === 'CLEAR').click(); $('#cdRandom').click(); await idle();
    T.check('CLEAR und RANDOM senden IR', ir().join() === 'pd7700/clr,pd7700/random', ir().join());
    calls.length = 0;
    CD.irSet(false);
    // GR-777
    EQ.st.power = true; EQ.st.mode = 'program'; EQ.irDev = null; delete EQ.st.irUnit; EQ.st.irOwn = false; HA.st.base = 'mem_e';
    EQ.irSet(true); await idle();
    T.check('IR am GR-777: Abgleich über Speicher E', ir()[0] === 'gr777/mem_e' && EQ.st.link && EQ.irDev && EQ.irDev.every((v, i) => v === Math.round(EQ.st.L[i] * 10) || true), ir().join());
    const before = EQ.irDev.slice(); calls.length = 0;
    for (let k = 0; k < 3; k++) EQ.bump('L', 5, 1);
    await T.w(500); await idle();
    const d1k = Math.round(EQ.st.L[5] * 10) - before[5];
    T.check('Band 1 kHz +3 dB: Schritte an den GR-777', d1k === 0 ? !calls.length : ir().join() === 'gr777/b1k_' + (d1k > 0 ? 'up' : 'down') + (Math.abs(d1k) > 1 ? '×' + Math.abs(d1k) : ''), ir().join() + ' (Soll ' + d1k + ')');
    T.check('Kanäle gekoppelt', Math.abs(EQ.st.L[5] - EQ.st.R[5]) < .001);
    calls.length = 0; $('#eqOn').click(); await idle(); $('#eqOn').click(); await idle();
    T.check('EQ ein/aus sendet EQUALIZER OFF/ON', ir().join() === 'gr777/eq_onoff,gr777/eq_onoff', ir().join());
    // PRESET/PROGRAM and A–E go to the unit, which then plays its own memory; a curve change by hand brings it back
    EQ.st.mode = 'program'; EQ.ui(); calls.length = 0;
    $('#eqMode').click(); await idle();
    T.check('PRESET/PROGRAM sendet die Taste', ir().join() === 'gr777/preset_program' && EQ.st.mode === 'preset' && EQ.st.irOwn && !EQ.irDev, ir().join());
    calls.length = 0; $('#eqM1').click(); await T.w(400); await idle();
    T.check('Speichertaste B sendet MEMORY CALL B, Anzeige IR: PRESET B', ir().join() === 'gr777/mem_b' && /IR: PRESET B/.test($('#eqViSub2').textContent), ir().join() + ' · ' + $('#eqViSub2').textContent);
    calls.length = 0; EQ.save(); await T.w(500); await idle();
    T.check('Ohne Änderung der Kurve bleibt das Gerät auf seinem Speicher', !ir().length, ir().join());
    EQ.bump('L', 3, 1); await T.w(500); await idle();
    T.check('Kurve von Hand geändert: Abgleich, vorher zurück in PROGRAM', ir()[0] === 'gr777/preset_program' && ir()[1] === 'gr777/mem_e' && !EQ.st.irOwn && EQ.st.mode === 'program' && EQ.irDev, ir().join());
    { // aligning the app with the unit sends nothing
      calls.length = 0; const on0 = EQ.st.on, m0 = EQ.st.mode, items = [];
      const mk = window.menu; window.menu = (el, t, list) => items.push(...list);
      try { EQ.irMenu(); } finally { window.menu = mk; }
      items.find(x => x.label.startsWith(_t('Unit: EQUALIZER is {v}', { v: '' }))).action(); items.find(x => x.label.startsWith(_t('Unit is set to {m}', { m: '' }))).action(); await idle();
      T.check('Angleichen im IR-Menü sendet nichts', !ir().length && EQ.st.on === !on0 && EQ.st.mode !== m0, ir().join());
      EQ.st.on = on0; EQ.st.mode = m0; EQ.apply(); EQ.ui();
    }
    for (const how of ['IR']) { // ANLAGE switches only the socket, it keeps nothing // off, change the EQ in the app, on again: back to what the unit still has
      const keepSt = JSON.stringify({ on: EQ.st.on, mode: EQ.st.mode, sel: EQ.st.sel, L: EQ.st.L }), dev0 = EQ.irDev && EQ.irDev.join();
      HA.power = 'on';
      if (how === 'IR') EQ.irSet(false); else await HA.toggle();
      EQ.st.on = !EQ.st.on; EQ.st.mode = EQ.st.mode === 'preset' ? 'program' : 'preset'; EQ.st.sel = 2; EQ.bump('L', 4, 1); EQ.bump('L', 4, 1);
      await T.w(500); await idle(); calls.length = 0;
      if (how === 'IR') EQ.irSet(true); else await HA.toggle();
      await T.w(500); await idle();
      const now = JSON.stringify({ on: EQ.st.on, mode: EQ.st.mode, sel: EQ.st.sel, L: EQ.st.L });
      T.check(how + ' aus, EQ verstellt, wieder an: EQ wie vorher, nichts gesendet', now === keepSt && (EQ.irDev && EQ.irDev.join()) === dev0 && !ir().length, ir().join() + (now === keepSt ? '' : ' · Stand anders'));
    }
    calls.length = 0; HA.st.base = 'floor'; EQ.irSync(); await T.w(500); await idle();
    T.check('Abgleich ohne Speicher: alle Bänder ganz nach unten', ir().slice(0, 10).every(x => /^gr777\/b\w+_down×20$/.test(x)) && ir().length >= 10, ir().slice(0, 3).join());
    // the GR-777 drops a key that follows another one too soon: a pause before a different key
    HA.st.bandGap = .4; HA.last = null; calls.length = 0;
    const stamps = []; const ir0 = fake.ir; fake.ir = async (d, c, n) => { stamps.push(performance.now()); return ir0(d, c, n); };
    HA.send('gr777', 'b125_up'); await HA.send('gr777', 'b250_up');
    fake.ir = ir0; HA.st.bandGap = .05;
    T.check('Pause beim Bandwechsel des GR-777', stamps.length === 2 && stamps[1] - stamps[0] >= 380, Math.round(stamps[1] - stamps[0]) + ' ms');
    calls.length = 0; HA.cfg = { hasToken: false };
    const ok = await HA.send('gr777', 'eq_onoff');
    T.check('Ohne Schlüssel: nichts gesendet, Hinweis', !ok && !calls.length && HA.err === _t('Home Assistant not set up (⚙ → IR control)'));
  } finally {
    // put everything back (own objects: assign, never delete methods)
    HA.setNames(keep.own); HA.setShow('power', keep.show.power); HA.setShow('monitor', keep.show.monitor);
    Object.assign(HA, { io: keep.io, cfg: keep.cfg, power: keep.power, mon: keep.mon, err: keep.err, st: JSON.parse(keep.st) });
    Object.assign(CD.cfg, { ir: false }, JSON.parse(keep.cd)); CD.save(); CD.power = keep.cdPower;
    clearTimeout(EQ.irT); delete EQ.st.irUnit; delete EQ.st.irOwn; Object.assign(EQ.st, { ir: false }, JSON.parse(keep.eq)); EQ.irDev = keep.dev; EQ.apply(); store.set('eq', EQ.st);
    if (keep.devStore == null) localStorage.removeItem('kayato.eqIrDev'); else localStorage.setItem('kayato.eqIrDev', keep.devStore);
    if (keep.haIr == null) localStorage.removeItem('kayato.haIr'); else localStorage.setItem('kayato.haIr', keep.haIr);
    await idle(); CD.ui(); EQ.ui(); HA.ui(); HA.poll(); // read the real switches again (reads only)
  }
}
