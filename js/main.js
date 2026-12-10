'use strict';
{
  // transparent overlay: in the desktop wrapper (window.kayato) or with ?overlay=1
  const ov = !!window.kayato || new URLSearchParams(location.search).has('overlay');
  document.documentElement.classList.toggle('overlay', ov);
  if (window.kayato) {
    const pin = $('#pinBtn'), setPin = v => { pin.setAttribute('aria-pressed', v); pin.textContent = v ? 'Oben ✓' : 'Oben halten'; };
    window.kayato.isOnTop().then(setPin);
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
    $('#zoomFit').textContent = zoom === 1 ? 'Einpassen' : Math.round(zoom * 100) + ' %';
  };
  const setZoom = z => { zoom = clamp(Math.round(z * 100) / 100, .5, 3); store.set('zoom', zoom); fit(); };
  // desktop overlay: + / − / Einpassen and showing or hiding devices resize the window itself; the stack always fills it
  const resizable = !!(window.kayato && window.kayato.setSize);
  if (resizable) zoom = 1;
  const curK = () => Math.min((view.clientWidth - 12) / 1160, (view.clientHeight - 8) / rack.offsetHeight);
  const sizeWin = (k, fitScreen) => window.kayato.setSize(1160 * k + 12 + (innerWidth - view.clientWidth), rack.offsetHeight * k + 8 + (innerHeight - view.clientHeight), !!fitScreen);
  const scaleWin = f => f ? sizeWin(curK() * f) : sizeWin(10, true); // f = null: as large as the screen allows
  // components can be hidden one by one; the choice is kept (the hidden ones keep running, like a covered device)
  const UNITS = [['tt', 'Plattenspieler PL-333'], ['eq', 'Equalizer GR-777'], ['tuner', 'Tuner F-550RDS'], ['cd', 'CD-Spieler PD-7700'], ['deck', 'Kassettendeck CT-737 Mk II'], ['lt', 'Loop-Player PDL-50'], ['np', 'Netzwerk-Player N-737'], ['zs', 'Lautsprecher Z-5500 (IR)'], ['amp', 'Verstärker A-676']];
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
  const unitsMenu = () => popup($('#unitsBtn'), 'Geräte anzeigen und anordnen', m => { order.forEach((id, i) => {
    const name = NAME[id], row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:2px';
    const arrow = (txt, d, tip) => { const x = document.createElement('button'); x.textContent = txt; x.title = tip; x.setAttribute('aria-label', tip + ': ' + name); x.disabled = i + d < 0 || i + d >= order.length; x.style.cssText = 'width:40px;flex:none;text-align:center;padding:10px 0' + (x.disabled ? ';opacity:.25;cursor:default' : ''); x.addEventListener('click', () => move(id, d)); return x; };
    const b = document.createElement('button'); b.className = 'chk'; b.setAttribute('role', 'menuitemcheckbox'); b.textContent = name; b.style.flex = '1';
    const mark = () => b.setAttribute('aria-checked', !hide.includes(id)); mark();
    b.addEventListener('click', () => {
      if (!hide.includes(id) && hide.length >= UNITS.length - 1) return; // at least one stays
      hide = hide.includes(id) ? hide.filter(x => x !== id) : [...hide, id];
      store.set('hidden', hide); applyUnits(true); unitsMenu();
    });
    row.append(b, arrow('▲', -1, 'Nach oben'), arrow('▼', 1, 'Nach unten')); m.append(row);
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
      b.title = 'Profil „' + p.name + '“: ' + p.order.filter(id => !p.hidden.includes(id) && NAME[id]).map(id => NAME[id].split(' ')[0]).join(', ') + (i < 9 ? ' (Taste ' + (i + 1) + ')' : '');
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
    const h = document.createElement('div'); h.className = 'pop-t'; h.textContent = 'Profile'; h.style.marginTop = '8px'; m.append(h);
    profiles.forEach((p, i) => {
      const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:2px';
      const b = document.createElement('button'); b.textContent = p.name + (sameAs(p) ? ' ✓' : ''); b.style.flex = '1'; b.title = 'Profil aufrufen' + (i < 9 ? ' (Taste ' + (i + 1) + ')' : ''); b.addEventListener('click', () => recall(i));
      const sm = (txt, tip, fn) => { const x = document.createElement('button'); x.textContent = txt; x.title = tip; x.setAttribute('aria-label', tip + ': ' + p.name); x.style.cssText = 'width:40px;flex:none;text-align:center;padding:10px 0'; x.addEventListener('click', fn); return x; };
      row.append(b,
        sm('⤓', 'Aktuelle Anordnung, Größe, Position und die Einstellungen aller Geräte in diesem Profil speichern', async () => { profiles[i] = await snapshot(p.name); saveProfiles(); unitsMenu(); notice('Profil „' + p.name + '“ gespeichert'); }),
        sm('✕', 'Profil löschen', () => { profiles.splice(i, 1); saveProfiles(); unitsMenu(); }));
      m.append(row);
    });
    const add = document.createElement('button'); add.textContent = 'Aktuelle Anordnung als Profil speichern…'; add.title = 'Merkt sich Geräte, Reihenfolge und die Einstellungen aller Geräte (A-676, EQ-Kurve, Sender, CD, Kassette, Plattenspieler, Player, Mac-Ton, Ausgaben, Oberfläche; nicht Ein/Aus und nicht die eingelegten Medien)' + (resizable ? ', Fenstergröße und Position' : ' und Zoom');
    add.addEventListener('click', () => ask($('#unitsBtn'), 'Name des Profils', 'Profil ' + (profiles.length + 1), 20, async v => {
      if (!v) return; const j = profiles.findIndex(p => p.name === v), p = await snapshot(v);
      if (j >= 0) profiles[j] = p; else profiles.push(p); saveProfiles(); notice('Profil „' + p.name + '“ gespeichert');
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
  const setSurf = (key, v) => { surf = { ...surf, [key]: v }; store.set('surface', surf); cancelAnimationFrame(surfRaf); surfRaf = requestAnimationFrame(applySurf); };
  applySurf();
  const setMenu = () => { const m = popup($('#setBtn'), 'Einstellungen', m => {
    const h = document.createElement('div'); h.className = 'srch-h'; h.textContent = 'Oberfläche der Gerätefronten'; m.append(h);
    const fr = document.createElement('div'); fr.className = 'finrow'; fr.setAttribute('role', 'radiogroup'); fr.setAttribute('aria-label', 'Farbe der Fronten');
    [['black', 'Schwarz'], ['silver', 'Silber'], ['gold', 'Gold']].forEach(([id, label]) => {
      const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', surf.f === id); b.className = 'fin fin-' + id; b.textContent = label;
      b.title = { black: 'Schwarz eloxiert, goldene Schrift (wie deine Anlage)', silver: 'Gebürstetes Silber, Knöpfe und Tasten silbern, Schrift schwarz', gold: 'Champagner-Gold, Knöpfe und Tasten gold, Schrift schwarz' }[id];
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
    row('b', 'Helligkeit', 0, 300, 'Helligkeit der schwarzen Fronten; 0 % = ganz schwarz (Doppelklick: 100 %)');
    row('c', 'Kontrast', 0, 300, 'Wie deutlich der gebürstete Schliff zu sehen ist; 0 % = glatt (Doppelklick: 100 %)');
    const reset = document.createElement('button'); reset.textContent = 'Zurücksetzen'; reset.title = 'Helligkeit und Kontrast auf 100 % (die Farbe bleibt)';
    reset.addEventListener('click', () => { surf = { ...SURF0, f: surf.f }; store.set('surface', surf); applySurf(); setMenu(); });
    m.append(reset);
    // the logo on every front: an own picture or the standard KAYATO logo
    const hl = document.createElement('div'); hl.className = 'srch-h'; hl.textContent = 'Gerätelogo'; m.append(hl);
    const lp = document.createElement('div'); lp.className = 'logoprev'; const li = document.createElement('img'); li.src = Logo.src(); li.alt = 'Aktuelles Gerätelogo'; lp.append(li); m.append(lp);
    const lb = document.createElement('button'); lb.className = 'opt'; lb.id = 'logoPick';
    lb.title = 'PNG, WebP oder SVG mit durchsichtigem Hintergrund; ideal 1040 × 160 px (6,5 : 1), helle Schrift. Größere Bilder werden verkleinert.';
    const ls = document.createElement('span'); ls.textContent = 'Eigenes Logo wählen…'; const lv = document.createElement('b'); lv.textContent = 'PNG/WebP/SVG · 1040 × 160 px'; lb.append(ls, lv);
    const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/png,image/webp,image/svg+xml,image/jpeg'; fi.hidden = true;
    fi.addEventListener('change', async () => {
      const f = fi.files && fi.files[0]; if (!f) return;
      try { Logo.set(await Logo.read(f)); setMenu(); }
      catch (e) { popup($('#setBtn'), 'Logo nicht übernommen', p => { const d = document.createElement('div'); d.className = 'srch-note'; d.textContent = e && /groß/.test(e.message || '') ? e.message : 'Das Bild ließ sich nicht lesen. Bitte PNG, WebP oder SVG wählen.'; p.append(d); }); }
    });
    lb.addEventListener('click', () => fi.click()); m.append(lb, fi);
    if (Logo.own()) { const ld = document.createElement('button'); ld.className = 'opt'; ld.textContent = 'Standardlogo (KAYATO)'; ld.title = 'Eigenes Logo nicht mehr zeigen, wieder das mitgelieferte KAYATO-Logo'; ld.addEventListener('click', () => { Logo.set(null); setMenu(); }); m.append(ld); }
    // the whole Mac sound through the amplifier (overlay only)
    const h3 = document.createElement('div'); h3.className = 'srch-h'; h3.textContent = 'Ton'; m.append(h3);
    const mt = document.createElement('button'); mt.className = 'opt chk'; mt.setAttribute('role', 'menuitemcheckbox'); mt.textContent = 'Mac-Ton über den Verstärker' + (Mac.avail ? '' : ' (nur in der Mac-App)');
    mt.title = 'Ton aller Mac-Apps (auch Spotify) läuft über Lautstärke, Klangregler, Pegelangleichung und Equalizer, solange der A-676 an ist';
    mt.setAttribute('aria-checked', Mac.avail && Mac.st.on); mt.disabled = !Mac.avail;
    mt.addEventListener('click', () => { Mac.setOn(!Mac.st.on); mt.setAttribute('aria-checked', Mac.st.on); });
    m.append(mt);
    // SPEAKERS A / B / A+B of the A-676: which Mac output each position switches to (overlay only)
    const h2 = document.createElement('div'); h2.className = 'srch-h'; h2.textContent = 'A-676 SPEAKERS → Ausgabe'; m.append(h2);
    [1, 2, 3].forEach(pos => {
      const b = document.createElement('button'); b.className = 'opt';
      b.title = 'Wohin SPEAKERS ' + MacOut.LABEL[pos] + ' spielt: ein Ausgabegerät des Macs' + (MacOut.avail ? '' : ' (nur in der Mac-App)') + (pos === 3 ? ' oder A und B gleichzeitig' : '') + ', sobald der eingeschaltete A-676 auf ' + MacOut.LABEL[pos] + ' steht';
      const s = document.createElement('span'); s.textContent = 'SPEAKERS ' + MacOut.LABEL[pos];
      const d0 = MacOut.map[pos], v = document.createElement('b'); v.textContent = d0 ? (d0.kind === 'both' ? 'A + B gleichzeitig' : d0.name) : 'nicht umschalten';
      b.append(s, v);
      b.addEventListener('click', async () => {
        v.textContent = 'suche …';
        const r = await MacOut.list(), cur = MacOut.map[pos], A = MacOut.map[1], B = MacOut.map[2];
        const mark = uid => cur && !cur.kind && cur.uid === uid ? ' ✓' : '';
        menu($('#setBtn'), 'SPEAKERS ' + MacOut.LABEL[pos] + ': Ausgabe', [
          { label: 'Nicht umschalten', sub: 'Der Mac bleibt bei seiner Ausgabe', action: () => { MacOut.choose(pos, null); setMenu(); } },
          ...(r.devices || []).map(d => ({ label: d.name + mark(d.uid), sub: 'Mac-Ausgabe' + (d.uid === r.current ? ' · jetzt aktiv' : ''), action: () => { MacOut.choose(pos, { uid: d.uid, name: d.name }); setMenu(); } })),
          pos === 3 && MacOut.avail ? { label: 'A + B gleichzeitig' + (cur && cur.kind === 'both' ? ' ✓' : ''), sub: A && B ? A.name + ' und ' + B.name : 'erst für A und für B je eine Ausgabe wählen', action: () => { MacOut.choose(pos, { kind: 'both' }); setMenu(); } } : null,
          !MacOut.avail ? { label: 'Mac-Ausgaben nur in der Mac-App', sub: 'App „KAYATO Stereo System“', action: () => setMenu() } : null
        ]);
      });
      m.append(b);
    });
    if (MacOut.err) { const n = document.createElement('p'); n.className = 'setnote'; n.style.color = '#ff8a7a'; n.textContent = MacOut.err; m.append(n); }
    // PHONES of the PD-7700 and CT-737: the headphone output for pre-listening (overlay only)
    const hp = document.createElement('div'); hp.className = 'srch-h'; hp.textContent = 'PHONES (PD-7700, CT-737) → Kopfhörer'; m.append(hp);
    const pb = document.createElement('button'); pb.className = 'opt';
    pb.title = 'Wohin PHONES an CD-Spieler und Kassettendeck spielt: ein eigenes Ausgabegerät zum Vorhören (z. B. AirPods), während die Lautsprecher den Eingang des A-676 spielen' + (MacOut.avail ? '' : ' (nur in der Mac-App)');
    const ps = document.createElement('span'); ps.textContent = 'Kopfhörer';
    const pv = document.createElement('b'); pv.textContent = Phones.dev ? Phones.dev.name : 'keine eigene Ausgabe';
    pb.append(ps, pv);
    pb.addEventListener('click', async () => {
      pv.textContent = 'suche …';
      const r = await MacOut.list(), cur = Phones.dev;
      menu($('#setBtn'), 'PHONES: Kopfhörer-Ausgabe', [
        { label: 'Keine eigene Ausgabe' + (cur ? '' : ' ✓'), sub: 'PHONES spielt mit in der normalen Ausgabe', action: () => { Phones.choose(null); setMenu(); } },
        ...(r.devices || []).map(d => ({ label: d.name + (cur && cur.uid === d.uid ? ' ✓' : ''), sub: 'Mac-Ausgabe' + (d.uid === r.current ? ' · jetzt aktiv' : ''), action: () => { Phones.choose(d); setMenu(); } })),
        !MacOut.avail ? { label: 'Mac-Ausgaben nur in der Mac-App', sub: 'App „KAYATO Stereo System“', action: () => setMenu() } : null
      ]);
    });
    m.append(pb);
    if (Phones.err) { const n = document.createElement('p'); n.className = 'setnote'; n.style.color = '#ff8a7a'; n.textContent = Phones.err; m.append(n); }
    // AUX of the A-676 (FR-23): which sound card input carries the hi-fi stack, and which of its channels
    const hx = document.createElement('div'); hx.className = 'srch-h'; hx.textContent = 'A-676 AUX ← Soundkarten-Eingang'; m.append(hx);
    const xb = document.createElement('button'); xb.className = 'opt';
    xb.title = 'Woher AUX am INPUT SELECTOR spielt: ein Eingangsgerät des Macs, an dem eine Hi-Fi-Anlage hängt' + (Aux.avail ? '' : ' (nur in der Mac-App)');
    const xs = document.createElement('span'); xs.textContent = 'Gerät';
    const xv = document.createElement('b'); xv.textContent = Aux.st.uid ? Aux.st.name : 'keins gewählt';
    xb.append(xs, xv);
    const xc = document.createElement('button'); xc.className = 'opt'; xc.title = 'Welche Eingänge des Geräts AUX spielt: ein Paar (links/rechts) oder ein Kanal auf beiden Seiten';
    const xcs = document.createElement('span'); xcs.textContent = 'Kanäle';
    const xcv = document.createElement('b'); xcv.textContent = Aux.chLabel();
    xc.append(xcs, xcv); xc.disabled = !Aux.st.uid;
    const chMenu = n => {
      const it = [], mark = (a, b) => Aux.st.a === a && Aux.st.b === b ? ' ✓' : '';
      for (let a = 1; a + 1 <= n; a += 2) it.push({ label: 'Kanäle ' + a + '/' + (a + 1) + mark(a, a + 1), sub: 'Eingang ' + a + ' links, ' + (a + 1) + ' rechts', action: () => { Aux.setCh(a, a + 1); setMenu(); } });
      for (let a = 1; a <= n; a++) it.push({ label: 'Kanal ' + a + ' (mono)' + mark(a, a), sub: 'auf beiden Seiten', action: () => { Aux.setCh(a, a); setMenu(); } });
      menu($('#setBtn'), 'AUX: Kanäle von ' + Aux.st.name, it);
    };
    xb.addEventListener('click', async () => {
      xv.textContent = 'suche …';
      const r = await Aux.list();
      menu($('#setBtn'), 'AUX: Soundkarten-Eingang', [
        { label: 'Keins' + (Aux.st.uid ? '' : ' ✓'), sub: 'AUX bleibt stumm', action: () => { Aux.choose(null); setMenu(); } },
        ...(r.devices || []).map(d => ({ label: d.name + (Aux.st.uid === d.uid ? ' ✓' : ''), sub: d.ch + (d.ch === 1 ? ' Eingang' : ' Eingänge'), action: () => {
          const keep = Aux.st.a <= d.ch && Aux.st.b <= d.ch;
          Aux.choose(d, keep ? Aux.st.a : d.ch >= 4 ? 3 : 1, keep ? Aux.st.b : d.ch >= 4 ? 4 : Math.min(2, d.ch)); Aux.chans = d.ch; setMenu();
        } })),
        !Aux.avail ? { label: 'Soundkarten nur in der Mac-App', sub: 'App „KAYATO Stereo System“', action: () => setMenu() } : r.err ? { label: 'Liste nicht verfügbar', sub: r.err, action: () => setMenu() } : null
      ]);
    });
    xc.addEventListener('click', async () => {
      if (Aux.chans) return chMenu(Aux.chans);
      const r = await Aux.list(), d = (r.devices || []).find(x => x.uid === Aux.st.uid);
      if (d) { Aux.chans = d.ch; chMenu(d.ch); } else { xcv.textContent = 'Gerät nicht angeschlossen'; }
    });
    const xu = document.createElement('button'); xu.className = 'opt';
    xu.title = 'Spielen: AUX läuft durch Verstärker und Lautsprecher. Nur Anzeige: AUX speist nur die Anzeige des GR-777, etwa ein Mikrofon ohne Rückkopplung';
    const xus = document.createElement('span'); xus.textContent = 'Verwendung';
    const xuv = document.createElement('b'); xuv.textContent = Aux.st.vis ? 'nur Anzeige (GR-777)' : 'spielen';
    xu.append(xus, xuv); xu.disabled = !Aux.st.uid;
    xu.addEventListener('click', () => menu($('#setBtn'), 'AUX: Verwendung', [
      { label: 'Spielen' + (Aux.st.vis ? '' : ' ✓'), sub: 'durch Verstärker, Klangregelung und Lautsprecher', action: () => { Aux.setVis(false); setMenu(); } },
      { label: 'Nur Anzeige (GR-777)' + (Aux.st.vis ? ' ✓' : ''), sub: 'nur das Spektrum, kein Ton: für ein Mikrofon, ohne Rückkopplung', action: () => { Aux.setVis(true); setMenu(); } }
    ]));
    m.append(xb, xc, xu);
    const xn = document.createElement('p'); xn.className = 'setnote';
    xn.textContent = !Aux.st.uid ? 'Am A-676 AUX wählen spielt dann diesen Eingang.' : Aux.err ? Aux.err : Aux.active ? (Aux.st.vis ? 'AUX nur für die Anzeige des GR-777 · Pegel ' : 'AUX spielt jetzt · Pegel ') + (Aux.peak > 0 ? Math.round(20 * Math.log10(Aux.peak)) + ' dBFS' : '−∞') : 'Offen, sobald der A-676 an ist und AUX gewählt ist.';
    if (Aux.err) xn.style.color = '#ff8a7a';
    m.append(xn);
    // IR control and switches through Home Assistant (FR-19): address, token (kept in the keychain by the main process), entities
    const hh = document.createElement('div'); hh.className = 'srch-h'; hh.textContent = 'IR-Steuerung (Home Assistant)'; m.append(hh);
    if (!HA.avail) { const n = document.createElement('p'); n.className = 'setnote'; n.textContent = 'Nur in der Mac-App.'; m.append(n); }
    else {
      const c = HA.cfg || {}, f = document.createElement('div'); f.className = 'hafield'; f.style.padding = '0 10px';
      const field = (label, val, type, tip) => { const l = document.createElement('label'); l.textContent = label; l.title = tip; const i = document.createElement('input'); i.type = type; i.value = val || ''; i.spellcheck = false; i.autocomplete = 'off'; i.title = tip; l.htmlFor = i.id = 'ha-' + label.replace(/\W/g, ''); f.append(l, i); return i; };
      const iu = field('Adresse', c.url, 'url', 'Adresse von Home Assistant, z. B. http://homeassistant.local:8123');
      const it = field('Zugangsschlüssel', '', 'password', 'Langlebiges Zugangstoken aus Home Assistant (Profil → Sicherheit). Wird verschlüsselt im macOS-Schlüsselbund abgelegt und nie angezeigt.');
      it.placeholder = c.hasToken ? 'hinterlegt (leer lassen = behalten)' : 'noch keiner hinterlegt';
      const ir = field('IR-Sender', c.remote, 'text', 'Broadlink in Home Assistant (remote.…)');
      const ip = field('Schaltausgang 1', c.power, 'text', 'Schalter für die erste Taste oben, z. B. die Steckdose der Anlage (switch.…)');
      const imo = field('Schaltausgang 2', c.monitor || '', 'text', 'Schalter für die zweite Taste oben, z. B. die Monitorboxen (switch.…)');
      const np = field('Name Schaltausgang 1', HA.names.power, 'text', 'Beschriftung der Taste für Schaltausgang 1 oben in der Leiste (Vorgabe ANLAGE)');
      const nm = field('Name Schaltausgang 2', HA.names.monitor, 'text', 'Beschriftung der Taste für Schaltausgang 2 oben in der Leiste (Vorgabe MONITOR)');
      np.maxLength = nm.maxLength = 16;
      m.append(f);
      for (const [k, n] of [['power', 1], ['monitor', 2]]) { // each switch key on or off in the bar
        const b = document.createElement('button'); b.className = 'chk'; b.setAttribute('role', 'menuitemcheckbox'); b.id = 'set-show-' + k;
        const mark = () => { b.textContent = 'Schaltausgang ' + n; b.setAttribute('aria-checked', HA.show[k]); }; mark();
        b.title = 'Die Taste für Schaltausgang ' + n + ' oben in der Leiste zeigen oder ausblenden';
        b.addEventListener('click', () => { HA.setShow(k, !HA.show[k]); mark(); }); m.append(b);
      }
      const note = document.createElement('p'); note.className = 'setnote'; note.setAttribute('role', 'status');
      note.textContent = c.hasToken ? 'Schlüssel hinterlegt.' + (HA.power ? ' Anlage jetzt: ' + (HA.power === 'on' ? 'an' : HA.power === 'off' ? 'aus' : HA.power) + '.' : '') : 'Noch kein Schlüssel: in Home Assistant unter Profil → Sicherheit ein langlebiges Zugangstoken erstellen und hier einfügen.';
      if (HA.err) note.textContent += ' ' + HA.err;
      const say = (t, bad) => { note.textContent = t; note.style.color = bad ? '#ff8a7a' : ''; };
      const sv = document.createElement('button'); sv.textContent = 'Speichern'; sv.title = 'Adresse, Schlüssel und Entitäten übernehmen';
      sv.addEventListener('click', async () => {
        HA.setNames({ power: np.value, monitor: nm.value }); np.value = HA.names.power; nm.value = HA.names.monitor; // names stay in the app, not in Home Assistant
        try { HA.cfg = await HA.io.set({ url: iu.value, remote: ir.value, power: ip.value, monitor: imo.value, token: it.value ? it.value : null }); it.value = ''; it.placeholder = HA.cfg.hasToken ? 'hinterlegt (leer lassen = behalten)' : 'noch keiner hinterlegt'; say('Gespeichert.'); HA.ui(); HA.poll(); }
        catch (e) { say(HA.msg(e), true); }
      });
      const ts = document.createElement('button'); ts.textContent = 'Verbindung prüfen'; ts.title = 'Fragt Home Assistant, ob Schlüssel, IR-Sender und Schaltausgänge stimmen; sendet nichts';
      ts.addEventListener('click', async () => {
        say('prüfe …');
        const r = await HA.io.test().catch(e => ({ err: HA.msg(e) }));
        if (!r.ok) say('Keine Verbindung: ' + r.err, true);
        else say('Verbunden. IR-Sender: ' + r.remote + ' · Schaltausgang 1: ' + r.power + ' · Schaltausgang 2: ' + r.monitor + '.', r.remote === 'fehlt' || r.power === 'fehlt' || r.monitor === 'fehlt' || r.remote === 'unavailable');
        HA.poll();
      });
      const del = document.createElement('button'); del.textContent = 'Schlüssel löschen'; del.title = 'Den hinterlegten Zugangsschlüssel aus der App entfernen';
      del.addEventListener('click', async () => { if (!await askYes($('#setBtn'), 'Den Zugangsschlüssel für Home Assistant aus der App löschen?', 'Löschen')) return; HA.cfg = await HA.io.set({ token: '' }); it.placeholder = 'noch keiner hinterlegt'; say('Schlüssel gelöscht.'); HA.power = null; HA.ui(); });
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;padding:2px 10px;flex-wrap:wrap'; row.append(sv, ts, del); m.append(row, note);
      const gl = document.createElement('label'); gl.className = 'setrow'; gl.title = 'Pause zwischen wiederholten IR-Schritten (z. B. mehrere dB an einem Band). Kürzer = schneller; zu kurz, und der GR-777 verschluckt Schritte';
      const gs = document.createElement('span'); gs.textContent = 'IR-Schritt';
      const gr = document.createElement('input'); gr.type = 'range'; gr.className = 'rng'; gr.min = 10; gr.max = 100; gr.step = 5; gr.value = Math.round(HA.st.gap * 100); gr.id = 'set-irgap';
      const go = document.createElement('output'); go.htmlFor = gr.id;
      const gshow = () => { go.textContent = (HA.st.gap).toFixed(2).replace('.', ',') + ' s'; gr.style.setProperty('--p', (gr.value - 10) / 90 * 100 + '%'); };
      gr.addEventListener('input', () => { HA.st.gap = +gr.value / 100; HA.save(); gshow(); });
      gshow(); gl.append(gs, gr, go); m.append(gl);
      const bl = document.createElement('label'); bl.className = 'setrow'; bl.title = 'Pause, bevor der GR-777 eine andere Taste bekommt (anderes Band, Speicher, EQ ein/aus). Kommt sie zu früh, verschluckt er den Druck';
      const bs = document.createElement('span'); bs.textContent = 'Bandwechsel';
      const br = document.createElement('input'); br.type = 'range'; br.className = 'rng'; br.min = 20; br.max = 200; br.step = 10; br.value = Math.round(HA.st.bandGap * 100); br.id = 'set-irband';
      const bo = document.createElement('output'); bo.htmlFor = br.id;
      const bshow = () => { bo.textContent = HA.st.bandGap.toFixed(1).replace('.', ',') + ' s'; br.style.setProperty('--p', (br.value - 20) / 180 * 100 + '%'); };
      br.addEventListener('input', () => { HA.st.bandGap = +br.value / 100; HA.save(); bshow(); });
      bshow(); bl.append(bs, br, bo); m.append(bl);
      const zl = document.createElement('label'); zl.className = 'setrow'; zl.title = 'Wie lange das Steuerpult der Z-5500 einen Pegel (Lautstärke, Sub, Center, Surround) anzeigt. Der erste Druck zeigt den Wert nur; die App schickt dann einen Druck mehr';
      const zs = document.createElement('span'); zs.textContent = 'Z-5500 Anzeige';
      const zr = document.createElement('input'); zr.type = 'range'; zr.className = 'rng'; zr.min = 1; zr.max = 10; zr.step = .5; zr.value = ZS.st.show; zr.id = 'set-zsshow';
      const zo = document.createElement('output'); zo.htmlFor = zr.id;
      const zshow = () => { zo.textContent = String(ZS.st.show).replace('.', ',') + ' s'; zr.style.setProperty('--p', (zr.value - 1) / 9 * 100 + '%'); };
      zr.addEventListener('input', () => { ZS.st.show = +zr.value; ZS.save(); zshow(); });
      zshow(); zl.append(zs, zr, zo); m.append(zl);
    }
  }); m.classList.add('settings'); };
  on('#setBtn', setMenu);
  if (resizable) $('#zoomFit').title = 'Anlage so groß wie der Bildschirm erlaubt (0)';
  // operating notes: a drawer that opens on request
  const notes = $('#notes'), help = $('#helpBtn');
  const showHelp = open => { notes.hidden = !open; document.documentElement.classList.toggle('help-open', open); help.setAttribute('aria-expanded', open); help.textContent = open ? 'Anleitung ◂' : 'Anleitung ▸'; store.set('help', open); if (open) $('#helpClose').focus(); };
  on(help, () => showHelp(notes.hidden));
  on('#helpClose', () => { showHelp(false); help.focus(); });
  showHelp(store.get('help', false));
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
