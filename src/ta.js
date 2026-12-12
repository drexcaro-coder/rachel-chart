/* RACHEL CHART — technical analysis math (Pine-compatible semantics where practical). Arrays in, Float64Array out, NaN = no value. */
(function (RC) {
'use strict';
const isN = v => typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity;
const out = n => new Float64Array(n).fill(NaN);
const A = x => (x instanceof Float64Array ? x : Float64Array.from(x, v => (v == null ? NaN : +v)));

const ta = {};
ta.out = out;
ta.arr = A;
ta.const = (n, v) => new Float64Array(n).fill(v);
ta.map = (x, f) => { const r = out(x.length); for (let i = 0; i < x.length; i++) { const v = x[i]; r[i] = isN(v) ? f(v, i) : NaN; } return r; };
ta.zip = (a, b, f) => { const n = a.length, r = out(n); for (let i = 0; i < n; i++) { const x = a[i], y = b[i]; r[i] = isN(x) && isN(y) ? f(x, y, i) : NaN; } return r; };
ta.add = (a, b) => ta.zip(a, b, (x, y) => x + y);
ta.sub = (a, b) => ta.zip(a, b, (x, y) => x - y);
ta.mul = (a, k) => typeof k === 'number' ? ta.map(a, v => v * k) : ta.zip(a, k, (x, y) => x * y);
ta.div = (a, b) => ta.zip(a, b, (x, y) => (y === 0 ? NaN : x / y));
ta.shift = (x, k) => { const n = x.length, r = out(n); for (let i = 0; i < n; i++) { const j = i - k; if (j >= 0 && j < n) r[i] = x[j]; } return r; };
ta.nz = (x, d) => ta.map(Float64Array.from(x, v => (isN(v) ? v : d || 0)), v => v);
ta.last = x => { for (let i = x.length - 1; i >= 0; i--) if (isN(x[i])) return x[i]; return NaN; };

/* sources */
ta.src = function (d, name) {
  const { o, h, l, c, v } = d, n = c.length;
  switch (name) {
    case 'open': return o; case 'high': return h; case 'low': return l; case 'volume': return v; case 'close': return c;
    case 'hl2': { const r = out(n); for (let i = 0; i < n; i++) r[i] = (h[i] + l[i]) / 2; return r; }
    case 'hlc3': { const r = out(n); for (let i = 0; i < n; i++) r[i] = (h[i] + l[i] + c[i]) / 3; return r; }
    case 'ohlc4': { const r = out(n); for (let i = 0; i < n; i++) r[i] = (o[i] + h[i] + l[i] + c[i]) / 4; return r; }
    case 'hlcc4': { const r = out(n); for (let i = 0; i < n; i++) r[i] = (h[i] + l[i] + 2 * c[i]) / 4; return r; }
    default: return (d.ext && d.ext[name]) || c;
  }
};
ta.SOURCES = ['open', 'high', 'low', 'close', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'];

/* moving averages */
ta.sma = function (x, n) {
  x = A(x); n = Math.max(1, n | 0); const L = x.length, r = out(L); let s = 0, c = 0;
  for (let i = 0; i < L; i++) { const v = x[i]; if (!isN(v)) { s = 0; c = 0; continue; } s += v; c++; if (c > n) { s -= x[i - n]; c = n; } if (c === n) r[i] = s / n; }
  return r;
};
ta.sum = function (x, n) {
  x = A(x); n = Math.max(1, n | 0); const L = x.length, r = out(L); let s = 0, c = 0;
  for (let i = 0; i < L; i++) { const v = x[i]; if (!isN(v)) { s = 0; c = 0; continue; } s += v; c++; if (c > n) { s -= x[i - n]; c = n; } if (c === n) r[i] = s; }
  return r;
};
function expo(x, n, a) {
  const L = x.length, r = out(L); let prev = NaN, s = 0, c = 0;
  for (let i = 0; i < L; i++) {
    const v = x[i]; if (!isN(v)) continue;
    if (!isN(prev)) { s += v; c++; if (c === n) { prev = s / n; r[i] = prev; } }
    else { prev = a * v + (1 - a) * prev; r[i] = prev; }
  }
  return r;
}
ta.ema = (x, n) => { n = Math.max(1, n | 0); return expo(A(x), n, 2 / (n + 1)); };
ta.rma = (x, n) => { n = Math.max(1, n | 0); return expo(A(x), n, 1 / n); };
ta.wma = function (x, n) {
  x = A(x); n = Math.max(1, n | 0); const L = x.length, r = out(L), den = n * (n + 1) / 2;
  let c = 0;
  for (let i = 0; i < L; i++) {
    if (!isN(x[i])) { c = 0; continue; } c++;
    if (c >= n) { let s = 0; for (let k = 0; k < n; k++) s += x[i - k] * (n - k); r[i] = s / den; }
  }
  return r;
};
ta.swma = x => { x = A(x); const L = x.length, r = out(L); for (let i = 3; i < L; i++) r[i] = x[i - 3] / 6 + x[i - 2] * 2 / 6 + x[i - 1] * 2 / 6 + x[i] / 6; return r; };
ta.vwma = (x, v, n) => ta.div(ta.sma(ta.mul(A(x), A(v)), n), ta.sma(v, n));
ta.hma = (x, n) => { n = Math.max(2, n | 0); const a = ta.wma(x, Math.floor(n / 2)), b = ta.wma(x, n); return ta.wma(ta.zip(a, b, (p, q) => 2 * p - q), Math.max(1, Math.floor(Math.sqrt(n)))); };
ta.dema = (x, n) => { const e = ta.ema(x, n), e2 = ta.ema(e, n); return ta.zip(e, e2, (a, b) => 2 * a - b); };
ta.tema = (x, n) => { const e = ta.ema(x, n), e2 = ta.ema(e, n), e3 = ta.ema(e2, n), r = out(e.length); for (let i = 0; i < e.length; i++) r[i] = 3 * (e[i] - e2[i]) + e3[i]; return r; };
ta.trima = (x, n) => ta.sma(ta.sma(x, Math.ceil((n + 1) / 2)), Math.floor((n + 1) / 2));
ta.alma = function (x, n, off, sig) {
  x = A(x); n = Math.max(1, n | 0); off = off == null ? 0.85 : off; sig = sig == null ? 6 : sig;
  const L = x.length, r = out(L), m = off * (n - 1), s = n / sig, w = new Float64Array(n); let norm = 0;
  for (let i = 0; i < n; i++) { w[i] = Math.exp(-((i - m) ** 2) / (2 * s * s)); norm += w[i]; }
  let c = 0;
  for (let i = 0; i < L; i++) { if (!isN(x[i])) { c = 0; continue; } c++; if (c >= n) { let sum = 0; for (let k = 0; k < n; k++) sum += x[i - n + 1 + k] * w[k]; r[i] = sum / norm; } }
  return r;
};
ta.hamming = function (x, n) {
  x = A(x); n = Math.max(1, n | 0); const L = x.length, r = out(L), w = new Float64Array(n); let norm = 0;
  for (let k = 0; k < n; k++) { w[k] = 0.54 - 0.46 * Math.cos(2 * Math.PI * k / Math.max(1, n - 1)); norm += w[k]; }
  let c = 0;
  for (let i = 0; i < L; i++) { if (!isN(x[i])) { c = 0; continue; } c++; if (c >= n) { let s = 0; for (let k = 0; k < n; k++) s += x[i - k] * w[k]; r[i] = s / norm; } }
  return r;
};
ta.linreg = function (x, n, off) {
  x = A(x); n = Math.max(2, n | 0); off = off || 0; const L = x.length, r = out(L);
  const sx = n * (n - 1) / 2, sxx = (n - 1) * n * (2 * n - 1) / 6, den = n * sxx - sx * sx; let c = 0;
  for (let i = 0; i < L; i++) {
    if (!isN(x[i])) { c = 0; continue; } c++;
    if (c >= n) { let sy = 0, sxy = 0; for (let k = 0; k < n; k++) { const y = x[i - n + 1 + k]; sy += y; sxy += k * y; } const sl = (n * sxy - sx * sy) / den, ic = (sy - sl * sx) / n; r[i] = ic + sl * (n - 1 - off); }
  }
  return r;
};
/** slope/intercept of last n values ending at index i (x = 0 oldest) */
ta.lsq = function (x, i, n) {
  let sy = 0, sxy = 0; const sx = n * (n - 1) / 2, sxx = (n - 1) * n * (2 * n - 1) / 6;
  for (let k = 0; k < n; k++) { const y = x[i - n + 1 + k]; sy += y; sxy += k * y; }
  const sl = (n * sxy - sx * sy) / (n * sxx - sx * sx), ic = (sy - sl * sx) / n;
  let dev = 0; for (let k = 0; k < n; k++) { const y = x[i - n + 1 + k], f = ic + sl * k; dev += (y - f) ** 2; }
  return { slope: sl, icpt: ic, sd: Math.sqrt(dev / n) };
};
ta.kama = function (x, n, fast, slow) {
  x = A(x); n = n || 10; const fs = 2 / ((fast || 2) + 1), ss = 2 / ((slow || 30) + 1), L = x.length, r = out(L); let prev = NaN;
  for (let i = 0; i < L; i++) {
    if (i < n) { continue; }
    let vol = 0; for (let k = 0; k < n; k++) vol += Math.abs(x[i - k] - x[i - k - 1]);
    const er = vol === 0 ? 0 : Math.abs(x[i] - x[i - n]) / vol, sc = (er * (fs - ss) + ss) ** 2;
    if (!isN(x[i]) || !isN(x[i - n])) continue;
    prev = isN(prev) ? prev + sc * (x[i] - prev) : x[i]; r[i] = prev;
  }
  return r;
};
ta.mcginley = function (x, n) {
  x = A(x); const e = ta.ema(x, n), L = x.length, r = out(L); let prev = NaN;
  for (let i = 0; i < L; i++) {
    if (!isN(prev)) { if (isN(e[i])) prev = e[i]; r[i] = prev; continue; }
    if (!isN(x[i])) { r[i] = prev; continue; }
    prev = prev + (x[i] - prev) / (n * Math.pow(x[i] / prev, 4)); r[i] = prev;
  }
  return r;
};
ta.MA_TYPES = ['SMA', 'EMA', 'SMMA (RMA)', 'WMA', 'VWMA', 'HMA', 'DEMA', 'TEMA', 'ALMA', 'LSMA', 'KAMA', 'McGinley', 'Hamming', 'TRIMA'];
ta.ma = function (type, x, n, v) {
  switch (type) {
    case 'EMA': return ta.ema(x, n); case 'SMMA (RMA)': case 'RMA': case 'SMMA': return ta.rma(x, n);
    case 'WMA': return ta.wma(x, n); case 'VWMA': return v ? ta.vwma(x, v, n) : ta.sma(x, n);
    case 'HMA': return ta.hma(x, n); case 'DEMA': return ta.dema(x, n); case 'TEMA': return ta.tema(x, n);
    case 'ALMA': return ta.alma(x, n); case 'LSMA': return ta.linreg(x, n, 0); case 'KAMA': return ta.kama(x, n);
    case 'McGinley': return ta.mcginley(x, n); case 'Hamming': return ta.hamming(x, n); case 'TRIMA': return ta.trima(x, n);
    default: return ta.sma(x, n);
  }
};

/* rolling statistics */
function rollExt(x, n, cmp) {
  x = A(x); n = Math.max(1, n | 0); const L = x.length, r = out(L), q = new Int32Array(L); let hd = 0, tl = 0, c = 0;
  for (let i = 0; i < L; i++) {
    const v = x[i]; if (!isN(v)) { hd = tl = 0; c = 0; continue; } c++;
    while (tl > hd && !cmp(x[q[tl - 1]], v)) tl--; q[tl++] = i;
    while (q[hd] <= i - n) hd++;
    if (c >= n) r[i] = x[q[hd]];
  }
  return r;
}
ta.highest = (x, n) => rollExt(x, n, (a, b) => a > b);
ta.lowest = (x, n) => rollExt(x, n, (a, b) => a < b);
ta.highestbars = function (x, n) { x = A(x); const L = x.length, r = out(L); for (let i = n - 1; i < L; i++) { let b = 0, m = -Infinity; for (let k = 0; k < n; k++) if (x[i - k] > m) { m = x[i - k]; b = k; } r[i] = b; } return r; };
ta.lowestbars = function (x, n) { x = A(x); const L = x.length, r = out(L); for (let i = n - 1; i < L; i++) { let b = 0, m = Infinity; for (let k = 0; k < n; k++) if (x[i - k] < m) { m = x[i - k]; b = k; } r[i] = b; } return r; };
ta.stdev = function (x, n, unbiased) {
  x = A(x); n = Math.max(1, n | 0); const L = x.length, r = out(L); let c = 0;
  for (let i = 0; i < L; i++) {
    if (!isN(x[i])) { c = 0; continue; } c++;
    if (c >= n) { let m = 0; for (let k = 0; k < n; k++) m += x[i - k]; m /= n; let s = 0; for (let k = 0; k < n; k++) s += (x[i - k] - m) ** 2; r[i] = Math.sqrt(s / (unbiased ? Math.max(1, n - 1) : n)); }
  }
  return r;
};
ta.variance = (x, n) => ta.map(ta.stdev(x, n), v => v * v);
ta.dev = function (x, n) {
  x = A(x); const L = x.length, r = out(L), m = ta.sma(x, n);
  for (let i = 0; i < L; i++) { if (!isN(m[i])) continue; let s = 0; for (let k = 0; k < n; k++) s += Math.abs(x[i - k] - m[i]); r[i] = s / n; }
  return r;
};
ta.median = function (x, n) {
  x = A(x); const L = x.length, r = out(L), w = new Float64Array(n); let c = 0;
  for (let i = 0; i < L; i++) { if (!isN(x[i])) { c = 0; continue; } c++; if (c >= n) { for (let k = 0; k < n; k++) w[k] = x[i - k]; w.sort(); r[i] = n % 2 ? w[(n - 1) / 2] : (w[n / 2 - 1] + w[n / 2]) / 2; } }
  return r;
};
ta.percentrank = function (x, n) {
  x = A(x); const L = x.length, r = out(L);
  for (let i = n; i < L; i++) { if (!isN(x[i])) continue; let c = 0; for (let k = 1; k <= n; k++) if (x[i - k] <= x[i]) c++; r[i] = 100 * c / n; }
  return r;
};
ta.correlation = function (a, b, n) {
  a = A(a); b = A(b); const L = a.length, r = out(L);
  for (let i = n - 1; i < L; i++) {
    let sa = 0, sb = 0, ok = true; for (let k = 0; k < n; k++) { const x = a[i - k], y = b[i - k]; if (!isN(x) || !isN(y)) { ok = false; break; } sa += x; sb += y; }
    if (!ok) continue; const ma = sa / n, mb = sb / n; let cov = 0, va = 0, vb = 0;
    for (let k = 0; k < n; k++) { const x = a[i - k] - ma, y = b[i - k] - mb; cov += x * y; va += x * x; vb += y * y; }
    r[i] = va && vb ? cov / Math.sqrt(va * vb) : 0;
  }
  return r;
};
ta.change = (x, k) => { x = A(x); k = k || 1; const L = x.length, r = out(L); for (let i = k; i < L; i++) r[i] = x[i] - x[i - k]; return r; };
ta.mom = ta.change;
ta.roc = (x, k) => { x = A(x); const L = x.length, r = out(L); for (let i = k; i < L; i++) r[i] = x[i - k] ? 100 * (x[i] - x[i - k]) / x[i - k] : NaN; return r; };
ta.cum = x => { x = A(x); const L = x.length, r = out(L); let s = 0, started = false; for (let i = 0; i < L; i++) { if (isN(x[i])) { s += x[i]; started = true; } if (started) r[i] = s; } return r; };
ta.rising = (x, n) => { const r = out(x.length); for (let i = n; i < x.length; i++) { let ok = true; for (let k = 0; k < n; k++) if (!(x[i - k] > x[i - k - 1])) { ok = false; break; } r[i] = ok ? 1 : 0; } return r; };
ta.falling = (x, n) => { const r = out(x.length); for (let i = n; i < x.length; i++) { let ok = true; for (let k = 0; k < n; k++) if (!(x[i - k] < x[i - k - 1])) { ok = false; break; } r[i] = ok ? 1 : 0; } return r; };
ta.cross = (a, b, i) => isN(a[i]) && isN(a[i - 1]) && isN(b[i]) && isN(b[i - 1]) && ((a[i] > b[i] && a[i - 1] <= b[i - 1]) || (a[i] < b[i] && a[i - 1] >= b[i - 1]));
ta.crossover = (a, b, i) => isN(a[i]) && isN(a[i - 1]) && isN(b[i]) && isN(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1];
ta.crossunder = (a, b, i) => isN(a[i]) && isN(a[i - 1]) && isN(b[i]) && isN(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1];
ta.valOf = (b, i) => (typeof b === 'number' ? b : b[i]);

/* range / volatility */
ta.tr = function (h, l, c) { const L = c.length, r = out(L); for (let i = 0; i < L; i++) r[i] = i === 0 ? h[i] - l[i] : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])); return r; };
ta.atr = (h, l, c, n) => ta.rma(ta.tr(h, l, c), n);

