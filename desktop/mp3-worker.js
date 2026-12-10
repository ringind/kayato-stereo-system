'use strict';
/* MP3 encoder for one tape recording (docs/adr/0003): runs in its own worker thread, so encoding never holds up the
   main process (which also passes the Mac sound on to the page). Gets interleaved stereo Float32 PCM in messages,
   writes MP3 at 320 kbit/s to the .part file, answers { done, ok } after { end }. ID3v2 tag with title and album. */
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs');

(async () => {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const { rate, tmp, title, album } = workerData;
  const enc = new Mp3Encoder(2, rate, 320);
  const fd = fs.openSync(tmp, 'w');
  fs.writeSync(fd, id3(title, album));
  const BLOCK = 1152 * 8;
  let ok = true;
  const write = b => { if (b && b.length) fs.writeSync(fd, Buffer.from(b.buffer, b.byteOffset, b.length)); };
  const s16 = x => (x = x < -1 ? -1 : x > 1 ? 1 : x, x < 0 ? x * 32768 : x * 32767);
  parentPort.on('message', m => {
    try {
      if (m.pcm) {
        const f = m.pcm, n = f.length >> 1, L = new Int16Array(n), R = new Int16Array(n);
        for (let i = 0, k = 0; i < n; i++, k += 2) { L[i] = s16(f[k]); R[i] = s16(f[k + 1]); }
        for (let i = 0; i < n; i += BLOCK) write(enc.encodeBuffer(L.subarray(i, i + BLOCK), R.subarray(i, i + BLOCK)));
      } else if (m.end) {
        write(enc.flush()); fs.closeSync(fd);
        parentPort.postMessage({ done: true, ok });
      }
    } catch (e) { ok = false; try { fs.closeSync(fd); } catch (err) {} parentPort.postMessage({ done: true, ok: false, err: String(e) }); }
  });
  parentPort.postMessage({ ready: true });
})().catch(e => parentPort.postMessage({ done: true, ok: false, err: String(e) }));

// a minimal ID3v2.3 tag: TIT2 (title) and TALB (album), UTF-16 text
function id3(title, album) {
  const frame = (id, text) => {
    const t = Buffer.concat([Buffer.from([1, 0xff, 0xfe]), Buffer.from(String(text), 'utf16le')]);
    const h = Buffer.alloc(10); h.write(id, 0, 'latin1'); h.writeUInt32BE(t.length, 4);
    return Buffer.concat([h, t]);
  };
  const body = Buffer.concat([frame('TIT2', title), frame('TALB', album)]);
  const n = body.length, h = Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, (n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]);
  return Buffer.concat([h, body]);
}
