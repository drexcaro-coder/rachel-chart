// Real WebSocket frames captured from the exchanges on 2026-12-12 must parse into chart events.
import { load } from './load.mjs';
import fs from 'node:fs';
const RC = load(['core.js', 'theme.js', 'data.js']);
const F = JSON.parse(fs.readFileSync(new URL('./fixtures/live-frames-2026-12-12.json', import.meta.url), 'utf8'));
let ok = 0, bad = 0;
for (const sn in F) {
  const st = { cache: {} };
  for (const fr of F[sn]) {
    let r; try { r = RC._scfg[sn].parse(fr, st); } catch (e) { r = null; }
    const good = Array.isArray(r) && r.length > 0 && r.every(([topic, ev]) => topic && ev && (ev.type === 'tk' ? isFinite(ev.last) && isFinite(ev.chgPct) : ev.type === 'k' ? isFinite(ev.c) && ev.t > 1.7e12 : ev.type === 'tr' ? isFinite(ev.p) : false));
    if (good) ok++; else { bad++; console.log('FAIL', sn, JSON.stringify(fr).slice(0, 120)); }
  }
}
console.log('live frame tests: ' + ok + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