/* oscillators */
ta.rsi = function (x, n) {
  x = A(x); const L = x.length, up = out(L), dn = out(L);
  for (let i = 1; i < L; i++) { const d = x[i] - x[i - 1]; if (!isN(d)) continue; up[i] = Math.max(d, 0); dn[i] = Math.max(-d, 0); }
  const u = ta.rma(up, n), d = ta.rma(dn, n), r = out(L);
  for (let i = 0; i < L; i++) { if (!isN(u[i]) || !isN(d[i])) continue; r[i] = d[i] === 0 ? 100 : u[i] === 0 ? 0 : 100 - 100 / (1 + u[i] / d[i]); }
  return r;
};
ta.stoch = function (c, h, l, n) { const hh = ta.highest(h, n), ll = ta.lowest(l, n); return ta.zip(c, ta.sub(hh, ll), (x, rg, i) => (rg === 0 ? 0 : 100 * (x - ll[i]) / rg)); };
ta.cci = (x, n) => { const m = ta.sma(x, n), d = ta.dev(x, n); return ta.zip(x, m, (a, b, i) => (d[i] ? (a - b) / (0.015 * d[i]) : 0)); };
ta.mfi = function (x, v, n) {
  x = A(x); const L = x.length, pos = out(L), neg = out(L);
  for (let i = 1; i < L; i++) { const ch = x[i] - x[i - 1], mf = x[i] * v[i]; pos[i] = ch > 0 ? mf : 0; neg[i] = ch < 0 ? mf : 0; }
  const ps = ta.sum(pos, n), ns = ta.sum(neg, n);
  return ta.zip(ps, ns, (p, q) => (q === 0 ? 100 : 100 - 100 / (1 + p / q)));
};
ta.wpr = (h, l, c, n) => { const hh = ta.highest(h, n), ll = ta.lowest(l, n); return ta.zip(c, hh, (x, a, i) => (a - ll[i] === 0 ? 0 : 100 * (x - a) / (a - ll[i]))); };
ta.obv = (c, v) => { const L = c.length, r = out(L); let s = 0; for (let i = 0; i < L; i++) { if (i > 0) s += c[i] > c[i - 1] ? v[i] : c[i] < c[i - 1] ? -v[i] : 0; r[i] = s; } return r; };
ta.accdist = (h, l, c, v) => { const L = c.length, r = out(L); let s = 0; for (let i = 0; i < L; i++) { const rg = h[i] - l[i]; s += rg === 0 ? 0 : ((c[i] - l[i]) - (h[i] - c[i])) / rg * v[i]; r[i] = s; } return r; };
ta.pvt = (c, v) => { const L = c.length, r = out(L); let s = 0; for (let i = 0; i < L; i++) { if (i > 0 && c[i - 1]) s += (c[i] - c[i - 1]) / c[i - 1] * v[i]; r[i] = s; } return r; };
ta.tsi = (x, lng, sht) => { const m = ta.change(x, 1), a = ta.ema(ta.ema(m, lng), sht), b = ta.ema(ta.ema(ta.map(m, Math.abs), lng), sht); return ta.zip(a, b, (p, q) => (q ? 100 * p / q : 0)); };
ta.dmi = function (h, l, c, n, an) {
  const L = c.length, pdm = out(L), mdm = out(L);
  for (let i = 1; i < L; i++) { const up = h[i] - h[i - 1], dn = l[i - 1] - l[i]; pdm[i] = up > dn && up > 0 ? up : 0; mdm[i] = dn > up && dn > 0 ? dn : 0; }
  const trr = ta.rma(ta.tr(h, l, c), n), plus = ta.zip(ta.rma(pdm, n), trr, (a, t) => (t ? 100 * a / t : 0)), minus = ta.zip(ta.rma(mdm, n), trr, (a, t) => (t ? 100 * a / t : 0));
  const dx = ta.zip(plus, minus, (p, m) => (p + m === 0 ? 0 : Math.abs(p - m) / (p + m)));
  const adx = ta.mul(ta.rma(dx, an || n), 100);
  return { plus, minus, adx };
};
ta.aroon = function (h, l, n) {
  const L = h.length, up = out(L), dn = out(L);
  for (let i = n; i < L; i++) { let hb = 0, lb = 0, hv = -Infinity, lv = Infinity; for (let k = 0; k <= n; k++) { if (h[i - k] > hv) { hv = h[i - k]; hb = k; } if (l[i - k] < lv) { lv = l[i - k]; lb = k; } } up[i] = 100 * (n - hb) / n; dn[i] = 100 * (n - lb) / n; }
  return { up, dn };
};

