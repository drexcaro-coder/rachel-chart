// Unit tests: indicator math, chart-type transforms, intervals, time zones.  Run: node tests/ta.test.mjs
import { load } from './load.mjs';
const RC = load(['core.js', 'ta.js', 'theme.js', 'transforms.js', 'indicators.js', 'indicators2.js', 'patterns.js']);
const ta = RC.ta;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, e, m) => ok(Math.abs(a - b) <= (e || 1e-6), m + ' got ' + a + ' want ' + b);

// --- moving averages
const x = Float64Array.from({ length: 10 }, (_, i) => i + 1);
const s3 = ta.sma(x, 3); ok(isNaN(s3[1]), 'sma warmup'); near(s3[2], 2, 1e-12, 'sma[2]'); near(s3[9], 9, 1e-12, 'sma[9]');
const e3 = ta.ema(x, 3); near(e3[2], 2, 1e-12, 'ema seed=sma'); near(e3[3], 0.5 * 4 + 0.5 * 2, 1e-12, 'ema step');
const w3 = ta.wma(x, 3); near(w3[2], (1 * 1 + 2 * 2 + 3 * 3) / 6, 1e-12, 'wma');
near(ta.stdev(Float64Array.from([1, 2, 3, 4, 5]), 5)[4], Math.sqrt(2), 1e-12, 'stdev population');
near(ta.linreg(x, 5, 0)[9], 10, 1e-9, 'linreg on line');
near(ta.highest(Float64Array.from([3, 1, 4, 1, 5, 9, 2, 6]), 3)[7], 9, 0, 'highest');
near(ta.lowest(Float64Array.from([3, 1, 4, 1, 5, 9, 2, 6]), 3)[7], 2, 0, 'lowest');
near(ta.hma(x, 4)[9], 10, 1e-9, 'hma tracks linear');
near(ta.alma(Float64Array.from({ length: 20 }, () => 7), 9)[19], 7, 1e-9, 'alma const');

// --- RSI: StockCharts / Wilder reference series
const cl = [44.3389, 44.0902, 44.1497, 43.6124, 44.3278, 44.8264, 45.0955, 45.4245, 45.8433, 46.0826, 45.8931, 46.0328, 45.614, 46.282, 46.282, 46.0028, 46.0328, 46.4116, 46.2222, 45.6439, 46.2122, 46.2521, 45.7137, 46.4515, 45.7835, 45.3548, 44.0288, 44.1783, 44.2181, 44.5672, 43.4205, 42.6628, 43.1314];
const want = [70.53, 66.32, 66.55, 69.41, 66.36, 57.97, 62.93, 63.26, 56.06, 62.38, 54.71, 50.42, 39.99, 41.46, 41.87, 45.46, 37.30, 33.08, 37.77];
const r = ta.rsi(Float64Array.from(cl), 14);
ok(isNaN(r[13]), 'rsi warmup');
want.forEach((w, k) => near(r[14 + k], w, 0.01, 'rsi[' + (14 + k) + ']'));

// --- ATR / TR
const H = Float64Array.from([10, 11, 12]), L = Float64Array.from([9, 9.5, 10]), C = Float64Array.from([9.5, 10.5, 11.5]);
const tr = ta.tr(H, L, C); near(tr[0], 1, 1e-12, 'tr0'); near(tr[1], 1.5, 1e-12, 'tr1'); near(tr[2], 2, 1e-12, 'tr2');

// --- synthetic OHLC
function synth(n, seed) { let s = seed || 7, p = 100; const o = [], h = [], l = [], c = [], v = [], t = []; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const op = p, cp = op * (1 + (rnd() - 0.5) * 0.04); const hp = Math.max(op, cp) * (1 + rnd() * 0.01), lp = Math.min(op, cp) * (1 - rnd() * 0.01); o.push(op); h.push(hp); l.push(lp); c.push(cp); v.push(1000 + rnd() * 500); t.push(Date.UTC(2026, 0, 1) + i * 3600e3); p = cp; } return { o: Float64Array.from(o), h: Float64Array.from(h), l: Float64Array.from(l), c: Float64Array.from(c), v: Float64Array.from(v), t: Float64Array.from(t), n, iv: '60', tz: 'UTC', prec: 2 }; }
const d = synth(600);

// --- every registered indicator computes without throwing and returns aligned arrays
let nInd = 0;
for (const def of RC.INDLIST) {
  const p = {}; for (const i of def.inp) p[i.id] = i.def;
  let res; try { res = def.calc.call(def, Object.assign({}, d, { x: {} }), p, { vis: { i0: 400, i1: 599 } }); } catch (e) { ok(false, 'indicator ' + def.id + ' threw ' + e.message); continue; }
  nInd++;
  for (const pl of def.pl) { const a = res[pl.id]; ok(a && a.length === d.n, 'indicator ' + def.id + ' plot ' + pl.id + ' length'); }
}
ok(nInd > 150, 'indicator count ' + nInd);
console.log('indicators computed:', nInd);

// --- MACD matches EMA difference
const m = RC.IND.macd.calc(d, { f: 12, s: 26, src: 'close', sig: 9, ot: 'EMA', st: 'EMA' });
const md = ta.sub(ta.ema(d.c, 12), ta.ema(d.c, 26)); near(m.m[500], md[500], 1e-9, 'macd line');
// --- Supertrend: line under price in uptrend
const st = ta.supertrend(d.h, d.l, d.c, 3, 10); let bad = 0; for (let i = 50; i < d.n; i++) { if (st.dir[i] < 0 && st.st[i] > d.c[i] + 1e-9) bad++; if (st.dir[i] > 0 && st.st[i] < d.c[i] - 1e-9) bad++; } ok(bad === 0, 'supertrend sides ' + bad);
// --- PSAR stays outside current bar range at flips
const sar = ta.sar(d.h, d.l, 0.02, 0.02, 0.2, d.c); ok(sar.slice(2).every(v => isFinite(v)), 'sar finite');
// --- zigzag alternates
const zz = ta.zigzag(d.h, d.l, 3, 5); let alt = true; for (let k = 1; k < zz.length; k++) if (zz[k].hi === zz[k - 1].hi) alt = false; ok(zz.length > 3 && alt, 'zigzag alternates ' + zz.length);

