'use strict';
/* Z-5500: a KAYATO-style front for Logitech Z-5500 speakers, controlled by infrared. Every key of its remote is here; each press sends the learned IR code (device `z5500`)
   through Home Assistant and the Broadlink (js/ha.js). IR has no way back: the display shows what was sent,
   the counters count steps since they were last reset (a click on the display). */
const ZS = {
  st: { input: null, mute: false, sub: 0, cen: 0, sur: 0, vol: 0, show: 4, ...store.get('zs', {}) }, // show: seconds the pod keeps showing a level
  msg: '', msgT: 0, pend: {}, rot: 0,
  save() { store.set('zs', this.st); },
  flash(t, ms = 1500) { this.msg = t; this.msgT = performance.now() + ms; this.ui(); clearTimeout(this.fT); this.fT = setTimeout(() => this.ui(), ms + 20); },
  // one key = one IR code; steps of the same key pressed quickly in a row go out as one call with repeats
  send(cmd, label) {
    if (!HA.ready) { this.flash('HA FEHLT', 2500); return; }
    this.shown = null; // the pod shows something else now
    this.flash(label || cmd.toUpperCase());
    led('#zsLed', true);
    HA.send('z5500', cmd).then(ok => { led('#zsLed', false); if (!ok) this.flash('IR FEHLER', 2500); });
  },
  // the control pod shows a level (VOLUME, SUB, CENTER, SURROUND) at the first press of its + or − and changes it only
  // from the next press on, while the value is still shown. So: one press more when the pod shows
  // another value or nothing (after `show` seconds). Presses in quick succession are added up and go out as one call.
  shown: null, // { k, t }: which level the pod shows, and when the last press of it went out
  CMD: { vol: 'vol', sub: 'sub', cen: 'center', sur: 'surround' },
  step(k, d, label) {
    this.pend[k] = (this.pend[k] || 0) + d;
    this.st[k] += d; this.save();
    this.flash(label + ' ' + (this.st[k] > 0 ? '+' : '') + this.st[k]);
    clearTimeout(this.pend[k + 'T']);
    this.pend[k + 'T'] = setTimeout(() => this.flush(k), 300);
  },
  flush(k) {
    const net = this.pend[k]; this.pend[k] = 0;
    if (!net) return;
    if (!HA.ready) { this.flash('HA FEHLT', 2500); return; }
    const sh = this.shown, awake = sh && sh.k === k && performance.now() - sh.t < (this.st.show || 4) * 1000;
    const n = Math.abs(net) + (awake ? 0 : 1), cmd = this.CMD[k] + (net > 0 ? '_up' : '_down');
    this.shown = { k, t: performance.now() }; // keeps the pod's display from timing out while the call is queued
    led('#zsLed', true);
    HA.send('z5500', cmd, n, .5).then(ok => { this.shown = ok ? { k, t: performance.now() } : null; led('#zsLed', false); if (!ok) this.flash('IR FEHLER', 2500); });
  },
  vol(d) { this.rot += d * 15; $('#zsVolK .cap').style.transform = `rotate(${this.rot}deg)`; this.step('vol', d, 'VOL'); },
  ui() {
    const s = this.st, now = performance.now();
    $('#zsMain').textContent = now < this.msgT ? this.msg : s.mute ? 'MUTE' : s.input ? s.input.toUpperCase() : 'Z-5500';
    const vi = led; vi('#zsViDirect', s.input === 'direct'); vi('#zsViOptical', s.input === 'optical'); vi('#zsViCoax', s.input === 'coax'); vi('#zsViMute', s.mute);
    const sg = v => (v > 0 ? '+' : '') + v;
    for (const id of ['#zsSub', '#zsCen', '#zsSur', '#zsVol']) led(id, true); // the counters always lit
    $('#zsSub').textContent = sg(s.sub); $('#zsCen').textContent = sg(s.cen); $('#zsSur').textContent = sg(s.sur); $('#zsVol').textContent = sg(s.vol);
    nowLine('#zsNow', 'LOGITECH Z-5500 · INFRAROT' + (HA.ready ? '' : ' · ⚙ HOME ASSISTANT EINRICHTEN') + (HA.err ? ' · ' + HA.err : ''));
  },
  init() {
    const s = this.st;
    on('#zsPower', () => this.send('power', 'POWER'));
    for (const k of ['direct', 'optical', 'coax']) on('#zs' + k[0].toUpperCase() + k.slice(1), () => { s.input = k; this.save(); this.send(k, k.toUpperCase()); });
    on('#zsEffect', () => this.send('effect', 'EFFECT'));
    on('#zsSettings', () => this.send('settings', 'SETTINGS'));
    on('#zsTest', () => this.send('test', 'TEST'));
    on('#zsMute', () => { s.mute = !s.mute; this.save(); this.send('mute', s.mute ? 'MUTE' : 'MUTE OFF'); });
    for (const [id, k, l] of [['Sub', 'sub', 'SUB'], ['Cen', 'cen', 'CENTER'], ['Sur', 'sur', 'SURR']]) {
      on('#zs' + id + 'Up', () => this.step(k, 1, l));
      on('#zs' + id + 'Dn', () => this.step(k, -1, l));
    }
    on('#zsVolUp', () => this.vol(1)); on('#zsVolDn', () => this.vol(-1));
    // VOLUME: an endless knob, one step per 15° (drag up/down or along), mouse wheel, arrow keys
    const k = $('#zsVolK'); k.classList.add('ctl'); k.tabIndex = 0; k.setAttribute('role', 'slider'); k.setAttribute('aria-label', 'Lautstärke Z-5500');
    let y0 = null;
    k.addEventListener('pointerdown', e => { y0 = e.clientY - e.clientX; k.setPointerCapture(e.pointerId); });
    k.addEventListener('pointermove', e => { if (y0 == null) return; const d = Math.trunc((y0 - (e.clientY - e.clientX)) / 12); if (d) { y0 -= d * 12; for (let i = 0; i < Math.abs(d); i++) this.vol(Math.sign(d)); } });
    k.addEventListener('pointerup', () => { y0 = null; });
    k.addEventListener('wheel', e => { e.preventDefault(); this.vol(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    k.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); this.vol(1); } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); this.vol(-1); } });
    // a click on the display: counters back to 0 (after setting the Z-5500 by hand)
    on('#zsDisplay', () => { Object.assign(s, { sub: 0, cen: 0, sur: 0, vol: 0 }); this.save(); this.flash('RESET', 900); });
    $('#zsDisplay').title = 'Klick: Zähler auf 0 (die Z-5500 meldet nichts zurück; die Zahlen zählen gesendete Schritte)';
    this.ui();
  }
};
