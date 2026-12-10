'use strict';
/* Pitch shifter for the PDL-50 (KEY, FINE and SLOW), synchronised overlap-add (SOLA):
   a read head glides through a delay line at `ratio` times the speed, so the pitch moves and the tempo stays.
   When the head runs out of room it jumps by about 50 ms, to the spot where the waveform matches best
   (cross-correlation over the next 20 ms), and the old and new head crossfade there. Because both heads
   carry nearly the same wave at the seam, there is no warble or phasing as with a blind two-head shifter.
   Reads interpolate with a cubic (Catmull-Rom) curve, which keeps the treble clean. */
class PitchShift extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'ratio', defaultValue: 1, minValue: .25, maxValue: 4, automationRate: 'k-rate' }]; }
  constructor() {
    super();
    const sr = sampleRate;
    this.N = 1 << 15; this.M = this.N - 1;
    this.buf = [new Float32Array(this.N), new Float32Array(this.N)]; this.mono = new Float32Array(this.N);
    this.X = Math.round(sr * .020);  // crossfade and compare length
    this.L = Math.round(sr * .050);  // jump length (one grain)
    this.S = Math.round(sr * .012);  // search either side of the jump target
    this.ref = new Float32Array(this.X);
    this.w = 0; this.d = -1; this.d2 = 0; this.fk = -1;
  }
  floor(r) { return Math.ceil(r * this.X) + 8; } // a head this far back can read X samples ahead at speed r
  base(r) { return this.floor(r) + this.S; }
  read(b, pos) { // Catmull-Rom between b[k] and b[k+1]
    const k = Math.floor(pos), t = pos - k, M = this.M;
    const y0 = b[(k - 1) & M], y1 = b[k & M], y2 = b[(k + 1) & M], y3 = b[(k + 2) & M];
    return y1 + .5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0)));
  }
  // best delay near `centre`: the one whose next X samples (read at speed r) match the current head's
  seek(centre, r) {
    const m = this.mono, M = this.M, X = this.X, w = this.w, ref = this.ref, st = 2;
    const p0 = w - this.d;
    for (let k = 0; k < X; k += st) ref[k] = m[Math.round(p0 + k * r) & M];
    const lo = Math.max(this.floor(r), Math.round(centre - this.S)), hi = Math.min(this.N - X * 4 - 16, Math.round(centre + this.S));
    const score = c => {
      let xy = 0, yy = 1e-9; const p = w - c;
      for (let k = 0; k < X; k += st) { const y = m[Math.round(p + k * r) & M]; xy += ref[k] * y; yy += y * y; }
      return xy / Math.sqrt(yy);
    };
    let best = Math.round(centre), bs = -Infinity;
    for (let c = lo; c <= hi; c += 2) { const s = score(c); if (s > bs) { bs = s; best = c; } }
    for (let c = Math.max(lo, best - 2); c <= Math.min(hi, best + 2); c++) { const s = score(c); if (s > bs) { bs = s; best = c; } }
    return best + (this.d - Math.floor(this.d)); // keep the fractional part: no click from a sub-sample jump
  }
  process(ins, outs, p) {
    const inp = ins[0] || [], o = outs[0], n = o[0].length, M = this.M, X = this.X, L = this.L;
    const r = p.ratio[0], i0 = inp[0], i1 = inp[1] || inp[0], b0 = this.buf[0], b1 = this.buf[1];
    const o0 = o[0], o1 = o[1] || o[0], step = 1 - r, B = this.base(r);
    if (this.d < 0) this.d = B + L / 2;
    for (let k = 0; k < n; k++) {
      const w = this.w + 1; this.w = w;
      const a = i0 ? i0[k] : 0, c = i1 ? i1[k] : 0;
      b0[w & M] = a; b1[w & M] = c; this.mono[w & M] = a + c;
      if (this.fk < 0) { // time to jump? up: the head catches up with the writer; down: it falls too far behind
        const d = this.d;
        if (r > 1 && d <= B - this.S) { this.d2 = this.seek(B + L, r); this.fk = 0; }
        else if (r < 1 && d >= B + L + this.S) { this.d2 = this.seek(B, r); this.fk = 0; }
        else if (d < this.floor(r) || d > this.N - X * 4) { this.d = B + L / 2; } // ratio changed a lot: start over
      }
      const p1 = w - this.d;
      let l = this.read(b0, p1), rr = this.read(b1, p1);
      if (this.fk >= 0) {
        const g = Math.sin(Math.PI / 2 * (this.fk + .5) / X) ** 2, p2 = w - this.d2; // sin² + cos²: weights add up to one
        l += g * (this.read(b0, p2) - l); rr += g * (this.read(b1, p2) - rr);
        this.d2 += step;
        if (++this.fk >= X) { this.d = this.d2; this.fk = -1; }
      }
      o0[k] = l; if (o1 !== o0) o1[k] = rr;
      this.d += step;
    }
    return true;
  }
}
registerProcessor('pitch-shift', PitchShift);
