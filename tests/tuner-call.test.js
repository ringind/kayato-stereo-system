// Tuner: STATION CALL steps A → B → C → A on the same key (empty classes too), and a station from the TuneIn
// search goes to a free frequency, so no stored station is lost. The tuner's state is restored afterwards.
async T => {
  const s = Tuner.st, keep = JSON.parse(JSON.stringify(s)), stations = Tuner.STATIONS.map(o => ({ ...o })), tiKeep = store.get('tunerTI', { list: [] });
  const memo0 = Tuner.memo, retune0 = Tuner.retune; Tuner.retune = () => {}; // no stream is started
  try {
    s.power = true; s.cls = 0; s.preset = 0; s.band = 'FM';
    s.presets = [Array(12).fill(null), Array(12).fill(null), Array(12).fill(null)];
    s.presets[0][0] = ['FM', 90.0]; s.presets[2][0] = ['FM', 100.0];
    const seq = [];
    for (let k = 0; k < 4; k++) { Tuner.pressPreset(0); seq.push('ABC'[s.cls] + ':' + s.preset); }
    T.check('STATION CALL: A1 → B1 (leer) → C1 → A1', seq.join(' ') === 'A:1 B:1 C:1 A:1', seq);
    T.check('A1 gerufen: Frequenz 90,00', Math.abs(Tuner.freq() - 90) < .01, Tuner.freq());
    Tuner.pressPreset(0); Tuner.memo = true; Tuner.pressPreset(0);
    T.check('MEMORY in der leeren Bank B speichert dort', s.cls === 1 && s.presets[1][0] && Math.abs(s.presets[1][0][1] - 90) < .01, s.presets[1]);
    Tuner.tune(90, 'FM', true); Tuner.putStation({ name: 'Test Radio', id: 's999999991', sub: '' });
    T.check('belegte Frequenz: Sender auf die nächste freie (90,05)', Math.abs(Tuner.freq() - 90.05) < .01, Tuner.freq());
    T.check('danach ist MEMORY gedrückt', Tuner.memo === true);
    T.check('der gespeicherte Sender auf 90,00 bleibt', !Tuner.STATIONS.some(o => Math.abs(o.f - 90) < .01 && o.tiId === 's999999991'));
  } finally {
    Tuner.retune = retune0; Tuner.memo = memo0; Tuner.msg = null;
    Tuner.STATIONS.length = 0; stations.forEach(o => Tuner.STATIONS.push(o)); store.set('tunerTI', tiKeep);
    Object.assign(s, keep); Tuner.save(); Tuner.labelKey = null; Tuner.ui();
  }
}
