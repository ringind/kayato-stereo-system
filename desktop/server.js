'use strict';
/* The local service of the KAYATO stack, inside the app (docs/adr/0002):
   serves the page from `root`, relays the TuneIn directory and radio streams (TuneIn sends no CORS headers),
   keeps the Spotify login shared by all windows, and saves tape recordings as MP3 (mp3-worker.js, no ffmpeg).
   Binds to 127.0.0.1 only. Spotify requires exactly http://127.0.0.1:8765/ as its redirect address.
   Interface: docs/architecture.md, section "Schnittstelle des lokalen Dienstes". No Electron imports here, so the
   tests can run it with plain Node (`fetch` is passed in: Electron's net.fetch in the app). */
const http = require('http');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Worker } = require('worker_threads');

const API = 'https://opml.radiotime.com';
const UA = 'Mozilla/5.0 (KayatoStack local player)';
const HOME = os.homedir();
const SP_FILE = path.join(HOME, '.kayato-stereo-system', 'spotify.json');
const REC_DIR_DEFAULT = path.join(HOME, 'Music', 'KAYATO Aufnahmen');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8'
};

function createService({ root, fetch: get = globalThis.fetch, recDir = REC_DIR_DEFAULT, spFile = SP_FILE, workerFile = path.join(__dirname, 'mp3-worker.js') }) {
  const resolved = new Set(); // stream URLs handed out by /api/tune: only these may be relayed
  const tiCache = new Map(), metaCache = new Map(), recs = new Map();

  // ---- network helpers
  const fetchText = async (url, ms = 10000) => {
    const r = await get(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(ms) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.text();
  };
  const pool = async (items, n, fn) => { // fn over items, at most n at a time, results in order
    const out = new Array(items.length); let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
    return out;
  };
  async function firstStream(url) { // follow .m3u/.pls playlists to the first real stream URL
    const low = url.toLowerCase().split('?')[0];
    if ((low.endsWith('.m3u') || low.endsWith('.pls')) && !low.endsWith('.m3u8')) {
      for (let line of (await fetchText(url)).split(/\r?\n/)) {
        line = line.trim();
        if (/^file/i.test(line) && line.includes('=')) line = line.split('=', 2)[1];
        if (line.startsWith('http')) return line;
      }
    }
    return url;
  }

  // ---- TuneIn directory: countries, genres and stations filtered by genre, country and name
  const GENRE_SEED = ['r100346', 'r100436', 'r101309']; // Germany, USA, United Kingdom: their genres when no country is set
  async function ti(query) { // one directory page as JSON, in German, sections opened up
    const d = JSON.parse(await fetchText(`${API}/${query}${query.includes('?') ? '&' : '?'}render=json&locale=de`));
    const out = [];
    for (const x of d.body || []) x.children ? out.push(...x.children) : out.push(x);
    return out;
  }
  const tiSafe = q => ti(q).catch(() => []);
  const cached = async (key, make) => { if (!tiCache.has(key)) tiCache.set(key, await make()); return tiCache.get(key); };
  const byName = (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  const countries = () => cached('countries', async () => {
    const conts = (await ti('Browse.ashx?id=r0')).filter(x => (x.guide_id || '').startsWith('r')).map(x => x.guide_id);
    const seen = new Map();
    for (const page of await pool(conts, 8, r => ti('Browse.ashx?id=' + r))) for (const x of page) if ((x.guide_id || '').startsWith('r')) seen.set(x.guide_id, x.text);
    return [...seen].map(([id, name]) => ({ name, id })).sort(byName);
  });
  const genres = country => cached('genres:' + country, async () => {
    const of = async r => {
      const g = new Map();
      for (const x of await ti(`Browse.ashx?id=${r}&pivot=genre&filter=country`)) { const m = (x.URL || '').match(/filter=s:(g\d+)/); if (m) g.set(m[1], x.text); }
      return g;
    };
    const g = new Map();
    for (const r of country ? [country] : GENRE_SEED) for (const [k, v] of await of(r)) if (!g.has(k)) g.set(k, v);
    const names = new Map(); for (const [k, v] of g) if (!names.has(v)) names.set(v, k); // one entry per name
    return [...names].map(([name, id]) => ({ name, id })).sort(byName);
  });
  const station = (x, sub) => ({ name: x.text || '', id: x.guide_id || '', sub: sub || x.subtext || '', bitrate: x.bitrate || '', genre: x.genre_id || '', img: x.image || '' });
  const isStation = x => x.item === 'station' && (x.guide_id || '').startsWith('s');
  async function tiList(first, pages) { // stations of a directory list, following its "more stations" pages side by side
    const items = await ti(first);
    let st = items.filter(isStation);
    const nxt = (items.find(x => x.key === 'nextStations') || {}).URL;
    if (nxt && pages > 1) {
      const m = nxt.match(/offset=(\d+)/), step = m ? +m[1] : 26;
      const rest = nxt.replace(API + '/', '').replace('http://opml.radiotime.com/', '');
      const urls = Array.from({ length: pages - 1 }, (_, k) => rest.replace(/offset=\d+/, 'offset=' + step * (k + 1)));
      for (const page of await pool(urls, 8, tiSafe)) st = st.concat(page.filter(isStation));
    }
    return st;
  }
  async function tiFind(name, genre, country) {
    name = name.trim().toLowerCase();
    const found = new Map(), add = (x, s) => { if (!found.has(x.guide_id)) found.set(x.guide_id, s); };
    if (genre || country) {
      const first = genre && country ? `Browse.ashx?id=${country}&filter=s:${genre}:country`
        : country ? `Browse.ashx?id=${country}&filter=s:` + (name && /[a-z]/i.test(name[0]) ? `~${name[0].toUpperCase()}:country` : 'country')
          : `Browse.ashx?id=${genre}&filter=s`;
      for (const x of await tiList(first, name ? 16 : 4)) if (!name || (x.text || '').toLowerCase().includes(name)) add(x, station(x));
    }
    if (name) { // TuneIn's own search; with a filter, each hit is checked against it
      const hits = (await tiSafe('Search.ashx?types=station&query=' + encodeURIComponent(name))).filter(isStation).slice(0, 40);
      if (genre || country) {
        for (const [x, d] of await pool(hits, 12, async x => { const d = await tiSafe('Describe.ashx?id=' + x.guide_id); return [x, d[0] || {}]; })) {
          if (genre && d.genre_id !== genre && x.genre_id !== genre) continue;
          if (country && 'r' + (d.country_region_id ?? '') !== country) continue;
          add(x, station(x, [d.location, x.subtext].filter(Boolean).join(' · ')));
        }
      } else hits.forEach(x => add(x, station(x)));
    }
    return [...found.values()].slice(0, 200);
  }

  // the title on air: StreamTitle from the Shoutcast/Icecast metadata (cached 10 s)
  async function icyTitle(url) {
    const hit = metaCache.get(url);
    if (hit && Date.now() - hit.t < 10000) return hit.title;
    let title = '';
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 8000);
    try {
      const r = await get(url, { headers: { 'User-Agent': UA, 'Icy-MetaData': '1' }, signal: ac.signal });
      const n = +(r.headers.get('icy-metaint') || 0);
      if (n && n < 1e6 && r.body) {
        const rd = r.body.getReader(); let buf = Buffer.alloc(0);
        const need = async k => { while (buf.length < k) { const { value, done } = await rd.read(); if (done) return false; buf = Buffer.concat([buf, Buffer.from(value)]); } return true; };
        if (await need(n + 1)) {
          const len = buf[n] * 16;
          if (await need(n + 1 + len)) {
            const raw = buf.subarray(n + 1, n + 1 + len);
            let txt = raw.toString('utf8'); if (txt.includes('�')) txt = raw.toString('latin1');
            const m = txt.replace(/\0+$/, '').match(/StreamTitle='(.*?)';/s); title = m ? m[1].trim() : '';
          }
        }
        rd.cancel().catch(() => {});
      }
    } catch (e) { /* no title */ } finally { clearTimeout(timer); ac.abort(); }
    metaCache.set(url, { t: Date.now(), title });
    return title;
  }

  // ---- Spotify client ID and login, shared by every window (file readable by the user only)
  const spLoad = () => { try { return JSON.parse(fs.readFileSync(spFile, 'utf8')); } catch (e) { return {}; } };
  const spSave = d => { fs.mkdirSync(path.dirname(spFile), { recursive: true, mode: 0o700 }); fs.writeFileSync(spFile, JSON.stringify(d), { mode: 0o600 }); fs.chmodSync(spFile, 0o600); };

  // ---- tape recordings as MP3 320 kbit/s, encoded in a worker thread while they are made
  const safeName = s => (String(s).replace(/[^\p{L}\p{N}_ .,()+&'-]+/gu, ' ').trim().slice(0, 120).replace(/\s+/g, ' ')) || 'Aufnahme';
  const recFile = name => { // a saved recording by its bare file name, nothing outside the folder
    if (!name || name !== path.basename(name) || !name.toLowerCase().endsWith('.mp3') || name.startsWith('.')) return null;
    const p = path.join(recDir, name);
    try { return fs.statSync(p).isFile() ? p : null; } catch (e) { return null; }
  };
  function recStart(rate, nameIn) {
    fs.mkdirSync(recDir, { recursive: true });
    const base = safeName(nameIn || 'Aufnahme');
    let p = path.join(recDir, base + '.mp3'), i = 2;
    while (fs.existsSync(p)) p = path.join(recDir, `${base} (${i++}).mp3`);
    const tmp = path.join(recDir, '.' + path.basename(p) + '.part');
    const w = new Worker(workerFile, { workerData: { rate, tmp, title: base, album: 'KAYATO CT-737' } });
    const id = crypto.randomBytes(8).toString('hex');
    const r = { w, tmp, path: p, failed: false };
    r.done = new Promise(res => { w.on('message', m => { if (m && m.done) res(m.ok); }); w.on('error', () => { r.failed = true; res(false); }); w.on('exit', () => res(false)); });
    recs.set(id, r);
    return { id, file: path.basename(p) };
  }
  async function recEnd(id, drop) {
    const r = recs.get(id); recs.delete(id);
    r.w.postMessage({ end: true });
    const ok = await Promise.race([r.done, new Promise(res => setTimeout(() => res(false), 120000))]);
    r.w.terminate().catch(() => {});
    if (drop || !ok || r.failed || !fs.existsSync(r.tmp)) { fs.rmSync(r.tmp, { force: true }); return null; }
    fs.renameSync(r.tmp, r.path);
    return path.basename(r.path);
  }

  // ---- HTTP
  const send = (res, obj, code = 200) => { const b = Buffer.from(JSON.stringify(obj)); res.writeHead(code, { 'Content-Type': 'application/json', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); res.end(b); };
  const body = (req, max) => new Promise((res, rej) => {
    const parts = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > max) { rej(new Error('too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => res(Buffer.concat(parts))); req.on('error', rej);
  });
  function localOnly(req, port) { // only this app may read or change the Spotify login and the recordings: no other site, no rebound DNS name
    const ok = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!ok.includes(req.headers.host)) return false;
    const o = req.headers.origin;
    return o === undefined || ok.some(h => o === 'http://' + h);
  }
  async function relay(req, res, url) {
    const ac = new AbortController();
    req.on('close', () => ac.abort()); // the tuner switched station
    const r = await get(url, { headers: { 'User-Agent': UA, 'Icy-MetaData': '0' }, signal: ac.signal });
    res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'audio/mpeg', 'Cache-Control': 'no-store' });
    try { for await (const c of r.body) { if (!res.write(Buffer.from(c))) await new Promise(ok => res.once('drain', ok)); } } catch (e) { /* closed */ }
    res.end();
  }
  async function serveFile(req, res, pathname) {
    let rel; try { rel = decodeURIComponent(pathname); } catch (e) { return send(res, { error: 'bad path' }, 400); }
    let p = path.resolve(root, '.' + rel);
    if (p !== root && !p.startsWith(root + path.sep)) return send(res, { error: 'forbidden' }, 403);
    try {
      let st = await fsp.stat(p);
      if (st.isDirectory()) { p = path.join(p, 'index.html'); st = await fsp.stat(p); }
      const b = await fsp.readFile(p);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream', 'Content-Length': b.length, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : b);
    } catch (e) { send(res, { error: 'not found' }, 404); }
  }

  async function handle(req, res, port) {
    const u = new URL(req.url, 'http://127.0.0.1'), q = k => u.searchParams.get(k) || '';
    try {
      if (req.method === 'POST') {
        if (u.pathname.startsWith('/api/rec/') && localOnly(req, port)) {
          const op = u.pathname.slice(9);
          if (op === 'start') {
            const rate = parseInt(q('rate') || '48000', 10);
            if (!(rate >= 8000 && rate <= 192000)) return send(res, { error: 'bad rate' }, 400);
            await body(req, 0).catch(() => null);
            return send(res, recStart(rate, q('name') || 'Aufnahme'));
          }
          const r = recs.get(q('id'));
          if (!r) return send(res, { error: 'unknown recording' }, 404);
          if (op === 'data') {
            const b = await body(req, 64 * 1024 * 1024);
            if (r.failed) return send(res, { error: 'encoder stopped' }, 500);
            const f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - b.length % 8));
            r.w.postMessage({ pcm: f }, [f.buffer]);
            return send(res, { ok: true });
          }
          if (op === 'end') return send(res, { ok: true, file: await recEnd(q('id'), !!q('drop')) });
          return send(res, { error: 'bad op' }, 400);
        }
        if (u.pathname !== '/api/spotify' || !localOnly(req, port)) return send(res, { error: 'forbidden' }, 403);
        let b; try { b = JSON.parse((await body(req, 16384)).toString() || '{}'); } catch (e) { return send(res, { error: 'bad json' }, 400); }
        const d = spLoad();
        for (const k of ['cid', 'auth', 'owner']) if (k in b) d[k] = b[k]; // owner: the window that last steered Spotify
        spSave(d);
        return send(res, { ok: true });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, { error: 'method' }, 405);
      switch (u.pathname) {
        case '/api/ping': return send(res, { ok: true, app: 'kayato' });
        case '/api/spotify': return localOnly(req, port) ? send(res, spLoad()) : send(res, { error: 'forbidden' }, 403);
        case '/api/recs': {
          if (!localOnly(req, port)) return send(res, { error: 'forbidden' }, 403);
          let names = []; try { names = fs.readdirSync(recDir); } catch (e) {}
          const files = names.map(n => { const p = recFile(n); if (!p) return null; const st = fs.statSync(p); return { name: n, size: st.size, mtime: st.mtimeMs / 1000 }; }).filter(Boolean).sort((a, b) => b.mtime - a.mtime);
          return send(res, { dir: recDir, files, mp3: true });
        }
        case '/api/rec/file': {
          const p = localOnly(req, port) && recFile(q('name'));
          if (!p) return send(res, { error: 'not found' }, 404);
          const b = await fsp.readFile(p);
          res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); return res.end(b);
        }
        case '/api/search': {
          const d = JSON.parse(await fetchText(`${API}/Search.ashx?render=json&types=station&query=` + encodeURIComponent(q('q').slice(0, 80))));
          return send(res, (d.body || []).filter(isStation).map(x => ({ name: x.text || '', id: x.guide_id || '', sub: x.subtext || '', bitrate: x.bitrate || '', genre: x.genre_id || '' })).slice(0, 20));
        }
        case '/api/ti/countries': return send(res, await countries());
        case '/api/ti/genres': { const c = q('country'); return send(res, await genres(/^r\d+$/.test(c) ? c : '')); }
        case '/api/ti/find': { const g = q('genre'), c = q('country'); return send(res, await tiFind(q('q').slice(0, 80), /^g\d+$/.test(g) ? g : '', /^r\d+$/.test(c) ? c : '')); }
        case '/api/ti/home': { // the station's homepage (F-550RDS HOMEPAGE key)
          const sid = q('id');
          if (!/^s\d+$/.test(sid)) return send(res, { error: 'bad id' }, 400);
          const url = String(((await tiSafe('Describe.ashx?id=' + sid))[0] || {}).url || '').trim();
          return send(res, { url: /^https?:\/\/[^\s]+$/i.test(url) ? url : '' });
        }
        case '/api/tune': {
          const sid = q('id');
          if (!/^s\d+$/.test(sid)) return send(res, { error: 'bad id' }, 400);
          const d = JSON.parse(await fetchText(`${API}/Tune.ashx?render=json&formats=mp3,aac&id=${sid}`));
          for (const x of d.body || []) if ((x.url || '').startsWith('http')) { const s = await firstStream(x.url); resolved.add(s); return send(res, { url: s, type: x.media_type || '' }); }
          return send(res, { error: 'no stream' }, 404);
        }
        case '/api/meta': return resolved.has(q('u')) ? send(res, { title: await icyTitle(q('u')) }) : send(res, { error: 'unknown stream' }, 403);
        case '/api/stream': return resolved.has(q('u')) ? relay(req, res, q('u')) : send(res, { error: 'unknown stream' }, 403);
      }
      if (u.pathname.startsWith('/api/')) return send(res, { error: 'not found' }, 404);
      return serveFile(req, res, u.pathname);
    } catch (e) { // network trouble: report, never crash the service
      if (!res.headersSent) send(res, { error: String(e.message || e) }, 502); else res.end();
    }
  }

  return {
    // listens on 127.0.0.1:port; resolves { port, own }: own = false when another KAYATO service already runs there
    listen(port = 8765) {
      return new Promise((resolve, reject) => {
        const srv = http.createServer((req, res) => handle(req, res, srv.address().port));
        srv.keepAliveTimeout = 5000;
        srv.on('error', async e => {
          if (e.code !== 'EADDRINUSE') return reject(e);
          try { const r = await globalThis.fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(1500) }); if (r.ok) return resolve({ port, own: false }); } catch (err) {}
          reject(new Error(`Port ${port} ist von einem anderen Programm belegt`));
        });
        srv.listen(port, '127.0.0.1', () => { this.server = srv; resolve({ port: srv.address().port, own: true }); });
      });
    },
    async close() { for (const id of [...recs.keys()]) await recEnd(id, false).catch(() => {}); if (this.server) await new Promise(r => { this.server.close(r); this.server.closeAllConnections(); }); }
  };
}

module.exports = { createService };
