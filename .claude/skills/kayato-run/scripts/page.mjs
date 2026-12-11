// Shared: connect to the app's main page over the Chrome DevTools Protocol (debug port 9333 by default).
// The YouTube window (yt.html) is skipped. Used by eval.mjs and shot.mjs.
export async function connect(port = process.env.KAYATO_PORT || 9333) {
  let list;
  try { list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); }
  catch (e) { console.error(`No debug port ${port}. Start the app like this:\n  open -a "/Applications/KAYATO Stereo System.app" --args --remote-debugging-port=${port} --remote-debugging-address=127.0.0.1`); process.exit(2); }
  const pg = list.find(p => p.type === 'page' && p.url.startsWith('http://127.0.0.1:8765') && !p.url.includes('yt.html'));
  if (!pg) { console.error('Main window of the app not found.'); process.exit(2); }
  const ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const call = (method, params) => new Promise(res => { const i = ++id;
    ws.addEventListener('message', function h(e) { const d = JSON.parse(e.data); if (d.id === i) { ws.removeEventListener('message', h); res(d.result || d); } });
    ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async expression => {
    const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
    return r.result && r.result.value;
  };
  return { call, evaluate, close: () => ws.close() };
}
