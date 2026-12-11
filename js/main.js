'use strict';
{
  // transparent overlay: in the desktop wrapper (window.kayato) or with ?overlay=1
  const ov = !!window.kayato || new URLSearchParams(location.search).has('overlay');
  document.documentElement.classList.toggle('overlay', ov);
  if (window.kayato) {
    const pin = $('#pinBtn'), setPin = v => { pin.setAttribute('aria-pressed', v); pin.textContent = v ? _t('On top ✓') : _t('Keep on top'); };
    window.kayato.isOnTop().then(setPin);
    addEventListener('langchange', () => window.kayato.isOnTop().then(setPin));
    on(pin, async () => setPin(await window.kayato.setOnTop(pin.getAttribute('aria-pressed') !== 'true')));
    on('#quitBtn', () => window.kayato.close());
    // the overlay moves when it is grabbed anywhere that is not a control
    if (window.kayato.drag) document.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.defaultPrevented) return; // knobs, faders, tonearm handle their own drags
      if (e.target.closest && e.target.closest('button, input, select, textarea, a, [tabindex], [role], .ctl, .pop, header, .notes')) return;
      const el = document.documentElement, id = e.pointerId;
      try { el.setPointerCapture(id); } catch (x) {}
      window.kayato.drag('start', e.screenX, e.screenY); el.classList.add('dragging');
      const move = m => { if (m.pointerId === id) window.kayato.drag('move', m.screenX, m.screenY); };
      const end = m => { if (m.pointerId !== id) return; el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); el.classList.remove('dragging'); };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    });
  }
  const rack = $('#rack'), stage = $('#stage'), view = $('#view');
  // the whole stack is fitted into the window; + / − zoom from there (1 = fit), remembered
  let zoom = store.get('zoom', 1);
  const fit = () => {
    document.documentElement.style.setProperty('--hdr', $('header').offsetHeight + 'px');
    // the turntable seen from above (lid open) is taller: the scale stays, the rest of the stack moves down and scrolls
    const tt = $('#tt'), ttX = tt && !tt.hidden ? Math.max(0, tt.offsetHeight - 272 + (parseFloat(getComputedStyle(tt).marginTop) || 72) - 72) : 0;
    const w = view.clientWidth - 12, h = view.clientHeight - 8, rh = rack.offsetHeight;
    const k = Math.max(.2, Math.min(w / 1160, h / (rh - ttX))) * zoom;
    rack.style.transform = `scale(${k})`;
    stage.style.width = 1160 * k + 'px';
    stage.style.height = rh * k + 'px';
    view.classList.toggle('zoomed', zoom > 1.001);
    view.classList.toggle('tall', rh * k > view.clientHeight + 1);
    $('#zoomFit').textContent = zoom === 1 ? _t('Fit') : Math.round(zoom * 100) + ' %';
  };
  const setZoom = z => { zoom = clamp(Math.round(z * 100) / 100, .5, 3); store.set('zoom', zoom); fit(); };
  // desktop overlay: + / − / Einpassen and showing or hiding devices resize the window itself; the stack always fills it
  const resizable = !!(window.kayato && window.kayato.setSize);
  if (resizable) zoom = 1;
  const curK = () => Math.min((view.clientWidth - 12) / 1160, (view.clientHeight - 8) / rack.offsetHeight);
  const sizeWin = (k, fitScreen) => window.kayato.setSize(1160 * k + 12 + (innerWidth - view.clientWidth), rack.offsetHeight * k + 8 + (innerHeight - view.clientHeight), !!fitScreen);
  const scaleWin = f => f ? sizeWin(curK() * f) : sizeWin(10, true); // f = null: as large as the screen allows
  // components can be hidden one by one; the choice is kept (the hidden ones keep running, like a covered device)
  const UNITS = [['tt', 'Turntable PL-333'], ['eq', 'Equalizer GR-777'], ['tuner', 'Tuner F-550RDS'], ['cd', 'CD player PD-7700'], ['deck', 'Cassette deck CT-737 Mk II'], ['lt', 'Loop player PDL-50'], ['np', 'Network player N-737'], ['zs', 'Speakers Z-5500 (IR)'], ['amp', 'Amplifier A-676']];
  const NAME = Object.fromEntries(UNITS), IDS = UNITS.map(u => u[0]);
  const pairs = Object.fromEntries(IDS.map(id => { const u = $('#' + id); return [id, [u, u.nextElementSibling && u.nextElementSibling.classList.contains('feet') ? u.nextElementSibling : null]]; }));
  // the stacking order is free too (Geräte menu ▲ ▼), remembered; a unit new to the list takes its place from the default order
  // known units only, each once (a stored list may hold one twice), and the ones new to the list at their default place
  const tidy = l => { const o = [...new Set((l || []).filter(id => IDS.includes(id)))]; IDS.forEach((id, i) => { if (!o.includes(id)) o.splice(Math.min(i, o.length), 0, id); }); return o; };
  let order = tidy(store.get('order', IDS)); store.set('order', order);
  let hide = store.get('hidden', []);
  if (!store.get('ltShown', false)) { if (!hide.includes('lt')) hide.push('lt'); store.set('hidden', hide); store.set('ltShown', true); } // the extra unit starts hidden
  if (!store.get('zsShown', false)) { if (!hide.includes('zs')) hide.push('zs'); store.set('hidden', hide); store.set('zsShown', true); } // the Z-5500 control: hidden until chosen
  if (!store.get('npShown', false)) { if (!hide.includes('np')) hide.push('np'); store.set('hidden', hide); store.set('npShown', true); } // the N-737 too, until it is chosen in the Geräte menu
  const applyUnits = keep => {
    const k0 = keep && resizable ? curK() : 0;
    order.forEach(id => {
      const [u, f] = pairs[id], h = hide.includes(id);
      rack.append(u); u.hidden = h;
      if (f) { rack.append(f); f.hidden = h; } // the silver feet under it belong to the device
    });
    rack.classList.toggle('no-tt', order.find(id => !hide.includes(id)) !== 'tt'); // room above for the turntable's lid only when it is on top
    fit();
    if (k0) sizeWin(k0); // same size per device: the overlay grows or shrinks with the stack
    profBar();
  };
  const move = (id, d) => { const i = order.indexOf(id), j = i + d; if (j < 0 || j >= order.length) return; order.splice(i, 1); order.splice(j, 0, id); store.set('order', order); applyUnits(true); unitsMenu(); };
  let profBar = () => {}; // set below, once the profiles are known
  window.relayout = () => applyUnits(true); // a unit changed its height (A-676 compact view): same scale, the window follows
  const unitsMenu = () => popup($('#unitsBtn'), _t('Show and arrange units'), m => { order.forEach((id, i) => {
    const name = _t(NAME[id]), row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:2px';
    const arrow = (txt, d, tip) => { const x = document.createElement('button'); x.textContent = txt; x.title = tip; x.setAttribute('aria-label', tip + ': ' + name); x.disabled = i + d < 0 || i + d >= order.length; x.style.cssText = 'width:40px;flex:none;text-align:center;padding:10px 0' + (x.disabled ? ';opacity:.25;cursor:default' : ''); x.addEventListener('click', () => move(id, d)); return x; };
    const b = document.createElement('button'); b.className = 'chk'; b.setAttribute('role', 'menuitemcheckbox'); b.textContent = name; b.style.flex = '1';
    const mark = () => b.setAttribute('aria-checked', !hide.includes(id)); mark();
    b.addEventListener('click', () => {
      if (!hide.includes(id) && hide.length >= UNITS.length - 1) return; // at least one stays
      hide = hide.includes(id) ? hide.filter(x => x !== id) : [...hide, id];
      store.set('hidden', hide); applyUnits(true); unitsMenu();
    });
    row.append(b, arrow('▲', -1, _t('Move up')), arrow('▼', 1, _t('Move down'))); m.append(row);
  });
  m.dataset.units = '1'; profSection(m);
  });
  on('#unitsBtn', unitsMenu);
  // profiles: which devices are shown and in which order, saved under a name and recalled with one click (header, Geräte menu, keys 1–9)
  let profiles = store.get('profiles', []).map(p => ({ ...p, order: [...new Set(p.order || [])], amp: p.amp && Amp.migrateIn({ ...p.amp }) })); store.set('profiles', profiles);
  const AMP_KEYS = ['input', 'rec', 'vol', 'spk', 'bass', 'treble', 'bal', 'loud', 'adpt', 'direct', 'phono', 'phones', 'compact']; // all of the A-676 but its power switch, and its view (full or compact)
  // the settings of every other device travel with a profile too, the IR keys of PD-7700 and GR-777 included (FR-14a);
  // power switches and the media in the units stay as they are
  const pick = (o, keys) => JSON.parse(JSON.stringify(Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]))));
  const DEV = {
    eq: [() => ({ ...pick(EQ.st, ['on', 'sub', 'peak', 'disp', 'ana', 'out', 'L', 'R', 'mode', 'sel', 'mon', 'link']), ir: !!EQ.st.ir }), v => EQ.setProf(v)],
    tuner: [() => pick(Tuner.st, ['band', 'fm', 'am', 'mono', 'ant', 'att', 'disp', 'cls', 'narrow', 'preset']), v => Tuner.setProf(v)],
    cd: [() => ({ ...pick(CD.cfg, ['level', 'phones', 'timeMode', 'repeat', 'random', 'space', 'dimmer', 'reserve']), ir: !!CD.cfg.ir }), v => CD.setProf(v)],
    deck: [() => pick(Deck.cfg, Object.keys(Deck.cfg)), v => Deck.setProf(v)],
    tt: [() => pick(TT.cfg, ['speed', 'size', 'print']), v => TT.setProf(v)],
    lt: [() => pick(LT.st, ['slow', 'speed']), v => LT.setProf(v)],
    np: [() => pick(NP.st, ['shuffle', 'repeat', 'time', 'dim']), v => NP.setProf(v)],
    mac: [() => ({ on: !!Mac.st.on }), v => { if (!!v.on !== !!Mac.st.on) Mac.setOn(!!v.on); }],
    spk: [() => pick(MacOut.map, ['1', '2', '3']), v => MacOut.setMap(v)],
    phones: [() => ({ dev: Phones.dev }), v => { if (JSON.stringify(v.dev || null) !== JSON.stringify(Phones.dev)) Phones.choose(v.dev || null); }],
    surface: [() => ({ ...surf }), v => { surf = { ...SURF0, ...v }; store.set('surface', surf); applySurf(); }]
  };
  const devSnap = () => Object.fromEntries(Object.entries(DEV).map(([k, [get]]) => [k, get()]));
  const devApply = dev => { for (const [k, v] of Object.entries(dev || {})) if (DEV[k] && v) try { DEV[k][1](v); } catch (e) { console.error('Profil', k, e); } };
  window.Prof = { devSnap, devApply }; // for tests/persist.test.js
  const sameAs = p => tidy(p.order).join() === order.join() && [...p.hidden].filter(id => IDS.includes(id)).sort().join() === [...hide].sort().join() && (!p.amp || (p.amp.input === Amp.st.input && p.amp.rec === Amp.st.rec && !!p.amp.compact === !!Amp.st.compact));
  profBar = () => {
    const bar = $('#profBar'); bar.replaceChildren();
    profiles.forEach((p, i) => {
      const b = document.createElement('button'); b.className = 'prof'; b.textContent = p.name;
      b.title = _t('Profile “{p}”: ', { p: p.name }) + p.order.filter(id => !p.hidden.includes(id) && NAME[id]).map(id => (NAME[id].match(/[A-Z]+-\d+\w*/) || [id])[0]).join(', ') + (i < 9 ? _t(' (key {k})', { k: i + 1 }) : '');
      b.setAttribute('aria-pressed', sameAs(p)); b.addEventListener('click', () => recall(i)); bar.append(b);
    });
  };
  const recall = async i => {
    const p = profiles[i]; if (!p) return;
    order = tidy(p.order);
    hide = p.hidden.filter(id => IDS.includes(id)); if (hide.length >= IDS.length) hide = hide.slice(1);
    store.set('order', order); store.set('hidden', hide);
    if (p.amp) { // every setting of the A-676 kept with the profile (older profiles: INPUT and REC SELECTOR only); power stays as it is
      const s = Amp.st;
      for (const k of AMP_KEYS) if (k in p.amp) { s[k] = p.amp[k]; if (Amp.k[k]) Amp.k[k].set(s[k], false); }
      Amp.apply(); Amp.ui(); Amp.save(); Amp.view(false); // the view first: applyUnits below fits the window to it
    }
    devApply(p.dev);
    if (resizable && p.bounds && window.kayato.setBounds) { applyUnits(); await window.kayato.setBounds(p.bounds); } // overlay: back to its place and size
    else { applyUnits(true); if (!resizable && p.zoom) setZoom(p.zoom); } // browser: the zoom
    profBar();
    if (curPop && curPop.dataset.units) unitsMenu();
  };
  // the current arrangement, with the overlay's place and size on the screen (in the browser: the zoom)
  const snapshot = async name => ({ name, order: [...order], hidden: [...hide], amp: { ...Object.fromEntries(AMP_KEYS.map(k => [k, Amp.st[k]])), inV: 2 }, dev: devSnap(), bounds: resizable && window.kayato.getBounds ? await window.kayato.getBounds() : undefined, zoom: resizable ? undefined : zoom });
  window.onSetup = () => profBar();
  const saveProfiles = () => { store.set('profiles', profiles); profBar(); };
  const profSection = m => {
    const h = document.createElement('div'); h.className = 'pop-t'; h.textContent = _t('Profiles'); h.style.marginTop = '8px'; m.append(h);
    profiles.forEach((p, i) => {
      const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:2px';
      const b = document.createElement('button'); b.textContent = p.name + (sameAs(p) ? ' ✓' : ''); b.style.flex = '1'; b.title = _t('Recall the profile') + (i < 9 ? _t(' (key {k})', { k: i + 1 }) : ''); b.addEventListener('click', () => recall(i));
      const sm = (txt, tip, fn) => { const x = document.createElement('button'); x.textContent = txt; x.title = tip; x.setAttribute('aria-label', tip + ': ' + p.name); x.style.cssText = 'width:40px;flex:none;text-align:center;padding:10px 0'; x.addEventListener('click', fn); return x; };
      row.append(b,
        sm('⤓', _t('Save the current arrangement, size, position and the settings of all units in this profile'), async () => { profiles[i] = await snapshot(p.name); saveProfiles(); unitsMenu(); notice(_t('Profile “{p}” saved', { p: p.name })); }),
        sm('✕', _t('Delete the profile'), () => { profiles.splice(i, 1); saveProfiles(); unitsMenu(); }));
      m.append(row);
    });
    const add = document.createElement('button'); add.textContent = _t('Save the current arrangement as a profile…'); add.title = _t('Remembers the units, their order and the settings of all units (A-676, EQ curve, stations, CD, cassette, turntable, players, Mac sound, outputs, surface; not on/off and not the media inserted)') + (resizable ? _t(', window size and position') : _t(' and zoom'));
    add.addEventListener('click', () => ask($('#unitsBtn'), _t('Name of the profile'), _t('Profile {n}', { n: profiles.length + 1 }), 20, async v => {
      if (!v) return; const j = profiles.findIndex(p => p.name === v), p = await snapshot(v);
      if (j >= 0) profiles[j] = p; else profiles.push(p); saveProfiles(); notice(_t('Profile “{p}” saved', { p: p.name }));
    }, true));
    m.append(add);
  };
  profBar();
  applyUnits();
  new ResizeObserver(fit).observe(view);
  new ResizeObserver(fit).observe($('#tt')); // follows the turntable turning to the view from above
  fit();
  const zIn = () => resizable ? scaleWin(1.15) : setZoom(zoom * 1.15), zOut = () => resizable ? scaleWin(1 / 1.15) : setZoom(zoom / 1.15), zFit = () => resizable ? scaleWin(null) : setZoom(1);
  on('#zoomIn', zIn);
  on('#zoomOut', zOut);
  on('#zoomFit', zFit);
  // settings: brightness of the black fronts and contrast of their brushed grain (the CSS --alu and --brush, rebuilt with the chosen values)
  // the finish: black (the user's stack), silver or champagne gold; each with its front gradient (top, middle, bottom) and grain
  const FIN = {
    black: { alu: [[0x22, 0x22, 0x25], [0x18, 0x18, 0x1a], [0x10, 0x10, 0x12]], ink: 1, grain: .16, hl: [.035, .09, .02] },
    silver: { alu: [[0xe4, 0xe4, 0xe1], [0xcb, 0xcb, 0xc8], [0xb0, 0xb0, 0xad]], ink: 0, grain: .13, hl: [.25, .07, .18] },
    gold: { alu: [[0xe8, 0xd8, 0xb0], [0xcf, 0xbb, 0x8a], [0xb3, 0x9e, 0x6d]], ink: 0, grain: .12, hl: [.22, .06, .16] }
  };
  const SURF0 = { b: 100, c: 100, f: 'black' };
  let surf = store.get('surface', SURF0), surfRaf = 0;
  if (!FIN[surf.f]) surf.f = 'black';
  const applySurf = () => {
    const r = document.documentElement.style, F = FIN[surf.f];
    if (surf.f === 'black') document.documentElement.removeAttribute('data-finish'); else document.documentElement.dataset.finish = surf.f;
    if (surf.f === 'black' && surf.b === 100 && surf.c === 100) { ['--alu', '--brush', '--refl', '--lit'].forEach(p => r.removeProperty(p)); return; } // the stylesheet's own values
    // brightness: the base and, below 100 %, every light on it (grain, sheens, edges) too, so 0 % is fully black; contrast: the grain alone
    const f = surf.b / 100, w = Math.min(f, 1), k = surf.c / 100, a = x => +(x * k * w).toFixed(4), d = x => +(x * k).toFixed(4), l = x => +(x * w).toFixed(4);
    const col = c => 'rgb(' + c.map(v => Math.min(255, Math.round(v * f))).join(',') + ')';
    r.setProperty('--alu', `linear-gradient(180deg, ${col(F.alu[0])} 0%, ${col(F.alu[1])} 35%, ${col(F.alu[2])} 100%)`);
    const g = F.ink ? a(F.grain) : d(F.grain) * w; // white grain on black, dark grain on the light metals
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='480'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.0035 0.95' numOctaves='3' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${F.ink} 0 0 0 0 ${F.ink} 0 0 0 0 ${F.ink} 0 0 0 ${+g.toFixed(4)} 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`;
    r.setProperty('--brush', `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}") 0 0 / 1200px 480px, repeating-linear-gradient(0deg, rgba(255,255,255,${a(F.hl[0])}) 0 1px, rgba(0,0,0,${d(F.hl[1])}) 1px 2px, transparent 2px 3px, rgba(255,255,255,${a(F.hl[2])}) 3px 4px, transparent 4px 7px)`);
    r.setProperty('--refl', `linear-gradient(105deg, transparent 2%, rgba(255,255,255,${l(.025)}) 10%, rgba(255,255,255,${l(.05)}) 17%, rgba(255,255,255,${l(.025)}) 25%, transparent 34%, transparent 46%, rgba(255,255,255,${l(.025)}) 57%, rgba(255,255,255,${l(.055)}) 68%, rgba(255,255,255,${l(.025)}) 79%, transparent 92%), linear-gradient(180deg, rgba(255,255,255,${l(.10)}) 0%, rgba(255,255,255,0) 18%, rgba(0,0,0,0) 80%, rgba(0,0,0,.25) 100%)`);
    r.setProperty('--lit', String(w)); // the light edges of each front (style.css)
  };
  const dec = v => (I18n.lang === 'de' ? String(v).replace('.', ',') : String(v)); // decimal comma in German
  const setSurf = (key, v) => { surf = { ...surf, [key]: v }; store.set('surface', surf); cancelAnimationFrame(surfRaf); surfRaf = requestAnimationFrame(applySurf); };
  applySurf();
  const setMenu = () => { const m = popup($('#setBtn'), _t('Settings'), m => {
    // language of everything around the units; the fronts stay English
    const hlg = document.createElement('div'); hlg.className = 'srch-h'; hlg.textContent = _t('Language'); m.append(hlg);
    const lr = document.createElement('div'); lr.className = 'finrow'; lr.setAttribute('role', 'radiogroup'); lr.setAttribute('aria-label', _t('Language'));
    [['auto', _t('Automatic')], ['en', 'English'], ['de', 'Deutsch']].forEach(([id, label]) => {
      const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', I18n.pref() === id); b.className = 'fin lang'; b.id = 'set-lang-' + id; b.textContent = label;
      b.title = id === 'auto' ? _t('Like the Mac: {l}', { l: I18n.sys() === 'de' ? 'Deutsch' : 'English' }) : label;
      b.addEventListener('click', () => { I18n.set(id); setMenu(); });
      lr.append(b);
    });
    m.append(lr);
    const h = document.createElement('div'); h.className = 'srch-h'; h.textContent = _t('Surface of the unit fronts'); m.append(h);
    const fr = document.createElement('div'); fr.className = 'finrow'; fr.setAttribute('role', 'radiogroup'); fr.setAttribute('aria-label', _t('Colour of the fronts'));
    [['black', _t('Black')], ['silver', _t('Silver')], ['gold', _t('Gold')]].forEach(([id, label]) => {
      const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', surf.f === id); b.className = 'fin fin-' + id; b.textContent = label;
      b.title = { black: _t('Black anodised, gold printing'), silver: _t('Brushed silver, silver knobs and keys, black printing'), gold: _t('Champagne gold, gold knobs and keys, black printing') }[id];
      b.addEventListener('click', () => { surf = { ...surf, f: id }; store.set('surface', surf); applySurf(); setMenu(); });
      fr.append(b);
    });
    m.append(fr);
    const row = (key, label, min, max, tip) => {
      const l = document.createElement('label'); l.className = 'setrow'; l.title = tip;
      const s = document.createElement('span'); s.textContent = label;
      const r = document.createElement('input'); r.type = 'range'; r.className = 'rng'; r.min = min; r.max = max; r.step = 5; r.value = surf[key]; r.id = 'set-' + key;
      const o = document.createElement('output'); o.htmlFor = r.id;
      const show = () => { o.textContent = surf[key] + ' %'; r.style.setProperty('--p', (surf[key] - min) / (max - min) * 100 + '%'); };
      r.addEventListener('input', () => { setSurf(key, +r.value); show(); });
      r.addEventListener('dblclick', () => { r.value = 100; setSurf(key, 100); show(); }); // double click: back to 100 %
      show(); l.append(s, r, o); m.append(l);
    };
    row('b', _t('Brightness'), 0, 300, _t('Brightness of the black fronts; 0 % = fully black (double-click: 100 %)'));
    row('c', _t('Contrast'), 0, 300, _t('How clearly the brushed finish shows; 0 % = smooth (double-click: 100 %)'));
    const reset = document.createElement('button'); reset.textContent = _t('Reset'); reset.title = _t('Brightness and contrast to 100 % (the colour stays)');
    reset.addEventListener('click', () => { surf = { ...SURF0, f: surf.f }; store.set('surface', surf); applySurf(); setMenu(); });
    m.append(reset);
    // the logo on every front: an own picture or the standard KAYATO logo
    const hl = document.createElement('div'); hl.className = 'srch-h'; hl.textContent = _t('Unit logo'); m.append(hl);
    const lp = document.createElement('div'); lp.className = 'logoprev'; const li = document.createElement('img'); li.src = Logo.src(); li.alt = _t('Current unit logo'); lp.append(li); m.append(lp);
    const lb = document.createElement('button'); lb.className = 'opt'; lb.id = 'logoPick';
    lb.title = _t('PNG, WebP or SVG with a transparent background; ideally 1040 × 160 px (6.5 : 1), light lettering. Larger pictures are scaled down.');
    const ls = document.createElement('span'); ls.textContent = _t('Choose your own logo…'); const lv = document.createElement('b'); lv.textContent = 'PNG/WebP/SVG · 1040 × 160 px'; lb.append(ls, lv);
    const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/png,image/webp,image/svg+xml,image/jpeg'; fi.hidden = true;
    fi.addEventListener('change', async () => {
      const f = fi.files && fi.files[0]; if (!f) return;
      try { Logo.set(await Logo.read(f)); setMenu(); }
      catch (e) { popup($('#setBtn'), _t('Logo not taken over'), p => { const d = document.createElement('div'); d.className = 'srch-note'; d.textContent = e && /groß/.test(e.message || '') ? e.message : _t('The picture could not be read. Please choose PNG, WebP or SVG.'); p.append(d); }); }
    });
    lb.addEventListener('click', () => fi.click()); m.append(lb, fi);
    if (Logo.own()) { const ld = document.createElement('button'); ld.className = 'opt'; ld.textContent = _t('Standard logo (KAYATO)'); ld.title = _t('Stop showing your own logo, back to the KAYATO logo that comes with the app'); ld.addEventListener('click', () => { Logo.set(null); setMenu(); }); m.append(ld); }
    // the whole Mac sound through the amplifier (overlay only)
    const h3 = document.createElement('div'); h3.className = 'srch-h'; h3.textContent = _t('Sound'); m.append(h3);
    const mt = document.createElement('button'); mt.className = 'opt chk'; mt.setAttribute('role', 'menuitemcheckbox'); mt.textContent = _t('Mac sound through the amplifier') + (Mac.avail ? '' : _t(' (only in the Mac app)'));
    mt.title = _t('The sound of all Mac apps (Spotify too) runs through volume, tone controls, level matching and equalizer while the A-676 is on');
    mt.setAttribute('aria-checked', Mac.avail && Mac.st.on); mt.disabled = !Mac.avail;
    mt.addEventListener('click', () => { Mac.setOn(!Mac.st.on); mt.setAttribute('aria-checked', Mac.st.on); });
    m.append(mt);
    // SPEAKERS A / B / A+B of the A-676: which Mac output each position switches to (overlay only)
    const h2 = document.createElement('div'); h2.className = 'srch-h'; h2.textContent = _t('A-676 SPEAKERS → output'); m.append(h2);
    [1, 2, 3].forEach(pos => {
      const b = document.createElement('button'); b.className = 'opt';
      b.title = _t(pos === 3 ? 'Where SPEAKERS {p} plays: an output device of the Mac or A and B together, as soon as the A-676 is on and set to {p}' : 'Where SPEAKERS {p} plays: an output device of the Mac, as soon as the A-676 is on and set to {p}', { p: MacOut.LABEL[pos] }) + (MacOut.avail ? '' : _t(' (only in the Mac app)'));
      const s = document.createElement('span'); s.textContent = 'SPEAKERS ' + MacOut.LABEL[pos];
      const d0 = MacOut.map[pos], v = document.createElement('b'); v.textContent = d0 ? (d0.kind === 'both' ? _t('A + B together') : d0.name) : _t('do not switch');
      b.append(s, v);
      b.addEventListener('click', async () => {
        v.textContent = _t('searching …');
        const r = await MacOut.list(), cur = MacOut.map[pos], A = MacOut.map[1], B = MacOut.map[2];
        const mark = uid => cur && !cur.kind && cur.uid === uid ? ' ✓' : '';
        menu($('#setBtn'), 'SPEAKERS ' + MacOut.LABEL[pos] + _t(': output'), [
          { label: _t('Do not switch'), sub: _t('The Mac keeps its output'), action: () => { MacOut.choose(pos, null); setMenu(); } },
          ...(r.devices || []).map(d => ({ label: d.name + mark(d.uid), sub: _t('Mac output') + (d.uid === r.current ? _t(' · active now') : ''), action: () => { MacOut.choose(pos, { uid: d.uid, name: d.name }); setMenu(); } })),
          pos === 3 && MacOut.avail ? { label: _t('A + B together') + (cur && cur.kind === 'both' ? ' ✓' : ''), sub: A && B ? A.name + _t(' and ') + B.name : _t('first choose an output for A and one for B'), action: () => { MacOut.choose(pos, { kind: 'both' }); setMenu(); } } : null,
          !MacOut.avail ? { label: _t('Mac outputs only in the Mac app'), sub: _t('App “KAYATO Stereo System”'), action: () => setMenu() } : null
        ]);
      });
      m.append(b);
    });
    if (MacOut.err) { const n = document.createElement('p'); n.className = 'setnote'; n.style.color = '#ff8a7a'; n.textContent = MacOut.err; m.append(n); }
    // PHONES of the PD-7700 and CT-737: the headphone output for pre-listening (overlay only)
    const hp = document.createElement('div'); hp.className = 'srch-h'; hp.textContent = _t('PHONES (PD-7700, CT-737) → headphones'); m.append(hp);
    const pb = document.createElement('button'); pb.className = 'opt';
    pb.title = _t('Where PHONES on the CD player and cassette deck plays: an output device of its own for listening ahead (e.g. AirPods) while the speakers play the A-676’s input') + (MacOut.avail ? '' : _t(' (only in the Mac app)'));
    const ps = document.createElement('span'); ps.textContent = _t('Headphones');
    const pv = document.createElement('b'); pv.textContent = Phones.dev ? Phones.dev.name : _t('no output of its own');
    pb.append(ps, pv);
    pb.addEventListener('click', async () => {
      pv.textContent = _t('searching …');
      const r = await MacOut.list(), cur = Phones.dev;
      menu($('#setBtn'), _t('PHONES: headphone output'), [
        { label: _t('No output of its own') + (cur ? '' : ' ✓'), sub: _t('PHONES plays along in the normal output'), action: () => { Phones.choose(null); setMenu(); } },
        ...(r.devices || []).map(d => ({ label: d.name + (cur && cur.uid === d.uid ? ' ✓' : ''), sub: _t('Mac output') + (d.uid === r.current ? _t(' · active now') : ''), action: () => { Phones.choose(d); setMenu(); } })),
        !MacOut.avail ? { label: _t('Mac outputs only in the Mac app'), sub: _t('App “KAYATO Stereo System”'), action: () => setMenu() } : null
      ]);
    });
    m.append(pb);
    if (Phones.err) { const n = document.createElement('p'); n.className = 'setnote'; n.style.color = '#ff8a7a'; n.textContent = Phones.err; m.append(n); }
    // AUX of the A-676 (FR-23): which sound card input carries the hi-fi stack, and which of its channels
    const hx = document.createElement('div'); hx.className = 'srch-h'; hx.textContent = _t('A-676 AUX ← sound card input'); m.append(hx);
    const xb = document.createElement('button'); xb.className = 'opt';
    xb.title = _t('Where AUX on the INPUT SELECTOR plays from: an input device of the Mac with a hi-fi stack connected') + (Aux.avail ? '' : _t(' (only in the Mac app)'));
    const xs = document.createElement('span'); xs.textContent = _t('Device');
    const xv = document.createElement('b'); xv.textContent = Aux.st.uid ? Aux.st.name : _t('none chosen');
    xb.append(xs, xv);
    const xc = document.createElement('button'); xc.className = 'opt'; xc.title = _t('Which inputs of the device AUX plays: a pair (left/right) or one channel on both sides');
    const xcs = document.createElement('span'); xcs.textContent = _t('Channels');
    const xcv = document.createElement('b'); xcv.textContent = Aux.chLabel();
    xc.append(xcs, xcv); xc.disabled = !Aux.st.uid;
    const chMenu = n => {
      const it = [], mark = (a, b) => Aux.st.a === a && Aux.st.b === b ? ' ✓' : '';
      for (let a = 1; a + 1 <= n; a += 2) it.push({ label: Aux.chLabel(a, a + 1) + mark(a, a + 1), sub: _t('Input {a} left, {b} right', { a, b: a + 1 }), action: () => { Aux.setCh(a, a + 1); setMenu(); } });
      for (let a = 1; a <= n; a++) it.push({ label: Aux.chLabel(a, a) + mark(a, a), sub: _t('on both sides'), action: () => { Aux.setCh(a, a); setMenu(); } });
      menu($('#setBtn'), _t('AUX: channels of {n}', { n: Aux.st.name }), it);
    };
    xb.addEventListener('click', async () => {
      xv.textContent = _t('searching …');
      const r = await Aux.list();
      menu($('#setBtn'), _t('AUX: sound card input'), [
        { label: _t('None') + (Aux.st.uid ? '' : ' ✓'), sub: _t('AUX stays silent'), action: () => { Aux.choose(null); setMenu(); } },
        ...(r.devices || []).map(d => ({ label: d.name + (Aux.st.uid === d.uid ? ' ✓' : ''), sub: _t.n(d.ch, '{n} input', '{n} inputs'), action: () => {
          const keep = Aux.st.a <= d.ch && Aux.st.b <= d.ch;
          Aux.choose(d, keep ? Aux.st.a : d.ch >= 4 ? 3 : 1, keep ? Aux.st.b : d.ch >= 4 ? 4 : Math.min(2, d.ch)); Aux.chans = d.ch; setMenu();
        } })),
        !Aux.avail ? { label: _t('Sound cards only in the Mac app'), sub: _t('App “KAYATO Stereo System”'), action: () => setMenu() } : r.err ? { label: _t('List not available'), sub: r.err, action: () => setMenu() } : null
      ]);
    });
    xc.addEventListener('click', async () => {
      if (Aux.chans) return chMenu(Aux.chans);
      const r = await Aux.list(), d = (r.devices || []).find(x => x.uid === Aux.st.uid);
      if (d) { Aux.chans = d.ch; chMenu(d.ch); } else { xcv.textContent = _t('Device not connected'); }
    });
    const xu = document.createElement('button'); xu.className = 'opt';
    xu.title = _t('Play: AUX runs through the amplifier and speakers. Display only: AUX feeds only the GR-777 display, e.g. a microphone without feedback');
    const xus = document.createElement('span'); xus.textContent = _t('Use');
    const xuv = document.createElement('b'); xuv.textContent = Aux.st.vis ? _t('display only (GR-777)') : _t('play');
    xu.append(xus, xuv); xu.disabled = !Aux.st.uid;
    xu.addEventListener('click', () => menu($('#setBtn'), _t('AUX: use'), [
      { label: _t('Play aloud') + (Aux.st.vis ? '' : ' ✓'), sub: _t('through amplifier, tone controls and speakers'), action: () => { Aux.setVis(false); setMenu(); } },
      { label: _t('Display only (GR-777)') + (Aux.st.vis ? ' ✓' : ''), sub: _t('only the spectrum, no sound: for a microphone, without feedback'), action: () => { Aux.setVis(true); setMenu(); } }
    ]));
    m.append(xb, xc, xu);
    const xn = document.createElement('p'); xn.className = 'setnote';
    xn.textContent = !Aux.st.uid ? _t('Selecting AUX on the A-676 then plays this input.') : Aux.err ? Aux.err : Aux.active ? (Aux.st.vis ? _t('AUX only for the GR-777 display · level ') : _t('AUX is playing · level ')) + (Aux.peak > 0 ? Math.round(20 * Math.log10(Aux.peak)) + ' dBFS' : '−∞') : _t('Open as soon as the A-676 is on and AUX is selected.');
    if (Aux.err) xn.style.color = '#ff8a7a';
    m.append(xn);
    // IR control and switches through Home Assistant (FR-19): address, token (kept in the keychain by the main process), entities
    const hh = document.createElement('div'); hh.className = 'srch-h'; hh.textContent = _t('IR control (Home Assistant)'); m.append(hh);
    if (!HA.avail) { const n = document.createElement('p'); n.className = 'setnote'; n.textContent = _t('Only in the Mac app.'); m.append(n); }
    else {
      const c = HA.cfg || {}, f = document.createElement('div'); f.className = 'hafield'; f.style.padding = '0 10px';
      const field = (label, val, type, tip) => { const l = document.createElement('label'); l.textContent = label; l.title = tip; const i = document.createElement('input'); i.type = type; i.value = val || ''; i.spellcheck = false; i.autocomplete = 'off'; i.title = tip; l.htmlFor = i.id = 'ha-' + label.replace(/\W/g, ''); f.append(l, i); return i; };
      const iu = field(_t('Address'), c.url, 'url', _t('Address of Home Assistant, e.g. http://homeassistant.local:8123'));
      const it = field(_t('Access token'), '', 'password', _t('Long-lived access token from Home Assistant (Profile → Security). Kept encrypted in the macOS keychain and never shown.'));
      it.placeholder = c.hasToken ? _t('stored (leave empty = keep)') : _t('none stored yet');
      const ir = field(_t('IR transmitter'), c.remote, 'text', 'Broadlink in Home Assistant (remote.…)');
      const ip = field(_t('Switch output 1'), c.power, 'text', _t('Switch for the first key at the top, e.g. the stack’s socket (switch.…)'));
      const imo = field(_t('Switch output 2'), c.monitor || '', 'text', _t('Switch for the second key at the top, e.g. the monitor speakers (switch.…)'));
      const np = field(_t('Name switch output 1'), HA.names.power, 'text', _t('Label of the key for switch output 1 in the bar at the top (default STEREO)'));
      const nm = field(_t('Name switch output 2'), HA.names.monitor, 'text', _t('Label of the key for switch output 2 in the bar at the top (default MONITOR)'));
      np.maxLength = nm.maxLength = 16;
      m.append(f);
      for (const [k, n] of [['power', 1], ['monitor', 2]]) { // each switch key on or off in the bar
        const b = document.createElement('button'); b.className = 'chk'; b.setAttribute('role', 'menuitemcheckbox'); b.id = 'set-show-' + k;
        const mark = () => { b.textContent = _t('Switch output {n}', { n }); b.setAttribute('aria-checked', HA.show[k]); }; mark();
        b.title = _t('Show or hide the key for switch output {n} in the bar at the top', { n });
        b.addEventListener('click', () => { HA.setShow(k, !HA.show[k]); mark(); }); m.append(b);
      }
      const note = document.createElement('p'); note.className = 'setnote'; note.setAttribute('role', 'status');
      note.textContent = c.hasToken ? _t('Token stored.') + (HA.power ? _t(' Stack now: {v}.', { v: HA.power === 'on' ? _t('on') : HA.power === 'off' ? _t('off') : HA.power }) : '') : _t('No token yet: create a long-lived access token in Home Assistant under Profile → Security and paste it here.');
      if (HA.err) note.textContent += ' ' + HA.err;
      const say = (t, bad) => { note.textContent = t; note.style.color = bad ? '#ff8a7a' : ''; };
      const sv = document.createElement('button'); sv.textContent = _t('Save'); sv.title = _t('Take over address, token and entities');
      sv.addEventListener('click', async () => {
        HA.setNames({ power: np.value, monitor: nm.value }); np.value = HA.names.power; nm.value = HA.names.monitor; // names stay in the app, not in Home Assistant
        try { HA.cfg = await HA.io.set({ url: iu.value, remote: ir.value, power: ip.value, monitor: imo.value, token: it.value ? it.value : null }); it.value = ''; it.placeholder = HA.cfg.hasToken ? _t('stored (leave empty = keep)') : _t('none stored yet'); say(_t('Saved.')); HA.ui(); HA.poll(); }
        catch (e) { say(HA.msg(e), true); }
      });
      const ts = document.createElement('button'); ts.textContent = _t('Check the connection'); ts.title = _t('Asks Home Assistant whether token, IR transmitter and switch outputs are right; sends nothing');
      ts.addEventListener('click', async () => {
        say(_t('checking …'));
        const r = await HA.io.test().catch(e => ({ err: HA.msg(e) }));
        if (!r.ok) say(_t('No connection: ') + r.err, true);
        else say(_t('Connected. IR transmitter: {r} · switch output 1: {p} · switch output 2: {m}.', { r: _t(r.remote), p: _t(r.power), m: _t(r.monitor) }), r.remote === 'missing' || r.power === 'missing' || r.monitor === 'missing' || r.remote === 'unavailable');
        HA.poll();
      });
      const del = document.createElement('button'); del.textContent = _t('Delete the token'); del.title = _t('Remove the stored access token from the app');
      // confirmed right here (a second click within 5 s): a separate question would close the settings
      del.addEventListener('click', async () => {
        if (!del.classList.contains('warn')) {
          del.classList.add('warn'); del.textContent = _t('Click again to delete'); say(_t('Delete the access token for Home Assistant from the app?'));
          clearTimeout(del.t); del.t = setTimeout(() => { del.classList.remove('warn'); del.textContent = _t('Delete the token'); }, 5000); return;
        }
        clearTimeout(del.t); del.classList.remove('warn'); del.textContent = _t('Delete the token');
        try { HA.cfg = await HA.io.set({ token: '' }); it.placeholder = _t('none stored yet'); HA.err = null; HA.power = null; say(_t('Token deleted. Paste a new one above and press Save.')); HA.ui(); }
        catch (e) { say(HA.msg(e), true); }
      });
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;padding:2px 10px;flex-wrap:wrap'; row.append(sv, ts, del); m.append(row, note);
      const gl = document.createElement('label'); gl.className = 'setrow'; gl.title = _t('Pause between repeated IR steps (e.g. several dB on one band). Shorter = faster; too short, and the GR-777 drops steps');
      const gs = document.createElement('span'); gs.textContent = _t('IR step');
      const gr = document.createElement('input'); gr.type = 'range'; gr.className = 'rng'; gr.min = 10; gr.max = 100; gr.step = 5; gr.value = Math.round(HA.st.gap * 100); gr.id = 'set-irgap';
      const go = document.createElement('output'); go.htmlFor = gr.id;
      const gshow = () => { go.textContent = dec(HA.st.gap.toFixed(2)) + ' s'; gr.style.setProperty('--p', (gr.value - 10) / 90 * 100 + '%'); };
      gr.addEventListener('input', () => { HA.st.gap = +gr.value / 100; HA.save(); gshow(); });
      gshow(); gl.append(gs, gr, go); m.append(gl);
      const bl = document.createElement('label'); bl.className = 'setrow'; bl.title = _t('Pause before the GR-777 gets another key (another band, memory, EQ on/off). If it comes too soon, it drops the press');
      const bs = document.createElement('span'); bs.textContent = _t('Band change');
      const br = document.createElement('input'); br.type = 'range'; br.className = 'rng'; br.min = 20; br.max = 200; br.step = 10; br.value = Math.round(HA.st.bandGap * 100); br.id = 'set-irband';
      const bo = document.createElement('output'); bo.htmlFor = br.id;
      const bshow = () => { bo.textContent = dec(HA.st.bandGap.toFixed(1)) + ' s'; br.style.setProperty('--p', (br.value - 20) / 180 * 100 + '%'); };
      br.addEventListener('input', () => { HA.st.bandGap = +br.value / 100; HA.save(); bshow(); });
      bshow(); bl.append(bs, br, bo); m.append(bl);
      const zl = document.createElement('label'); zl.className = 'setrow'; zl.title = _t('How long the Z-5500 control pod shows a level (volume, sub, center, surround). The first press only shows the value; the app then sends one press more');
      const zs = document.createElement('span'); zs.textContent = _t('Z-5500 display');
      const zr = document.createElement('input'); zr.type = 'range'; zr.className = 'rng'; zr.min = 1; zr.max = 10; zr.step = .5; zr.value = ZS.st.show; zr.id = 'set-zsshow';
      const zo = document.createElement('output'); zo.htmlFor = zr.id;
      const zshow = () => { zo.textContent = dec(String(ZS.st.show)) + ' s'; zr.style.setProperty('--p', (zr.value - 1) / 9 * 100 + '%'); };
      zr.addEventListener('input', () => { ZS.st.show = +zr.value; ZS.save(); zshow(); });
      zshow(); zl.append(zs, zr, zo); m.append(zl);
    }
  }); m.classList.add('settings'); };
  on('#setBtn', setMenu);
  if (resizable) $('#zoomFit').title = _t('The stack as large as the screen allows (0)');
  // operating notes: a drawer that opens on request
  const notes = $('#notes'), help = $('#helpBtn');
  const showHelp = open => { notes.hidden = !open; document.documentElement.classList.toggle('help-open', open); help.setAttribute('aria-expanded', open); help.textContent = open ? _t('Manual ◂') : _t('Manual ▸'); store.set('help', open); if (open) $('#helpClose').focus(); };
  on(help, () => showHelp(notes.hidden));
  on('#helpClose', () => { showHelp(false); help.focus(); });
  showHelp(store.get('help', false));
  // the language (⚙ → Language): the page's own texts now, the rest as it is drawn next
  I18n.apply(); if (window.kayato && window.kayato.setLang) window.kayato.setLang(I18n.lang);
  addEventListener('langchange', () => { fit(); showHelp(!notes.hidden); profBar(); HA.ui(); });
  document.addEventListener('keydown', e => {
    if ((e.target.closest && e.target.closest('input, textarea, .pop')) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') zIn();
    else if (e.key === '-') zOut();
    else if (e.key === '0') zFit();
    else if (e.key === '?') showHelp(notes.hidden);
    else if (e.key === 'Escape' && !notes.hidden) showHelp(false);
    else if (/^[1-9]$/.test(e.key) && profiles[+e.key - 1]) recall(+e.key - 1);
  });
  // the KAYATO badge on every front (the Z-5500 too): the standard logo or an own picture (⚙ Einstellungen → Gerätelogo)
  $$('.logo').forEach(l => { l.innerHTML = '<img class="badge" alt="KAYATO" draggable="false">'; });
  Logo.apply();
  for (const d of [Amp, EQ, Tuner, CD, Deck, TT, LT, NP]) d.init();
  // YT SEARCH on the players : what each one plays now, searched on YouTube in the browser
  for (const [id, d] of [['ttYt', TT], ['cdYt', CD], ['tuYt', Tuner], ['dkYt', Deck], ['ltYs', LT], ['npYt', NP]]) on('#' + id, () => ytSearch(d.ytText()));
  for (const [id, d] of [['ttLy', TT], ['cdLy', CD], ['tuLy', Tuner], ['dkLy', Deck], ['ltLy', LT], ['npLy', NP]]) on('#' + id, () => lyricsSearch(d.ytText()));
  on('#ltTab', () => tabsSearch(LT.ytText()));
  ZS.init();
  HA.init();
  SP.init();
  // every component starts switched on, as if the whole stack hung on one switched socket (quietly: no row of relay clicks).
  // A browser only lets the sound start with the first click or key: until then the stack is on but silent.
  A.hush = true;
  for (const [id, isOn] of [['ampPower', () => Amp.st.power], ['eqPower', () => EQ.st.power], ['tuPower', () => Tuner.st.power], ['cdPower', () => CD.power], ['dkPower', () => Deck.power], ['ttPower', () => TT.power], ['ltPower', () => LT.st.power], ['npPower', () => NP.st.power]])
    try { if (!isOn()) $('#' + id).click(); } catch (e) { console.error(e); }
  A.hush = false;
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (A.ctx && A.ctx.state !== 'running') A.init(); }, true);

  // overlay: no screen lock while something plays (a source runs, the tuner is on, or Mac apps sound through the amp)
  let awakeOn = false;
  const awake = () => {
    if (!window.kayato || !window.kayato.awake) return;
    const play = Amp.st.power && (TT.player?.playing || CD.player?.playing || Deck.player?.playing || Tuner.st.power || (Mac.active && Mac.peak > 1e-3) || (typeof LT !== 'undefined' && LT.playing) || NP.playing);
    if (play !== awakeOn) { awakeOn = play; window.kayato.awake(play); }
  };
  // the mechanics run on real time: a hidden or covered window gets few or no animation frames,
  // so missed time is caught up in 0.1 s steps and a timer takes over while frames stall
  let last = performance.now(), slow = 0;
  const step = now => {
    let rest = Math.min(2, Math.max(0, now - last) / 1000); last = now;
    try {
      while (rest > 1e-4) {
        const dt = Math.min(.1, rest); rest -= dt;
        TT.tick(dt);
        Deck.tick(dt);
        slow += dt;
        if (slow > .1) { slow = 0; CD.tick(); Deck.ui(); if (Tuner.st.power) Tuner.ui(); LT.ui(); NP.frame(); NP.ui(); SP.tick(); if (Mac.avail) Mac.tick(); if (Aux.avail) Aux.tick(); awake(); }
      }
    } catch (e) { console.error(e); }
  };
  // the displays run at 30 frames a second: half the drawing of the screen's 60, still smooth for meters and reels
  const FRAME = 1000 / 30;
  let shown = 0;
  const frame = now => {
    if (now - shown < FRAME - 4) { requestAnimationFrame(frame); return; } // 4 ms slack: a frame due a little early still counts
    shown = now;
    const dt = Math.min(.1, Math.max(0, now - last) / 1000);
    step(now);
    try { LT.frame(); EQ.draw(dt); Deck.meters(dt); } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  setInterval(() => { const now = performance.now(); if (now - last > 250) step(now); }, 250);
  setInterval(() => { try { LT.frame(); } catch (e) {} }, 20); // the loop end must not wait for an animation frame
}
