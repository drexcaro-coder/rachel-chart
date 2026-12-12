/* RACHEL CHART — chart types and price-based bar transforms (Heikin Ashi, Renko, Line Break, Kagi, Point & Figure, Range) */
(function (RC) {
'use strict';

RC.CHART_TYPES = [
  { id: 'bars', name: 'Bars', g: 'Classic' }, { id: 'candles', name: 'Candles', g: 'Classic' }, { id: 'hollow', name: 'Hollow candles', g: 'Classic' },
  { id: 'volcandles', name: 'Volume candles', g: 'Classic' }, { id: 'line', name: 'Line', g: 'Classic' }, { id: 'linemk', name: 'Line with markers', g: 'Classic' },
  { id: 'step', name: 'Step line', g: 'Classic' }, { id: 'area', name: 'Area', g: 'Classic' }, { id: 'hlcarea', name: 'HLC area', g: 'Classic' },
  { id: 'baseline', name: 'Baseline', g: 'Classic' }, { id: 'columns', name: 'Columns', g: 'Classic' }, { id: 'hilo', name: 'High-low', g: 'Classic' },
  { id: 'heikin', name: 'Heikin Ashi', g: 'Japanese' }, { id: 'renko', name: 'Renko', g: 'Price-based' }, { id: 'linebreak', name: 'Line break', g: 'Price-based' },
  { id: 'kagi', name: 'Kagi', g: 'Price-based' }, { id: 'pnf', name: 'Point & figure', g: 'Price-based' }, { id: 'range', name: 'Range', g: 'Price-based' }
];
RC.TYPE_OPTS = {
  renko: { boxType: 'atr', box: 0, atrLen: 14, src: 'close', wicks: true },
  linebreak: { lines: 3 },
  kagi: { revType: 'atr', rev: 0, atrLen: 14 },
  pnf: { boxType: 'atr', box: 0, atrLen: 14, reversal: 3, src: 'hl' },
  range: { range: 0 }
};
RC.isPriceType = t => ['renko', 'linebreak', 'kagi', 'pnf', 'range'].includes(t);

function lastAtr(bars, n) {
  if (bars.length < 2) return bars.length ? (bars[0].h - bars[0].l) || bars[0].c * 0.01 : 1;
  const L = bars.length; n = Math.min(n, L - 1); let a = 0;
  for (let i = L - n; i < L; i++) { const p = bars[i - 1].c, b = bars[i]; a += Math.max(b.h - b.l, Math.abs(b.h - p), Math.abs(b.l - p)); }
  return a / n || bars[L - 1].c * 0.005;
}
function roundTo(v, tick) { if (!(tick > 0)) { const m = Math.pow(10, Math.floor(Math.log10(Math.abs(v) || 1)) - 1); return Math.max(m, Math.round(v / m) * m); } return Math.max(tick, Math.round(v / tick) * tick); }
function boxSize(bars, type, val, atrLen, tick) {
  if (type === 'traditional' && val > 0) return val;
  if (type === 'percent' && val > 0 && bars.length) return roundTo(bars[bars.length - 1].c * val / 100, tick);
  return roundTo(lastAtr(bars, atrLen || 14), tick);
}
RC.boxSize = boxSize;

const T = RC.transforms = {};
T.heikin = function (bars) {
  const out = new Array(bars.length); let po = 0, pc = 0;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i], c = (b.o + b.h + b.l + b.c) / 4, o = i === 0 ? (b.o + b.c) / 2 : (po + pc) / 2;
    out[i] = { t: b.t, o, h: Math.max(b.h, o, c), l: Math.min(b.l, o, c), c, v: b.v, src: i };
    po = o; pc = c;
  }
  return out;
};
T.renko = function (bars, op, tick) {
  if (!bars.length) return [];
  const B = boxSize(bars, op.boxType, op.box, op.atrLen, tick), hl = op.src === 'hl';
  const out = []; let top = Math.round(bars[0].c / B) * B, bot = top, dir = 0, vol = 0, wl = Infinity, wh = -Infinity, si = 0;
  const push = (up, t, i) => {
    const b = up ? { t, o: bot, c: top } : { t, o: top, c: bot };
    b.h = Math.max(b.o, b.c); b.l = Math.min(b.o, b.c); b.v = vol; b.src = i; b.box = B;
    if (op.wicks) { if (up && wl < b.l) b.l = wl; if (!up && wh > b.h) b.h = wh; }
    out.push(b); vol = 0; wl = Infinity; wh = -Infinity;
  };
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]; vol += b.v || 0; if (b.l < wl) wl = b.l; if (b.h > wh) wh = b.h;
    const pu = hl ? b.h : b.c, pd = hl ? b.l : b.c;
    let guard = 0;
    for (;;) {
      if (++guard > 5000) break;
      if (dir >= 0 && pu >= top + B) { bot = top; top = top + B; dir = 1; push(true, b.t, i); continue; }
      if (dir <= 0 && pd <= bot - B) { top = bot; bot = bot - B; dir = -1; push(false, b.t, i); continue; }
      if (dir === 1 && pd <= bot - B) { top = bot; bot = bot - B; dir = -1; push(false, b.t, i); continue; }
      if (dir === -1 && pu >= top + B) { bot = top; top = top + B; dir = 1; push(true, b.t, i); continue; }
      break;
    }
    si = i;
  }
  // forming brick (TV shows the latest unfinished brick move as last price)
  if (out.length) out[out.length - 1].last = bars[si].c;
  return out;
};
T.linebreak = function (bars, op) {
  const n = Math.max(1, op.lines || 3), out = [];
  if (!bars.length) return out;
  out.push({ t: bars[0].t, o: bars[0].o, c: bars[0].c, h: Math.max(bars[0].o, bars[0].c), l: Math.min(bars[0].o, bars[0].c), v: bars[0].v || 0, src: 0 });
  let vol = 0;
  for (let i = 1; i < bars.length; i++) {
    const c = bars[i].c; vol += bars[i].v || 0;
    const last = out[out.length - 1], up = last.c >= last.o;
    const k = out.slice(-n), hi = Math.max(...k.map(x => x.h)), lo = Math.min(...k.map(x => x.l));
    let nb = null;
    if (up) { if (c > last.c) nb = { o: last.c, c }; else if (c < lo) nb = { o: last.o, c }; }
    else { if (c < last.c) nb = { o: last.c, c }; else if (c > hi) nb = { o: last.o, c }; }
    if (nb) { nb.t = bars[i].t; nb.h = Math.max(nb.o, nb.c); nb.l = Math.min(nb.o, nb.c); nb.v = vol; nb.src = i; vol = 0; out.push(nb); }
  }
  return out;
};
T.kagi = function (bars, op, tick) {
  const out = []; if (!bars.length) return out;
  const R = boxSize(bars, op.revType === 'traditional' ? 'traditional' : op.revType === 'percent' ? 'percent' : 'atr', op.rev, op.atrLen, tick);
  let start = bars[0].c, ext = start, dir = 0, vol = 0, t0 = bars[0].t, i0 = 0;
  let yang = true, shoulder = -Infinity, waist = Infinity;
  const seg = (from, to, t, i) => {
    const up = to > from, s = { t, o: from, c: to, h: Math.max(from, to), l: Math.min(from, to), v: vol, src: i, up, y0: yang, sw: null };
    if (up && to > shoulder && shoulder > -Infinity && !yang) { s.sw = shoulder; yang = true; }
    else if (!up && to < waist && waist < Infinity && yang) { s.sw = waist; yang = false; }
    s.y1 = yang; out.push(s); vol = 0;
    if (up) shoulder = to; else waist = to;
  };
  for (let i = 1; i < bars.length; i++) {
    const c = bars[i].c; vol += bars[i].v || 0;
    if (dir === 0) { if (Math.abs(c - start) >= R) { dir = c > start ? 1 : -1; ext = c; yang = dir > 0; } continue; }
    if (dir > 0) { if (c > ext) ext = c; else if (c <= ext - R) { seg(start, ext, t0, i0); start = ext; ext = c; dir = -1; t0 = bars[i].t; i0 = i; } }
    else { if (c < ext) ext = c; else if (c >= ext + R) { seg(start, ext, t0, i0); start = ext; ext = c; dir = 1; t0 = bars[i].t; i0 = i; } }
  }
  if (dir !== 0) { seg(start, ext, t0, i0); out[out.length - 1].live = true; }
  for (const s of out) s.box = R;
  return out;
};
T.pnf = function (bars, op, tick) {
  const out = []; if (!bars.length) return out;
  const B = boxSize(bars, op.boxType, op.box, op.atrLen, tick), r = Math.max(1, op.reversal || 3), hl = op.src !== 'close';
  const fl = v => Math.floor(v / B + 1e-9) * B, ce = v => Math.ceil(v / B - 1e-9) * B;
  let col = null; const base = Math.round(bars[0].c / B) * B; let vol = 0;
  const mk = (type, lo, hi, t, i) => { col = { type, lo, hi, t, src: i, box: B, v: vol }; out.push(col); vol = 0; };
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i], H = hl ? b.h : b.c, L = hl ? b.l : b.c; vol += b.v || 0;
    if (!col) { if (H >= base + B) mk('X', base, fl(H), b.t, i); else if (L <= base - B) mk('O', ce(L), base, b.t, i); continue; }
    if (col.type === 'X') { if (H >= col.hi + B) { col.hi = fl(H); col.v += vol; vol = 0; } else if (L <= col.hi - r * B) mk('O', ce(L), col.hi - B, b.t, i); }
    else { if (L <= col.lo - B) { col.lo = ce(L); col.v += vol; vol = 0; } else if (H >= col.lo + r * B) mk('X', col.lo + B, fl(H), b.t, i); }
  }
  for (const c of out) { c.h = c.hi + B / 2; c.l = c.lo - B / 2; c.o = c.type === 'X' ? c.lo : c.hi; c.c = c.type === 'X' ? c.hi : c.lo; }
  return out;
};
T.range = function (bars, op, tick) {
  const out = []; if (!bars.length) return out;
  const R = op.range > 0 ? op.range : roundTo(lastAtr(bars, 14) / 2, tick);
  let cur = null, vol = 0;
  const open = (p, t, i) => { cur = { t, o: p, h: p, l: p, c: p, v: 0, src: i, box: R }; out.push(cur); };
  const feed = (p, t, i) => {
    if (!cur) { open(p, t, i); return; }
    let g = 0;
    while (++g < 10000) {
      if (p > cur.l + R) { cur.h = cur.l + R; cur.c = cur.h; const s = cur.c; open(s, t, i); cur.l = s; continue; }
      if (p < cur.h - R) { cur.l = cur.h - R; cur.c = cur.l; const s = cur.c; open(s, t, i); cur.h = s; continue; }
      break;
    }
    if (p > cur.h) cur.h = p; if (p < cur.l) cur.l = p; cur.c = p;
  };
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i], path = b.c >= b.o ? [b.o, b.l, b.h, b.c] : [b.o, b.h, b.l, b.c];
    for (const p of path) feed(p, b.t, i);
    if (cur) cur.v += b.v || 0; vol = 0;
  }
  void vol;
  return out;
};
RC.applyType = function (bars, type, opts, tick) {
  const op = Object.assign({}, RC.TYPE_OPTS[type] || {}, opts || {});
  switch (type) {
    case 'heikin': return T.heikin(bars);
    case 'renko': return T.renko(bars, op, tick);
    case 'linebreak': return T.linebreak(bars, op);
    case 'kagi': return T.kagi(bars, op, tick);
    case 'pnf': return T.pnf(bars, op, tick);
    case 'range': return T.range(bars, op, tick);
    default: return bars;
  }
};
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
