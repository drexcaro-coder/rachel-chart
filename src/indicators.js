/* RACHEL CHART — built-in indicators (part 1: moving averages, trend, oscillators, volatility, volume) */
(function (RC) {
'use strict';
const ta = RC.ta, out = ta.out, isN = v => typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity;
const I = RC.IND = RC.IND || {}, LIST = RC.INDLIST = RC.INDLIST || [];
const MA = ta.MA_TYPES, SRC = ta.SOURCES;
const BLUE = '#2962FF', ORANGE = '#FF6D00', RED = '#F23645', GREEN = '#089981', PURPLE = '#7E57C2', TEAL = '#26A69A', GRAY = '#787B86', YELLOW = '#FDD835', PINK = '#E91E63', AQUA = '#00BCD4', LIME = '#43A047';
RC.ICOL = { BLUE, ORANGE, RED, GREEN, PURPLE, TEAL, GRAY, YELLOW, PINK, AQUA, LIME };

function normInp(a) { if (!Array.isArray(a)) return a; const [id, name, type, def, ex] = a; const o = { id, name, type, def }; if (Array.isArray(ex)) o.opts = ex; else if (ex) Object.assign(o, ex); return o; }
function normPl(a) { if (!Array.isArray(a)) return a; const [id, name, c, t, w, ex] = a; return Object.assign({ id, name, c, t: t || 'l', w: w || 1 }, ex || {}); }
function normLv(a) { if (!Array.isArray(a)) return a; const [v, name, c, s] = a; return { v, name: name || String(v), c: c || GRAY, s: s || 'dashed' }; }
function normFl(a) { if (!Array.isArray(a)) return a; const [a1, b1, c, ex] = a; return Object.assign({ a: a1, b: b1, c }, ex || {}); }
const reg = RC.regInd = function (o) {
  o.inp = (o.inp || []).map(normInp); o.pl = (o.pl || []).map(normPl); o.lv = (o.lv || []).map(normLv); o.fl = (o.fl || []).map(normFl);
  o.short = o.short || o.name; o.cat = o.cat || 'Trend';
  if (!I[o.id]) LIST.push(o); I[o.id] = o; return o;
};
const S = (d, name) => (d.srcOf ? d.srcOf(name) : ta.src(d, name));
RC.indSrc = S;
const srcInp = (def) => ['src', 'Source', 's', def || 'close'];
const lenInp = (def, name) => ['len', name || 'Length', 'i', def, { min: 1, max: 5000 }];
const offInp = ['off', 'Offset', 'i', 0, { min: -500, max: 500 }];
const smoothInps = (deft) => [['smt', 'Smoothing', 'sel', deft || 'None', ['None'].concat(MA)], ['sml', 'Smoothing length', 'i', 14, { min: 1 }]];
const smooth = (x, p, v) => (p.smt && p.smt !== 'None' ? ta.ma(p.smt, x, p.sml, v) : out(x.length));
const colorBy = (arr, f) => { const r = new Array(arr.length); for (let i = 0; i < arr.length; i++) r[i] = f(i); return r; };
RC.colorBy = colorBy;

/* =================== Moving averages =================== */
const maDef = (id, name, short, type, len, color, extra) => reg(Object.assign({
  id, name, short, cat: 'Moving averages', ov: true,
  inp: [lenInp(len), srcInp(), offInp].concat(extra || [], smoothInps()),
  pl: [['ma', short, color || BLUE, 'l', 1, { off: 0 }], ['sm', 'Smoothing', YELLOW, 'l', 1, { hide: true }]],
  calc(d, p) {
    const x = S(d, p.src), m = type === 'ALMA' ? ta.alma(x, p.len, p.aoff, p.sig) : type === 'LSMA' ? ta.linreg(x, p.len, p.loff || 0) : type === 'KAMA' ? ta.kama(x, p.len, p.fast, p.slow) : ta.ma(type, x, p.len, d.v);
    const sm = smooth(m, p, d.v); return { ma: m, sm, $off: { ma: p.off, sm: p.off } };
  }
}, {}));
maDef('sma', 'Moving Average Simple', 'SMA', 'SMA', 9);
maDef('ema', 'Moving Average Exponential', 'EMA', 'EMA', 9);
maDef('wma', 'Moving Average Weighted', 'WMA', 'WMA', 9);
maDef('vwma', 'Volume Weighted Moving Average', 'VWMA', 'VWMA', 20);
maDef('hma', 'Hull Moving Average', 'HMA', 'HMA', 9);
maDef('smma', 'Smoothed Moving Average', 'SMMA', 'SMMA (RMA)', 7, '#673AB7');
maDef('dema', 'Double EMA', 'DEMA', 'DEMA', 9, '#43A047');
maDef('tema', 'Triple EMA', 'TEMA', 'TEMA', 9, RED);
maDef('alma', 'Arnaud Legoux Moving Average', 'ALMA', 'ALMA', 9, BLUE, [['aoff', 'Offset (ALMA)', 'f', 0.85, { step: 0.05 }], ['sig', 'Sigma', 'f', 6]]);
maDef('lsma', 'Least Squares Moving Average', 'LSMA', 'LSMA', 25, BLUE, [['loff', 'Regression offset', 'i', 0]]);
maDef('kama', "Kaufman's Adaptive Moving Average", 'KAMA', 'KAMA', 10, '#00897B', [['fast', 'Fast length', 'i', 2], ['slow', 'Slow length', 'i', 30]]);
maDef('mcg', 'McGinley Dynamic', 'McGinley', 'McGinley', 14, '#AB47BC');
maDef('hamming', 'Moving Average Hamming', 'Hamming MA', 'Hamming', 10, '#4CAF50');
maDef('trima', 'Triangular Moving Average', 'TRIMA', 'TRIMA', 20, '#8D6E63');
reg({
  id: 'ma', name: 'Moving Average', short: 'MA', cat: 'Moving averages', ov: true,
  inp: [['type', 'Type', 'sel', 'SMA', MA], lenInp(20), srcInp(), offInp],
  pl: [['ma', 'MA', BLUE]],
  calc(d, p) { return { ma: ta.ma(p.type, S(d, p.src), p.len, d.v), $off: { ma: p.off } }; }
});
reg({
  id: 'ribbon', name: 'Moving Average Ribbon', short: 'MA Ribbon', cat: 'Moving averages', ov: true,
  inp: [srcInp(), ['t1', 'MA #1 type', 'sel', 'SMA', MA], ['l1', 'MA #1 length', 'i', 20], ['t2', 'MA #2 type', 'sel', 'SMA', MA], ['l2', 'MA #2 length', 'i', 50], ['t3', 'MA #3 type', 'sel', 'SMA', MA], ['l3', 'MA #3 length', 'i', 100], ['t4', 'MA #4 type', 'sel', 'SMA', MA], ['l4', 'MA #4 length', 'i', 200]],
  pl: [['m1', 'MA #1', '#F6C309'], ['m2', 'MA #2', '#FB9800'], ['m3', 'MA #3', '#FB6500'], ['m4', 'MA #4', '#F60C0C']],
  calc(d, p) { const x = S(d, p.src); return { m1: ta.ma(p.t1, x, p.l1, d.v), m2: ta.ma(p.t2, x, p.l2, d.v), m3: ta.ma(p.t3, x, p.l3, d.v), m4: ta.ma(p.t4, x, p.l4, d.v) }; }
});
const crossDef = (id, name, short, cat) => reg({
  id, name, short, cat: cat || 'Moving averages', ov: true,
  inp: [['type', 'MA type', 'sel', 'SMA', MA], ['f', 'Short length', 'i', 9], ['s', 'Long length', 'i', 21], srcInp(), ['mk', 'Show crosses', 'b', true]],
  pl: [['a', 'Short', '#43A047'], ['b', 'Long', RED]],
  calc(d, p) {
    const x = S(d, p.src), a = ta.ma(p.type, x, p.f, d.v), b = ta.ma(p.type, x, p.s, d.v), $mk = [];
    if (p.mk) for (let i = 1; i < d.n; i++) { if (ta.crossover(a, b, i)) $mk.push({ i, p: a[i], sh: 'xc', c: '#43A047', sz: 's' }); else if (ta.crossunder(a, b, i)) $mk.push({ i, p: a[i], sh: 'xc', c: RED, sz: 's' }); }
    return { a, b, $mk };
  }
});
crossDef('macross', 'MA Cross', 'MA Cross');
crossDef('mavgcross', 'MovingAvg Cross', 'MA Cross');
reg({
  id: 'ma2line', name: 'MovingAvg2Line Cross', short: 'MA2 Cross', cat: 'Moving averages', ov: true,
  inp: [['f', 'Fast length', 'i', 9], ['s', 'Slow length', 'i', 18], srcInp()],
  pl: [['a', 'Fast', ORANGE], ['b', 'Slow', BLUE]],
  calc(d, p) { const x = S(d, p.src), a = ta.sma(x, p.f), b = ta.sma(x, p.s), $mk = []; for (let i = 1; i < d.n; i++) { if (ta.crossover(a, b, i)) $mk.push({ i, pos: 'be', sh: 'au', c: GREEN, t: 'Buy' }); else if (ta.crossunder(a, b, i)) $mk.push({ i, pos: 'ab', sh: 'ad', c: RED, t: 'Sell' }); } return { a, b, $mk }; }
});
reg({
  id: 'gmma', name: 'Guppy Multiple Moving Average', short: 'GMMA', cat: 'Moving averages', ov: true,
  inp: [srcInp()],
  pl: [3, 5, 8, 10, 12, 15].map((n, k) => ['s' + k, 'Short ' + n, '#00BCD4']).concat([30, 35, 40, 45, 50, 60].map((n, k) => ['l' + k, 'Long ' + n, '#F23645'])),
  calc(d, p) { const x = S(d, p.src), r = {}; [3, 5, 8, 10, 12, 15].forEach((n, k) => { r['s' + k] = ta.ema(x, n); }); [30, 35, 40, 45, 50, 60].forEach((n, k) => { r['l' + k] = ta.ema(x, n); }); return r; }
});
reg({
  id: 'machannel', name: 'Moving Average Channel', short: 'MAC', cat: 'Moving averages', ov: true,
  inp: [['ul', 'Upper length', 'i', 20], ['ll', 'Lower length', 'i', 20], ['uo', 'Upper offset', 'i', 0], ['lo', 'Lower offset', 'i', 0]],
  pl: [['u', 'Upper', BLUE], ['d', 'Lower', ORANGE]], fl: [['u', 'd', 'rgba(41,98,255,0.06)']],
  calc(d, p) { return { u: ta.sma(d.h, p.ul), d: ta.sma(d.l, p.ll), $off: { u: p.uo, d: p.lo } }; }
});

/* =================== Trend / channels =================== */
reg({
  id: 'bb', name: 'Bollinger Bands', short: 'BB', cat: 'Volatility', ov: true,
  inp: [lenInp(20), ['ma', 'Basis MA type', 'sel', 'SMA', MA], srcInp(), ['mult', 'StdDev', 'f', 2, { step: 0.1 }], offInp],
  pl: [['mid', 'Basis', '#2962FF'], ['up', 'Upper', RED], ['lo', 'Lower', GREEN]], fl: [['up', 'lo', 'rgba(33,150,243,0.05)']],
  calc(d, p) { const x = S(d, p.src), m = ta.ma(p.ma, x, p.len, d.v), s = ta.stdev(x, p.len); return { mid: m, up: ta.zip(m, s, (a, b) => a + p.mult * b), lo: ta.zip(m, s, (a, b) => a - p.mult * b), $off: { mid: p.off, up: p.off, lo: p.off } }; }
});
reg({
  id: 'bbp', name: 'Bollinger Bands %B', short: '%B', cat: 'Volatility',
  inp: [lenInp(20), srcInp(), ['mult', 'StdDev', 'f', 2]],
  pl: [['b', '%B', TEAL]], lv: [[1, 'Overbought', GRAY], [0.5, 'Middle', GRAY, 'dotted'], [0, 'Oversold', GRAY]], fl: [['L0', 'L2', 'rgba(38,166,154,0.08)']],
  calc(d, p) { const x = S(d, p.src), bb = ta.bb(x, p.len, p.mult); return { b: ta.zip(x, bb.up, (v, u, i) => (u - bb.lo[i] ? (v - bb.lo[i]) / (u - bb.lo[i]) : 0)) }; }
});
reg({
  id: 'bbw', name: 'Bollinger BandWidth', short: 'BBW', cat: 'Volatility',
  inp: [lenInp(20), srcInp(), ['mult', 'StdDev', 'f', 2], ['hl', 'Highest expansion length', 'i', 125], ['ll', 'Lowest contraction length', 'i', 125]],
  pl: [['w', 'Bandwidth', BLUE], ['hx', 'Highest Expansion', RED, 'l', 1], ['lc', 'Lowest Contraction', TEAL, 'l', 1]],
  calc(d, p) { const x = S(d, p.src), bb = ta.bb(x, p.len, p.mult), w = ta.zip(bb.up, bb.lo, (u, l, i) => (bb.mid[i] ? (u - l) / bb.mid[i] * 100 : 0)); return { w, hx: ta.highest(w, p.hl), lc: ta.lowest(w, p.ll) }; }
});
reg({
  id: 'bbtrend', name: 'BBTrend', short: 'BBTrend', cat: 'Volatility',
  inp: [['sl', 'Short BB length', 'i', 20], ['ll', 'Long BB length', 'i', 50], ['mult', 'StdDev', 'f', 2]],
  pl: [['v', 'BBTrend', TEAL, 'c', 1, { c2: RED }]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) {
    const s = ta.bb(d.c, p.sl, p.mult), l = ta.bb(d.c, p.ll, p.mult), v = out(d.n), col = new Array(d.n);
    for (let i = 0; i < d.n; i++) { if (!isN(s.mid[i]) || !isN(l.lo[i])) continue; v[i] = (Math.abs(s.lo[i] - l.lo[i]) - Math.abs(s.up[i] - l.up[i])) / s.mid[i] * 100; const up = v[i] > 0, ri = i > 0 && v[i] > v[i - 1]; col[i] = up ? (ri ? '#089981' : '#B2DFDB') : (ri ? '#FFCDD2' : '#F23645'); }
    return { v, $col: { v: col } };
  }
});
reg({
  id: 'kc', name: 'Keltner Channels', short: 'KC', cat: 'Volatility', ov: true,
  inp: [lenInp(20), ['mult', 'Multiplier', 'f', 2], srcInp(), ['ema', 'Use exponential MA', 'b', true], ['bs', 'Bands style', 'sel', 'Average True Range', ['Average True Range', 'True Range', 'Range']], ['atr', 'ATR length', 'i', 10]],
  pl: [['up', 'Upper', BLUE], ['mid', 'Basis', BLUE], ['lo', 'Lower', BLUE]], fl: [['up', 'lo', 'rgba(33,150,243,0.05)']],
  calc(d, p) {
    const x = S(d, p.src), m = p.ema ? ta.ema(x, p.len) : ta.sma(x, p.len);
    const rg = p.bs === 'True Range' ? ta.tr(d.h, d.l, d.c) : p.bs === 'Average True Range' ? ta.atr(d.h, d.l, d.c, p.atr) : ta.rma(ta.zip(d.h, d.l, (a, b) => a - b), p.len);
    return { mid: m, up: ta.zip(m, rg, (a, r) => a + p.mult * r), lo: ta.zip(m, rg, (a, r) => a - p.mult * r) };
  }
});
reg({
  id: 'dc', name: 'Donchian Channels', short: 'DC', cat: 'Volatility', ov: true,
  inp: [lenInp(20), offInp],
  pl: [['up', 'Upper', BLUE], ['mid', 'Basis', ORANGE], ['lo', 'Lower', BLUE]], fl: [['up', 'lo', 'rgba(33,150,243,0.05)']],
  calc(d, p) { const r = ta.donchian(d.h, d.l, p.len); return { up: r.up, mid: r.mid, lo: r.lo, $off: { up: p.off, mid: p.off, lo: p.off } }; }
});
reg({
  id: 'pchan', name: 'Price Channel', short: 'PC', cat: 'Trend', ov: true,
  inp: [lenInp(20), offInp],
  pl: [['up', 'Highprice line', RED], ['lo', 'Lowprice line', BLUE], ['mid', 'Centerprice line', GRAY, 'l', 1, { hide: true }]],
  calc(d, p) { const r = ta.donchian(d.h, d.l, p.len); return { up: r.up, lo: r.lo, mid: r.mid, $off: { up: p.off, lo: p.off, mid: p.off } }; }
});
reg({
  id: 'env', name: 'Envelope', short: 'Env', cat: 'Trend', ov: true,
  inp: [lenInp(20), ['pct', 'Percent', 'f', 10, { step: 0.1 }], srcInp(), ['exp', 'Exponential', 'b', false]],
  pl: [['up', 'Upper', BLUE], ['mid', 'Basis', ORANGE], ['lo', 'Lower', BLUE]], fl: [['up', 'lo', 'rgba(33,150,243,0.05)']],
  calc(d, p) { const x = S(d, p.src), m = p.exp ? ta.ema(x, p.len) : ta.sma(x, p.len); return { mid: m, up: ta.map(m, v => v * (1 + p.pct / 100)), lo: ta.map(m, v => v * (1 - p.pct / 100)) }; }
});
reg({
  id: 'ichimoku', name: 'Ichimoku Cloud', short: 'Ichimoku', cat: 'Trend', ov: true,
  inp: [['cl', 'Conversion line length', 'i', 9], ['bl', 'Base line length', 'i', 26], ['ll', 'Leading span B length', 'i', 52], ['disp', 'Lagging span', 'i', 26]],
  pl: [['conv', 'Conversion Line', BLUE], ['base', 'Base Line', '#B71C1C'], ['lag', 'Lagging Span', '#43A047'], ['a', 'Leading Span A', '#A5D6A7'], ['b', 'Leading Span B', '#EF9A9A']],
  fl: [['a', 'b', 'rgba(67,160,71,0.12)', { c2: 'rgba(244,67,54,0.12)', name: 'Kumo cloud' }]],
  calc(d, p) {
    const mid = n => ta.zip(ta.highest(d.h, n), ta.lowest(d.l, n), (a, b) => (a + b) / 2);
    const conv = mid(p.cl), base = mid(p.bl), a = ta.zip(conv, base, (x, y) => (x + y) / 2), b = mid(p.ll);
    return { conv, base, lag: d.c, a, b, $off: { lag: -(p.disp - 1), a: p.disp - 1, b: p.disp - 1 } };
  }
});
reg({
  id: 'psar', name: 'Parabolic SAR', short: 'SAR', cat: 'Trend', ov: true,
  inp: [['start', 'Start', 'f', 0.02, { step: 0.01 }], ['inc', 'Increment', 'f', 0.02, { step: 0.01 }], ['max', 'Max value', 'f', 0.2, { step: 0.01 }]],
  pl: [['s', 'ParabolicSAR', BLUE, 'x', 1]],
  calc(d, p) { return { s: ta.sar(d.h, d.l, p.start, p.inc, p.max, d.c) }; }
});
reg({
  id: 'supertrend', name: 'Supertrend', short: 'Supertrend', cat: 'Trend', ov: true,
  inp: [['atr', 'ATR length', 'i', 10], ['f', 'Factor', 'f', 3, { step: 0.1 }], ['sig', 'Show buy/sell signals', 'b', false]],
  pl: [['up', 'Up Trend', GREEN, 'l', 1, { br: true }], ['dn', 'Down Trend', RED, 'l', 1, { br: true }], ['mid', 'Body Middle', GRAY, 'l', 1, { hide: true, nolegend: true }]],
  fl: [['mid', 'up', 'rgba(8,153,129,0.1)', { name: 'Uptrend fill' }], ['mid', 'dn', 'rgba(242,54,69,0.1)', { name: 'Downtrend fill' }]],
  calc(d, p) {
    const r = ta.supertrend(d.h, d.l, d.c, p.f, p.atr), up = out(d.n), dn = out(d.n), mid = out(d.n), $mk = [];
    for (let i = 0; i < d.n; i++) { if (!isN(r.st[i])) continue; mid[i] = (d.o[i] + d.c[i]) / 2; if (r.dir[i] < 0) up[i] = r.st[i]; else dn[i] = r.st[i]; if (p.sig && i > 0 && isN(r.dir[i - 1]) && r.dir[i] !== r.dir[i - 1]) $mk.push(r.dir[i] < 0 ? { i, p: r.st[i], sh: 'lu', c: GREEN, t: 'Buy', tc: '#fff' } : { i, p: r.st[i], sh: 'ld', c: RED, t: 'Sell', tc: '#fff' }); }
    return { up, dn, mid, $mk };
  }
});
reg({
  id: 'chandelier', name: 'Chandelier Exit', short: 'CE', cat: 'Trend', ov: true,
  inp: [['len', 'ATR period', 'i', 22], ['mult', 'ATR multiplier', 'f', 3], ['cl', 'Use close price for extremums', 'b', true], ['lab', 'Show buy/sell labels', 'b', true]],
  pl: [['ls', 'Long Stop', GREEN, 'l', 1, { br: true }], ['ss', 'Short Stop', RED, 'l', 1, { br: true }]],
  calc(d, p) {
    const atr = ta.map(ta.atr(d.h, d.l, d.c, p.len), v => v * p.mult), hh = ta.highest(p.cl ? d.c : d.h, p.len), ll = ta.lowest(p.cl ? d.c : d.l, p.len);
    const ls = out(d.n), ss = out(d.n), $mk = []; let pl = NaN, ps = NaN, dir = 1;
    for (let i = 0; i < d.n; i++) {
      if (!isN(atr[i]) || !isN(hh[i])) continue;
      let l = hh[i] - atr[i], s = ll[i] + atr[i];
      if (isN(pl) && d.c[i - 1] > pl) l = Math.max(l, pl); if (isN(ps) && d.c[i - 1] < ps) s = Math.min(s, ps);
      const nd = isN(ps) && d.c[i] > ps ? 1 : isN(pl) && d.c[i] < pl ? -1 : dir;
      if (nd !== dir && p.lab) $mk.push(nd > 0 ? { i, p: l, sh: 'lu', c: GREEN, t: 'Buy', tc: '#fff' } : { i, p: s, sh: 'ld', c: RED, t: 'Sell', tc: '#fff' });
      dir = nd; if (dir > 0) ls[i] = l; else ss[i] = s; pl = l; ps = s;
    }
    return { ls, ss, $mk };
  }
});
reg({
  id: 'ckstop', name: 'Chande Kroll Stop', short: 'CK', cat: 'Trend', ov: true,
  inp: [['p', 'P', 'i', 10], ['x', 'X', 'f', 1], ['q', 'Q', 'i', 9]],
  pl: [['l', 'Stop Long', BLUE], ['s', 'Stop Short', ORANGE]],
  calc(d, p) { const atr = ta.atr(d.h, d.l, d.c, p.p), fh = ta.zip(ta.highest(d.h, p.p), atr, (h, a) => h - p.x * a), fl = ta.zip(ta.lowest(d.l, p.p), atr, (l, a) => l + p.x * a); return { s: ta.highest(fh, p.q), l: ta.lowest(fl, p.q) }; }
});
reg({
  id: 'vstop', name: 'Volatility Stop', short: 'VStop', cat: 'Trend', ov: true,
  inp: [lenInp(20), srcInp(), ['mult', 'Multiplier', 'f', 2]],
  pl: [['v', 'Volatility Stop', GREEN, 'x', 1]],
  calc(d, p) {
    const x = S(d, p.src), atr = ta.atr(d.h, d.l, d.c, p.len), v = out(d.n), col = new Array(d.n); let up = true, mx = x[0], mn = x[0], st = NaN;
    for (let i = 0; i < d.n; i++) {
      if (!isN(atr[i])) { mx = Math.max(mx, x[i]); mn = Math.min(mn, x[i]); continue; }
      const a = atr[i] * p.mult; mx = Math.max(mx, x[i]); mn = Math.min(mn, x[i]);
      st = isN(st) ? (up ? mx - a : mn + a) : up ? Math.max(st, mx - a) : Math.min(st, mn + a);
      const nu = x[i] - st >= 0; if (nu !== up) { up = nu; mx = x[i]; mn = x[i]; st = up ? mx - a : mn + a; }
      v[i] = st; col[i] = up ? GREEN : RED;
    }
    return { v, $col: { v: col } };
  }
});
reg({
  id: 'linreg', name: 'Linear Regression Channel', short: 'LinReg', cat: 'Trend', ov: true,
  inp: [['len', 'Count', 'i', 100, { min: 2 }], srcInp(), ['ud', 'Upper deviation', 'f', 2], ['ld', 'Lower deviation', 'f', 2], ['ext', 'Extend lines', 'sel', 'None', ['None', 'Left', 'Right', 'Both']], ['pr', 'Show Pearson R', 'b', true]],
  pl: [], ncol: { mid: '#FF5252', band: BLUE, up: 'rgba(41,98,255,0.15)', dn: 'rgba(255,82,82,0.15)' },
  calc(d, p) {
    const x = S(d, p.src), n = Math.min(p.len, d.n); if (n < 2) return {};
    const i1 = d.n - 1, i0 = d.n - n, f = ta.lsq(x, i1, n), y0 = f.icpt, y1 = f.icpt + f.slope * (n - 1);
    let mxu = 0, mxd = 0; for (let k = 0; k < n; k++) { const fit = f.icpt + f.slope * k, dv = x[i0 + k] - fit; if (dv > mxu) mxu = dv; if (-dv > mxd) mxd = -dv; }
    const ext = { None: '', Left: 'l', Right: 'r', Both: 'b' }[p.ext];
    const ud = f.sd * p.ud, ld = f.sd * p.ld, $ln = [
      { i1: i0, p1: y0, i2: i1, p2: y1, c: '#FF5252', w: 2, ext },
      { i1: i0, p1: y0 + ud, i2: i1, p2: y1 + ud, c: BLUE, w: 1, ext },
      { i1: i0, p1: y0 - ld, i2: i1, p2: y1 - ld, c: BLUE, w: 1, ext }];
    const $poly = [{ pts: [[i0, y0 + ud], [i1, y1 + ud], [i1, y1], [i0, y0]], bg: 'rgba(41,98,255,0.12)' }, { pts: [[i0, y0], [i1, y1], [i1, y1 - ld], [i0, y0 - ld]], bg: 'rgba(255,82,82,0.12)' }];
    const $lb = [];
    if (p.pr) { const r = ta.correlation(x.subarray(i0, i1 + 1), Float64Array.from({ length: n }, (_, k) => k), n); $lb.push({ i: i0, p: y0 - ld, t: 'R: ' + (r[n - 1] || 0).toFixed(3), st: 'up', tc: BLUE, bg: 'transparent' }); }
    return { $ln, $poly, $lb };
  }
});

/* =================== Oscillators =================== */
const levels3 = (u, m, l) => [[u, 'Upper Band', GRAY], [m, 'Middle Band', GRAY, 'dotted'], [l, 'Lower Band', GRAY]];
reg({
  id: 'rsi', name: 'Relative Strength Index', short: 'RSI', cat: 'Oscillators', range: [0, 100],
  inp: [lenInp(14, 'RSI length'), srcInp(), ['mat', 'MA type', 'sel', 'SMA', ['None', 'SMA', 'SMA + Bollinger Bands', 'EMA', 'SMMA (RMA)', 'WMA', 'VWMA']], ['mal', 'MA length', 'i', 14], ['bbm', 'BB StdDev', 'f', 2], ['div', 'Calculate divergence', 'b', false]],
  pl: [['rsi', 'RSI', PURPLE], ['ma', 'RSI-based MA', YELLOW], ['bu', 'Upper Bollinger Band', GREEN, 'l', 1, { hide: true }], ['bl', 'Lower Bollinger Band', GREEN, 'l', 1, { hide: true }]],
  lv: [[70, 'Upper Band', GRAY], [50, 'Middle Band', GRAY, 'dotted'], [30, 'Lower Band', GRAY]],
  fl: [['L0', 'L2', 'rgba(126,87,194,0.1)', { name: 'Background' }], ['bu', 'bl', 'rgba(8,153,129,0.1)', { name: 'Bollinger Bands Background' }]],
  calc(d, p) {
    const r = ta.rsi(S(d, p.src), p.len); let ma = out(d.n), bu = out(d.n), bl = out(d.n);
    if (p.mat !== 'None') { ma = ta.ma(p.mat === 'SMA + Bollinger Bands' ? 'SMA' : p.mat, r, p.mal, d.v); if (p.mat === 'SMA + Bollinger Bands') { const s = ta.stdev(r, p.mal); bu = ta.zip(ma, s, (a, b) => a + p.bbm * b); bl = ta.zip(ma, s, (a, b) => a - p.bbm * b); } }
    const res = { rsi: r, ma, bu, bl, $show: { bu: p.mat === 'SMA + Bollinger Bands', bl: p.mat === 'SMA + Bollinger Bands' } };
    if (p.div) res.$ln = RC.divergences(r, d, 5, 5, true).lines; if (p.div) res.$mk = RC.divergences(r, d, 5, 5, true).marks;
    return res;
  }
});
reg({
  id: 'stoch', name: 'Stochastic', short: 'Stoch', cat: 'Oscillators', range: [0, 100],
  inp: [['k', '%K length', 'i', 14], ['ks', '%K smoothing', 'i', 1], ['d', '%D smoothing', 'i', 3]],
  pl: [['k', '%K', BLUE], ['d', '%D', ORANGE]], lv: levels3(80, 50, 20), fl: [['L0', 'L2', 'rgba(33,150,243,0.1)']],
  calc(d, p) { const k = ta.sma(ta.stoch(d.c, d.h, d.l, p.k), p.ks); return { k, d: ta.sma(k, p.d) }; }
});
reg({
  id: 'stochrsi', name: 'Stochastic RSI', short: 'Stoch RSI', cat: 'Oscillators', range: [0, 100],
  inp: [['k', 'K', 'i', 3], ['d', 'D', 'i', 3], ['rl', 'RSI length', 'i', 14], ['sl', 'Stochastic length', 'i', 14], srcInp()],
  pl: [['k', 'K', BLUE], ['d', 'D', ORANGE]], lv: levels3(80, 50, 20), fl: [['L0', 'L2', 'rgba(33,150,243,0.1)']],
  calc(d, p) { const r = ta.rsi(S(d, p.src), p.rl), k = ta.sma(ta.stoch(r, r, r, p.sl), p.k); return { k, d: ta.sma(k, p.d) }; }
});
reg({
  id: 'macd', name: 'MACD', short: 'MACD', cat: 'Oscillators',
  inp: [['f', 'Fast length', 'i', 12], ['s', 'Slow length', 'i', 26], srcInp(), ['sig', 'Signal smoothing', 'i', 9, { min: 1, max: 50 }], ['ot', 'Oscillator MA type', 'sel', 'EMA', ['SMA', 'EMA']], ['st', 'Signal line MA type', 'sel', 'EMA', ['SMA', 'EMA']]],
  pl: [['h', 'Histogram', '#26A69A', 'c', 1], ['m', 'MACD', BLUE], ['s', 'Signal', ORANGE]], lv: [[0, 'Zero line', GRAY, 'solid']],
  calc(d, p) {
    const x = S(d, p.src), m = ta.sub(ta.ma(p.ot, x, p.f), ta.ma(p.ot, x, p.s)), s = ta.ma(p.st, m, p.sig), h = ta.sub(m, s);
    const col = colorBy(h, i => (h[i] >= 0 ? (i && h[i] < h[i - 1] ? '#B2DFDB' : '#26A69A') : (i && h[i] > h[i - 1] ? '#FFCDD2' : '#FF5252')));
    return { h, m, s, $col: { h: col } };
  }
});
reg({
  id: 'cci', name: 'Commodity Channel Index', short: 'CCI', cat: 'Oscillators',
  inp: [lenInp(20), srcInp('hlc3')].concat(smoothInps()),
  pl: [['cci', 'CCI', BLUE], ['sm', 'Smoothing', YELLOW, 'l', 1, { hide: true }]], lv: [[100, 'Upper Band', GRAY], [0, 'Middle Band', GRAY, 'dotted'], [-100, 'Lower Band', GRAY]], fl: [['L0', 'L2', 'rgba(33,150,243,0.1)']],
  calc(d, p) { const c = ta.cci(S(d, p.src), p.len); return { cci: c, sm: smooth(c, p) }; }
});
reg({
  id: 'wpr', name: 'Williams %R', short: '%R', cat: 'Oscillators', range: [-100, 0],
  inp: [lenInp(14), srcInp()], pl: [['r', '%R', PURPLE]], lv: levels3(-20, -50, -80), fl: [['L0', 'L2', 'rgba(126,87,194,0.1)']],
  calc(d, p) { const src = S(d, p.src); return { r: ta.wpr(d.h, d.l, src, p.len) }; }
});
reg({ id: 'mom', name: 'Momentum', short: 'Mom', cat: 'Momentum', inp: [lenInp(10), srcInp()], pl: [['m', 'Mom', BLUE]], lv: [[0, 'Zero', GRAY, 'solid']], calc(d, p) { return { m: ta.change(S(d, p.src), p.len) }; } });
reg({ id: 'roc', name: 'Rate Of Change', short: 'ROC', cat: 'Momentum', inp: [lenInp(9), srcInp()], pl: [['r', 'ROC', BLUE]], lv: [[0, 'Zero Line', GRAY, 'solid']], calc(d, p) { return { r: ta.roc(S(d, p.src), p.len) }; } });
reg({
  id: 'ao', name: 'Awesome Oscillator', short: 'AO', cat: 'Bill Williams',
  inp: [], pl: [['ao', 'AO', '#009688', 'c', 1]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d) { const hl = ta.src(d, 'hl2'), ao = ta.sub(ta.sma(hl, 5), ta.sma(hl, 34)); return { ao, $col: { ao: colorBy(ao, i => (i && ao[i] >= ao[i - 1] ? '#009688' : '#F44336')) } }; }
});
reg({
  id: 'ac', name: 'Accelerator Oscillator', short: 'AC', cat: 'Bill Williams',
  inp: [], pl: [['ac', 'AC', '#009688', 'c', 1]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d) { const hl = ta.src(d, 'hl2'), ao = ta.sub(ta.sma(hl, 5), ta.sma(hl, 34)), ac = ta.sub(ao, ta.sma(ao, 5)); return { ac, $col: { ac: colorBy(ac, i => (i && ac[i] >= ac[i - 1] ? '#009688' : '#F44336')) } }; }
});
reg({
  id: 'uo', name: 'Ultimate Oscillator', short: 'UO', cat: 'Oscillators', range: [0, 100],
  inp: [['a', 'Fast length', 'i', 7], ['b', 'Middle length', 'i', 14], ['c', 'Slow length', 'i', 28]], pl: [['u', 'UO', RED]], lv: [[70, 'Upper', GRAY], [30, 'Lower', GRAY]],
  calc(d, p) {
    const bp = out(d.n), tr = out(d.n);
    for (let i = 1; i < d.n; i++) { const lo = Math.min(d.l[i], d.c[i - 1]), hi = Math.max(d.h[i], d.c[i - 1]); bp[i] = d.c[i] - lo; tr[i] = hi - lo; }
    const avg = n => ta.div(ta.sum(bp, n), ta.sum(tr, n)), a = avg(p.a), b = avg(p.b), c = avg(p.c);
    return { u: colorBy(a, i => 100 * (4 * a[i] + 2 * b[i] + c[i]) / 7).map(v => (isN(v) ? v : NaN)) };
  }
});
reg({
  id: 'tsi', name: 'True Strength Index', short: 'TSI', cat: 'Momentum',
  inp: [['l', 'Long length', 'i', 25], ['s', 'Short length', 'i', 13], ['g', 'Signal length', 'i', 13]], pl: [['t', 'True Strength Index', BLUE], ['g', 'Signal', PINK]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { const t = ta.tsi(d.c, p.l, p.s); return { t, g: ta.ema(t, p.g) }; }
});
reg({
  id: 'trix', name: 'TRIX', short: 'TRIX', cat: 'Momentum', inp: [lenInp(18)], pl: [['t', 'TRIX', RED]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { const lc = ta.map(d.c, Math.log), e = ta.ema(ta.ema(ta.ema(lc, p.len), p.len), p.len); return { t: ta.map(ta.change(e, 1), v => v * 10000) }; }
});
reg({
  id: 'dpo', name: 'Detrended Price Oscillator', short: 'DPO', cat: 'Oscillators', inp: [lenInp(21), ['ctr', 'Centered', 'b', false]], pl: [['d', 'DPO', '#43A047']], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { const bs = Math.floor(p.len / 2) + 1, m = ta.sma(d.c, p.len); if (p.ctr) return { d: ta.zip(ta.shift(d.c, bs), m, (c, x) => c - x), $off: { d: -bs } }; return { d: ta.zip(d.c, ta.shift(m, bs), (c, x) => c - x) }; }
});
reg({
  id: 'ppo', name: 'Percentage Price Oscillator', short: 'PPO', cat: 'Momentum',
  inp: [['f', 'Fast length', 'i', 12], ['s', 'Slow length', 'i', 26], srcInp(), ['g', 'Signal length', 'i', 9]],
  pl: [['h', 'Histogram', '#26A69A', 'c'], ['p', 'PPO', BLUE], ['g', 'Signal', ORANGE]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { const x = S(d, p.src), f = ta.ema(x, p.f), s = ta.ema(x, p.s), v = ta.zip(f, s, (a, b) => (b ? (a - b) / b * 100 : 0)), g = ta.ema(v, p.g), h = ta.sub(v, g); return { p: v, g, h, $col: { h: colorBy(h, i => (h[i] >= 0 ? '#26A69A' : '#FF5252')) } }; }
});
reg({
  id: 'pvo', name: 'Percentage Volume Oscillator', short: 'PVO', cat: 'Volume',
  inp: [['f', 'Fast length', 'i', 12], ['s', 'Slow length', 'i', 26], ['g', 'Signal length', 'i', 9]],
  pl: [['h', 'Histogram', '#26A69A', 'c'], ['p', 'PVO', BLUE], ['g', 'Signal', ORANGE]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { const f = ta.ema(d.v, p.f), s = ta.ema(d.v, p.s), v = ta.zip(f, s, (a, b) => (b ? (a - b) / b * 100 : 0)), g = ta.ema(v, p.g), h = ta.sub(v, g); return { p: v, g, h, $col: { h: colorBy(h, i => (h[i] >= 0 ? '#26A69A' : '#FF5252')) } }; }
});
reg({ id: 'cmo', name: 'Chande Momentum Oscillator', short: 'ChandeMO', cat: 'Momentum', inp: [lenInp(9), srcInp()], pl: [['c', 'ChandeMO', BLUE]], lv: [[50, 'Upper', GRAY], [0, 'Zero', GRAY, 'dotted'], [-50, 'Lower', GRAY]],
  calc(d, p) { const m = ta.change(S(d, p.src), 1), up = ta.sum(ta.map(m, v => Math.max(v, 0)), p.len), dn = ta.sum(ta.map(m, v => Math.max(-v, 0)), p.len); return { c: ta.zip(up, dn, (a, b) => (a + b ? 100 * (a - b) / (a + b) : 0)) }; } });
reg({
  id: 'crsi', name: 'Connors RSI', short: 'CRSI', cat: 'Oscillators', range: [0, 100],
  inp: [['r', 'RSI length', 'i', 3], ['u', 'UpDown length', 'i', 2], ['rk', 'ROC length', 'i', 100], srcInp()], pl: [['c', 'CRSI', BLUE]], lv: [[70, 'Upper', GRAY], [30, 'Lower', GRAY]], fl: [['L0', 'L1', 'rgba(33,150,243,0.1)']],
  calc(d, p) {
    const x = S(d, p.src), st = out(d.n); let s = 0;
    for (let i = 0; i < d.n; i++) { if (i > 0) { s = x[i] > x[i - 1] ? (s > 0 ? s + 1 : 1) : x[i] < x[i - 1] ? (s < 0 ? s - 1 : -1) : 0; } st[i] = s; }
    const a = ta.rsi(x, p.r), b = ta.rsi(st, p.u), c = ta.percentrank(ta.roc(x, 1), p.rk);
    return { c: ta.zip(a, b, (q, w, i) => (q + w + c[i]) / 3) };
  }
});
reg({
  id: 'coppock', name: 'Coppock Curve', short: 'Coppock', cat: 'Momentum', inp: [['w', 'WMA length', 'i', 10], ['l', 'Long RoC length', 'i', 14], ['s', 'Short RoC length', 'i', 11]], pl: [['c', 'Coppock Curve', BLUE]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { return { c: ta.wma(ta.add(ta.roc(d.c, p.l), ta.roc(d.c, p.s)), p.w) }; }
});
reg({
  id: 'fisher', name: 'Fisher Transform', short: 'Fisher', cat: 'Oscillators', inp: [lenInp(9)], pl: [['f', 'Fisher', BLUE], ['t', 'Trigger', ORANGE]],
  lv: [[1.5, '1.5', '#E91E63'], [0.75, '0.75', GRAY, 'dotted'], [0, '0', '#E91E63', 'dotted'], [-0.75, '-0.75', GRAY, 'dotted'], [-1.5, '-1.5', '#E91E63']],
  calc(d, p) {
    const hl = ta.src(d, 'hl2'), hi = ta.highest(hl, p.len), lo = ta.lowest(hl, p.len), f = out(d.n); let v = 0, fp = 0;
    for (let i = 0; i < d.n; i++) { if (!isN(hi[i])) continue; const rg = hi[i] - lo[i]; v = 0.66 * ((rg ? (hl[i] - lo[i]) / rg : 0.5) - 0.5) + 0.67 * v; v = Math.max(-0.999, Math.min(0.999, v)); fp = 0.5 * Math.log((1 + v) / (1 - v)) + 0.5 * fp; f[i] = fp; }
    return { f, t: ta.shift(f, 1) };
  }
});
reg({
  id: 'kst', name: 'Know Sure Thing', short: 'KST', cat: 'Momentum',
  inp: [['r1', 'RoC length #1', 'i', 10], ['r2', 'RoC length #2', 'i', 15], ['r3', 'RoC length #3', 'i', 20], ['r4', 'RoC length #4', 'i', 30], ['s1', 'SMA length #1', 'i', 10], ['s2', 'SMA length #2', 'i', 10], ['s3', 'SMA length #3', 'i', 10], ['s4', 'SMA length #4', 'i', 15], ['g', 'Signal length', 'i', 9]],
  pl: [['k', 'KST', GREEN], ['g', 'Signal', RED]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { const sr = (r, s) => ta.sma(ta.roc(d.c, r), s), a = sr(p.r1, p.s1), b = sr(p.r2, p.s2), c = sr(p.r3, p.s3), e = sr(p.r4, p.s4), k = ta.zip(a, b, (x, y, i) => x + 2 * y + 3 * c[i] + 4 * e[i]); return { k, g: ta.sma(k, p.g) }; }
});
reg({
  id: 'massidx', name: 'Mass Index', short: 'Mass', cat: 'Volatility', inp: [lenInp(10)], pl: [['m', 'Mass Index', BLUE]],
  calc(d, p) { const sp = ta.zip(d.h, d.l, (a, b) => a - b), e1 = ta.ema(sp, 9), e2 = ta.ema(e1, 9); return { m: ta.sum(ta.div(e1, e2), p.len) }; }
});
reg({
  id: 'rvgi', name: 'Relative Vigor Index', short: 'RVGI', cat: 'Oscillators', inp: [lenInp(10)], pl: [['r', 'RVGI', GREEN], ['s', 'Signal', RED]],
  calc(d, p) { const a = ta.swma(ta.zip(d.c, d.o, (c, o) => c - o)), b = ta.swma(ta.zip(d.h, d.l, (h, l) => h - l)), r = ta.div(ta.sum(a, p.len), ta.sum(b, p.len)); return { r, s: ta.swma(r) }; }
});
reg({
  id: 'rvi', name: 'Relative Volatility Index', short: 'RVI', cat: 'Volatility', range: [0, 100],
  inp: [['len', 'StdDev length', 'i', 10], srcInp(), ['el', 'EMA length', 'i', 14]], pl: [['r', 'RVI', PURPLE], ['ma', 'RVI-based MA', YELLOW, 'l', 1, { hide: true }]], lv: [[80, 'Upper', GRAY], [50, 'Middle', GRAY, 'dotted'], [20, 'Lower', GRAY]],
  calc(d, p) { const x = S(d, p.src), sd = ta.stdev(x, p.len), ch = ta.change(x, 1), up = ta.ema(ta.zip(ch, sd, (c, s) => (c <= 0 ? 0 : s)), p.el), dn = ta.ema(ta.zip(ch, sd, (c, s) => (c > 0 ? 0 : s)), p.el), r = ta.zip(up, dn, (u, w) => (u + w ? 100 * u / (u + w) : 50)); return { r, ma: ta.sma(r, 14) }; }
});
reg({
  id: 'smiei', name: 'SMI Ergodic Indicator', short: 'SMII', cat: 'Momentum', inp: [['s', 'Short length', 'i', 5], ['l', 'Long length', 'i', 20], ['g', 'Signal line length', 'i', 5]], pl: [['e', 'Indicator', BLUE], ['g', 'Signal', ORANGE]],
  calc(d, p) { const e = ta.map(ta.tsi(d.c, p.l, p.s), v => v / 100); return { e, g: ta.ema(e, p.g) }; }
});
reg({
  id: 'smieo', name: 'SMI Ergodic Oscillator', short: 'SMIO', cat: 'Momentum', inp: [['s', 'Short length', 'i', 5], ['l', 'Long length', 'i', 20], ['g', 'Signal line length', 'i', 5]], pl: [['o', 'Oscillator', '#FF5252', 'h']],
  calc(d, p) { const r = ta.map(ta.tsi(d.c, p.l, p.s), v => v / 100); return { o: ta.sub(r, ta.ema(r, p.g)) }; }
});
reg({
  id: 'smi', name: 'Stochastic Momentum Index', short: 'SMI', cat: 'Oscillators',
  inp: [['k', '%K length', 'i', 10], ['d', '%D length', 'i', 3], ['e', 'EMA length', 'i', 3]], pl: [['s', 'SMI', BLUE], ['g', 'SMI-based EMA', ORANGE]], lv: [[40, 'Upper', GRAY], [0, 'Zero', GRAY, 'dotted'], [-40, 'Lower', GRAY]],
  calc(d, p) {
    const hh = ta.highest(d.h, p.k), ll = ta.lowest(d.l, p.k), rel = ta.zip(d.c, hh, (c, h, i) => c - (h + ll[i]) / 2), rng = ta.zip(hh, ll, (h, l) => h - l);
    const e2 = (x, n) => ta.ema(ta.ema(x, n), n), s = ta.zip(e2(rel, p.d), e2(rng, p.d), (a, b) => (b ? 200 * (a / b) : 0));
    return { s, g: ta.ema(s, p.e) };
  }
});
reg({ id: 'bop', name: 'Balance of Power', short: 'BOP', cat: 'Momentum', inp: [], pl: [['b', 'BOP', '#FF5252']], lv: [[0, 'Zero', GRAY, 'solid']], calc(d) { return { b: ta.zip(ta.sub(d.c, d.o), ta.sub(d.h, d.l), (a, b) => (b ? a / b : 0)) }; } });
reg({
  id: 'bbp2', name: 'Bull Bear Power', short: 'BBPower', cat: 'Momentum', inp: [lenInp(13)], pl: [['b', 'BBPower', '#089981', 'c', 1]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) { const e = ta.ema(d.c, p.len), b = ta.zip(d.h, d.l, (h, l, i) => h - e[i] + (l - e[i])); return { b, $col: { b: colorBy(b, i => (b[i] >= 0 ? (i && b[i] < b[i - 1] ? '#ACE5DC' : '#089981') : (i && b[i] > b[i - 1] ? '#FCCBCD' : '#F23645'))) } }; }
});
reg({
  id: 'pmo', name: 'Price Momentum Oscillator', short: 'PMO', cat: 'Momentum', inp: [['a', 'First smoothing length', 'i', 35], ['b', 'Second smoothing length', 'i', 20], ['g', 'Signal length', 'i', 10]], pl: [['p', 'PMO', BLUE], ['g', 'Signal', ORANGE]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) {
    const roc = ta.roc(d.c, 1), cs = (x, n) => { const r = out(x.length); let pr = NaN; const a = 2 / n; for (let i = 0; i < x.length; i++) { if (!isN(x[i])) continue; pr = isN(pr) ? pr + a * (x[i] - pr) : x[i]; r[i] = pr; } return r; };
    const pm = ta.map(cs(ta.map(cs(roc, p.a), v => v * 10), p.b), v => v); return { p: pm, g: ta.ema(pm, p.g) };
  }
});
reg({
  id: 'specialk', name: "Pring's Special K", short: 'Special K', cat: 'Momentum', inp: [['g', 'Signal length', 'i', 100]], pl: [['k', 'Special K', BLUE], ['g', 'Signal', RED]], lv: [[0, 'Zero', GRAY, 'solid']],
  calc(d, p) {
    const pr = [[10, 10, 1], [15, 10, 2], [20, 10, 3], [30, 15, 4], [40, 50, 1], [65, 65, 2], [75, 75, 3], [100, 100, 4], [195, 130, 1], [265, 130, 2], [390, 130, 3], [530, 195, 4]];
    const parts = pr.map(([r, s, w]) => ta.map(ta.sma(ta.roc(d.c, r), s), v => v * w)), k = out(d.n);
    for (let i = 0; i < d.n; i++) { let s = 0, ok = true; for (const q of parts) { if (!isN(q[i])) { ok = false; break; } s += q[i]; } if (ok) k[i] = s; }
    return { k, g: ta.sma(k, p.g) };
  }
});
const rciCalc = (x, n) => {
  const L = x.length, r = out(L), idx = new Array(n);
  for (let i = n - 1; i < L; i++) {
    for (let k = 0; k < n; k++) idx[k] = k; const w = idx.map(k => x[i - k]); if (w.some(v => !isN(v))) continue;
    const order = idx.slice().sort((a, b) => w[b] - w[a]), rank = new Array(n); order.forEach((k, j) => { rank[k] = j + 1; });
    let dsum = 0; for (let k = 0; k < n; k++) dsum += (k + 1 - rank[k]) ** 2; r[i] = (1 - 6 * dsum / (n * (n * n - 1))) * 100;
  }
  return r;
};
reg({ id: 'rci', name: 'Rank Correlation Index', short: 'RCI', cat: 'Oscillators', range: [-100, 100], inp: [lenInp(10), srcInp()], pl: [['r', 'RCI', BLUE]], lv: [[80, 'Upper', GRAY], [-80, 'Lower', GRAY]], fl: [['L0', 'L1', 'rgba(33,150,243,0.1)']], calc(d, p) { return { r: rciCalc(S(d, p.src), p.len) }; } });
reg({ id: 'rciribbon', name: 'RCI Ribbon', short: 'RCI Ribbon', cat: 'Oscillators', range: [-100, 100], inp: [['a', 'Short RCI length', 'i', 10], ['b', 'Middle RCI length', 'i', 30], ['c', 'Long RCI length', 'i', 50], srcInp()], pl: [['a', 'Short RCI', RED], ['b', 'Middle RCI', BLUE], ['c', 'Long RCI', GREEN]], lv: [[80, 'Upper', GRAY], [-80, 'Lower', GRAY]], calc(d, p) { const x = S(d, p.src); return { a: rciCalc(x, p.a), b: rciCalc(x, p.b), c: rciCalc(x, p.c) }; } });
reg({ id: 'tsindex', name: 'Trend Strength Index', short: 'TSI', cat: 'Trend', range: [-1, 1], inp: [lenInp(14), srcInp()], pl: [['t', 'TSI', BLUE]], lv: [[0.5, 'Upper', GRAY], [0, 'Zero', GRAY, 'dotted'], [-0.5, 'Lower', GRAY]], calc(d, p) { const x = S(d, p.src), bi = Float64Array.from({ length: d.n }, (_, i) => i); return { t: ta.correlation(x, bi, p.len) }; } });
reg({
  id: 'chopzone', name: 'Chop Zone', short: 'Chop Zone', cat: 'Trend', inp: [], pl: [['z', 'Chop Zone', '#26C6DA', 'c', 1]],
  calc(d) {
    const ema = ta.ema(d.c, 34), hh = ta.highest(d.h, 30), ll = ta.lowest(d.l, 30), z = ta.const(d.n, 1), col = new Array(d.n);
    for (let i = 1; i < d.n; i++) {
      if (!isN(ema[i]) || !isN(hh[i])) continue;
      const span = 25 / (hh[i] - ll[i]) * ll[i], y2 = (ema[i - 1] - ema[i]) / ((hh[i] + ll[i]) / 2) * span, c = Math.sqrt(1 + y2 * y2);
      let ang = Math.round(180 * Math.acos(1 / c) / Math.PI); if (y2 > 0) ang = -ang;
      col[i] = ang >= 5 ? '#26C6DA' : ang >= 3.57 ? '#43A047' : ang >= 2.14 ? '#A5D6A7' : ang >= 0.71 ? '#009688' : ang <= -5 ? '#D50000' : ang <= -3.57 ? '#E91E63' : ang <= -2.14 ? '#FF6D00' : ang <= -0.71 ? '#FFB74D' : '#FDD835';
    }
    return { z, $col: { z: col } };
  }
});
reg({
  id: 'chop', name: 'Choppiness Index', short: 'CHOP', cat: 'Volatility', inp: [lenInp(14), offInp], pl: [['c', 'CHOP', BLUE]], lv: [[61.8, 'Upper Band', GRAY], [50, 'Middle', GRAY, 'dotted'], [38.2, 'Lower Band', GRAY]], fl: [['L0', 'L2', 'rgba(33,150,243,0.1)']],
  calc(d, p) { const s = ta.sum(ta.tr(d.h, d.l, d.c), p.len), hh = ta.highest(d.h, p.len), ll = ta.lowest(d.l, p.len); return { c: ta.zip(s, hh, (a, h, i) => (h - ll[i] > 0 ? 100 * Math.log10(a / (h - ll[i])) / Math.log10(p.len) : NaN)), $off: { c: p.off } }; }
});
reg({
  id: 'vortex', name: 'Vortex Indicator', short: 'VI', cat: 'Trend', inp: [lenInp(14)], pl: [['p', 'VI +', BLUE], ['m', 'VI -', PINK]],
  calc(d, p) { const vp = out(d.n), vm = out(d.n); for (let i = 1; i < d.n; i++) { vp[i] = Math.abs(d.h[i] - d.l[i - 1]); vm[i] = Math.abs(d.l[i] - d.h[i - 1]); } const tr = ta.sum(ta.tr(d.h, d.l, d.c), p.len); return { p: ta.div(ta.sum(vp, p.len), tr), m: ta.div(ta.sum(vm, p.len), tr) }; }
});
reg({ id: 'aroon', name: 'Aroon', short: 'Aroon', cat: 'Trend', range: [0, 100], inp: [lenInp(14)], pl: [['u', 'Aroon Up', '#FF6D00'], ['d', 'Aroon Down', BLUE]], calc(d, p) { const r = ta.aroon(d.h, d.l, p.len); return { u: r.up, d: r.dn }; } });
reg({ id: 'aroonosc', name: 'Aroon Oscillator', short: 'Aroon Osc', cat: 'Trend', range: [-100, 100], inp: [lenInp(14)], pl: [['o', 'Aroon Oscillator', BLUE, 'a']], lv: [[90, 'Upper', GRAY], [0, 'Zero', GRAY, 'dotted'], [-90, 'Lower', GRAY]], calc(d, p) { const r = ta.aroon(d.h, d.l, p.len); return { o: ta.sub(r.up, r.dn) }; } });
reg({ id: 'adx', name: 'Average Directional Index', short: 'ADX', cat: 'Trend', inp: [['as', 'ADX smoothing', 'i', 14], ['dl', 'DI length', 'i', 14]], pl: [['a', 'ADX', '#F50057']], calc(d, p) { return { a: ta.dmi(d.h, d.l, d.c, p.dl, p.as).adx }; } });
reg({ id: 'dmi', name: 'Directional Movement Index', short: 'DMI', cat: 'Trend', inp: [['as', 'ADX smoothing', 'i', 14], ['dl', 'DI length', 'i', 14]], pl: [['a', 'ADX', '#F50057'], ['p', '+DI', BLUE], ['m', '-DI', ORANGE]], calc(d, p) { const r = ta.dmi(d.h, d.l, d.c, p.dl, p.as); return { a: r.adx, p: r.plus, m: r.minus }; } });
reg({
  id: 'woodies', name: 'Woodies CCI', short: 'Woodies CCI', cat: 'Oscillators', inp: [['c', 'CCI turbo length', 'i', 6], ['t', 'CCI 14 length', 'i', 14]],
  pl: [['h', 'CCI histogram', GRAY, 'h', 1], ['tu', 'CCI Turbo', '#33CC33'], ['cc', 'CCI 14', '#FF0000']], lv: [[100, '+100', GRAY], [0, 'Zero', GRAY, 'solid'], [-100, '-100', GRAY], [200, '+200', GRAY, 'dotted'], [-200, '-200', GRAY, 'dotted']],
  calc(d, p) {
    const src = ta.src(d, 'hlc3'), tu = ta.cci(src, p.c), cc = ta.cci(src, p.t), col = new Array(d.n); let up = 0, dn = 0;
    for (let i = 0; i < d.n; i++) { if (cc[i] > 0) { up++; dn = 0; } else if (cc[i] < 0) { dn++; up = 0; } col[i] = up >= 6 ? '#009688' : dn >= 6 ? '#F44336' : up === 5 || dn === 5 ? '#FFEB3B' : GRAY; }
    return { h: cc, tu, cc, $col: { h: col } };
  }
});
reg({
  id: 'alligator', name: 'Williams Alligator', short: 'Alligator', cat: 'Bill Williams', ov: true,
  inp: [['jl', 'Jaw length', 'i', 13], ['tl', 'Teeth length', 'i', 8], ['ll', 'Lips length', 'i', 5], ['jo', 'Jaw offset', 'i', 8], ['to', 'Teeth offset', 'i', 5], ['lo', 'Lips offset', 'i', 3]],
  pl: [['j', 'Jaw', BLUE], ['t', 'Teeth', PINK], ['l', 'Lips', '#66BB6A']],
  calc(d, p) { const hl = ta.src(d, 'hl2'); return { j: ta.rma(hl, p.jl), t: ta.rma(hl, p.tl), l: ta.rma(hl, p.ll), $off: { j: p.jo, t: p.to, l: p.lo } }; }
});
reg({
  id: 'fractals', name: 'Williams Fractals', short: 'Fractals', cat: 'Bill Williams', ov: true, inp: [['n', 'Periods', 'i', 2, { min: 2 }]], pl: [],
  calc(d, p) { const ph = ta.pivothigh(d.h, p.n, p.n), pl = ta.pivotlow(d.l, p.n, p.n), $mk = []; for (let i = 0; i < d.n; i++) { if (isN(ph[i])) $mk.push({ i, pos: 'ab', sh: 'tu', c: RED, sz: 's' }); if (isN(pl[i])) $mk.push({ i, pos: 'be', sh: 'td', c: GREEN, sz: 's' }); } return { $mk }; }
});

/* =================== Volatility =================== */
reg({ id: 'atr', name: 'Average True Range', short: 'ATR', cat: 'Volatility', inp: [lenInp(14), ['sm', 'Smoothing', 'sel', 'RMA', ['RMA', 'SMA', 'EMA', 'WMA']]], pl: [['a', 'ATR', '#B71C1C']], calc(d, p) { return { a: ta.ma(p.sm === 'RMA' ? 'SMMA (RMA)' : p.sm, ta.tr(d.h, d.l, d.c), p.len) }; } });
reg({ id: 'stdev', name: 'Standard Deviation', short: 'StdDev', cat: 'Statistics', inp: [lenInp(20), srcInp()], pl: [['s', 'StdDev', BLUE]], calc(d, p) { return { s: ta.stdev(S(d, p.src), p.len) }; } });
reg({ id: 'stderr', name: 'Standard Error', short: 'StdErr', cat: 'Statistics', inp: [lenInp(14), srcInp()], pl: [['s', 'Standard Error', BLUE]], calc(d, p) { const x = S(d, p.src), r = out(d.n), n = p.len; for (let i = n - 1; i < d.n; i++) { const f = ta.lsq(x, i, n); r[i] = f.sd * Math.sqrt(n / Math.max(1, n - 2)); } return { s: r }; } });
reg({
  id: 'stderrb', name: 'Standard Error Bands', short: 'SEB', cat: 'Statistics', ov: true, inp: [lenInp(21), srcInp(), ['m', 'Multiplier', 'f', 2], ['sm', 'Smoothing', 'i', 3]], pl: [['u', 'Upper', BLUE], ['m', 'Middle', ORANGE], ['l', 'Lower', BLUE]], fl: [['u', 'l', 'rgba(41,98,255,0.05)']],
  calc(d, p) { const x = S(d, p.src), mid = ta.linreg(x, p.len, 0), se = out(d.n); for (let i = p.len - 1; i < d.n; i++) se[i] = ta.lsq(x, i, p.len).sd; const m = ta.sma(mid, p.sm), s = ta.sma(se, p.sm); return { m, u: ta.zip(m, s, (a, b) => a + p.m * b), l: ta.zip(m, s, (a, b) => a - p.m * b) }; }
});
reg({ id: 'chaikinvol', name: 'Chaikin Volatility', short: 'ChVol', cat: 'Volatility', inp: [['p', 'Periods', 'i', 10], ['r', 'Rate of change lookback', 'i', 10]], pl: [['c', 'Chaikin Volatility', BLUE]], lv: [[0, 'Zero', GRAY, 'solid']], calc(d, p) { return { c: ta.roc(ta.ema(ta.sub(d.h, d.l), p.p), p.r) }; } });
reg({
  id: 'hv', name: 'Historical Volatility', short: 'HV', cat: 'Volatility', inp: [lenInp(10)], pl: [['h', 'HV', BLUE]],
  calc(d, p) { const lr = out(d.n); for (let i = 1; i < d.n; i++) lr[i] = Math.log(d.c[i] / d.c[i - 1]); const iv = RC.IV.parse(d.iv || '1D'), per = iv.intraday || (iv.u === 'D' && iv.n === 1) ? 1 : 7, ann = d.sym && d.sym.cat === 'crypto' ? 365 : 252; return { h: ta.map(ta.stdev(lr, p.len), v => 100 * v * Math.sqrt(ann / per)) }; }
});
reg({
  id: 'volctc', name: 'Volatility Close-to-Close', short: 'Vol CtC', cat: 'Volatility', inp: [lenInp(10), ['ann', 'Days per year', 'i', 252]], pl: [['v', 'Volatility', BLUE]],
  calc(d, p) { const lr = out(d.n); for (let i = 1; i < d.n; i++) lr[i] = Math.log(d.c[i] / d.c[i - 1]); return { v: ta.map(ta.stdev(lr, p.len, true), v => 100 * v * Math.sqrt(p.ann)) }; }
});
reg({
  id: 'volzt', name: 'Volatility Zero Trend Close-to-Close', short: 'Vol ZTCtC', cat: 'Volatility', inp: [lenInp(10), ['ann', 'Days per year', 'i', 252]], pl: [['v', 'Volatility', BLUE]],
  calc(d, p) { const lr2 = out(d.n); for (let i = 1; i < d.n; i++) lr2[i] = Math.log(d.c[i] / d.c[i - 1]) ** 2; return { v: ta.map(ta.sma(lr2, p.len), v => 100 * Math.sqrt(v * p.ann)) }; }
});
reg({
  id: 'volohlc', name: 'Volatility O-H-L-C', short: 'Vol OHLC', cat: 'Volatility', inp: [lenInp(10), ['ann', 'Days per year', 'i', 252]], pl: [['v', 'Volatility', BLUE]],
  calc(d, p) { const g = out(d.n); for (let i = 0; i < d.n; i++) { const hl = Math.log(d.h[i] / d.l[i]), co = Math.log(d.c[i] / d.o[i]); g[i] = 0.5 * hl * hl - (2 * Math.log(2) - 1) * co * co; } return { v: ta.map(ta.sma(g, p.len), v => 100 * Math.sqrt(Math.max(0, v) * p.ann)) }; }
});
reg({ id: 'ulcer', name: 'Ulcer Index', short: 'Ulcer', cat: 'Volatility', inp: [lenInp(14), srcInp()], pl: [['u', 'Ulcer Index', BLUE]], calc(d, p) { const x = S(d, p.src), hh = ta.highest(x, p.len), dd = ta.zip(x, hh, (a, b) => (100 * (a - b) / b) ** 2); return { u: ta.map(ta.sma(dd, p.len), Math.sqrt) }; } });
reg({ id: 'eom', name: 'Ease of Movement', short: 'EOM', cat: 'Volume', inp: [lenInp(14), ['div', 'Divisor', 'f', 10000]], pl: [['e', 'EOM', '#43A047']], lv: [[0, 'Zero', GRAY, 'solid']], calc(d, p) { const hl2 = ta.src(d, 'hl2'), ch = ta.change(hl2, 1); return { e: ta.sma(ta.zip(ch, d.v, (c, v, i) => (v ? p.div * c * (d.h[i] - d.l[i]) / v : 0)), p.len) }; } });
reg({ id: 'efi', name: "Elder's Force Index", short: 'EFI', cat: 'Volume', fmt: 'vol', inp: [lenInp(13)], pl: [['e', 'Elder Force Index', RED]], lv: [[0, 'Zero', GRAY, 'solid']], calc(d, p) { return { e: ta.ema(ta.zip(ta.change(d.c, 1), d.v, (c, v) => c * v), p.len) }; } });
reg({ id: 'adr', name: 'Average Daily Range', short: 'ADR', cat: 'Volatility', inp: [lenInp(14, 'Length (days)')], pl: [['a', 'ADR', BLUE]],
  calc(d, p) {
    const per = ta.periods(d, 'D', d.tz), r = out(d.n), rg = per.map(q => q.h - q.l);
    for (let k = 0; k < per.length; k++) { if (k < p.len) continue; let s = 0; for (let j = 1; j <= p.len; j++) s += rg[k - j]; const v = s / p.len; for (let i = per[k].i0; i <= per[k].i1; i++) r[i] = v; }
    return { a: r };
  } });
reg({ id: 'median', name: 'Median', short: 'Median', cat: 'Statistics', ov: true, inp: [lenInp(3, 'Median length'), srcInp('hl2'), ['al', 'ATR length', 'i', 14], ['am', 'ATR multiplier', 'f', 2]], pl: [['m', 'Median', '#FF5252'], ['u', 'Upper', GREEN], ['l', 'Lower', GREEN]], fl: [['u', 'l', 'rgba(8,153,129,0.08)']],
  calc(d, p) { const m = ta.median(S(d, p.src), p.len), a = ta.atr(d.h, d.l, d.c, p.al); return { m, u: ta.zip(m, a, (x, y) => x + p.am * y), l: ta.zip(m, a, (x, y) => x - p.am * y) }; } });
reg({ id: 'avgprice', name: 'Average Price', short: 'AvgPrice', cat: 'Statistics', ov: true, inp: [], pl: [['a', 'Average Price', BLUE]], calc(d) { return { a: ta.src(d, 'ohlc4') }; } });
reg({ id: 'typprice', name: 'Typical Price', short: 'TypPrice', cat: 'Statistics', ov: true, inp: [], pl: [['a', 'Typical Price', BLUE]], calc(d) { return { a: ta.src(d, 'hlc3') }; } });
reg({ id: 'majrule', name: 'Majority Rule', short: 'MajRule', cat: 'Statistics', range: [0, 100], inp: [['len', 'Rolling period', 'i', 14]], pl: [['m', 'Majority Rule', BLUE]], lv: [[50, 'Middle', GRAY, 'dotted']], calc(d, p) { const up = out(d.n); for (let i = 1; i < d.n; i++) up[i] = d.c[i] > d.c[i - 1] ? 1 : 0; return { m: ta.map(ta.sma(up, p.len), v => v * 100) }; } });
reg({
  id: 'asi', name: 'Accumulative Swing Index', short: 'ASI', cat: 'Momentum', inp: [['lim', 'Limit move value', 'f', 10]], pl: [['a', 'ASI', BLUE]],
  calc(d, p) {
    const a = out(d.n); let cum = 0;
    for (let i = 1; i < d.n; i++) {
      const C = d.c[i], C1 = d.c[i - 1], O = d.o[i], O1 = d.o[i - 1], H = d.h[i], L = d.l[i];
      const K = Math.max(Math.abs(H - C1), Math.abs(L - C1)), A = Math.abs(H - C1), B = Math.abs(L - C1), Cc = Math.abs(H - L), D = Math.abs(C1 - O1);
      let R; if (A >= B && A >= Cc) R = A - 0.5 * B + 0.25 * D; else if (B >= A && B >= Cc) R = B - 0.5 * A + 0.25 * D; else R = Cc + 0.25 * D;
      const si = R ? 50 * ((C - C1) + 0.5 * (C - O) + 0.25 * (C1 - O1)) / R * (K / p.lim) : 0; cum += si; a[i] = cum;
    }
    return { a };
  }
});

/* =================== Volume =================== */
reg({
  id: 'vol', name: 'Volume', short: 'Vol', cat: 'Volume', ov: true, scale: 'own', scaleH: 0.22, fmt: 'vol',
  inp: [['mal', 'MA length', 'i', 20], ['ma', 'Show MA', 'b', false], ['cbp', 'Color based on previous close', 'b', false]],
  pl: [['v', 'Volume', 'rgba(8,153,129,0.5)', 'c', 1, { c2: 'rgba(242,54,69,0.5)', updown: true }], ['m', 'Volume MA', BLUE, 'l', 1]],
  calc(d, p) {
    const col = colorBy(d.c, i => ((p.cbp ? (i ? d.c[i] >= d.c[i - 1] : true) : d.c[i] >= d.o[i]) ? 1 : -1));
    return { v: d.v, m: ta.sma(d.v, p.mal), $dir: { v: col }, $show: { m: p.ma } };
  }
});
reg({ id: 'obv', name: 'On Balance Volume', short: 'OBV', cat: 'Volume', fmt: 'vol', inp: smoothInps(), pl: [['o', 'OnBalanceVolume', BLUE], ['sm', 'Smoothing', YELLOW, 'l', 1, { hide: true }]], calc(d, p) { const o = ta.obv(d.c, d.v); return { o, sm: smooth(o, p) }; } });
reg({ id: 'ad', name: 'Accumulation/Distribution', short: 'Accum/Dist', cat: 'Volume', fmt: 'vol', inp: [], pl: [['a', 'Accumulation/Distribution', '#999915']], calc(d) { return { a: ta.accdist(d.h, d.l, d.c, d.v) }; } });
reg({ id: 'cmf', name: 'Chaikin Money Flow', short: 'CMF', cat: 'Volume', inp: [lenInp(20)], pl: [['c', 'CMF', '#43A047']], lv: [[0, 'Zero', GRAY, 'solid']], calc(d, p) { const mf = ta.zip(d.c, d.v, (c, v, i) => { const r = d.h[i] - d.l[i]; return r ? ((c - d.l[i]) - (d.h[i] - c)) / r * v : 0; }); return { c: ta.div(ta.sum(mf, p.len), ta.sum(d.v, p.len)) }; } });
reg({ id: 'chaikinosc', name: 'Chaikin Oscillator', short: 'Chaikin Osc', cat: 'Volume', fmt: 'vol', inp: [['f', 'Fast length', 'i', 3], ['s', 'Slow length', 'i', 10]], pl: [['c', 'Chaikin Oscillator', '#EC407A']], lv: [[0, 'Zero', GRAY, 'solid']], calc(d, p) { const ad = ta.accdist(d.h, d.l, d.c, d.v); return { c: ta.sub(ta.ema(ad, p.f), ta.ema(ad, p.s)) }; } });
reg({ id: 'mfi', name: 'Money Flow Index', short: 'MFI', cat: 'Volume', range: [0, 100], inp: [lenInp(14)], pl: [['m', 'MF', PURPLE]], lv: levels3(80, 50, 20), fl: [['L0', 'L2', 'rgba(126,87,194,0.1)']], calc(d, p) { return { m: ta.mfi(ta.src(d, 'hlc3'), d.v, p.len) }; } });
reg({ id: 'pvt', name: 'Price Volume Trend', short: 'PVT', cat: 'Volume', fmt: 'vol', inp: [], pl: [['p', 'PVT', BLUE]], calc(d) { return { p: ta.pvt(d.c, d.v) }; } });
reg({ id: 'netvol', name: 'Net Volume', short: 'Net Volume', cat: 'Volume', fmt: 'vol', inp: [], pl: [['n', 'Net Volume', BLUE]], lv: [[0, 'Zero', GRAY, 'solid']], calc(d) { return { n: colorBy(d.c, i => (i ? (d.c[i] > d.c[i - 1] ? d.v[i] : d.c[i] < d.c[i - 1] ? -d.v[i] : 0) : 0)).map(Number) }; } });
reg({ id: 'nvi', name: 'Negative Volume Index', short: 'NVI', cat: 'Volume', inp: [['ema', 'EMA length', 'i', 255]], pl: [['n', 'NVI', BLUE], ['e', 'NVI-based EMA', ORANGE]], calc(d, p) { const r = out(d.n); let v = 1000; for (let i = 0; i < d.n; i++) { if (i && d.v[i] < d.v[i - 1] && d.c[i - 1]) v += (d.c[i] - d.c[i - 1]) / d.c[i - 1] * v; r[i] = v; } return { n: r, e: ta.ema(r, p.ema) }; } });
reg({ id: 'pvi', name: 'Positive Volume Index', short: 'PVI', cat: 'Volume', inp: [['ema', 'EMA length', 'i', 255]], pl: [['n', 'PVI', BLUE], ['e', 'PVI-based EMA', ORANGE]], calc(d, p) { const r = out(d.n); let v = 1000; for (let i = 0; i < d.n; i++) { if (i && d.v[i] > d.v[i - 1] && d.c[i - 1]) v += (d.c[i] - d.c[i - 1]) / d.c[i - 1] * v; r[i] = v; } return { n: r, e: ta.ema(r, p.ema) }; } });
reg({ id: 'volosc', name: 'Volume Oscillator', short: 'Vol Osc', cat: 'Volume', inp: [['s', 'Short length', 'i', 5], ['l', 'Long length', 'i', 10]], pl: [['v', 'Volume Osc', BLUE]], lv: [[0, 'Zero', GRAY, 'solid']], calc(d, p) { const s = ta.ema(d.v, p.s), l = ta.ema(d.v, p.l); return { v: ta.zip(s, l, (a, b) => (b ? 100 * (a - b) / b : 0)) }; } });
reg({
  id: 'klinger', name: 'Klinger Oscillator', short: 'Klinger', cat: 'Volume', fmt: 'vol', inp: [['f', 'Fast', 'i', 34], ['s', 'Slow', 'i', 55], ['g', 'Signal', 'i', 13]], pl: [['k', 'Klinger Oscillator', BLUE], ['g', 'Signal', '#43A047']],
  calc(d, p) { const hlc = ta.src(d, 'hlc3'), sv = out(d.n); for (let i = 1; i < d.n; i++) sv[i] = hlc[i] - hlc[i - 1] >= 0 ? d.v[i] : -d.v[i]; const k = ta.sub(ta.ema(sv, p.f), ta.ema(sv, p.s)); return { k, g: ta.ema(k, p.g) }; }
});
const dirVol = d => { // buy/sell split of each bar: exact when the feed has taker-buy volume, else from candle position
  const buy = out(d.n), sell = out(d.n);
  for (let i = 0; i < d.n; i++) {
    const v = d.v[i] || 0;
    if (d.tb && isN(d.tb[i]) && d.tb[i] >= 0) { buy[i] = d.tb[i]; sell[i] = v - d.tb[i]; continue; }
    const rg = d.h[i] - d.l[i]; const f = rg > 0 ? (d.c[i] - d.l[i]) / rg : d.c[i] >= d.o[i] ? 1 : 0; buy[i] = v * f; sell[i] = v - buy[i];
  }
  return { buy, sell };
};
RC.dirVol = dirVol;
reg({ id: 'updownvol', name: 'Up/Down Volume', short: 'Up/Down Vol', cat: 'Volume', fmt: 'vol', inp: [], pl: [['u', 'Up Volume', TEAL, 'c'], ['d', 'Down Volume', RED, 'c'], ['n', 'Delta', '#FFEB3B', 'l', 1, { hide: true }]], lv: [[0, 'Zero', GRAY, 'solid']], calc(d) { const { buy, sell } = dirVol(d); return { u: buy, d: ta.map(sell, v => -v), n: ta.sub(buy, sell) }; } });
reg({ id: 'voldelta', name: 'Volume Delta', short: 'Vol Delta', cat: 'Volume', fmt: 'vol', inp: [], pl: [['d', 'Volume Delta', TEAL, 'c', 1, { c2: RED }]], lv: [[0, 'Zero', GRAY, 'solid']], calc(d) { const { buy, sell } = dirVol(d); return { d: ta.sub(buy, sell) }; } });
reg({
  id: 'cvd', name: 'Cumulative Volume Delta', short: 'CVD', cat: 'Volume', fmt: 'vol', inp: [['anc', 'Anchor period', 'sel', 'Session', ['Session', 'Week', 'Month', 'Year', 'None']]], pl: [['c', 'CVD', TEAL, 'c', 1, { c2: RED }]],
  calc(d, p) { const { buy, sell } = dirVol(d), r = out(d.n); let s = 0, k0 = null; const per = { Session: 'D', Week: 'W', Month: 'M', Year: 'Y' }[p.anc]; for (let i = 0; i < d.n; i++) { if (per) { const k = ta.periodKey(d.t[i], per, d.tz); if (k !== k0) { s = 0; k0 = k; } } s += buy[i] - sell[i]; r[i] = s; } return { c: r }; }
});
reg({
  id: 'vol24', name: '24-hour Volume', short: '24h Vol', cat: 'Volume', fmt: 'vol', inp: [], pl: [['v', '24h Volume', BLUE, 'a']],
  calc(d) { const r = out(d.n); let j = 0, s = 0; for (let i = 0; i < d.n; i++) { s += d.v[i] || 0; while (d.t[i] - d.t[j] >= 864e5) { s -= d.v[j] || 0; j++; } r[i] = s; } return { v: r }; }
});
reg({
  id: 'rvol', name: 'Relative Volume at Time', short: 'RelVol', cat: 'Volume', inp: [['days', 'Days to average', 'i', 10], ['cum', 'Cumulative', 'b', false]], pl: [['r', 'Relative Volume', TEAL, 'c', 1, { c2: RED }]], lv: [[1, 'One', GRAY, 'solid']],
  calc(d, p) {
    const r = out(d.n), hist = new Map(), tod = i => { const t = RC.tparts(d.t[i], d.tz); return t.h * 60 + t.mi; };
    let dk = null, cum = 0;
    for (let i = 0; i < d.n; i++) {
      const tp = RC.tparts(d.t[i], d.tz), k = tp.y * 400 + tp.mo * 32 + tp.d; if (k !== dk) { dk = k; cum = 0; }
      cum += d.v[i] || 0; const slot = tod(i), val = p.cum ? cum : d.v[i] || 0, arr = hist.get(slot) || [];
      if (arr.length) { const avg = arr.reduce((a, b) => a + b, 0) / arr.length; r[i] = avg ? val / avg : NaN; }
      arr.push(val); if (arr.length > p.days) arr.shift(); hist.set(slot, arr);
    }
    return { r, $col: { r: colorBy(r, i => (r[i] >= 1 ? 'rgba(38,166,154,0.8)' : 'rgba(242,54,69,0.8)')) } };
  }
});

/* =================== VWAP family =================== */
const ANCH = { Session: 'D', Week: 'W', Month: 'M', Quarter: 'Q', Year: 'Y', Decade: '10Y', Century: '100Y' };
reg({
  id: 'vwap', name: 'Volume Weighted Average Price', short: 'VWAP', cat: 'Volume', ov: true,
  inp: [['anc', 'Anchor period', 'sel', 'Session', Object.keys(ANCH)], srcInp('hlc3'), offInp, ['b1', 'Bands multiplier #1', 'f', 1], ['s1', 'Show band #1', 'b', true], ['b2', 'Bands multiplier #2', 'f', 2], ['s2', 'Show band #2', 'b', false], ['b3', 'Bands multiplier #3', 'f', 3], ['s3', 'Show band #3', 'b', false]],
  pl: [['v', 'VWAP', '#2962FF'], ['u1', 'Upper Band #1', '#4CAF50'], ['l1', 'Lower Band #1', '#4CAF50'], ['u2', 'Upper Band #2', '#808000'], ['l2', 'Lower Band #2', '#808000'], ['u3', 'Upper Band #3', '#00897B'], ['l3', 'Lower Band #3', '#00897B']],
  fl: [['u1', 'l1', 'rgba(76,175,80,0.1)'], ['u2', 'l2', 'rgba(128,128,0,0.1)'], ['u3', 'l3', 'rgba(0,137,123,0.1)']],
  calc(d, p) {
    const per = ANCH[p.anc] || 'D', r = ta.vwapAnchored(d, S(d, p.src), t => ta.periodKey(t, per, d.tz), [p.b1, p.b2, p.b3]);
    return { v: r.vwap, u1: r.bands[0].up, l1: r.bands[0].lo, u2: r.bands[1].up, l2: r.bands[1].lo, u3: r.bands[2].up, l3: r.bands[2].lo, $brk: true, $show: { u1: p.s1, l1: p.s1, u2: p.s2, l2: p.s2, u3: p.s3, l3: p.s3 }, $off: { v: p.off } };
  }
});
reg({
  id: 'vwapauto', name: 'VWAP Auto Anchored', short: 'VWAP AA', cat: 'Volume', ov: true,
  inp: [['mode', 'Anchor', 'sel', 'Highest High', ['Highest High', 'Lowest Low', 'Highest Volume']], lenInp(20, 'Length'), srcInp('hlc3')],
  pl: [['v', 'VWAP', '#2962FF']],
  calc(d, p) {
    const n = Math.min(p.len, d.n); if (!n) return {}; let a = d.n - n, best = -Infinity;
    for (let i = d.n - n; i < d.n; i++) { const v = p.mode === 'Highest High' ? d.h[i] : p.mode === 'Lowest Low' ? -d.l[i] : d.v[i]; if (v > best) { best = v; a = i; } }
    const src = S(d, p.src), r = out(d.n); let sv = 0, spv = 0; for (let i = a; i < d.n; i++) { sv += d.v[i]; spv += src[i] * d.v[i]; r[i] = sv ? spv / sv : src[i]; }
    return { v: r, $mk: [{ i: a, pos: p.mode === 'Lowest Low' ? 'be' : 'ab', sh: 'di', c: '#2962FF', sz: 's' }] };
  }
});
reg({
  id: 'twap', name: 'Time Weighted Average Price', short: 'TWAP', cat: 'Trend', ov: true, inp: [['anc', 'Anchor period', 'sel', 'Session', Object.keys(ANCH)], srcInp('ohlc4')], pl: [['t', 'TWAP', '#FF6D00']],
  calc(d, p) { const per = ANCH[p.anc], src = S(d, p.src), r = out(d.n); let s = 0, c = 0, k0 = null; for (let i = 0; i < d.n; i++) { const k = ta.periodKey(d.t[i], per, d.tz); if (k !== k0) { s = 0; c = 0; k0 = k; } s += src[i]; c++; r[i] = s / c; } return { t: r, $brk: true }; }
});
reg({
  id: 'visavg', name: 'Visible Average Price', short: 'VAP', cat: 'Trend', ov: true, dyn: 'visible', inp: [srcInp()], pl: [['a', 'Visible Average Price', '#FF6D00', 'l', 1, { style: 'dashed' }]],
  calc(d, p, x) { const v = x && x.vis ? x.vis : { i0: 0, i1: d.n - 1 }, src = S(d, p.src); let s = 0, c = 0; for (let i = Math.max(0, v.i0); i <= Math.min(d.n - 1, v.i1); i++) { s += src[i]; c++; } const r = out(d.n); const a = c ? s / c : NaN; for (let i = Math.max(0, v.i0); i <= Math.min(d.n - 1, v.i1); i++) r[i] = a; return { a: r }; }
});

/* =================== divergence helper (RSI divergence etc.) =================== */
RC.divergences = function (osc, d, left, right, regular, hidden) {
  const ph = ta.pivothigh(osc, left, right), pl = ta.pivotlow(osc, left, right), lines = [], marks = [];
  let lastH = -1, lastL = -1;
  for (let i = 0; i < osc.length; i++) {
    if (isN(pl[i])) {
      if (lastL >= 0 && i - lastL <= 60) {
        if (regular !== false && osc[i] > osc[lastL] && d.l[i] < d.l[lastL]) { lines.push({ i1: lastL, p1: osc[lastL], i2: i, p2: osc[i], c: GREEN, w: 2 }); marks.push({ i, p: osc[i], sh: 'lu', c: GREEN, t: 'Bull', tc: '#fff', sz: 's' }); }
        else if (hidden && osc[i] < osc[lastL] && d.l[i] > d.l[lastL]) { lines.push({ i1: lastL, p1: osc[lastL], i2: i, p2: osc[i], c: 'rgba(8,153,129,0.6)', w: 2 }); marks.push({ i, p: osc[i], sh: 'lu', c: 'rgba(8,153,129,0.6)', t: 'H Bull', tc: '#fff', sz: 's' }); }
      }
      lastL = i;
    }
    if (isN(ph[i])) {
      if (lastH >= 0 && i - lastH <= 60) {
        if (regular !== false && osc[i] < osc[lastH] && d.h[i] > d.h[lastH]) { lines.push({ i1: lastH, p1: osc[lastH], i2: i, p2: osc[i], c: RED, w: 2 }); marks.push({ i, p: osc[i], sh: 'ld', c: RED, t: 'Bear', tc: '#fff', sz: 's' }); }
        else if (hidden && osc[i] > osc[lastH] && d.h[i] < d.h[lastH]) { lines.push({ i1: lastH, p1: osc[lastH], i2: i, p2: osc[i], c: 'rgba(242,54,69,0.6)', w: 2 }); marks.push({ i, p: osc[i], sh: 'ld', c: 'rgba(242,54,69,0.6)', t: 'H Bear', tc: '#fff', sz: 's' }); }
      }
      lastH = i;
    }
  }
  return { lines, marks };
};
reg({
  id: 'rsidiv', name: 'RSI Divergence Indicator', short: 'RSI Div', cat: 'Oscillators', range: [0, 100],
  inp: [lenInp(14, 'RSI period'), srcInp(), ['lb', 'Pivot lookback right', 'i', 5], ['lf', 'Pivot lookback left', 'i', 5], ['reg', 'Plot bullish/bearish', 'b', true], ['hid', 'Plot hidden', 'b', false]],
  pl: [['r', 'RSI', PURPLE]], lv: [[70, 'Upper', GRAY], [50, 'Middle', GRAY, 'dotted'], [30, 'Lower', GRAY]], fl: [['L0', 'L2', 'rgba(126,87,194,0.1)']],
  calc(d, p) { const r = ta.rsi(S(d, p.src), p.len), dv = RC.divergences(r, d, p.lf, p.lb, p.reg, p.hid); return { r, $ln: dv.lines, $mk: dv.marks }; }
});
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
