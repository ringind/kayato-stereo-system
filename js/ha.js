'use strict';
/* IR control of the hi-fi units and two switches, through Home Assistant (FR-19..FR-22, docs/adr/0008):
   ANLAGE switches its socket, IR sends learned commands of the PD-7700 and the GR-777 through the Broadlink.
   The token stays in the main process; this side only asks. `io` is the way there (tests put a stand-in in its place). */
const HA = {
  io: window.kayato && window.kayato.ha || null,
  st: { gap: .3, bandGap: 1, base: 'mem_e', ...store.get('haIr', {}) }, // pause between repeated IR steps (s); pause before another key of the GR-777 (s); how ABGLEICH starts (memory E flat, or all bands down)
  names: { power: 'ANLAGE', monitor: 'MONITOR', ...store.get('haNames', {}) }, // labels of the two switch keys (⚙)
  setNames(v) { for (const k of ['power', 'monitor']) { const t = String(v[k] || '').trim().slice(0, 16); this.names[k] = t || (k === 'power' ? 'ANLAGE' : 'MONITOR'); } store.set('haNames', this.names); this.ui(); },
  show: { power: true, monitor: true, ...store.get('haShow', {}) }, // which switch keys stand in the bar (⚙)
  setShow(k, v) { this.show[k] = !!v; store.set('haShow', this.show); this.ui(); },
  cfg: null, power: null, mon: null, err: '', busy: 0, // power: ANLAGE (the stack's socket), mon: MONITOR (second switch)
  get avail() { return !!this.io; },
  get ready() { return !!(this.io && this.cfg && this.cfg.hasToken); },
  save() { store.set('haIr', this.st); },
  async load() {
    if (!this.io) return;
    try { this.cfg = await this.io.get(); } catch (e) { this.err = e.message; }
    this.ui(); if (this.ready) this.poll();
  },
  // one queue for everything sent: commands reach the devices in the order they were given
  q: Promise.resolve(),
  send(device, command, n = 1, gap) {
    if (!this.ready) { this.err = 'Home Assistant nicht eingerichtet (⚙ → IR-Steuerung)'; this.ui(); return Promise.resolve(false); }
    this.busy++; this.ui();
    // the GR-777 drops a key that follows another key too soon;
    // repeats of the same key 0.3 s apart are fine. So: wait before a different key of the GR-777.
    const run = async () => {
      const key = device + '/' + command, l = this.last && this.last.dev === 'gr777' && device === 'gr777' ? this.last : null;
      const wait = l ? l.t + (l.key !== key ? this.st.bandGap : this.st.gap) * 1000 - performance.now() : 0;
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      return this.io.ir(device, command, n, gap == null ? this.st.gap : gap).finally(() => { this.last = { dev: device, key, t: performance.now() }; });
    };
    const go = () => run()
      .then(() => { this.err = ''; return true; }, e => { this.err = 'IR: ' + this.msg(e); return false; })
      .finally(() => { this.busy--; this.ui(); });
    return (this.q = this.q.then(go, go));
  },
  msg(e) { return String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); },
  async poll() {
    clearTimeout(this.pT);
    if (!this.ready) return;
    try { this.power = await this.io.power(null); this.err = this.err.startsWith('ANLAGE') ? '' : this.err; }
    catch (e) { this.power = null; this.err = 'ANLAGE: ' + this.msg(e); }
    if (this.show.monitor) try { this.mon = await this.io.power(null, 'monitor'); this.err = this.err.startsWith('MONITOR') ? '' : this.err; }
    catch (e) { this.mon = null; this.err = 'MONITOR: ' + this.msg(e); }
    this.ui();
    this.pT = setTimeout(() => this.poll(), document.hidden ? 120000 : 30000);
  },
  async toggle() {
    if (this.switching) return; // one switching at a time
    if (!this.ready) { this.err = 'Home Assistant nicht eingerichtet (⚙ → IR-Steuerung)'; this.ui(); $('#setBtn').click(); return; }
    const on = this.power !== 'on';
    this.switching = true;
    try { this.power = await this.io.power(on); this.err = ''; } catch (e) { this.err = 'ANLAGE: ' + this.msg(e); }
    finally { this.switching = false; }
    this.ui();
  },
  async toggleMon() { // MONITOR: the second switch, e.g. studio monitors
    if (this.monSwitching) return;
    if (!this.ready) { this.err = 'Home Assistant nicht eingerichtet (⚙ → IR-Steuerung)'; this.ui(); $('#setBtn').click(); return; }
    const on = this.mon !== 'on';
    this.monSwitching = true; this.ui();
    try { this.mon = await this.io.power(on, 'monitor'); this.err = ''; } catch (e) { this.err = 'MONITOR: ' + this.msg(e); }
    finally { this.monSwitching = false; }
    this.ui();
  },
  ui() {
    const b = $('#haBtn'); if (!b) return;
    b.hidden = !this.avail || !this.show.power;
    led('#haLed', this.power === 'on'); $('#haName').textContent = this.names.power;
    b.classList.toggle('busy', this.busy > 0);
    b.title = 'Hi-Fi-Anlage ein-/ausschalten (Steckdose über Home Assistant)' +
      (!this.ready ? ' · noch nicht eingerichtet: ⚙ → IR-Steuerung' : this.power ? ' · jetzt: ' + (this.power === 'on' ? 'an' : this.power === 'off' ? 'aus' : this.power) : '') +
      (this.err ? '\n' + this.err : '');
    b.classList.toggle('err', !!this.err && !this.err.startsWith('MONITOR'));
    const m = $('#haMonBtn');
    if (m) {
      m.hidden = !this.avail || !this.show.monitor; led('#haMonLed', this.mon === 'on'); $('#haMonName').textContent = this.names.monitor;
      m.classList.toggle('busy', !!this.monSwitching);
      m.title = 'Monitorboxen ein-/ausschalten (über Home Assistant)' +
        (!this.ready ? ' · noch nicht eingerichtet: ⚙ → IR-Steuerung' : this.mon ? ' · jetzt: ' + (this.mon === 'on' ? 'an' : this.mon === 'off' ? 'aus' : this.mon) : '') +
        (this.err.startsWith('MONITOR') ? '\n' + this.err : '');
      m.classList.toggle('err', this.err.startsWith('MONITOR'));
    }
    if (typeof EQ !== 'undefined' && EQ.st.ir && EQ.cL) EQ.ui();
    if (typeof ZS !== 'undefined' && $('#zsNow')) ZS.ui();
  },
  init() {
    on('#haBtn', () => this.toggle());
    on('#haMonBtn', () => this.toggleMon());
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.ready) this.poll(); });
    this.ui(); this.load();
  }
};
