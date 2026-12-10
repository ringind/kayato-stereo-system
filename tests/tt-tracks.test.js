// FR-28: the PL-333 lists the tracks of the side facing up and plays a chosen one from its start; the arm catches at
// the start of a track; one bright groove fewer than tracks; TITLE hides the print; a random sleeve wear per record.
// Works on a test record of its own and leaves the turntable as it was (nothing is stored: keep is not called).
async T => {
  const keep = { lift0: TT.lift, rec: TT.rec, theta: TT.theta, motor: TT.motor, power: TT.power, lift: TT.lift, liftT: TT.liftT, auto: TT.auto, cueT: TT.cueT, print: TT.cfg.print, t: TT.t };
  const lp = TT.spLP({ name: 'Testplatte', tracks: [200, 250, 180, 300, 220, 240].map((d, i) => ({ title: 'Song ' + (i + 1), dur: d, uri: 'x' + i })) });
  lp.wear = 2;
  try {
    TT.rec = lp; TT.drawRecord();
    const n = TT.side.segs.length, gaps = (TT.recSvg('t').match(/rgba\(200,200,210/g) || []).length;
    T.check('Eine helle Rille weniger als Titel', gaps === n - 1, `${n} Titel, ${gaps} Rillen`);
    T.check('Hülle mit gewählter Abnutzung', [...document.querySelectorAll('#ttSleeve image')].some(i => /sleeve-lp-2\.webp$/.test(i.getAttribute('href'))));
    // the needle sits under the mark on the cartridge: the lead-in still lands where it should
    T.check('Nadel unter der Markierung trifft den Rand', Math.abs(TT.radius(TT.thetaOf(TT.R0 + 3)) - TT.R0 - 3) < 1);
    // catching at the start of a track, but not further away
    const s3 = TT.side.segs[2];
    TT.theta = TT.thetaOf(TT.rOf(s3.start) + 2); TT.snap();
    T.check('Arm rastet am Titelanfang ein', TT.snapT === s3.start && Math.abs(TT.radius(TT.theta) - TT.rOf(s3.start)) < .5, TT.snapT);
    TT.theta = TT.thetaOf(TT.rOf(s3.start) + 9); TT.snap();
    T.check('Weiter weg bleibt der Arm, wo er ist', TT.snapT === null);
    // a track from the list: the arm goes to its start, and the needle lands on it
    TT.power = true; TT.playTrack(2);
    T.check('Titel aus der Liste: Arm schwenkt zum Anfang', TT.motor && TT.auto === 'lead' && TT.cueT === s3.start && Math.abs(TT.radius(TT.autoTarget) - TT.rOf(s3.start)) < .5);
    // the track under the needle is marked in the list (needle down in track 3); lifted: none
    TT.auto = null; TT.motor = false; TT.lift = TT.liftT = 0; TT.theta = TT.thetaOf(TT.rOf(s3.start + 10)); TT.t = s3.start + 10;
    T.check('Laufender Titel erkannt', TT.curTrack() === 2, TT.curTrack());
    const lid = TT.lidOpen; TT.lidOpen = true; $('#ttPlatter').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const mk = curPop ? [...curPop.querySelectorAll('button.cur')].map(b => b.textContent) : [];
    closePop(); TT.lidOpen = lid;
    T.check('Laufender Titel in der Liste markiert', mk.length === 1 && /^3\. Song 3/.test(mk[0]), JSON.stringify(mk));
    TT.lift = 1; T.check('Arm angehoben: kein Titel markiert', TT.curTrack() === -1); TT.lift = 0;
    // SPEED, SIZE and TITLE redraw the front: ARM-ELEVATION stays where it is (it used to flip with every redraw)
    const cue0 = TT.cueUp, lever = () => $('#ttCue').classList.contains('r');
    TT.cueUp = false; TT.ui(); const st = [lever()]; TT.ui(); st.push(lever()); TT.ui(); st.push(lever());
    T.check('ARM-ELEVATION bleibt bei DOWN, wenn die Front neu gezeichnet wird', st.every(v => v === false), JSON.stringify(st));
    TT.cueUp = undefined; TT.ui(); TT.ui(); T.check('… auch wenn sie noch nie bedient wurde', !lever());
    TT.cueUp = cue0; TT.ui();
    // TITLE off: no print on sleeve or label
    TT.cfg.print = false; TT.drawRecord();
    T.check('TITLE aus: keine Schrift auf Hülle und Etikett', !$('#ttRec').querySelector('text') && !$('#ttSleeve').querySelector('text'));
    TT.cfg.print = true; TT.drawRecord();
    T.check('TITLE an: Schrift auf Hülle und Etikett', !!$('#ttRec').querySelector('text') && !!$('#ttSleeve').querySelector('text'));
  } finally {
    Object.assign(TT, { rec: keep.rec, theta: keep.theta, motor: keep.motor, power: keep.power, lift: keep.lift, liftT: keep.liftT, auto: keep.auto, cueT: keep.cueT, t: keep.t });
    TT.cfg.print = keep.print; TT.ui();
  }
}