/* trend overlays */
ta.bb = (x, n, k) => { const m = ta.sma(x, n), s = ta.stdev(x, n); return { mid: m, up: ta.zip(m, s, (a, b) => a + k * b), lo: ta.zip(m, s, (a, b) => a - k * b) }; };
ta.donchian = (h, l, n) => { const up = ta.highest(h, n), lo = ta.lowest(l, n); return { up, lo, mid: ta.zip(up, lo, (a, b) => (a + b) / 2) }; };
ta.supertrend = function (h, l, c, factor, n) {
  const L = c.length, atr = ta.atr(h, l, c, n), st = out(L), dir = out(L); let ub = NaN, lb = NaN, pdir = 1, pst = NaN;
  for (let i = 0; i < L; i++) {
    if (!isN(atr[i])) continue;
    const src = (h[i] + l[i]) / 2; let up = src + factor * atr[i], lo = src - factor * atr[i];
    const pc = i > 0 ? c[i - 1] : c[i];
    lo = isN(lb) && (lo > lb || pc < lb) ? lo : isN(lb) ? lb : lo;
    up = isN(ub) && (up < ub || pc > ub) ? up : isN(ub) ? ub : up;
    let d;
    if (!isN(pst)) d = 1; // pine: direction := na(atr[1]) ? 1 : ...
    else if (pst === ub) d = c[i] > up ? -1 : 1; else d = c[i] < lo ? 1 : -1;
    const s = d === -1 ? lo : up;
    st[i] = s; dir[i] = d; pst = s; ub = up; lb = lo; pdir = d;
  }
  return { st, dir }; // dir -1 = uptrend (pine convention), 1 = downtrend
};
/** Parabolic SAR — port of TradingView's pine_sar reference implementation */
ta.sar = function (h, l, start, inc, max, c) {
  const L = h.length, r = out(L); if (L < 2) return r;
  c = c || h; let res = NaN, mm = NaN, acc = NaN, below = false;
  for (let i = 1; i < L; i++) {
    let first = false;
    if (i === 1) {
      if (c[1] > c[0]) { below = true; mm = h[1]; res = l[0]; } else { below = false; mm = l[1]; res = h[0]; }
      first = true; acc = start;
    }
    res = res + acc * (mm - res);
    if (below) { if (res > l[i]) { first = true; below = false; res = Math.max(h[i], mm); mm = l[i]; acc = start; } }
    else if (res < h[i]) { first = true; below = true; res = Math.min(l[i], mm); mm = h[i]; acc = start; }
    if (!first) {
      if (below) { if (h[i] > mm) { mm = h[i]; acc = Math.min(acc + inc, max); } }
      else if (l[i] < mm) { mm = l[i]; acc = Math.min(acc + inc, max); }
    }
    if (below) { res = Math.min(res, l[i - 1]); if (i > 1) res = Math.min(res, l[i - 2]); }
    else { res = Math.max(res, h[i - 1]); if (i > 1) res = Math.max(res, h[i - 2]); }
    r[i] = res;
  }
  return r;
};
/** pivots: value placed at the pivot bar; confirmed `right` bars later */
ta.pivothigh = function (x, left, right) {
  const L = x.length, r = out(L);
  for (let c = left; c < L - right; c++) {
    const v = x[c]; if (!isN(v)) continue; let ok = true;
    for (let k = 1; k <= left && ok; k++) if (!(v > x[c - k])) ok = false;
    for (let k = 1; k <= right && ok; k++) if (!(v >= x[c + k])) ok = false;
    if (ok) r[c] = v;
  }
  return r;
};
ta.pivotlow = function (x, left, right) {
  const L = x.length, r = out(L);
  for (let c = left; c < L - right; c++) {
    const v = x[c]; if (!isN(v)) continue; let ok = true;
    for (let k = 1; k <= left && ok; k++) if (!(v < x[c - k])) ok = false;
    for (let k = 1; k <= right && ok; k++) if (!(v <= x[c + k])) ok = false;
    if (ok) r[c] = v;
  }
  return r;
};
/** ZigZag: returns pivot list [{i, p, hi}] using % deviation and depth */
ta.zigzag = function (h, l, devPct, depth) {
  const L = h.length, dv = Math.max(0, devPct) / 100, half = Math.max(1, Math.floor((depth | 0) / 2)), piv = [];
  if (!L) return piv;
  const ph = ta.pivothigh(h, half, half), pl = ta.pivotlow(l, half, half);
  const take = (i, v, hi) => {
    const last = piv[piv.length - 1];
    if (!last) { piv.push({ i, p: v, hi }); return; }
    if (last.hi === hi) { if ((hi && v > last.p) || (!hi && v < last.p)) { last.i = i; last.p = v; } return; }
    if (Math.abs(v - last.p) / last.p >= dv) piv.push({ i, p: v, hi });
  };
  for (let i = 0; i < L; i++) {
    const a = isN(ph[i]), b = isN(pl[i]); if (!a && !b) continue;
    const last = piv[piv.length - 1];
    if (a && b) { if (last && last.hi) { take(i, pl[i], false); take(i, ph[i], true); } else { take(i, ph[i], true); take(i, pl[i], false); } }
    else if (a) take(i, ph[i], true); else take(i, pl[i], false);
  }
  if (piv.length) {
    const last = piv[piv.length - 1];
    for (let i = last.i + 1; i < L; i++) if (last.hi ? h[i] > last.p : l[i] < last.p) { last.i = i; last.p = last.hi ? h[i] : l[i]; }
    let bi = -1, bp = last.hi ? Infinity : -Infinity;
    for (let i = last.i + 1; i < L; i++) if (last.hi ? l[i] < bp : h[i] > bp) { bp = last.hi ? l[i] : h[i]; bi = i; }
    if (bi > 0) piv.push({ i: bi, p: bp, hi: !last.hi, live: true });
  }
  return piv;
};
ta.vwapAnchored = function (d, src, anchorFn, mults) {
  const L = d.c.length, r = out(L), bands = (mults || []).map(() => ({ up: out(L), lo: out(L) }));
  let sv = 0, spv = 0, spv2 = 0, prev = null;
  for (let i = 0; i < L; i++) {
    const a = anchorFn(d.t[i], i);
    if (a !== prev) { sv = 0; spv = 0; spv2 = 0; prev = a; }
    const v = d.v[i] || 0, p = src[i]; sv += v; spv += p * v; spv2 += p * p * v;
    if (sv > 0) {
      const m = spv / sv; r[i] = m; const sd = Math.sqrt(Math.max(0, spv2 / sv - m * m));
      bands.forEach((b, k) => { b.up[i] = m + mults[k] * sd; b.lo[i] = m - mults[k] * sd; });
    } else r[i] = p;
  }
  return { vwap: r, bands };
};
/** period key for anchors: 'D','W','M','Q','Y','10Y','100Y' in zone tz */
ta.periodKey = function (t, per, tz) {
  const p = RC.tparts(t, tz || 'UTC');
  switch (per) {
    case 'W': { const day = Math.floor((t + RC.tz.offset(t, tz || 'UTC')) / 864e5); return Math.floor((day - 4) / 7); }
    case 'M': return p.y * 12 + p.mo; case 'Q': return p.y * 4 + Math.floor(p.mo / 3); case 'Y': return p.y;
    case '10Y': return Math.floor(p.y / 10); case '100Y': return Math.floor(p.y / 100);
    case '4H': return Math.floor(t / 144e5); case '1H': return Math.floor(t / 36e5);
    default: return p.y * 400 + p.mo * 32 + p.d;
  }
};
/** aggregate bars into higher periods: returns [{k, i0, i1, o, h, l, c, v, t}] */
ta.periods = function (d, per, tz) {
  const res = []; let cur = null;
  for (let i = 0; i < d.c.length; i++) {
    const k = ta.periodKey(d.t[i], per, tz);
    if (!cur || cur.k !== k) { cur = { k, i0: i, i1: i, o: d.o[i], h: d.h[i], l: d.l[i], c: d.c[i], v: d.v[i] || 0, t: d.t[i] }; res.push(cur); }
    else { cur.i1 = i; if (d.h[i] > cur.h) cur.h = d.h[i]; if (d.l[i] < cur.l) cur.l = d.l[i]; cur.c = d.c[i]; cur.v += d.v[i] || 0; }
  }
  return res;
};

RC.ta = ta;
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
