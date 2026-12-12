/* RACHEL CHART — built-in indicators (part 2: levels, auto tools, profiles, sessions, tables, multi-symbol) */
(function (RC) {
'use strict';
const ta = RC.ta, out = ta.out, isN = v => typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity, reg = RC.regInd, C = RC.ICOL;
const S = RC.indSrc;
const IV = RC.IV;

/* ---------- pivot points standard ---------- */
const PIVTYPES = ['Traditional', 'Fibonacci', 'Woodie', 'Classic', 'DM', 'Camarilla'];
RC.pivotLevels = function (type, H, L, Cl, O, Onext) {
  const R = H - L, lv = {};
  if (type === 'Fibonacci') { const P = (H + L + Cl) / 3; Object.assign(lv, { P, R1: P + 0.382 * R, S1: P - 0.382 * R, R2: P + 0.618 * R, S2: P - 0.618 * R, R3: P + R, S3: P - R }); }
  else if (type === 'Woodie') { const P = (H + L + 2 * (isN(Onext) ? Onext : Cl)) / 4; Object.assign(lv, { P, R1: 2 * P - L, S1: 2 * P - H, R2: P + R, S2: P - R, R3: H + 2 * (P - L), S3: L - 2 * (H - P) }); lv.R4 = lv.R3 + R; lv.S4 = lv.S3 - R; }
  else if (type === 'Classic') { const P = (H + L + Cl) / 3; Object.assign(lv, { P, R1: 2 * P - L, S1: 2 * P - H, R2: P + R, S2: P - R, R3: P + 2 * R, S3: P - 2 * R, R4: P + 3 * R, S4: P - 3 * R }); }
  else if (type === 'DM') { const X = Cl < O ? H + 2 * L + Cl : Cl > O ? 2 * H + L + Cl : H + L + 2 * Cl; Object.assign(lv, { P: X / 4, R1: X / 2 - L, S1: X / 2 - H }); }
  else if (type === 'Camarilla') { const P = (H + L + Cl) / 3, k = 1.1 * R; Object.assign(lv, { P, R1: Cl + k / 12, S1: Cl - k / 12, R2: Cl + k / 6, S2: Cl - k / 6, R3: Cl + k / 4, S3: Cl - k / 4, R4: Cl + k / 2, S4: Cl - k / 2 }); lv.R5 = lv.R4 + 1.168 * (lv.R4 - lv.R3); lv.S5 = lv.S4 - 1.168 * (lv.S3 - lv.S4); }
  else { const P = (H + L + Cl) / 3; Object.assign(lv, { P, R1: 2 * P - L, S1: 2 * P - H, R2: P + R, S2: P - R, R3: H + 2 * (P - L), S3: L - 2 * (H - P), R4: P * 3 + (H - 3 * L), S4: P * 3 - (3 * H - L), R5: P * 4 + (H - 4 * L), S5: P * 4 - (4 * H - L) }); }
  return lv;
};
function autoPivTf(iv) { const v = IV.parse(iv); if (v.intraday) return v.ms <= 15 * 60000 ? 'D' : 'W'; if (v.u === 'D') return 'M'; return 'Y'; }
const PER = { Auto: null, Daily: 'D', Weekly: 'W', Monthly: 'M', Quarterly: 'Q', Yearly: 'Y' };
const LVCOL = k => (k === 'P' ? '#FB8C00' : k[0] === 'R' ? '#F23645' : '#089981');
function pivotLines(d, p, type, perKey, back, labels, prices) {
  const per = ta.periods(d, perKey, d.tz), $ln = [], $lb = [];
  const start = Math.max(1, per.length - back);
  for (let k = start; k < per.length; k++) {
    const pv = per[k - 1], cur = per[k], lv = RC.pivotLevels(type, pv.h, pv.l, pv.c, pv.o, cur.o);
    const i1 = cur.i0, i2 = k === per.length - 1 ? Math.max(cur.i1, d.n - 1) + 2 : per[k + 1].i0;
    for (const key in lv) {
      const v = lv[key]; if (!isN(v)) continue; const c = (p && p['c' + key]) || LVCOL(key);
      $ln.push({ i1, p1: v, i2, p2: v, c, w: 1 });
      if (labels || prices) $lb.push({ i: i1, p: v, t: (labels ? key : '') + (prices ? (labels ? ' (' : '') + RC.fmt.price(v, d.prec) + (labels ? ')' : '') : ''), tc: c, bg: 'transparent', st: 'left', sz: 's' });
    }
  }
  return { $ln, $lb };
}
reg({
  id: 'pivots', name: 'Pivot Points Standard', short: 'Pivots', cat: 'Levels', ov: true,
  inp: [['type', 'Type', 'sel', 'Traditional', PIVTYPES], ['tf', 'Pivots timeframe', 'sel', 'Auto', Object.keys(PER)], ['back', 'Number of pivots back', 'i', 15, { min: 1, max: 200 }], ['lab', 'Show labels', 'b', true], ['pr', 'Show prices', 'b', true]],
  pl: [],
  calc(d, p) { const per = PER[p.tf] || autoPivTf(d.iv); return pivotLines(d, null, p.type, per, p.back, p.lab, p.pr); }
});
reg({
  id: 'pivhl', name: 'Pivot Points High Low', short: 'Pivots HL', cat: 'Levels', ov: true,
  inp: [['src', 'Source', 'sel', 'High/Low', ['High/Low', 'Close/Open']], ['lh', 'Pivot high left', 'i', 10], ['rh', 'Pivot high right', 'i', 10], ['ll', 'Pivot low left', 'i', 10], ['rl', 'Pivot low right', 'i', 10]],
  pl: [],
  calc(d, p) {
    const hs = p.src === 'High/Low' ? d.h : ta.zip(d.c, d.o, Math.max), ls = p.src === 'High/Low' ? d.l : ta.zip(d.c, d.o, Math.min);
    const ph = ta.pivothigh(hs, p.lh, p.rh), pl = ta.pivotlow(ls, p.ll, p.rl), $lb = [];
    for (let i = 0; i < d.n; i++) { if (isN(ph[i])) $lb.push({ i, p: ph[i], t: RC.fmt.price(ph[i], d.prec), st: 'down', bg: '#089981', tc: '#fff', sz: 's' }); if (isN(pl[i])) $lb.push({ i, p: pl[i], t: RC.fmt.price(pl[i], d.prec), st: 'up', bg: '#F23645', tc: '#fff', sz: 's' }); }
    return { $lb };
  }
});
reg({ id: 'rbipp', name: 'Rob Booker - Intraday Pivot Points', short: 'RB Intraday Pivots', cat: 'Levels', ov: true, inp: [['back', 'Days back', 'i', 5]], pl: [], calc(d, p) { if (!IV.parse(d.iv).intraday) return {}; return pivotLines(d, null, 'Traditional', 'D', p.back, true, false); } });
reg({
  id: 'rbmissed', name: 'Rob Booker - Missed Pivot Points', short: 'RB Missed Pivots', cat: 'Levels', ov: true, inp: [['back', 'Days to check', 'i', 30]], pl: [],
  calc(d, p) {
    const per = ta.periods(d, 'D', d.tz), $ln = [], $lb = [];
    for (let k = Math.max(1, per.length - p.back); k < per.length; k++) {
      const pv = per[k - 1], lv = RC.pivotLevels('Traditional', pv.h, pv.l, pv.c, pv.o);
      for (const key of ['P', 'R1', 'S1', 'R2', 'S2']) {
        const v = lv[key]; let hit = -1;
        for (let i = per[k].i0; i < d.n; i++) if (d.l[i] <= v && d.h[i] >= v) { hit = i; break; }
        if (hit === -1) { $ln.push({ i1: per[k].i0, p1: v, i2: d.n + 3, p2: v, c: LVCOL(key), w: 1, s: 'dashed' }); $lb.push({ i: d.n + 3, p: v, t: 'Missed ' + key, tc: LVCOL(key), bg: 'transparent', st: 'left', sz: 's' }); }
      }
    }
    return { $ln, $lb };
  }
});
reg({
  id: 'rbziv', name: 'Rob Booker - Ziv Ghost Pivots', short: 'RB Ghost Pivots', cat: 'Levels', ov: true, inp: [['tf', 'Timeframe', 'sel', 'Daily', ['Daily', 'Weekly', 'Monthly']]], pl: [],
  calc(d, p) {
    const per = ta.periods(d, PER[p.tf], d.tz); if (!per.length) return {};
    const cur = per[per.length - 1], lv = RC.pivotLevels('Traditional', cur.h, cur.l, cur.c, cur.o), $ln = [], $lb = [];
    for (const key in lv) { $ln.push({ i1: cur.i0, p1: lv[key], i2: d.n + 12, p2: lv[key], c: LVCOL(key), w: 1, s: 'dotted' }); $lb.push({ i: d.n + 12, p: lv[key], t: 'Next ' + key, tc: LVCOL(key), bg: 'transparent', st: 'left', sz: 's' }); }
    return { $ln, $lb };
  }
});

/* ---------- zigzag & auto tools ---------- */
reg({
  id: 'zigzag', name: 'Zig Zag', short: 'ZigZag', cat: 'Trend', ov: true,
  inp: [['dev', 'Price deviation for reversals (%)', 'f', 5, { step: 0.1, min: 0.01 }], ['depth', 'Pivot legs', 'i', 10, { min: 1 }], ['ext', 'Extend to last bar', 'b', true], ['pr', 'Display reversal price', 'b', true], ['chg', 'Display cumulative volume', 'b', false], ['rc', 'Display reversal price change', 'b', true], ['col', 'Line color', 'c', '#2962FF']],
  pl: [],
  calc(d, p) {
    const pv = ta.zigzag(d.h, d.l, p.dev, p.depth), $ln = [], $lb = [];
    if (!p.ext && pv.length && pv[pv.length - 1].live) pv.pop();
    for (let k = 1; k < pv.length; k++) {
      const a = pv[k - 1], b = pv[k]; $ln.push({ i1: a.i, p1: a.p, i2: b.i, p2: b.p, c: p.col, w: 2 });
      const parts = []; if (p.pr) parts.push(RC.fmt.price(b.p, d.prec)); if (p.rc) parts.push(RC.fmt.signed(b.p - a.p, d.prec) + ' (' + RC.fmt.pct((b.p / a.p - 1) * 100) + ')');
      if (p.chg) { let v = 0; for (let i = a.i + 1; i <= b.i; i++) v += d.v[i] || 0; parts.push(RC.fmt.vol(v)); }
      if (parts.length) $lb.push({ i: b.i, p: b.p, t: parts.join('\n'), st: b.hi ? 'down' : 'up', bg: 'transparent', tc: b.hi ? '#089981' : '#F23645', sz: 's' });
    }
    return { $ln, $lb };
  }
});
const FIBLV = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618, 3.618, 4.236];
const FIBCOL = { 0: '#787B86', 0.236: '#F23645', 0.382: '#FF9800', 0.5: '#4CAF50', 0.618: '#089981', 0.786: '#00BCD4', 1: '#787B86', 1.618: '#2962FF', 2.618: '#F23645', 3.618: '#9C27B0', 4.236: '#E91E63' };
RC.FIBCOL = FIBCOL;
reg({
  id: 'autofib', name: 'Auto Fib Retracement', short: 'Auto Fib', cat: 'Levels', ov: true,
  inp: [['dev', 'Deviation (%)', 'f', 3, { step: 0.1 }], ['depth', 'Depth', 'i', 10], ['rev', 'Reverse', 'b', false], ['extL', 'Extend left', 'b', false], ['extR', 'Extend right', 'b', true], ['pr', 'Prices', 'b', true], ['lv', 'Levels', 'b', true], ['bg', 'Background', 'b', true]],
  pl: [],
  calc(d, p) {
    const pv = ta.zigzag(d.h, d.l, p.dev, p.depth); if (pv.length < 2) return {};
    let a = pv[pv.length - 2], b = pv[pv.length - 1]; if (p.rev) [a, b] = [b, a];
    const $ln = [], $lb = [], $poly = [], i1 = Math.min(a.i, b.i), i2 = d.n - 1, ext = p.extL && p.extR ? 'b' : p.extL ? 'l' : p.extR ? 'r' : '';
    let prev = null;
    for (const L of FIBLV) {
      const v = b.p + (a.p - b.p) * L, c = FIBCOL[L];
      $ln.push({ i1, p1: v, i2, p2: v, c, w: 1, ext });
      $lb.push({ i: i1, p: v, t: (p.lv ? L + ' ' : '') + (p.pr ? '(' + RC.fmt.price(v, d.prec) + ')' : ''), tc: c, bg: 'transparent', st: 'right', sz: 's' });
      if (p.bg && prev != null) $poly.push({ pts: [[i1, prev], [i2, prev], [i2, v], [i1, v]], bg: RC.color.withAlpha(c, 0.08) });
      prev = v;
    }
    $ln.push({ i1: a.i, p1: a.p, i2: b.i, p2: b.p, c: '#787B86', w: 1, s: 'dashed' });
    return { $ln, $lb, $poly };
  }
});
reg({
  id: 'autofibext', name: 'Auto Fib Extension', short: 'Auto Fib Ext', cat: 'Levels', ov: true,
  inp: [['dev', 'Deviation (%)', 'f', 3, { step: 0.1 }], ['depth', 'Depth', 'i', 10], ['extR', 'Extend right', 'b', true], ['pr', 'Prices', 'b', true]],
  pl: [],
  calc(d, p) {
    const pv = ta.zigzag(d.h, d.l, p.dev, p.depth); if (pv.length < 3) return {};
    const A = pv[pv.length - 3], B = pv[pv.length - 2], Cc = pv[pv.length - 1], $ln = [], $lb = [];
    for (const L of [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618, 3.618, 4.236]) {
      const v = Cc.p + (B.p - A.p) * L, c = FIBCOL[L];
      $ln.push({ i1: Cc.i, p1: v, i2: d.n - 1, p2: v, c, w: 1, ext: p.extR ? 'r' : '' });
      $lb.push({ i: Cc.i, p: v, t: L + (p.pr ? ' (' + RC.fmt.price(v, d.prec) + ')' : ''), tc: c, bg: 'transparent', st: 'right', sz: 's' });
    }
    $ln.push({ i1: A.i, p1: A.p, i2: B.i, p2: B.p, c: '#787B86', w: 1, s: 'dashed' }, { i1: B.i, p1: B.p, i2: Cc.i, p2: Cc.p, c: '#787B86', w: 1, s: 'dashed' });
    return { $ln, $lb };
  }
});
reg({
  id: 'autopitch', name: 'Auto Pitchfork', short: 'Auto Pitchfork', cat: 'Levels', ov: true,
  inp: [['dev', 'Deviation (%)', 'f', 3], ['depth', 'Depth', 'i', 10], ['type', 'Type', 'sel', 'Original', ['Original', 'Schiff', 'Modified Schiff', 'Inside']]],
  pl: [],
  calc(d, p) {
    const pv = ta.zigzag(d.h, d.l, p.dev, p.depth); if (pv.length < 3) return {};
    let [A, B, Cc] = pv.slice(-3).map(q => ({ i: q.i, p: q.p }));
    const M = { i: (B.i + Cc.i) / 2, p: (B.p + Cc.p) / 2 };
    if (p.type === 'Schiff') A = { i: A.i, p: (A.p + B.p) / 2 };
    else if (p.type === 'Modified Schiff') A = { i: (A.i + B.i) / 2, p: (A.p + B.p) / 2 };
    const sl = (M.p - A.p) / ((M.i - A.i) || 1), end = d.n + 20, $ln = [];
    const ln = (P, c, w) => $ln.push({ i1: P.i, p1: P.p, i2: end, p2: P.p + sl * (end - P.i), c, w: w || 1 });
    ln(A, '#F23645', 2); ln(B, '#2962FF'); ln(Cc, '#2962FF');
    $ln.push({ i1: B.i, p1: B.p, i2: Cc.i, p2: Cc.p, c: '#2962FF', w: 1 });
    return { $ln };
  }
});
reg({
  id: 'autotrend', name: 'Auto Trendlines', short: 'Auto Trendlines', cat: 'Levels', ov: true,
  inp: [['len', 'Pivot length', 'i', 14], ['n', 'Lines per side', 'i', 2, { min: 1, max: 5 }], ['ext', 'Extend lines', 'b', true]],
  pl: [],
  calc(d, p) {
    const ph = ta.pivothigh(d.h, p.len, p.len), pl = ta.pivotlow(d.l, p.len, p.len), H = [], L = [], $ln = [];
    for (let i = 0; i < d.n; i++) { if (isN(ph[i])) H.push(i); if (isN(pl[i])) L.push(i); }
    const add = (arr, src, col, upDir) => {
      let made = 0;
      for (let k = arr.length - 1; k > 0 && made < p.n; k--) {
        const b = arr[k], a = arr[k - 1]; if ((upDir && src[b] > src[a]) || (!upDir && src[b] < src[a])) continue;
        $ln.push({ i1: a, p1: src[a], i2: b, p2: src[b], c: col, w: 2, ext: p.ext ? 'r' : '' }); made++;
      }
    };
    add(H, d.h, '#F23645', false); add(L, d.l, '#089981', true);
    return { $ln };
  }
});
reg({
  id: 'hl52', name: '52 Week High/Low', short: '52W H/L', cat: 'Levels', ov: true, inp: [['lab', 'Show labels', 'b', true]], pl: [],
  calc(d, p) {
    if (!d.n) return {}; const t0 = d.t[d.n - 1] - 365 * 864e5; let hi = -Infinity, lo = Infinity, hiI = 0, loI = 0;
    for (let i = d.n - 1; i >= 0 && d.t[i] >= t0; i--) { if (d.h[i] > hi) { hi = d.h[i]; hiI = i; } if (d.l[i] < lo) { lo = d.l[i]; loI = i; } }
    const $ln = [{ i1: hiI, p1: hi, i2: d.n + 5, p2: hi, c: '#089981', w: 1, s: 'dashed' }, { i1: loI, p1: lo, i2: d.n + 5, p2: lo, c: '#F23645', w: 1, s: 'dashed' }];
    const $lb = p.lab ? [{ i: d.n + 5, p: hi, t: '52W High ' + RC.fmt.price(hi, d.prec), tc: '#089981', bg: 'transparent', st: 'left', sz: 's' }, { i: d.n + 5, p: lo, t: '52W Low ' + RC.fmt.price(lo, d.prec), tc: '#F23645', bg: 'transparent', st: 'left', sz: 's' }] : [];
    return { $ln, $lb };
  }
});

/* ---------- multi-time period & sessions ---------- */
reg({
  id: 'mtp', name: 'Multi-Time Period Charts', short: 'MTP', cat: 'Trend', ov: true,
  inp: [['tf', 'Timeframe', 'sel', 'Auto', ['Auto', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly']], ['up', 'Up color', 'c', 'rgba(8,153,129,0.12)'], ['dn', 'Down color', 'c', 'rgba(242,54,69,0.12)'], ['wick', 'Show high/low', 'b', true]],
  pl: [],
  calc(d, p) {
    const v = IV.parse(d.iv), per = PER[p.tf] || (v.intraday ? (v.ms <= 3600000 ? 'D' : 'W') : v.u === 'D' ? 'M' : 'Y');
    const P = ta.periods(d, per, d.tz), $bx = [], $ln = [];
    for (const q of P) {
      const up = q.c >= q.o, bc = up ? '#089981' : '#F23645';
      $bx.push({ i1: q.i0 - 0.5, p1: Math.max(q.o, q.c), i2: q.i1 + 0.5, p2: Math.min(q.o, q.c), bg: up ? p.up : p.dn, bc: RC.color.withAlpha(bc, 0.6), w: 1 });
      if (p.wick) { const mid = (q.i0 + q.i1) / 2; $ln.push({ i1: mid, p1: q.h, i2: mid, p2: Math.max(q.o, q.c), c: RC.color.withAlpha(bc, 0.6), w: 1 }, { i1: mid, p1: q.l, i2: mid, p2: Math.min(q.o, q.c), c: RC.color.withAlpha(bc, 0.6), w: 1 }); }
    }
    return { $bx, $ln };
  }
});
function sessSpans(d, spec, tz) {
  const m = /^(\d{2}):?(\d{2})-(\d{2}):?(\d{2})$/.exec(spec || ''); if (!m) return [];
  const a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4], res = []; let cur = null, ck = null;
  for (let i = 0; i < d.n; i++) {
    const tp = RC.tparts(d.t[i], tz), mm = tp.h * 60 + tp.mi, inS = a < b ? mm >= a && mm < b : mm >= a || mm < b;
    if (!inS) { cur = null; continue; }
    const key = a < b || mm >= a ? tp.y * 400 + tp.mo * 32 + tp.d : 'n' + (tp.y * 400 + tp.mo * 32 + tp.d);
    if (!cur || key !== ck) { cur = { i0: i, i1: i, h: d.h[i], l: d.l[i], o: d.o[i], c: d.c[i] }; res.push(cur); ck = key; }
    else { cur.i1 = i; cur.h = Math.max(cur.h, d.h[i]); cur.l = Math.min(cur.l, d.l[i]); cur.c = d.c[i]; }
  }
  return res;
}
reg({
  id: 'sessions', name: 'Trading Sessions', short: 'Sessions', cat: 'Trend', ov: true,
  inp: [['s1', 'Session 1 (New York)', 'str', '0930-1600'], ['z1', 'Zone 1', 'sel', 'America/New_York', RC.tz.list], ['c1', 'Color 1', 'c', 'rgba(41,98,255,0.12)'],
    ['s2', 'Session 2 (London)', 'str', '0800-1630'], ['z2', 'Zone 2', 'sel', 'Europe/London', RC.tz.list], ['c2', 'Color 2', 'c', 'rgba(242,54,69,0.10)'],
    ['s3', 'Session 3 (Tokyo)', 'str', '0900-1500'], ['z3', 'Zone 3', 'sel', 'Asia/Tokyo', RC.tz.list], ['c3', 'Color 3', 'c', 'rgba(255,152,0,0.12)'], ['lab', 'Show labels', 'b', true]],
  pl: [],
  calc(d, p) {
    if (!IV.parse(d.iv).intraday) return {};
    const $bx = [], names = ['New York', 'London', 'Tokyo'];
    [1, 2, 3].forEach(k => { for (const s of sessSpans(d, p['s' + k], p['z' + k])) $bx.push({ i1: s.i0 - 0.5, p1: s.h, i2: s.i1 + 0.5, p2: s.l, bg: p['c' + k], bc: RC.color.withAlpha(p['c' + k], 0.9), w: 1, t: p.lab ? names[k - 1] : '', tc: RC.color.withAlpha(p['c' + k], 1) }); });
    return { $bx };
  }
});

/* ---------- volume profiles ---------- */
RC.volProfile = function (d, i0, i1, rows, vaPct) {
  i0 = Math.max(0, i0); i1 = Math.min(d.n - 1, i1); if (i1 < i0) return null;
  let hi = -Infinity, lo = Infinity; for (let i = i0; i <= i1; i++) { if (d.h[i] > hi) hi = d.h[i]; if (d.l[i] < lo) lo = d.l[i]; }
  if (!(hi > lo)) { hi = lo + Math.abs(lo) * 0.001 + 1e-9; }
  const n = Math.max(2, rows | 0), step = (hi - lo) / n, up = new Float64Array(n), dn = new Float64Array(n);
  for (let i = i0; i <= i1; i++) {
    const v = d.v[i] || 0; if (!v) continue;
    const a = Math.min(n - 1, Math.max(0, Math.floor((d.l[i] - lo) / step))), b = Math.min(n - 1, Math.max(0, Math.floor((d.h[i] - lo) / step))), share = v / (b - a + 1), isUp = d.c[i] >= d.o[i];
    for (let r = a; r <= b; r++) { if (isUp) up[r] += share; else dn[r] += share; }
  }
  let poc = 0, tot = 0; for (let r = 0; r < n; r++) { const t = up[r] + dn[r]; tot += t; if (t > up[poc] + dn[poc]) poc = r; }
  let va = up[poc] + dn[poc], a = poc, b = poc; const goal = tot * (vaPct || 70) / 100;
  while (va < goal && (a > 0 || b < n - 1)) { const na = a > 0 ? up[a - 1] + dn[a - 1] : -1, nb = b < n - 1 ? up[b + 1] + dn[b + 1] : -1; if (nb >= na) { b++; va += nb; } else { a--; va += na; } }
  const R = []; for (let r = 0; r < n; r++) R.push({ lo: lo + r * step, hi: lo + (r + 1) * step, up: up[r], dn: dn[r] });
  return { i0, i1, rows: R, poc: lo + (poc + 0.5) * step, vah: lo + (b + 1) * step, val: lo + a * step, pocRow: poc, vaA: a, vaB: b, tot };
};
const VPIN = [['rows', 'Row size (rows)', 'i', 24, { min: 4, max: 500 }], ['va', 'Value area volume (%)', 'i', 70, { min: 1, max: 100 }], ['w', 'Width (% of the box)', 'i', 30, { min: 5, max: 100 }], ['side', 'Placement', 'sel', 'Right', ['Right', 'Left']], ['upc', 'Up volume', 'c', 'rgba(8,153,129,0.45)'], ['dnc', 'Down volume', 'c', 'rgba(242,54,69,0.45)'], ['vau', 'Value area up', 'c', 'rgba(8,153,129,0.75)'], ['vad', 'Value area down', 'c', 'rgba(242,54,69,0.75)'], ['pocc', 'POC', 'c', '#FF9800'], ['vav', 'Value area lines', 'b', true]];
reg({
  id: 'vrvp', name: 'Volume Profile Visible Range', short: 'VPVR', cat: 'Profiles', ov: true, dyn: 'visible', inp: VPIN, pl: [],
  calc(d, p, x) { const v = (x && x.vis) || { i0: Math.max(0, d.n - 150), i1: d.n - 1 }, vp = RC.volProfile(d, Math.floor(v.i0), Math.ceil(v.i1), p.rows, p.va); if (!vp) return {}; vp.mode = 'vis'; vp.st = p; return { $vp: [vp] }; }
});
reg({
  id: 'svp', name: 'Session Volume Profile', short: 'SVP', cat: 'Profiles', ov: true,
  inp: [['per', 'Period', 'sel', 'Session', ['Session', 'Week', 'Month']]].concat(VPIN.map(a => (a[0] === 'w' ? ['w', 'Width (% of the period)', 'i', 70, { min: 5, max: 100 }] : a[0] === 'side' ? ['side', 'Placement', 'sel', 'Left', ['Left', 'Right']] : a[0] === 'rows' ? ['rows', 'Row size (rows)', 'i', 24, { min: 4, max: 200 }] : a))),
  pl: [],
  calc(d, p) {
    const per = { Session: 'D', Week: 'W', Month: 'M' }[p.per] || 'D', P = ta.periods(d, per, d.tz).slice(-60), $vp = [];
    for (const q of P) { const vp = RC.volProfile(d, q.i0, q.i1, p.rows, p.va); if (vp) { vp.mode = 'per'; vp.st = p; $vp.push(vp); } }
    return { $vp };
  }
});

/* ---------- ratings & tables ---------- */
reg({
  id: 'techratings', name: 'Technical Ratings', short: 'Tech Ratings', cat: 'Oscillators', range: [-1, 1],
  inp: [['src', 'Ratings based on', 'sel', 'All', ['All', 'MAs', 'Oscillators']], ['sb', 'Show summary', 'b', true]],
  pl: [['r', 'Rating', '#2962FF', 'c', 1]], lv: [[0.5, 'Strong buy', '#089981', 'dotted'], [0.1, 'Buy', '#089981', 'dotted'], [-0.1, 'Sell', '#F23645', 'dotted'], [-0.5, 'Strong sell', '#F23645', 'dotted']],
  calc(d, p) {
    const c = d.c, n = d.n, mas = [];
    for (const L of [10, 20, 30, 50, 100, 200]) { mas.push(ta.sma(c, L), ta.ema(c, L)); }
    mas.push(ta.vwma(c, d.v, 20), ta.hma(c, 9));
    const ich = ta.zip(ta.highest(d.h, 26), ta.lowest(d.l, 26), (a, b) => (a + b) / 2);
    const rsi = ta.rsi(c, 14), k = ta.sma(ta.stoch(c, d.h, d.l, 14), 3), dd = ta.sma(k, 3), cci = ta.cci(ta.src(d, 'hlc3'), 20), dmi = ta.dmi(d.h, d.l, d.c, 14, 14);
    const hl2 = ta.src(d, 'hl2'), ao = ta.sub(ta.sma(hl2, 5), ta.sma(hl2, 34)), mom = ta.change(c, 10), macd = ta.sub(ta.ema(c, 12), ta.ema(c, 26)), sig = ta.ema(macd, 9);
    const wr = ta.wpr(d.h, d.l, c, 14), e13 = ta.ema(c, 13), uo = RC.IND.uo.calc(d, { a: 7, b: 14, c: 28 }).u;
    const sr = ta.rsi(c, 14), srk = ta.sma(ta.stoch(sr, sr, sr, 14), 3), srd = ta.sma(srk, 3);
    const r = out(n), col = new Array(n);
    for (let i = 1; i < n; i++) {
      let ms = 0, mc = 0;
      for (const m of mas) if (isN(m[i])) { ms += c[i] > m[i] ? 1 : c[i] < m[i] ? -1 : 0; mc++; }
      if (isN(ich[i])) { ms += c[i] > ich[i] ? 1 : -1; mc++; }
      let os = 0, oc = 0; const v = (x) => { os += x; oc++; };
      if (isN(rsi[i - 1])) v(rsi[i] < 30 && rsi[i] > rsi[i - 1] ? 1 : rsi[i] > 70 && rsi[i] < rsi[i - 1] ? -1 : 0);
      if (isN(dd[i])) v(k[i] < 20 && dd[i] < 20 && k[i] > dd[i] ? 1 : k[i] > 80 && dd[i] > 80 && k[i] < dd[i] ? -1 : 0);
      if (isN(cci[i - 1])) v(cci[i] < -100 && cci[i] > cci[i - 1] ? 1 : cci[i] > 100 && cci[i] < cci[i - 1] ? -1 : 0);
      if (isN(dmi.adx[i - 1])) v(dmi.adx[i] > 20 && dmi.plus[i] > dmi.minus[i] && dmi.adx[i] > dmi.adx[i - 1] ? 1 : dmi.adx[i] > 20 && dmi.plus[i] < dmi.minus[i] && dmi.adx[i] > dmi.adx[i - 1] ? -1 : 0);
      if (isN(ao[i - 1])) v(ao[i] > 0 && ao[i] > ao[i - 1] ? 1 : ao[i] < 0 && ao[i] < ao[i - 1] ? -1 : 0);
      if (isN(mom[i - 1])) v(mom[i] > mom[i - 1] ? 1 : mom[i] < mom[i - 1] ? -1 : 0);
      if (isN(sig[i])) v(macd[i] > sig[i] ? 1 : macd[i] < sig[i] ? -1 : 0);
      if (isN(srd[i])) v(srk[i] < 20 && srd[i] < 20 && srk[i] > srd[i] ? 1 : srk[i] > 80 && srd[i] > 80 && srk[i] < srd[i] ? -1 : 0);
      if (isN(wr[i - 1])) v(wr[i] < -80 && wr[i] > wr[i - 1] ? 1 : wr[i] > -20 && wr[i] < wr[i - 1] ? -1 : 0);
      if (isN(e13[i])) { const bp = d.h[i] - e13[i], bep = d.l[i] - e13[i]; v(bep < 0 && bep > d.l[i - 1] - e13[i - 1] ? 1 : bp > 0 && bp < d.h[i - 1] - e13[i - 1] ? -1 : 0); }
      if (isN(uo[i])) v(uo[i] > 70 ? 1 : uo[i] < 30 ? -1 : 0);
      const mr = mc ? ms / mc : 0, or = oc ? os / oc : 0, rr = p.src === 'MAs' ? mr : p.src === 'Oscillators' ? or : (mr + or) / 2;
      r[i] = rr; col[i] = rr >= 0.5 ? '#089981' : rr >= 0.1 ? 'rgba(8,153,129,0.6)' : rr <= -0.5 ? '#F23645' : rr <= -0.1 ? 'rgba(242,54,69,0.6)' : '#787B86';
    }
    const last = r[n - 1], txt = last >= 0.5 ? 'Strong Buy' : last >= 0.1 ? 'Buy' : last <= -0.5 ? 'Strong Sell' : last <= -0.1 ? 'Sell' : 'Neutral';
    const res = { r, $col: { r: col } };
    if (p.sb && n) res.$tbl = { pos: 'tr', rows: [[{ t: txt, bg: col[n - 1] || '#787B86', c: '#fff', b: true }]] };
    return res;
  }
});
reg({
  id: 'performance', name: 'Performance', short: 'Perf', cat: 'Statistics', ov: true, inp: [['pos', 'Position', 'sel', 'Top right', ['Top right', 'Bottom right', 'Top left', 'Bottom left']]], pl: [],
  calc(d, p) {
    if (!d.n) return {}; const last = d.c[d.n - 1], tN = d.t[d.n - 1], yr = RC.tparts(tN, 'UTC').y;
    const at = t => { if (d.t[0] > t) return null; let lo = 0, hi = d.n; while (lo < hi) { const m = (lo + hi) >> 1; if (d.t[m] < t) lo = m + 1; else hi = m; } return d.c[Math.min(d.n - 1, lo)]; };
    const cells = [['1W', tN - 7 * 864e5], ['1M', tN - 30.4 * 864e5], ['3M', tN - 91.3 * 864e5], ['6M', tN - 182.6 * 864e5], ['YTD', Date.UTC(yr, 0, 1)], ['1Y', tN - 365 * 864e5]].map(([k, t]) => { const b = at(t); const v = b ? (last / b - 1) * 100 : NaN; return [k, v]; });
    const row1 = cells.map(([k]) => ({ t: k, c: '#d1d4dc', bg: 'rgba(42,46,57,0.9)' })), row2 = cells.map(([, v]) => ({ t: isN(v) ? RC.fmt.pct(v) : '—', c: '#fff', bg: !isN(v) ? '#434651' : v >= 0 ? 'rgba(8,153,129,0.85)' : 'rgba(242,54,69,0.85)' }));
    return { $tbl: { pos: { 'Top right': 'tr', 'Bottom right': 'br', 'Top left': 'tl', 'Bottom left': 'bl' }[p.pos], rows: [row1, row2] } };
  }
});
reg({
  id: 'seasonality', name: 'Seasonality', short: 'Seasonality', cat: 'Statistics', ov: true, inp: [['years', 'Years', 'i', 8, { min: 1, max: 30 }], ['pos', 'Position', 'sel', 'Bottom right', ['Top right', 'Bottom right', 'Top left', 'Bottom left']]], pl: [],
  calc(d, p) {
    const per = ta.periods(d, 'M', 'UTC'); if (per.length < 2) return {};
    const byY = {}; for (let k = 1; k < per.length; k++) { const tp = RC.tparts(per[k].t, 'UTC'); (byY[tp.y] || (byY[tp.y] = {}))[tp.mo] = (per[k].c / per[k - 1].c - 1) * 100; }
    const years = Object.keys(byY).map(Number).sort((a, b) => b - a).slice(0, p.years);
    const head = [{ t: '', bg: 'rgba(42,46,57,0.9)' }].concat(RC.MON.map(m => ({ t: m, c: '#d1d4dc', bg: 'rgba(42,46,57,0.9)' })));
    const rows = [head].concat(years.map(y => [{ t: String(y), c: '#d1d4dc', bg: 'rgba(42,46,57,0.9)' }].concat(RC.MON.map((_, mo) => { const v = byY[y][mo]; return { t: isN(v) ? v.toFixed(1) : '', c: '#fff', bg: !isN(v) ? 'rgba(42,46,57,0.6)' : RC.color.withAlpha(v >= 0 ? '#089981' : '#F23645', Math.min(0.95, 0.25 + Math.abs(v) / 12)) }; }))));
    return { $tbl: { pos: { 'Top right': 'tr', 'Bottom right': 'br', 'Top left': 'tl', 'Bottom left': 'bl' }[p.pos], rows, small: true } };
  }
});
reg({
  id: 'moon', name: 'Moon Phases', short: 'Moon', cat: 'Statistics', ov: true, inp: [['nc', 'New moon color', 'c', '#FFEB3B'], ['fc', 'Full moon color', 'c', '#B2B5BE']], pl: [],
  calc(d, p) {
    const SYN = 29.530588853 * 864e5, REF = Date.UTC(2000, 0, 6, 18, 14), ph = t => (((t - REF) / SYN) % 1 + 1) % 1, $mk = [];
    for (let i = 1; i < d.n; i++) { const a = ph(d.t[i - 1]), b = ph(d.t[i]); if (b < a) $mk.push({ i, pos: 'ab', sh: 'ci', c: p.nc, sz: 's', t: '' }); else if (a < 0.5 && b >= 0.5) $mk.push({ i, pos: 'be', sh: 'co', c: p.fc, sz: 's' }); }
    return { $mk };
  }
});

/* ---------- Rob Booker signals ---------- */
reg({
  id: 'rbknox', name: 'Rob Booker - Knoxville Divergence', short: 'RB Knoxville', cat: 'Oscillators', ov: true, inp: [['bars', 'Bars back', 'i', 150], ['ml', 'Momentum length', 'i', 20], ['rl', 'RSI length', 'i', 21]], pl: [],
  calc(d, p) {
    const mom = ta.change(d.c, p.ml), rsi = ta.rsi(d.c, p.rl), $ln = [], ph = ta.pivothigh(d.h, 3, 3), pl = ta.pivotlow(d.l, 3, 3); let lh = -1, ll = -1;
    for (let i = Math.max(0, d.n - p.bars); i < d.n; i++) {
      if (isN(ph[i])) { if (lh >= 0 && d.h[i] > d.h[lh] && mom[i] < mom[lh] && (rsi[i] > 70 || rsi[lh] > 70)) $ln.push({ i1: lh, p1: d.h[lh], i2: i, p2: d.h[i], c: '#F23645', w: 2 }); lh = i; }
      if (isN(pl[i])) { if (ll >= 0 && d.l[i] < d.l[ll] && mom[i] > mom[ll] && (rsi[i] < 30 || rsi[ll] < 30)) $ln.push({ i1: ll, p1: d.l[ll], i2: i, p2: d.l[i], c: '#089981', w: 2 }); ll = i; }
    }
    return { $ln };
  }
});
reg({
  id: 'rbrev', name: 'Rob Booker - Reversal', short: 'RB Reversal', cat: 'Oscillators', ov: true, inp: [['f', 'MACD fast', 'i', 12], ['s', 'MACD slow', 'i', 26], ['g', 'MACD signal', 'i', 9], ['k', 'Stochastic length', 'i', 70], ['ob', 'Overbought', 'i', 70], ['os', 'Oversold', 'i', 30]], pl: [],
  calc(d, p) {
    const m = ta.sub(ta.ema(d.c, p.f), ta.ema(d.c, p.s)), sg = ta.ema(m, p.g), h = ta.sub(m, sg), k = ta.sma(ta.stoch(d.c, d.h, d.l, p.k), 1), $mk = [];
    for (let i = 1; i < d.n; i++) { if (h[i] > 0 && h[i - 1] <= 0 && k[i] < p.os) $mk.push({ i, pos: 'be', sh: 'au', c: '#089981', t: 'Buy' }); else if (h[i] < 0 && h[i - 1] >= 0 && k[i] > p.ob) $mk.push({ i, pos: 'ab', sh: 'ad', c: '#F23645', t: 'Sell' }); }
    return { $mk };
  }
});
reg({
  id: 'rbadx', name: 'Rob Booker - ADX Breakout', short: 'RB ADX Breakout', cat: 'Trend', ov: true, inp: [['len', 'ADX length', 'i', 14], ['th', 'ADX threshold', 'f', 18], ['box', 'Box lookback', 'i', 20]], pl: [],
  calc(d, p) {
    const adx = ta.dmi(d.h, d.l, d.c, p.len, p.len).adx, hh = ta.highest(d.h, p.box), ll = ta.lowest(d.l, p.box), $mk = [], $bx = []; let inBox = -1;
    for (let i = 1; i < d.n; i++) {
      if (adx[i] < p.th) { if (inBox < 0) inBox = i; }
      else if (inBox >= 0) { $bx.push({ i1: inBox - p.box, p1: hh[i - 1], i2: i - 1, p2: ll[i - 1], bg: 'rgba(41,98,255,0.08)', bc: 'rgba(41,98,255,0.5)', w: 1 }); inBox = -1; }
      if (isN(hh[i - 1]) && adx[i] < p.th + 5) { if (d.c[i] > hh[i - 1]) $mk.push({ i, pos: 'be', sh: 'tu', c: '#089981', sz: 's' }); else if (d.c[i] < ll[i - 1]) $mk.push({ i, pos: 'ab', sh: 'td', c: '#F23645', sz: 's' }); }
    }
    return { $mk, $bx };
  }
});

/* ---------- multi-symbol ---------- */
reg({
  id: 'compare', name: 'Compare Symbol', short: 'Compare', cat: 'Trend', ov: true, compare: true,
  inp: [['sym', 'Symbol', 'sym', 'BYBIT:ETHUSDT'], ['col', 'Color', 'c', '#FF9800']],
  pl: [['c', 'Close', '#FF9800', 'l', 2, { own: true }]],
  calc(d, p) { const x = d.x && d.x.sym; return { c: x ? x.c : out(d.n), $title: p.sym }; }
});
reg({
  id: 'ratio', name: 'Ratio', short: 'Ratio', cat: 'Statistics', inp: [['sym', 'Symbol', 'sym', 'BYBIT:ETHUSDT']], pl: [['r', 'Ratio', '#2962FF']],
  calc(d, p) { const x = d.x && d.x.sym; return { r: x ? ta.div(d.c, x.c) : out(d.n) }; }
});
reg({
  id: 'spread', name: 'Spread', short: 'Spread', cat: 'Statistics', inp: [['sym', 'Symbol', 'sym', 'BYBIT:ETHUSDT'], ['m', 'Multiplier', 'f', 1]], pl: [['s', 'Spread', '#2962FF']],
  calc(d, p) { const x = d.x && d.x.sym; return { s: x ? ta.zip(d.c, x.c, (a, b) => a - p.m * b) : out(d.n) }; }
});
reg({
  id: 'corr', name: 'Correlation Coefficient', short: 'CC', cat: 'Statistics', range: [-1, 1], inp: [['sym', 'Symbol', 'sym', 'YF:^GSPC'], lenInp20()], pl: [['c', 'Correlation', '#2962FF', 'a']], lv: [[0.5, 'High', '#787B86'], [0, 'Zero', '#787B86', 'dotted'], [-0.5, 'Low', '#787B86']],
  calc(d, p) { const x = d.x && d.x.sym; return { c: x ? ta.correlation(d.c, x.c, p.len) : out(d.n) }; }
});
function lenInp20() { return ['len', 'Length', 'i', 20, { min: 2 }]; }
reg({
  id: 'corrlog', name: 'Correlation - Log', short: 'CC Log', cat: 'Statistics', range: [-1, 1], inp: [['sym', 'Symbol', 'sym', 'YF:^GSPC'], lenInp20()], pl: [['c', 'Correlation', '#2962FF', 'a']],
  calc(d, p) { const x = d.x && d.x.sym; if (!x) return { c: out(d.n) }; const a = ta.roc(ta.map(d.c, Math.log), 1), b = ta.roc(ta.map(x.c, Math.log), 1); return { c: ta.correlation(a, b, p.len) }; }
});
void C; void S;
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
