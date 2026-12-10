// Evaluates a JS expression in the running app and prints the result as JSON.
// node eval.mjs "LT.st.power"      (async allowed: "(async () => { ... })()")
import { connect } from './page.mjs';
const p = await connect();
try { console.log(JSON.stringify(await p.evaluate(process.argv[2] || 'document.title'), null, 1)); }
catch (e) { console.error('Fehler:', e.message); process.exitCode = 1; }
p.close();
