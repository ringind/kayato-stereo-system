'use strict';
/* Mac sound from the overlay's tap helper: a ring buffer, kept about 40 ms full, read with a gently adjusted rate
   (converts the tap's sample rate to the page's and absorbs the small clock difference) */
class MacIn extends AudioWorkletProcessor {
  constructor() {
    super();
    this.N = 1 << 16; this.M = this.N - 1;
    this.L = new Float32Array(this.N); this.R = new Float32Array(this.N);
    this.w = 0; this.r = 0; this.rate = sampleRate; this.run = false; this.drift = 1;
    this.stat = { under: 0, jump: 0, minFill: 1e9, maxFill: 0, blocks: 0 }; // reported once a second (diagnosis)
    this.port.onmessage = e => {
      const p = e.data && e.data.port;
      if (p) p.onmessage = m => this.push(m.data); // the overlay's main process writes here directly
      if (e.data && e.data.resync && this.w - this.r > this.target()) this.r = this.w - this.target(); // after a pause of the output (device switch): drop what piled up
    };
  }
  push(d) {
    if (d instanceof Float32Array) {
      const n = d.length >> 1, { L, R, M } = this;
      for (let i = 0; i < n; i++) { L[(this.w + i) & M] = d[2 * i]; R[(this.w + i) & M] = d[2 * i + 1]; }
      this.w += n;
      if (this.w - this.r > this.N - 4096) this.r = this.w - this.target(); // fell far behind: drop the backlog
    } else if (d && d.rate) this.rate = d.rate;
  }
  target() { return this.rate * .04; }
  process(_, outs) {
    const o = outs[0], a = o[0], b = o[1] || o[0], n = a.length, fill = this.w - this.r, tgt = this.target();
    if (!this.run) { if (fill < tgt) return true; this.run = true; }
    const st = this.stat; st.blocks++; st.minFill = Math.min(st.minFill, fill); st.maxFill = Math.max(st.maxFill, fill);
    if (st.blocks >= sampleRate / 128) { this.port.postMessage({ stat: { ...st, rate: this.rate, ctx: sampleRate, drift: this.drift } }); this.stat = { under: 0, jump: 0, minFill: 1e9, maxFill: 0, blocks: 0 }; }
    if (fill < 4) { this.run = false; st.under++; return true; } // ran dry: wait until the buffer refills
    if (fill > tgt * 6) { this.r = this.w - tgt; st.jump++; } // too much delay piled up: catch up at once
    const want = 1 + Math.max(-.005, Math.min(.005, (fill - tgt) / tgt * .002));
    this.drift += (want - this.drift) * .02;
    const step = this.rate / sampleRate * this.drift, { L, R, M } = this;
    let r = this.r;
    for (let i = 0; i < n; i++) {
      const k = Math.floor(r), f = r - k, k0 = k & M, k1 = (k + 1) & M;
      a[i] = L[k0] + (L[k1] - L[k0]) * f; b[i] = R[k0] + (R[k1] - R[k0]) * f;
      r += step;
      if (r >= this.w - 1) { r = this.w - 1; }
    }
    this.r = r;
    return true;
  }
}
registerProcessor('mac-in', MacIn);
