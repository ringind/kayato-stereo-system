// F-550RDS HOMEPAGE (FR-34): the station's website from TuneIn opens in the browser; none → NO SITE, nothing opens
async T => {
  const opened = [], open0 = window.open, flash0 = Tuner.flash, shown = [];
  window.open = (u, t) => { opened.push(u); return null; };
  Tuner.flash = function (txt, ms) { shown.push(txt); };
  try {
    T.check('HOMEPAGE key on the front', !!document.querySelector('#tuHome'), document.querySelector('#tuHome') && document.querySelector('#tuHome').textContent);
    // no station: nothing opens
    T.check('without a station: NO SITE', (await Tuner.homeUrl(null)) === '' && true);
    const off = { band: 'FM', f: 0, ps: 'TEST' };
    T.check('simulated station without TuneIn: no website', (await Tuner.homeUrl(off)) === '');
    if (!Tuner.live) T.skip('local service not reachable');
    // a real TuneIn station (network)
    const st = { ti: 'SWR3' };
    const url = await Tuner.homeUrl(st);
    if (!url) T.skip('TuneIn not reachable');
    T.check('TuneIn lists a website (http/https)', /^https?:\/\//.test(url), url);
    T.check('website cached on the station', st.home === url, st.home);
    // the key itself: with the tuner off, nothing opens
    const pw = Tuner.st.power, cur = Tuner.cur, sig = Tuner.sigv;
    try {
      Tuner.st.power = false; shown.length = 0; opened.length = 0;
      await Tuner.home();
      T.check('tuner off: NO SITE, nothing opens', shown.includes('NO SITE') && opened.length === 0, { shown, opened });
      Tuner.st.power = true; Tuner.cur = st; Tuner.sigv = 1; shown.length = 0; opened.length = 0;
      const r = await Tuner.home();
      T.check('station on air: its website opens', opened.length === 1 && opened[0] === url && r === url, opened);
    } finally { Tuner.st.power = pw; Tuner.cur = cur; Tuner.sigv = sig; }
  } finally { window.open = open0; Tuner.flash = flash0; Tuner.ui(); }
}
