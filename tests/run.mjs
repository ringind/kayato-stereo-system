#!/usr/bin/env node
/* Smoke tests for the stereo, run inside the live page over the Chrome DevTools Protocol.
   1. Syntax check of every script (node --check) and the local service test (tests/server.test.mjs), no app needed.
   2. Every tests/*.test.js runs in the open page: the overlay started with a debug port, or any Chromium
      browser started with --remote-debugging-port and showing http://127.0.0.1:8765.
   Usage: node tests/run.mjs [--port 9333] [--spotify] [name filter]
   Tests tagged "spotify" need a connected Spotify device and play music briefly: only with --spotify. */
import { readdirSync, readFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const port = +(opt('--port') || 9333), withSpotify = args.includes('--spotify');
const filter = args.filter(a => !a.startsWith('--'))[0] || '';
let failed = 0, passed = 0, skipped = 0;
const ok = (name, pass, got) => { pass ? passed++ : failed++; console.log(`  ${pass ? '✓' : '✗'} ${name}${!pass && got !== undefined ? '  → ' + JSON.stringify(got) : ''}`); };

// 1. syntax
console.log('Syntax');
const scripts = [...readdirSync(join(root, 'js')).map(f => join('js', f)), ...['main.js', 'preload.js', 'server.js', 'ha.js', 'mp3-worker.js', 'build.mjs'].map(f => join('desktop', f)), join('tests', 'run.mjs'), join('tests', 'server.test.mjs')];
for (const f of scripts) {
  try { execFileSync(process.execPath, ['--check', join(root, f)], { stdio: 'pipe' }); ok(f, true); }
  catch (e) { ok(f, false, String(e.stderr).split('\n').slice(0, 4).join(' ')); }
}

// 1b. the app's local service, with plain Node (no network, temporary folders)
console.log('\nLokaler Dienst');
try { const out = execFileSync(process.execPath, [join(root, 'tests', 'server.test.mjs')], { stdio: 'pipe' }).toString(); const m = out.match(/(\d+) bestanden, (\d+) fehlgeschlagen/); passed += +m[1]; ok('tests/server.test.mjs (' + m[1] + ' Prüfungen)', true); }
catch (e) { process.stdout.write(String(e.stdout || '')); ok('tests/server.test.mjs', false); }

// 2. tests in the page
let list;
try { list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch (e) { list = null; }
const page = list && list.find(p => p.type === 'page' && p.url.startsWith('http://127.0.0.1:8765') && !p.url.includes('yt.html'));
if (!page) {
  console.log(`\nKeine Seite über Port ${port} erreichbar. App mit Debug-Port starten:\n` +
    `  open -a "KAYATO Stereo System" --args --remote-debugging-port=${port} --remote-debugging-address=127.0.0.1`);
  console.log(`\n${passed} bestanden, ${failed} fehlgeschlagen`); process.exit(failed ? 1 : 2);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const wait = new Map();
ws.onmessage = m => { const j = JSON.parse(m.data); if (wait.has(j.id)) { wait.get(j.id)(j); wait.delete(j.id); } };
const evaluate = expression => new Promise(res => { const id = ++seq; wait.set(id, res); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true, timeout: 120000 } })); });

const files = readdirSync(join(root, 'tests')).filter(f => f.endsWith('.test.js') && f.includes(filter)).sort();
for (const f of files) {
  const src = readFileSync(join(root, 'tests', f), 'utf8');
  const tags = ((src.match(/^\/\/ tags:(.*)$/m) || [])[1] || '').trim().split(/[\s,]+/).filter(Boolean);
  console.log(`\n${f}${tags.length ? '  [' + tags.join(', ') + ']' : ''}`);
  if (tags.includes('spotify') && !withSpotify) { skipped++; console.log('  – übersprungen (mit --spotify ausführen)'); continue; }
  const expr = `(async () => {
    const T = { results: [], w: ms => new Promise(r => setTimeout(r, ms)),
      check(name, pass, got) { this.results.push({ name, pass: !!pass, got }); },
      near(name, got, want, tol) { this.check(name, Math.abs(got - want) <= tol, got); },
      skip(why) { throw { skip: why }; } };
    // IR to the hi-fi stack (FR-21, FR-22) never during tests: the units play themselves; put back afterwards
    const irKeep = { cd: !!CD.cfg.ir, eq: !!EQ.st.ir }; CD.cfg.ir = false; EQ.st.ir = false;
    try { await (${src}\n)(T); }
    catch (e) { if (e && e.skip) return { skip: e.skip, results: T.results }; T.results.push({ name: 'Ausnahme', pass: false, got: String(e && e.stack || e) }); }
    finally { CD.cfg.ir = irKeep.cd; EQ.st.ir = irKeep.eq; CD.save(); store.set('eq', EQ.st); CD.ui(); EQ.ui(); }
    return { results: T.results }; })()`;
  const r = await evaluate(expr), v = r.result && r.result.result && r.result.result.value;
  if (!v) { ok('Auswertung', false, r.result && (r.result.exceptionDetails || r.result.result) || r.error); continue; }
  for (const c of v.results) ok(c.name, c.pass, c.got);
  if (v.skip) { skipped++; console.log('  – übersprungen: ' + v.skip); }
}
ws.close();
console.log(`\n${passed} bestanden, ${failed} fehlgeschlagen, ${skipped} übersprungen`);
process.exit(failed ? 1 : 0);
