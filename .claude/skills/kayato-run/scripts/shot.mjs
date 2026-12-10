// Screenshot of the running app: the whole window or one element.
// node shot.mjs out.png [css-selector] [scale]     e.g. node shot.mjs amp.png "#amp" 1.5
import { writeFileSync } from 'fs';
import { connect } from './page.mjs';
const [out = 'shot.png', sel, scale = '1'] = process.argv.slice(2);
const p = await connect();
let clip;
if (sel) {
  const b = await p.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width) return 0; return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
  if (b === 0) { console.error('Element ist ausgeblendet (Breite 0): ' + sel); process.exit(1); }
  if (!b) { console.error('Element nicht gefunden: ' + sel); process.exit(1); }
  clip = { ...b, scale: +scale };
}
const s = await p.call('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
if (!s.data) { console.error('Kein Bild:', JSON.stringify(s)); process.exit(1); }
writeFileSync(out, Buffer.from(s.data, 'base64')); console.log(out); p.close();