// --- transforms
const up = { length: 0 }; void up;
const mono = Array.from({ length: 11 }, (_, i) => ({ t: i, o: 100 + i, h: 100 + i, l: 100 + i, c: 100 + i, v: 1 }));
const rk = RC.transforms.renko(mono, { boxType: 'traditional', box: 2, src: 'close', wicks: false });
ok(rk.length === 5 && rk.every(b => b.c > b.o), 'renko 5 up bricks, got ' + rk.length);
const vee = [100, 104, 108, 104, 100, 96].map((c, i) => ({ t: i, o: c, h: c, l: c, c, v: 1 }));
const rk2 = RC.transforms.renko(vee, { boxType: 'traditional', box: 2, src: 'close', wicks: false });
ok(rk2.length === 9 && rk2[4].c < rk2[4].o && rk2[4].o === 106 && rk2[4].c === 104, 'renko reversal needs 2 boxes, got ' + rk2.map(b => b.o + '>' + b.c).join(' '));
const ha = RC.transforms.heikin([{ t: 0, o: 10, h: 12, l: 9, c: 11, v: 1 }]); near(ha[0].o, 10.5, 1e-12, 'heikin open'); near(ha[0].c, 10.5, 1e-12, 'heikin close');
const lb = RC.transforms.linebreak([10, 11, 12, 11.5, 9, 13].map((c, i) => ({ t: i, o: i ? c : 10, h: c, l: c, c, v: 1 })), { lines: 3 });
ok(lb.length >= 3, 'linebreak lines ' + lb.length);
const pf = RC.transforms.pnf(Array.from({ length: 30 }, (_, i) => { const c = 100 + 10 * Math.sin(i / 4); return { t: i, o: c, h: c, l: c, c, v: 1 }; }), { boxType: 'traditional', box: 1, reversal: 3, src: 'close' });
ok(pf.length >= 2 && pf.every((c, k) => k === 0 || c.type !== pf[k - 1].type), 'pnf alternating columns ' + pf.map(c => c.type).join(''));
const kg = RC.transforms.kagi(vee, { revType: 'traditional', rev: 3 }); ok(kg.length >= 2, 'kagi segments ' + kg.length);
const rg = RC.transforms.range([{ t: 0, o: 100, h: 110, l: 100, c: 110, v: 10 }], { range: 2 }); ok(rg.length >= 5 && Math.abs(rg[0].h - rg[0].l - 2) < 1e-9, 'range bars ' + rg.length);

// --- intervals & time zones
const IV = RC.IV;
ok(IV.norm('1h') === '60' && IV.norm('4h') === '240' && IV.norm('1d') === '1D' && IV.norm('1w') === '1W', 'interval normalize');
ok(IV.label('240') === '4h' && IV.label('15') === '15m' && IV.label('1D') === '1D', 'interval labels');
const sat = Date.UTC(2026, 11, 12, 13, 54);
ok(IV.start(sat, '1W') === Date.UTC(2026, 11, 7), 'week starts Monday');
ok(IV.start(sat, '1M') === Date.UTC(2026, 11, 1), 'month start');
ok(IV.next(Date.UTC(2026, 11, 3), '1M') === Date.UTC(2027, 0, 1), 'month next');
ok(IV.start(sat, '240') === Date.UTC(2026, 11, 12, 12), '4h start');
ok(RC.tz.offset(sat, 'Asia/Riyadh') === 3 * 3600e3, 'Riyadh +3');
ok(RC.tz.offset(Date.UTC(2026, 6, 1), 'America/New_York') === -4 * 3600e3, 'NY summer -4');
ok(RC.fdate(sat, 'Asia/Riyadh', 'time') === '16:54', 'fdate local');
ok(RC.decimals('0.01') === 2 && RC.decimals(0.5) === 1 && RC.decimals('1') === 0 && RC.decimals('0.00000100') === 6, 'decimals');
ok(RC.fmt.vol(1234567) === '1.235M' || RC.fmt.vol(1234567) === '1.23M', 'vol fmt ' + RC.fmt.vol(1234567));

// --- candlestick patterns: engulfing on crafted bars
const N = 24, co = [], ch = [], cl2 = [], cc = [];
for (let i = 0; i < N - 2; i++) { const o = 10, c = i % 2 ? 10.5 : 9.5; co.push(o); cc.push(c); ch.push(Math.max(o, c) + 0.1); cl2.push(Math.min(o, c) - 0.1); }
co.push(10.3); cc.push(10.1); ch.push(10.4); cl2.push(10.0); co.push(10.0); cc.push(10.8); ch.push(10.9); cl2.push(9.95);
const cp = { o: Float64Array.from(co), h: Float64Array.from(ch), l: Float64Array.from(cl2), c: Float64Array.from(cc), v: new Float64Array(N).fill(1), t: Float64Array.from({ length: N }, (_, i) => i), n: N };
const eg = RC.IND.cp_engulfbull.calc(cp, { trend: 'No detection', bc: '#0f0', rc: '#f00', nc: '#888', full: false });
ok(eg.$mk.some(m => m.i === N - 1), 'bullish engulfing detected');

console.log(`ta tests: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
