// Every unit reaches its socket on the A-676: A.init wires them one after the other, and a fault in one (e.g. a helper with a clashing
// method name) must not leave another unit unplugged. A faint tone (about −80 dB, inaudible) goes into each
// unit's output and must arrive at its socket.
async T => {
  if (!A.ctx) A.init();
  const ctx = A.ctx;
  const pairs = [['PDL-50 → LINE', LT.out, Amp.sock.line], ['PD-7700 → CD', CD.out, Amp.sock.cd], ['CT-737 → TAPE 1', Deck.out, Amp.sock.tape1], ['F-550RDS → TUNER', Tuner.out, Amp.sock.tuner]];
  const buf = new Float32Array(2048);
  for (const [name, from, to] of pairs) {
    const o = ctx.createOscillator(), g = ctx.createGain(), an = ctx.createAnalyser(); an.fftSize = 2048;
    g.gain.value = 1e-4; o.frequency.value = 997; o.connect(g); g.connect(from); to.connect(an); o.start();
    await T.w(150); an.getFloatTimeDomainData(buf);
    let m = 0; for (const x of buf) m = Math.max(m, Math.abs(x));
    o.stop(); g.disconnect(); try { to.disconnect(an); } catch (e) {}
    T.check(name + ' angeschlossen', m > 1e-6, m);
  }
  T.check('AUX hat kein wire (A.init würde es mit dem AudioContext aufrufen)', typeof Aux.wire === 'undefined' && typeof Aux.plug === 'function');
}
