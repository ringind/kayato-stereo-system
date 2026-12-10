'use strict';
/* The deck's recording head, lossless: while recording, the sound at the head is passed on as interleaved
   stereo float blocks (about 85 ms each); no input counts as silence, so the time on tape stays exact */
class RecTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false; this.N = 4096; this.buf = new Float32Array(this.N * 2); this.n = 0;
    this.port.onmessage = e => {
      if (e.data === 'start') { this.on = true; this.n = 0; }
      else if (e.data === 'stop') { if (this.on) this.flush(); this.on = false; this.port.postMessage({ end: true }); }
    };
  }
  flush() {
    if (!this.n) return;
    const out = this.buf.slice(0, this.n * 2); this.n = 0;
    this.port.postMessage(out, [out.buffer]);
  }
  process(ins) {
    if (!this.on) return true;
    const i = ins[0] || [], L = i[0], R = i[1] || i[0], len = L ? L.length : 128, b = this.buf;
    for (let k = 0; k < len; k++) {
      b[this.n * 2] = L ? L[k] : 0; b[this.n * 2 + 1] = R ? R[k] : 0;
      if (++this.n === this.N) this.flush();
    }
    return true;
  }
}
registerProcessor('rec-tap', RecTap);
