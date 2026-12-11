#!/usr/bin/env node
/* Tests the app's local service (desktop/server.js) with plain Node, without the app and without network:
   static files, path checks, Spotify data (local only, file mode 0600), a full MP3 recording round, reuse of a
   running service on the same port. Requirements: FR-2, FR-3, FR-4, NFR-2 (docs/requirements.md).
   Usage: node tests/server.test.mjs   (exit code 1 on failure) */
import { createRequire } from 'module';
import { mkdtempSync, statSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { createService } = createRequire(import.meta.url)(join(root, 'desktop', 'server.js'));
let failed = 0, passed = 0;
const ok = (name, pass, got) => { pass ? passed++ : failed++; console.log(`  ${pass ? '✓' : '✗'} ${name}${!pass && got !== undefined ? '  → ' + JSON.stringify(got) : ''}`); };

const tmp = mkdtempSync(join(tmpdir(), 'kayato-test-'));
const svc = createService({ root, recDir: join(tmp, 'rec'), spFile: join(tmp, 'sp', 'spotify.json'), fetch: async () => { throw new Error('offline'); } });
const { port, own } = await svc.listen(0);
const base = `http://127.0.0.1:${port}`;
console.log('Lokaler Dienst (desktop/server.js)');
try {
  ok('listens itself', own && port > 0);
  ok('ping', (await (await fetch(base + '/api/ping')).json()).ok === true);
  const idx = await fetch(base + '/');
  ok('serves index.html', idx.ok && /text\/html/.test(idx.headers.get('content-type')) && (await idx.text()).includes('KAYATO'));
  const css = await fetch(base + '/fonts/fonts.css');
  ok('serves the local fonts', css.ok && (await css.text()).includes('@font-face'));
  ok('no access outside the folder', [403, 404].includes((await fetch(base + '/..%2f..%2fetc%2fpasswd')).status));
  ok('station homepage: only TuneIn station IDs', (await fetch(base + '/api/ti/home?id=x')).status === 400);
  ok('unknown stream is not forwarded', (await fetch(base + '/api/stream?u=' + encodeURIComponent('http://example.com/x'))).status === 403);
  ok('Spotify: foreign page refused', (await fetch(base + '/api/spotify', { headers: { Origin: 'https://evil.example' } })).status === 403);
  await fetch(base + '/api/spotify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cid: 'x'.repeat(32), evil: 1 }) });
  const sp = await (await fetch(base + '/api/spotify')).json();
  ok('Spotify: saved, known fields only', sp.cid === 'x'.repeat(32) && !('evil' in sp), sp);
  ok('Spotify file readable by the user only (0600)', (statSync(join(tmp, 'sp', 'spotify.json')).mode & 0o777) === 0o600);
  // recording: 2 s of a 440 Hz tone in four chunks
  const rate = 48000, j = await (await fetch(`${base}/api/rec/start?rate=${rate}&name=${encodeURIComponent('Test/../Band A')}`, { method: 'POST' })).json();
  ok('recording starts, name cleaned', !!j.id && j.file === 'Test .. Band A.mp3', j);
  for (let c = 0; c < 4; c++) {
    const n = rate / 2, f = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) f[2 * i] = f[2 * i + 1] = .5 * Math.sin(2 * Math.PI * 440 * (c * n + i) / rate);
    await fetch(`${base}/api/rec/data?id=${j.id}`, { method: 'POST', body: f });
  }
  const end = await (await fetch(`${base}/api/rec/end?id=${j.id}`, { method: 'POST' })).json();
  const mp3 = end.file && readFileSync(join(tmp, 'rec', end.file));
  const sync = mp3 && mp3.indexOf(Buffer.from([0xff, 0xfb]));
  ok('MP3 written (ID3 + MPEG-1 Layer III)', !!mp3 && mp3.subarray(0, 3).toString() === 'ID3' && sync > 0, end);
  ok('bitrate 320 kbit/s, length fits', !!mp3 && (mp3[sync + 2] >> 4) === 14 && Math.abs(mp3.length - 2 * 320000 / 8) < 8000, mp3 && mp3.length);
  const list = await (await fetch(base + '/api/recs')).json();
  ok('recording list', list.mp3 === true && list.files.length === 1 && list.files[0].name === end.file, list);
  ok('recording retrievable', (await fetch(base + '/api/rec/file?name=' + encodeURIComponent(end.file))).headers.get('content-type') === 'audio/mpeg');
  ok('only files in the recordings folder', (await fetch(base + '/api/rec/file?name=' + encodeURIComponent('../x.mp3'))).status === 404);
  const drop = await (await fetch(`${base}/api/rec/start?rate=44100&name=weg`, { method: 'POST' })).json();
  ok('discarded recording leaves nothing', (await (await fetch(`${base}/api/rec/end?id=${drop.id}&drop=1`, { method: 'POST' })).json()).file === null && (await (await fetch(base + '/api/recs')).json()).files.length === 1);
  const second = await createService({ root, recDir: join(tmp, 'rec') }).listen(port);
  ok('second instance shares the running service', second.own === false && second.port === port, second);
} catch (e) { ok('Exception: ' + e.message, false); }
await svc.close(); rmSync(tmp, { recursive: true, force: true });
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
