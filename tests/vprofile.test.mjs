// Volume profile engine: distribution, value area, lower-timeframe merge, developing/naked POC, indicators.
// Run: node tests/vprofile.test.mjs
import { load } from './load.mjs';
const RC = load(['core.js', 'ta.js', 'theme.js', 'transforms.js', 'indicators.js', 'indicators2.js', 'vprofile.js']);
const VP = RC.vp;
let pass = 0, fail = 0;
const eq = (got, want, msg) => { if (got === want) pass++; else { fail++; console.log('FAIL', msg, '— expected', want, 'got', got); } };
const near = (got, want, msg, e) => { if (Math.abs(got - want) <= (e || 1e-9)) pass++; else { fail++; console.log('FAIL', msg, '— expected', want, 'got', got); } };
const arr = a => Array.from(a).map(x => +x.toFixed(9)).join(',');
const seg = list => { const S = { L: [], H: [], V: [], B: [], K: [], n: 0, ltf: null, from: Infinity }; for (const [l, h, v, b, k] of list) { S.L.push(l); S.H.push(h); S.V.push(v); S.B.push(b); S.K.push(k || 0); } S.n = S.L.length; return S; };

// --- lower timeframe chosen for each chart interval
for (const [iv, want] of [['1', null], ['3', '1'], ['15', '1'], ['30', '1'], ['60', '5'], ['240', '15'], ['1D', '60'], ['1W', '240'], ['1M', '1D']]) eq(VP.ltfFor(iv), want, 'ltfFor ' + iv);

// --- a bar's volume is split by price overlap
{ const tot = new Float64Array(4), buy = new Float64Array(4); const r = VP.add(tot, buy, 0, 1, 4, 0.5, 2.5, 10, 4);
  eq(arr(tot), '2.5,5,2.5,0', 'overlap split volume'); eq(arr(buy), '1,2,1,0', 'overlap split buy volume'); eq(r.join(), '0,2', 'touched rows'); }
{ const tot = new Float64Array(3), buy = new Float64Array(3); VP.add(tot, buy, 0, 1, 3, 1.2, 1.2, 7, 7); eq(arr(tot), '0,7,0', 'zero-range bar goes to one row'); }

// --- POC and value area (CBOT pairs) on a known histogram
{ const vols = [1, 2, 3, 8, 20, 9, 6, 2, 1, 1];
  const S = seg([[0, 0, 0.000001, 0]].concat(vols.map((v, r) => [r + 0.5, r + 0.5, v, v / 2])).concat([[10, 10, 0.000001, 0]]));
  const P = VP.build(S, { rows: 10, va: 70 });
  eq(P.n, 10, 'rows'); near(P.lo, 0, 'grid low'); near(P.step, 1, 'row height');
  eq(P.poc, 4, 'poc row'); near(P.pocP, 4.5, 'poc price'); eq(P.a, 2, 'value area low row'); eq(P.b, 6, 'value area high row');
  near(P.val, 2, 'VAL'); near(P.vah, 7, 'VAH'); near(P.sum, 53.000002, 'total volume', 1e-9); near(P.sumB, 26.5, 'buy volume'); }

// --- ticks per row: grid aligned to the tick size
{ const P = VP.build(seg([[100.3, 101.7, 10, 6]]), { ticks: 2, tick: 0.5, va: 70 });
  near(P.lo, 100, 'tick grid low'); near(P.step, 1, 'tick grid step'); eq(P.n, 2, 'tick grid rows'); eq(arr(P.tot), '5,5', 'tick grid volume'); }

// --- buy volume: taker-buy when reported, else the whole up bar
{ const d = { n: 2, t: [0, 36e5], o: [1, 2], h: [2.5, 2.2], l: [0.5, 0.9], c: [2, 1], v: [10, 6], tb: [NaN, 4], iv: '60' };
  const S = VP.collect(d, 0, 1, null, 'Auto'); eq(S.n, 2, 'segments'); eq(S.B.join(), '10,4', 'buy volume from bar direction / taker buy'); }

