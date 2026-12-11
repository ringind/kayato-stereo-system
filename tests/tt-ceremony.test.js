// FR-27: the PL-333 after the photos, and putting a record on as a little ceremony: the dust cover goes up, the sleeve
// slides in beside the deck, the record floats down onto the spindle. Nothing is stored (keep is not called) and
// the turntable is left as it was.
async T => {
  const keep = { rec: TT.rec, lid: TT.lidOpen, cfgLid: TT.cfg.lid, size: TT.cfg.size, speed: TT.cfg.speed, power: TT.power, motor: TT.motor, theta: TT.theta, print: TT.cfg.print };
  const lp = TT.spLP({ name: 'Testplatte', cover: 'https://i.scdn.co/image/abc123', tracks: [{ title: 'a', dur: 200, uri: 'x' }, { title: 'b', dur: 210, uri: 'y' }, { title: 'c', dur: 190, uri: 'z' }] }); // three songs: an LP (up to two are a single)
  try {
    TT.cfg.print = true; // the label shows SIDE A/B (TITLE on)
    // geometry: a point in the drawing and back through local(); the lead-in still lands at the edge of the record
    $('#tt').scrollIntoView(); await T.w(100);
    const r = $('#ttPlate').getBoundingClientRect(), K = TT.K, O = TT.O;
    const at = (x, y) => TT.local({ clientX: r.left + (x * K + O.x) / TT.W * r.width, clientY: r.top + (y * K + O.y) / TT.H * r.height });
    const p = at(TT.C.x + 100, TT.C.y - 50);
    T.check('Klickpunkt passt zur vergrößerten Zeichnung', Math.abs(p.x - TT.C.x - 100) < .5 && Math.abs(p.y - TT.C.y + 50) < .5, JSON.stringify(p));
    T.check('Tonarm in Ruhe neben dem Teller', TT.radius(TT.REST) > 240, TT.radius(TT.REST).toFixed(1));
    T.check('Aufsetzen am Rand der LP', Math.abs(TT.radius(TT.thetaOf(TT.R0 + 3)) - TT.R0 - 3) < 1);
    T.check('Aufsetzen am Rand einer Single', Math.abs(TT.radius(TT.thetaOf(154)) - 154) < 1);
    T.check('Nur Bilder von Spotify als Hülle', TT.coverUrl('https://i.scdn.co/image/ab67') && !TT.coverUrl('https://example.com/x.jpg') && !TT.coverUrl('javascript:alert(1)'));

    // the empty platter opens the menu (a click on the mat, no record on it)
    T.check('Tonarm wird gezeichnet', TT.lift === 0 || TT.lift > 0 ? !/NaN/.test($('#ttArm').getAttribute('transform') || 'NaN') : false, $('#ttArm').getAttribute('transform'));
    T.check('Tonarm steht beim Start in Ruhe', Math.abs(keep.theta - TT.REST) < 1 || TT.motor, keep.theta);
    // left of the spindle: the arm may lie over the right half
    TT.rec = null; TT.motor = false; TT.theta = TT.REST; TT.lidOpen = true; TT.drawRecord(); TT.ui(); await T.w(1500); // stopped: a running record only lists its tracks // the cover up and the view from above (the closed cover takes the clicks)
    const r2 = $('#ttPlate').getBoundingClientRect();
    const pt = (x, y) => ({ x: r2.left + (x * K + O.x) / TT.W * r2.width, y: r2.top + (y * K + O.y) / TT.H * r2.height });
    for (const [x, y] of [[TT.C.x - 150, TT.C.y]]) { const q = pt(x, y); document.elementFromPoint(q.x, q.y).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: q.x, clientY: q.y })); }
    T.check('Klick auf den leeren Teller öffnet das Menü', !!curPop && curPop.textContent.includes(_t('Platter')), curPop ? curPop.textContent.slice(0, 40) : 'kein Menü');
    closePop();

    // putting on: with the cover shut, it opens first; meanwhile PLAY does nothing
    TT.rec = null; TT.lidOpen = false; TT.drawRecord(); TT.ui();
    TT.power = true; TT.motor = false; TT.theta = TT.REST;
    TT.putOn(lp, () => {});
    T.check('Haube geht zuerst auf', TT.lidOpen && !!TT.fx);
    TT.start();
    T.check('PLAY wartet, bis die Platte liegt', !TT.motor);
    await T.w(800);
    T.check('Hülle liegt neben dem Gerät, mit Cover und Abnutzung', [...document.querySelectorAll('#ttSleeve image')].some(i => i.getAttribute('href') === lp.cover) && [...document.querySelectorAll('#ttSleeve image')].some(i => /sleeve-lp(-[1-4])?\.webp$/.test(i.getAttribute('href'))));
    for (let i = 0; i < 60 && TT.fx; i++) await T.w(100);
    T.check('Platte liegt auf dem Teller', !TT.fx && TT.rec === lp && $('#ttRec').innerHTML.includes('SIDE A') && !$('#ttFly').innerHTML);

    // turning over: the side changes halfway
    TT.ceremony('flip', () => { lp.side = 'B'; });
    for (let i = 0; i < 60 && TT.fx; i++) await T.w(100);
    T.check('Platte gewendet: Seite B', lp.side === 'B' && $('#ttRec').innerHTML.includes('SIDE B'));

    // one song is a single: 17 cm, SIZE goes to 17, the 45 adapter leaves its well for the spindle
    const single = TT.spLP({ name: 'Ein Song', tracks: [{ title: 'a', dur: 230, uri: 'x' }] });
    T.check('Ein Song ist eine Single (45), ein Album eine LP (33)', single.size === 17 && single.rpm === 45 && lp.size === 30 && lp.rpm === 33.33);
    TT.putOn(single, () => {});
    for (let i = 0; i < 80 && TT.fx; i++) await T.w(100);
    T.check('Single liegt: SIZE 17, Puck auf der Achse', TT.rec === single && TT.cfg.size === 17 && TT.cfg.speed === 45 && $('#ttPuck').style.display === 'none' && $('#ttSize').classList.contains('r') === false);
    T.check('Rillen der Single bleiben außerhalb des Etiketts', TT.rOf(single.sides.A.dur) > TT.g.LBL + 8 && TT.rOf(0) < TT.g.OUT, TT.rOf(single.sides.A.dur).toFixed(1));

    // SPEED 33 -> 45 while playing: the same sound continues, faster (no restart)
    if (A.ctx) {
      const tl = new Timeline(A.ctx.createGain()); tl.play(10, 1); await T.w(200);
      const before = tl.position; tl.setRate(1.35);
      T.check('45 U/min: Wiedergabe läuft schneller weiter, ohne Neustart', tl.playing && tl.rate === 1.35 && Math.abs(tl.position - before) < .05);
      tl.stop();
    }
    // taking off: record and sleeve go
    TT.ceremony('off', null, () => { TT.rec = null; });
    for (let i = 0; i < 60 && TT.fx; i++) await T.w(100);
    // Spotify through the Mac tap: the wrong speed shifts its pitch four semitones (the tempo stays)
    if (TT.shift) { TT.pitch(2 ** (4 / 12)); const ok = Math.abs(TT.shift.parameters.get('ratio').value - 1.26) < .001 && TT.macWet.gain.value >= 0; TT.pitch(1);
      T.check('Spotify: Tonhöhenschieber stellt +4 Halbtöne ein', ok && Mac.to !== undefined); }
    // NOISE: the slider sets the level of the surface noise and is stored
    const nz = $('#ttNoise'), n0 = TT.cfg.noise;
    nz.value = .2; nz.dispatchEvent(new Event('input'));
    T.check('NOISE-Regler stellt das Rauschen ein und speichert es', TT.noise === .2 && JSON.parse(localStorage.getItem('kayato.tt')).noise === .2);
    if (n0 === undefined) delete TT.cfg.noise; else TT.cfg.noise = n0; TT.save(); TT.ui();
    T.check('Platte abgenommen, Hülle weg', !TT.rec && !$('#ttRec').innerHTML && !$('#ttSleeve').innerHTML, [!!TT.fx, !!TT.rec, $('#ttRec').innerHTML.length, $('#ttSleeve').innerHTML.length].join());
  } finally {
    TT.fx = null; Object.assign(TT, { rec: keep.rec, lidOpen: keep.lid, power: keep.power, motor: keep.motor, theta: keep.theta });
    TT.cfg.print = keep.print; TT.cfg.lid = keep.cfgLid; TT.cfg.size = keep.size; TT.cfg.speed = keep.speed; TT.save(); TT.drawRecord(); TT.ui();
  }
}
