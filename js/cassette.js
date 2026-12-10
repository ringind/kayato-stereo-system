'use strict';
/* The compact cassette seen through the CT-737's door, drawn like a photo on a canvas, to real proportions
   (100.4 x 63.8 mm): shell with screws, printed label with the handwritten title and the side letter, and the
   window with both tape packs and the toothed hubs on the deck's spindles. The packs grow and shrink with the
   tape position, the hubs turn at the speed the tape really runs (fast winding blurs them).
   Shell, label and window glass are painted once per cassette; each frame only redraws packs and hubs. */
const TAU = Math.PI * 2;
const Cass = {
  W: 312, H: 146, S: 2.95, X0: 8.5, Y0: 7, // css px of the view; px per mm; where the cassette sits
  HUB: 9.6, PACK: 21.5, // radius of the empty hub and of a full C60 pack, mm
  hubs: [[29, 26], [71.4, 26]], win: [19.5, 16.5, 61.4, 19, 3], // window x, y, w, h, corner (mm)
  look: {
    Normal: { shell: ['#17171a', '#0c0c0e'], label: ['#f1e9d6', '#e4d9bf'], band: '#b8322a', band2: '#e8a33a', ink: '#24346e', print: '#3a3328', type: 'TYPE I · NORMAL POSITION' },
    CrO2: { shell: ['#25272d', '#14161a'], label: ['#f4f5f7', '#dfe2e8'], band: '#1f4f9a', band2: '#7aa6dc', ink: '#1b2350', print: '#262a33', type: 'TYPE II · HIGH POSITION CrO₂' },
    Metal: { shell: ['#141416', '#08080a'], label: ['#c9ccd1', '#8e939b'], band: '#1d1d20', band2: '#c8a24a', ink: '#141418', print: '#1a1a1c', type: 'TYPE IV · METAL POSITION' }
  },
  init(cv) {
    this.cv = cv; this.k = 3; cv.width = this.W * this.k; cv.height = this.H * this.k;
    this.g = cv.getContext('2d');
    if (document.fonts) document.fonts.load("20px 'Caveat'").then(() => { this.key = null; this.last = null; }).catch(() => {});
  },
  layer() { const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext('2d'); this.mm(g); return [c, g]; },
  mm(g) { g.setTransform(this.k * this.S, 0, 0, this.k * this.S, this.k * this.X0, this.k * this.Y0); }, // draw in millimetres
  rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); },
  rand(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; },
  hash(t) { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; },

  // ---- painted once per cassette
  build(c) {
    const L = this.look[c.type] || this.look.Normal, rnd = this.rand(this.hash(c.name + c.type));
    const [win] = [this.win], [wx, wy, ww, wh, wr] = win;
    // behind the window: the far window and the clear slip sheets, dimly lit inside the deck
    const [back, b] = this.layer();
    let gr = b.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#2b2c30'); gr.addColorStop(.5, '#38393e'); gr.addColorStop(1, '#232428');
    b.fillStyle = gr; b.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    b.strokeStyle = 'rgba(255,255,255,.035)'; b.lineWidth = .12;
    for (let x = wx; x < wx + ww; x += .9) { b.beginPath(); b.moveTo(x, wy); b.lineTo(x + 3, wy + wh); b.stroke(); } // liner texture
    // in front: shell, label with the window cut out, glass
    const [front, f] = this.layer();
    gr = f.createLinearGradient(0, 0, 0, 63.8); gr.addColorStop(0, L.shell[0]); gr.addColorStop(1, L.shell[1]);
    f.fillStyle = gr; this.rr(f, 0, 0, 100.4, 63.8, 3); f.fill();
    f.strokeStyle = 'rgba(255,255,255,.16)'; f.lineWidth = .35; this.rr(f, .3, .3, 99.8, 63.2, 2.8); f.stroke(); // moulded edge catching the light
    f.fillStyle = 'rgba(255,255,255,.018)'; for (let i = 0; i < 900; i++) f.fillRect(rnd() * 100, rnd() * 63, .25, .25); // matte plastic grain
    for (const [x, y] of [[3.6, 3.6], [96.8, 3.6], [50.2, 58]]) this.screw(f, x, y, rnd() * 3);
    // label
    gr = f.createLinearGradient(0, 4, 0, 42); gr.addColorStop(0, L.label[0]); gr.addColorStop(1, L.label[1]);
    f.fillStyle = gr; this.rr(f, 7, 4, 86.4, 38, 1.2); f.fill();
    if (c.type === 'Metal') { for (let y = 4; y < 36; y += .22) { f.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '40,40,40'},${.04 + rnd() * .06})`; f.fillRect(7, y, 86.4, .11); } } // brushed foil
    f.fillStyle = L.band; f.fillRect(7, 36.2, 86.4, 3.2); f.fillStyle = L.band2; f.fillRect(7, 39.4, 86.4, 1.1);
    f.fillStyle = 'rgba(255,255,255,.85)'; f.font = '700 2.1px "Archivo Narrow", sans-serif'; f.textBaseline = 'middle';
    f.fillText(L.type, 22, 37.9); f.textAlign = 'right'; f.fillText(c.len > 1800 ? 'SPOTIFY  ·  ' + Math.round(c.len / 60) + ' MIN' : 'C60  ·  30 MIN', 91.5, 37.9); f.textAlign = 'left';
    // side letter and writing lines
    f.fillStyle = L.print; f.font = '900 7.2px "Archivo Black", sans-serif'; f.fillText(c.side, 9.6, 10.2);
    f.strokeStyle = L.print; f.globalAlpha = .55; f.lineWidth = .18; this.rr(f, 8.8, 6, 6.6, 8.6, .6); f.stroke();
    for (const y of [10.6, 14.6]) { f.beginPath(); f.moveTo(18, y); f.lineTo(90.8, y); f.stroke(); }
    f.globalAlpha = 1;
    f.font = '600 1.7px "Archivo Narrow", sans-serif'; f.fillStyle = L.print; f.fillText('SIDE', 9.3, 15.9);
    // the title, written by hand
    const title = this.title(c);
    f.save(); f.translate(19, 9.7); f.rotate(-.012); f.fillStyle = L.ink; f.globalAlpha = .9;
    let fs = 5.2; f.font = `600 ${fs}px Caveat, "Segoe Print", cursive`;
    while (f.measureText(title).width > 70 && fs > 3) { fs -= .2; f.font = `600 ${fs}px Caveat, "Segoe Print", cursive`; }
    f.fillText(title, 0, 0); f.restore();
    // window: cut out, framed, scale printed on the glass, glare on top
    f.save(); f.globalCompositeOperation = 'destination-out'; this.rr(f, wx, wy, ww, wh, wr); f.fill(); f.restore();
    f.strokeStyle = 'rgba(0,0,0,.55)'; f.lineWidth = .5; this.rr(f, wx, wy, ww, wh, wr); f.stroke();
    f.strokeStyle = 'rgba(255,255,255,.12)'; f.lineWidth = .25; this.rr(f, wx + .35, wy + .35, ww - .7, wh - .7, wr - .3); f.stroke();
    f.fillStyle = 'rgba(255,255,255,.4)'; f.font = '600 1.4px "Archivo Narrow", sans-serif'; f.textAlign = 'center';
    for (let i = 0; i <= 6; i++) { const x = 41 + i * 3.4; f.fillRect(x - .07, wy + wh - (i % 3 ? 1.1 : 1.8), .14, i % 3 ? 1.1 : 1.8); if (!(i % 3)) f.fillText(String(i * 10), x, wy + wh - 2.8); }
    f.textAlign = 'left';
    f.save(); this.rr(f, wx, wy, ww, wh, wr); f.clip();
    gr = f.createLinearGradient(wx, wy, wx + ww * .55, wy + wh); gr.addColorStop(0, 'rgba(255,255,255,.13)'); gr.addColorStop(.45, 'rgba(255,255,255,.035)'); gr.addColorStop(.46, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.02)');
    f.fillStyle = gr; f.fillRect(wx, wy, ww, wh);
    f.fillStyle = 'rgba(255,255,255,.04)'; f.beginPath(); f.moveTo(wx + 36, wy); f.lineTo(wx + 39, wy); f.lineTo(wx + 33, wy + wh); f.lineTo(wx + 30, wy + wh); f.fill(); // a second, narrow reflection
    f.restore();
    // light from above inside the deck, fading downwards
    f.setTransform(1, 0, 0, 1, 0, 0);
    gr = f.createLinearGradient(0, 0, 0, this.cv.height); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)');
    f.globalCompositeOperation = 'source-atop'; f.fillStyle = gr; f.fillRect(0, 0, this.cv.width, this.cv.height);
    // the pack texture: wound layers, a little uneven, one set per cassette
    const rings = []; for (let i = 0; i < 26; i++) rings.push([this.HUB + rnd() * (this.PACK - this.HUB), rnd() > .5 ? 1 : 0, .03 + rnd() * .07]);
    return { back, front, rings };
  },
  // what is written on the label: the user's own text, else the name of a recorded tape; a blank one stays empty
  title(c) { return c.label != null ? c.label : c.blank ? '' : c.name; },
  screw(g, x, y, a) {
    let gr = g.createRadialGradient(x - .4, y - .4, .1, x, y, 1.5); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(.6, '#8a8a8a'); gr.addColorStop(1, '#3c3c3c');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 1.4, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = .3; g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(-.9, 0); g.lineTo(.9, 0); g.moveTo(0, -.9); g.lineTo(0, .9); g.stroke(); g.restore();
  },

  // ---- each frame: packs and hubs
  pack(g, x, y, r, a, art) {
    if (r <= this.HUB + .05) return;
    let gr = g.createRadialGradient(x, y, this.HUB, x, y, r);
    gr.addColorStop(0, '#1d130c'); gr.addColorStop(.6, '#2c1e14'); gr.addColorStop(1, '#3d2b1e');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x, y, this.HUB, 0, TAU, true); g.fill();
    for (const [rr, light, al] of art.rings) if (rr < r - .15) { g.lineWidth = .08 + al; g.strokeStyle = light ? `rgba(200,160,120,${al * 1.4})` : `rgba(0,0,0,${al * 2})`; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.stroke(); }
    // the tape edges shine where the light from above falls on them: a soft band, fixed to the light, not the pack
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x, y, this.HUB, 0, TAU, true); g.clip();
    gr = g.createLinearGradient(x - r, y - r, x + r * .4, y + r * .6);
    gr.addColorStop(0, 'rgba(255,228,196,.03)'); gr.addColorStop(.32, 'rgba(255,228,196,.26)'); gr.addColorStop(.5, 'rgba(255,228,196,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.18)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
    g.strokeStyle = 'rgba(210,170,130,.3)'; g.lineWidth = .22; g.beginPath(); g.arc(x, y, r - .1, 0, TAU); g.stroke();
  },
  hub(g, x, y, a, blur) {
    let gr = g.createRadialGradient(x - 2, y - 2, 1, x, y, this.HUB);
    gr.addColorStop(0, '#fbfaf6'); gr.addColorStop(.75, '#e2dfd6'); gr.addColorStop(1, '#b9b5aa');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, this.HUB, 0, TAU); g.arc(x, y, 5.3, 0, TAU, true); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = .15; g.beginPath(); g.arc(x, y, this.HUB - .08, 0, TAU); g.stroke();
    // the hole: the deck's spindle inside, shadowed
    gr = g.createRadialGradient(x, y, 2, x, y, 5.3); gr.addColorStop(0, '#2a2a2c'); gr.addColorStop(1, '#050506');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 5.3, 0, TAU); g.fill();
    g.save(); g.translate(x, y);
    const sharp = 1 - blur;
    if (blur > 0) { // fast winding: teeth and keys smear into rings
      g.globalAlpha = blur * .75; g.strokeStyle = '#cfcbc1'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 4.7, 0, TAU); g.stroke();
      g.strokeStyle = '#77787c'; g.lineWidth = .8; g.beginPath(); g.arc(0, 0, 3.8, 0, TAU); g.stroke();
      g.fillStyle = '#7d7f83'; g.beginPath(); g.arc(0, 0, 3.1, 0, TAU); g.fill(); g.globalAlpha = 1;
    }
    g.rotate(a);
    if (sharp > 0) {
      g.globalAlpha = sharp;
      for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.fillStyle = '#e9e6de'; g.fillRect(-.7, -5.4, 1.4, 1.4); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-.7, -4.1, 1.4, .13); } // hub teeth
      gr = g.createRadialGradient(-.9, -.9, .3, 0, 0, 3.6); gr.addColorStop(0, '#c9cacd'); gr.addColorStop(1, '#55575b');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 3.1, 0, TAU); g.fill(); // spindle
      g.fillStyle = '#8d8f93'; for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.fillRect(-.4, -4, .8, 1.2); } // its drive keys
      g.fillStyle = '#2d2e31'; g.beginPath(); g.arc(0, 0, .9, 0, TAU); g.fill();
      g.globalAlpha = 1;
    }
    g.fillStyle = `rgba(60,55,48,${.55 * sharp + .15})`; g.fillRect(7.1, -.5, 2.3, 1); // the leader clamp in the hub
    g.restore();
  },
  // r: pack radii [left, right] in mm, a: hub angles [left, right] in rad, w: their turn per frame (for the blur)
  draw(c, r, a, w) {
    if (!this.g || !c) return;
    const key = c.type + '|' + this.title(c) + '|' + c.side;
    if (key !== this.key) { this.art = this.build(c); this.key = key; this.last = null; }
    const st = r.map(v => v.toFixed(2)).join() + a.map(v => v.toFixed(3)).join() + w.map(v => v > .2 ? 1 : 0).join();
    if (st === this.last) return; this.last = st;
    const g = this.g, art = this.art, [wx, wy, ww, wh, wr] = this.win;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.drawImage(art.back, 0, 0);
    this.mm(g); g.save(); this.rr(g, wx, wy, ww, wh, wr); g.clip();
    this.hubs.forEach(([x, y], i) => { this.pack(g, x, y, r[i], a[i], art); this.hub(g, x, y, a[i], clamp((Math.abs(w[i]) - .18) / .5, 0, 1)); });
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(art.front, 0, 0);
  }
};