// --- lower-timeframe bars replace only the chart bars they fully cover
{ const H = 36e5, M5 = 3e5, d = { n: 3, t: [0, H, 2 * H], o: [10, 11, 12], h: [12, 13, 14], l: [9, 10, 11], c: [11, 12, 13], v: [100, 100, 100], iv: '60' };
  const mk = from => { const bars = []; for (let t = from; t < 3 * H; t += M5) bars.push({ t, o: 11, h: 12, l: 11, c: 12, v: 1, tb: NaN }); return bars; };
  const chart = bars => ({ cfg: { type: 'candles', iv: '60' }, ltfSlice: (t0, t1) => ({ bars, lo: RC.lowerBound(bars, t0, 't'), hi: RC.lowerBound(bars, t1, 't'), from: bars[0].t, iv: '5' }) });
  let S = VP.collect(d, 0, 2, chart(mk(H)), 'Auto');
  eq(S.n, 25, 'one chart bar + 24 five-minute bars'); eq(S.ltf, '5', 'lower timeframe used'); eq(S.from, H, 'lower timeframe starts at bar 1');
  eq(S.K.slice(0, 2).join() + '|' + S.K[12] + '|' + S.K[13] + '|' + S.K[24], '0,1|1|2|2', 'segments mapped to their chart bars');
  S = VP.collect(d, 0, 2, chart(mk(H + M5)), 'Auto');
  eq(S.n, 14, 'partly covered bar stays a chart bar (2 chart + 12 five-minute)'); eq(S.from, 2 * H, 'merge starts at the first fully covered bar');
  S = VP.collect(d, 0, 2, chart(mk(H)), 'Chart bars'); eq(S.n, 3, '"Chart bars" precision ignores lower timeframe');
  const P = VP.build(VP.collect(d, 0, 2, chart(mk(H)), 'Auto'), { rows: 6 }); near(P.sum, 124, 'lower timeframe volume counted once'); }

// --- developing POC moves when another row overtakes
{ const S = seg([[0, 0, 0.001, 0, 0], [1.5, 1.5, 5, 0, 0], [5, 5, 0.001, 0, 0], [3.5, 3.5, 3, 0, 1], [3.5, 3.5, 3, 0, 2]]);
  const P = VP.build(S, { rows: 5 }), dp = VP.developing(S, P, 0, 2);
  eq(arr(dp), '1.5,1.5,3.5', 'developing POC'); }

// --- naked POC: first later bar trading through the price
{ const d = { n: 5, l: [1, 1, 5, 5, 2], h: [3, 3, 6, 6, 4] }; eq(VP.touch(d, 1, 2.5), 4, 'touched at bar 4'); eq(VP.touch(d, 1, 9), -1, 'never touched'); }

// --- indicators keep every unit of volume and anchor where asked
const H = 36e5, N = 24 * 12; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const d = { n: N, t: new Float64Array(N), o: new Float64Array(N), h: new Float64Array(N), l: new Float64Array(N), c: new Float64Array(N), v: new Float64Array(N), iv: '60', tz: 'UTC', sym: { tz: 'UTC', tick: 0.01 }, prec: 2, x: {} };
let p0 = 100; for (let i = 0; i < N; i++) { const o = p0, c = o * (1 + (rnd() - 0.5) * 0.02); d.t[i] = Date.UTC(2026, 11, 1) + i * H; d.o[i] = o; d.c[i] = c; d.h[i] = Math.max(o, c) * (1 + rnd() * 0.005); d.l[i] = Math.min(o, c) * (1 - rnd() * 0.005); d.v[i] = 100 + Math.round(rnd() * 900); p0 = c; }
const defaults = def => { const p = {}; for (const i of def.inp) p[i.id] = i.def; return p; };
const volSum = (a, b) => { let t = 0; for (let i = a; i <= b; i++) t += d.v[i]; return t; };
{ const r = RC.IND.vrvp.calc(d, defaults(RC.IND.vrvp), { vis: { i0: 100, i1: 199 } }), P = r.$vp[0];
  eq(P.n, 24, 'VPVR rows'); near(P.sum, volSum(100, 199), 'VPVR keeps all visible volume', 1e-6); eq(P.i0 + '-' + P.i1, '100-199', 'VPVR range'); }
{ const p = Object.assign(defaults(RC.IND.svp), { dpoc: true }), r = RC.IND.svp.calc(d, p, {});
  eq(r.$vp.length, 12, 'one profile per daily session'); near(r.$vp[3].sum, volSum(72, 95), 'session volume', 1e-6);
  eq(r.$vp[11].nakedTo, null, 'running session is not naked'); eq(Number.isFinite(r.dpoc[N - 1]), true, 'developing POC plotted');
  const k = VP.touch(d, r.$vp[0].i1, r.$vp[0].pocP); eq(r.$vp[0].nakedTo, k < 0 ? Infinity : k, 'naked POC end'); }
{ const p = Object.assign(defaults(RC.IND.aavp), { anchor: 'Highest high', len: 20 }), r = RC.IND.aavp.calc(d, p, {});
  let hh = N - 20; for (let i = N - 20; i < N; i++) if (d.h[i] > d.h[hh]) hh = i;
  eq(r.$vp[0].i0, hh, 'anchored at the highest high'); near(r.$vp[0].sum, volSum(hh, N - 1), 'anchored volume', 1e-6); }
{ const p = Object.assign(defaults(RC.IND.aavp), { anchor: 'Week' }), r = RC.IND.aavp.calc(d, p, {}), wk = RC.ta.periods(d, 'W', 'UTC').pop();
  eq(r.$vp[0].i0, wk.i0, 'anchored at the start of the week'); }

console.log('volume profile tests: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
