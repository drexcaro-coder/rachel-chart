/* RACHEL CHART — Volume Profile: Visible Range, Session/Periodic, Auto Anchored, plus the Fixed Range and Anchored drawings.
   Like TradingView it spreads each bar's volume over the price rows the bar traded through, and uses lower-timeframe bars
   for accuracy when the chart has them. Buy/sell volume comes from the exchange's taker-buy volume when it is reported
   (Binance), otherwise from up and down bars (the TradingView method). */
(function (RC) {
'use strict';
const ta = RC.ta, IV = RC.IV;
const isN = v => typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity;
const VP = RC.vp = {};
const MAX_ROWS = 1000, LTF_MAX_BARS = 40000;

/* ---------- lower timeframe used for a chart interval (about 12–60 sub-bars per chart bar) ---------- */
const LTF_C = ['1', '3', '5', '15', '30', '60', '240', '1D'];
VP.ltfFor = function (iv) {
  const ms = IV.ms(iv); let best = null;
  for (const c of LTF_C) if (ms / IV.ms(c) >= 12) best = c;
  if (!best && ms / IV.ms('1') >= 2) best = '1';
  return best;
};

/* ---------- segments: [low, high, volume, buy volume, chart bar index], in time order ---------- */
VP.collect = function (d, i0, i1, chart, prec) {
  i0 = Math.max(0, Math.floor(i0)); i1 = Math.min(d.n - 1, Math.ceil(i1));
  const S = { L: [], H: [], V: [], B: [], K: [], n: 0, ltf: null, from: Infinity };
  if (!(i1 >= i0)) return S;
  const push = (l, h, v, b, k) => { if (!(v > 0) || !isN(l) || !isN(h)) return; S.L.push(Math.min(l, h)); S.H.push(Math.max(l, h)); S.V.push(v); S.B.push(b); S.K.push(k); };
  const buyOf = (o, c, v, tb) => (isN(tb) ? Math.max(0, Math.min(v, tb)) : c >= o ? v : 0);
  let kFrom = i1 + 1, slice = null;
  if (chart && prec !== 'Chart bars' && chart.ltfSlice && !RC.isPriceType(chart.cfg.type)) {
    const tEnd = d.t[i1] + IV.ms(d.iv || chart.cfg.iv);
    slice = chart.ltfSlice(d.t[i0], tEnd);
    if (slice && slice.hi > slice.lo) { let k = i0; while (k <= i1 && d.t[k] < slice.from) k++; kFrom = k; slice.tEnd = tEnd; }
    else slice = null;
  }
  for (let i = i0; i < kFrom; i++) push(d.l[i], d.h[i], d.v[i], buyOf(d.o[i], d.c[i], d.v[i], d.tb ? d.tb[i] : NaN), i);
  if (slice && kFrom <= i1) {     // lower-timeframe bars replace the chart bars they fully cover
    const fb = slice.bars, from = d.t[kFrom]; let j = slice.lo, ci = kFrom;
    while (j < slice.hi && fb[j].t < from) j++;
    for (; j < slice.hi; j++) { const b = fb[j]; if (b.t >= slice.tEnd) break; while (ci < i1 && d.t[ci + 1] <= b.t) ci++; push(b.l, b.h, b.v, buyOf(b.o, b.c, b.v, b.tb), ci); }
    S.ltf = slice.iv; S.from = from;
  }
  S.n = S.L.length; return S;
};

/* ---------- histogram ---------- */
VP.grid = function (S, o) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < S.n; i++) { if (S.L[i] < lo) lo = S.L[i]; if (S.H[i] > hi) hi = S.H[i]; }
  if (!(hi > lo)) { const pad = Math.abs(lo) * 0.0005 || 1e-6; lo -= pad; hi += pad; }
  let step, n;
  if (o.ticks > 0 && o.tick > 0) {
    step = o.ticks * o.tick; lo = Math.floor(lo / step + 1e-9) * step; n = Math.ceil((hi - lo) / step - 1e-9);
    if (n > MAX_ROWS) { step *= Math.ceil(n / MAX_ROWS); lo = Math.floor(lo / step + 1e-9) * step; n = Math.ceil((hi - lo) / step - 1e-9); }
    n = Math.max(1, n);
  } else { n = Math.max(2, Math.min(MAX_ROWS, (o.rows | 0) || 24)); step = (hi - lo) / n; }
  return { lo, step, n };
};
/** spread volume v (and buy volume b) of a bar spanning [l, h] over the rows by price overlap; returns [first,last] row */
VP.add = function (tot, buy, lo, step, n, l, h, v, b) {
  const a = Math.min(n - 1, Math.max(0, Math.floor((l - lo) / step))), z = Math.min(n - 1, Math.max(0, Math.floor((h - lo) / step)));
  if (a === z || !(h > l)) { tot[a] += v; buy[a] += b; return [a, a]; }
  const span = h - l;
  for (let r = a; r <= z; r++) { const rl = lo + r * step, ov = Math.min(h, rl + step) - Math.max(l, rl); if (ov > 0) { const f = ov / span; tot[r] += v * f; buy[r] += b * f; } }
  return [a, z];
};
VP.build = function (S, o) {
  o = o || {}; if (!S || !S.n) return null;
  const G = VP.grid(S, o), tot = new Float64Array(G.n), buy = new Float64Array(G.n);
  for (let i = 0; i < S.n; i++) VP.add(tot, buy, G.lo, G.step, G.n, S.L[i], S.H[i], S.V[i], S.B[i]);
  return VP.finish(Object.assign(G, { tot, buy, ltf: S.ltf }), o.va);
};
/** POC, value area (CBOT method: keep adding the larger of the next two rows above or below the area) */
VP.finish = function (P, vaPct) {
  const { n, tot, buy } = P; let poc = 0, sum = 0, sumB = 0, maxD = 0;
  for (let r = 0; r < n; r++) { sum += tot[r]; sumB += buy[r]; if (tot[r] > tot[poc]) poc = r; const dd = Math.abs(2 * buy[r] - tot[r]); if (dd > maxD) maxD = dd; }
  const goal = sum * (vaPct || 70) / 100; let a = poc, b = poc, va = tot[poc];
  while (va < goal) {
    const canUp = b < n - 1, canDn = a > 0; if (!canUp && !canDn) break;
    const up = canUp ? tot[b + 1] + (b + 2 < n ? tot[b + 2] : 0) : -1, dn = canDn ? tot[a - 1] + (a - 2 >= 0 ? tot[a - 2] : 0) : -1;
    if (up >= dn) { b = Math.min(n - 1, b + 2); va += up; } else { a = Math.max(0, a - 2); va += dn; }
  }
  return Object.assign(P, { poc, a, b, sum, sumB, max: tot[poc] || 1, maxD: maxD || 1, pocP: P.lo + (poc + 0.5) * P.step, vah: P.lo + (b + 1) * P.step, val: P.lo + a * P.step });
};
/** developing POC after each chart bar k0..k1 on the finished profile's grid */
VP.developing = function (S, P, k0, k1) {
  const out = new Float64Array(k1 - k0 + 1).fill(NaN), tot = new Float64Array(P.n), buy = new Float64Array(P.n);
  let poc = -1, j = 0;
  for (let k = k0; k <= k1; k++) {
    while (j < S.n && S.K[j] <= k) {
      const [a, z] = VP.add(tot, buy, P.lo, P.step, P.n, S.L[j], S.H[j], S.V[j], S.B[j]); j++;
      for (let r = a; r <= z; r++) if (poc < 0 || tot[r] > tot[poc]) poc = r;
    }
    out[k - k0] = poc >= 0 ? P.lo + (poc + 0.5) * P.step : NaN;
  }
  return out;
};
/** first chart bar after `after` that trades through price p (-1 if none yet: a naked POC) */
VP.touch = function (d, after, p) { for (let i = after + 1; i < d.n; i++) if (d.l[i] <= p && d.h[i] >= p) return i; return -1; };

/* ---------- indicators ---------- */
const reg = RC.regInd;
const opts = (d, p) => ({ rows: p.rl === 'Ticks per row' ? 0 : p.rows, ticks: p.rl === 'Ticks per row' ? p.rows : 0, tick: (d.sym && d.sym.tick) || Math.pow(10, -(d.prec != null ? d.prec : 2)), va: p.va });
const COMMON = [
  ['rl', 'Row layout', 'sel', 'Number of rows', ['Number of rows', 'Ticks per row']], ['rows', 'Row size', 'i', 24, { min: 1, max: 1000 }],
  ['vol', 'Volume', 'sel', 'Up/Down', ['Up/Down', 'Total', 'Delta']], ['va', 'Value area volume (%)', 'i', 70, { min: 1, max: 100 }],
  ['prec', 'Precision', 'sel', 'Auto (lower timeframe)', ['Auto (lower timeframe)', 'Chart bars']],
  ['w', 'Width (%)', 'i', 30, { min: 5, max: 100 }], ['side', 'Placement', 'sel', 'Right', ['Right', 'Left']],
  ['hist', 'Histogram', 'b', true], ['poc', 'POC line', 'b', true], ['vav', 'Value area lines', 'b', true], ['vals', 'Volume values', 'b', false], ['lbl', 'Labels on price scale', 'b', true],
  ['upc', 'Up volume', 'c', 'rgba(8,153,129,0.30)'], ['dnc', 'Down volume', 'c', 'rgba(242,54,69,0.30)'], ['vau', 'Value area up', 'c', 'rgba(8,153,129,0.62)'], ['vad', 'Value area down', 'c', 'rgba(242,54,69,0.62)'],
  ['pocc', 'POC', 'c', '#FF9800'], ['vac', 'Value area lines', 'c', 'rgba(255,152,0,0.55)']
];
const withDefaults = (list, over) => list.map(a => (over[a[0]] ? [a[0], a[1], a[2], over[a[0]]].concat(a.slice(4)) : a));
VP.COMMON = COMMON;

reg({
  id: 'vrvp', name: 'Volume Profile Visible Range', short: 'VPVR', cat: 'Profiles', ov: true, dyn: 'visible', inp: COMMON, pl: [],
  calc(d, p, x) {
    const v = (x && x.vis) || { i0: Math.max(0, d.n - 150), i1: d.n - 1 };
    const i0 = Math.max(0, Math.floor(v.i0)), i1 = Math.min(d.n - 1, Math.ceil(v.i1)), S = VP.collect(d, i0, i1, x && x.chart, p.prec);
    const P = VP.build(S, opts(d, p)); if (!P) return {};
    P.mode = 'vis'; P.st = p; P.i0 = i0; P.i1 = i1; return { $vp: [P], $title: 'VPVR' + (P.ltf ? ' · ' + RC.IV.label(P.ltf) : '') };
  }
});

const PER = { Session: 'D', '4 hours': '4H', '1 hour': '1H', Week: 'W', Month: 'M' };
reg({
  id: 'svp', name: 'Session Volume Profile', short: 'SVP', cat: 'Profiles', ov: true,
  inp: [['per', 'Period', 'sel', 'Session', Object.keys(PER)], ['count', 'Profiles to show', 'i', 20, { min: 1, max: 200 }]].concat(
    withDefaults(COMMON, { w: 70, side: 'Left' }), [['npoc', 'Naked POCs (extend until touched)', 'b', true], ['dpoc', 'Developing POC', 'b', false]]),
  pl: [{ id: 'dpoc', name: 'Developing POC', c: '#FF9800', w: 1, t: 'st', style: 'solid' }],
  calc(d, p, x) {
    const tz = RC.tz.resolve('exchange', d.sym), Q = ta.periods(d, PER[p.per] || 'D', tz).slice(-Math.max(1, p.count | 0)), $vp = [], dpoc = ta.out ? ta.out(d.n) : new Float64Array(d.n).fill(NaN);
    for (const q of Q) {
      const S = VP.collect(d, q.i0, q.i1, x && x.chart, p.prec), P = VP.build(S, opts(d, p)); if (!P) continue;
      P.mode = 'per'; P.st = p; P.i0 = q.i0; P.i1 = q.i1;
      if (p.npoc) { const k = VP.touch(d, q.i1, P.pocP); P.nakedTo = k < 0 ? Infinity : k; }
      if (p.dpoc) { const dv = VP.developing(S, P, q.i0, q.i1); for (let k = 0; k < dv.length; k++) dpoc[q.i0 + k] = dv[k]; }
      $vp.push(P);
    }
    if ($vp.length && p.npoc) $vp[$vp.length - 1].nakedTo = null;     // the running session is never "naked"
    return { $vp, dpoc, $show: { dpoc: !!p.dpoc } };
  }
});

const AUTO_ANCHOR = iv => { const v = RC.IV.parse(iv); if (v.intraday) return v.n <= 60 ? 'D' : 'W'; return v.u === 'D' ? 'M' : v.u === 'W' ? 'Q' : 'Y'; };
reg({
  id: 'aavp', name: 'Auto Anchored Volume Profile', short: 'AAVP', cat: 'Profiles', ov: true,
  inp: [['anchor', 'Anchor', 'sel', 'Auto', ['Auto', 'Session', 'Week', 'Month', 'Quarter', 'Year', 'Highest high', 'Lowest low', 'Highest volume']], ['len', 'Length (high/low/volume anchors)', 'i', 20, { min: 2, max: 5000 }]]
    .concat(withDefaults(COMMON, { w: 70, side: 'Left' })),
  pl: [],
  calc(d, p, x) {
    if (!d.n) return {};
    let a = 0; const n = d.n, L = Math.max(2, p.len | 0);
    if (p.anchor === 'Highest high' || p.anchor === 'Lowest low' || p.anchor === 'Highest volume') {
      a = n - 1; for (let i = Math.max(0, n - L); i < n; i++) { if (p.anchor === 'Highest high' ? d.h[i] > d.h[a] : p.anchor === 'Lowest low' ? d.l[i] < d.l[a] : d.v[i] > d.v[a]) a = i; }
    } else {
      const per = p.anchor === 'Auto' ? AUTO_ANCHOR(d.iv || '60') : { Session: 'D', Week: 'W', Month: 'M', Quarter: 'Q', Year: 'Y' }[p.anchor] || 'D';
      const Qs = ta.periods(d, per, RC.tz.resolve('exchange', d.sym)); a = Qs.length ? Qs[Qs.length - 1].i0 : 0;
    }
    const S = VP.collect(d, a, n - 1, x && x.chart, p.prec), P = VP.build(S, opts(d, p)); if (!P) return {};
    P.mode = 'per'; P.st = p; P.i0 = a; P.i1 = n - 1; return { $vp: [P] };
  }
});

/* ---------- chart: lower-timeframe data and drawing ---------- */
if (RC.Chart) {
  const CP = RC.Chart.prototype, CA = RC.color.withAlpha, dash = RC.dash || ((cx, s) => cx.setLineDash(s === 'dashed' ? [6, 4] : []));
  CP._ltfCleanup = function () { const L = this._ltf; if (!L) return; clearTimeout(L.idleT); L.feed.off('data', L.fn); L.feed.release(); this._ltf = null; };
  /** lower-timeframe bars for [t0, t1); loads them (and older pages) in the background, then recalculates */
  CP.ltfSlice = function (t0, t1) {
    if (!this.sym || this._dead || !this.cfg) return null;
    const iv = VP.ltfFor(this.cfg.iv); if (!iv) return null;
    const key = this.sym.key + '|' + iv; let L = this._ltf;
    if (!L || L.key !== key) {
      this._ltfCleanup(); let feed;
      try { feed = RC.feed(this.sym, iv); } catch (e) { return null; }
      const fn = RC.throttle(ev => { if (!this._dead && (!ev || ev.kind !== 'error')) this.recalc(); }, 1200);
      feed.on('data', fn); feed.retain(); L = this._ltf = { key, iv, feed, fn, pages: 0, pageT: 0, idleT: 0 };
      if (!feed.bars.length && !feed.loading) feed.load();
    }
    clearTimeout(L.idleT); L.idleT = setTimeout(() => this._ltfCleanup(), 90000);       // nobody asked for 90 s → let it go
    const fb = L.feed.bars; if (!fb.length) return null;
    if (t0 < fb[0].t && !L.feed.done && !L.feed.loading && fb.length < LTF_MAX_BARS && L.pages < 40 && Date.now() - L.pageT > 600) { L.pageT = Date.now(); L.pages++; L.feed.more(); }
    return { bars: fb, lo: RC.lowerBound(fb, t0, 't'), hi: RC.lowerBound(fb, t1, 't'), from: fb[0].t, iv };
  };
  const od = CP.destroy; CP.destroy = function () { this._ltfCleanup(); return od.apply(this, arguments); };

  /** paint one profile. phase 'back' = histogram (behind candles), 'front' = lines, values, labels */
  VP.paint = function (ch, cx, P, Y, g, p, phase) {
    const hist = p.hist !== false, mode = p.vol || 'Up/Down', rows = P.n;
    if (phase === 'back' && hist) {
      const scale = mode === 'Delta' ? P.maxD : P.max;
      for (let r = 0; r < rows; r++) {
        const t = P.tot[r]; if (!(t > 0)) continue;
        const y1 = Y(P.lo + (r + 1) * P.step), y2 = Y(P.lo + r * P.step), top = Math.min(y1, y2), hh = Math.abs(y2 - y1), gap = hh >= 3 ? 1 : 0, h = Math.max(0.6, hh - gap);
        if (top > g.yMax || top + h < g.yMin) continue;
        const inVA = r >= P.a && r <= P.b, b = P.buy[r], s = t - b;
        const seg = (w, off, col) => { if (w <= 0) return; cx.fillStyle = col; cx.fillRect(g.right ? g.x0 - off - w : g.x0 + off, top, w, h); };
        if (mode === 'Total') seg(g.wmax * t / scale, 0, inVA ? p.vau || '#08998199' : p.upc || '#0899814d');
        else if (mode === 'Delta') { const dd = b - s; seg(g.wmax * Math.abs(dd) / scale, 0, dd >= 0 ? (inVA ? p.vau : p.upc) : (inVA ? p.vad : p.dnc)); }
        else { const wu = g.wmax * b / scale, wd = g.wmax * s / scale; seg(wu, 0, inVA ? p.vau : p.upc); seg(wd, wu, inVA ? p.vad : p.dnc); }
      }
      return;
    }
    if (phase !== 'front') return;
    const font = RC.fontStack(ch.style.text.font);
    if (p.vals && hist) {
      cx.font = Math.max(9, ch.fs - 2) + 'px ' + font; cx.fillStyle = ch.style.text.color; cx.textBaseline = 'middle';
      const scale = mode === 'Delta' ? P.maxD : P.max;
      for (let r = 0; r < rows; r++) {
        const y1 = Y(P.lo + (r + 1) * P.step), y2 = Y(P.lo + r * P.step), hh = Math.abs(y2 - y1); if (hh < 11) continue;
        const t = P.tot[r], val = mode === 'Delta' ? 2 * P.buy[r] - t : t; if (!val) continue;
        const w = g.wmax * Math.abs(val) / scale, y = (y1 + y2) / 2; if (y < g.yMin || y > g.yMax) continue;
        cx.textAlign = g.right ? 'right' : 'left'; cx.fillText((mode === 'Delta' && val > 0 ? '+' : '') + RC.fmt.vol(val), g.right ? g.x0 - w - 3 : g.x0 + w + 3, y);
      }
    }
    const line = (price, col, wdt, style, xa, xb) => { const y = Math.round(Y(price)) + 0.5; if (y < g.yMin || y > g.yMax) return; cx.strokeStyle = col; cx.lineWidth = wdt; dash(cx, style); cx.beginPath(); cx.moveTo(xa, y); cx.lineTo(xb, y); cx.stroke(); dash(cx); };
    if (p.poc !== false) line(P.pocP, p.pocc || '#FF9800', 1.5, 'solid', g.xa, g.xb);
    if (p.vav !== false) { line(P.vah, p.vac || CA(p.pocc || '#FF9800', 0.55), 1, 'dashed', g.xa, g.xb); line(P.val, p.vac || CA(p.pocc || '#FF9800', 0.55), 1, 'dashed', g.xa, g.xb); }
    if (P.nakedTo != null && p.poc !== false) {
      const xEnd = P.nakedTo === Infinity ? ch.pw : ch.xOf(P.nakedTo); if (xEnd > g.xb) {
        line(P.pocP, CA(p.pocc || '#FF9800', 0.8), 1, 'dashed', g.xb, xEnd);
        if (P.nakedTo === Infinity) { const y = Y(P.pocP); if (y >= g.yMin && y <= g.yMax) { cx.font = Math.max(9, ch.fs - 2) + 'px ' + font; cx.fillStyle = p.pocc || '#FF9800'; cx.textAlign = 'right'; cx.textBaseline = 'bottom'; cx.fillText('nPOC', ch.pw - 4, y - 2); } }
      }
    }
  };
  CP._drawVP = function (P, pane, v, phase) {
    const p = P.st || {}, Y = x => pane.y(x); let g;
    if (P.mode === 'vis') { const right = (p.side || 'Right') === 'Right', wmax = this.pw * (p.w || 30) / 100; g = { x0: right ? this.pw : 0, wmax, right, xa: 0, xb: this.pw }; }
    else {
      const xa = this.xOf(P.i0 - 0.5), xb = this.xOf(P.i1 + 0.5), offscreen = xb < 0 || xa > this.pw;
      if (offscreen && !(phase === 'front' && P.nakedTo != null && P.nakedTo !== -1 && xb < 0)) return;
      const right = (p.side || 'Left') === 'Right'; g = { x0: right ? xb : xa, wmax: Math.max(1, xb - xa) * (p.w || 70) / 100, right, xa, xb };
    }
    g.yMin = pane.top; g.yMax = pane.top + pane.height;
    VP.paint(this, this.cx, P, Y, g, p, phase);
    if (phase === 'front' && P.mode === 'vis' && p.lbl !== false && this._vpAxis) {
      const ink = c => RC.color.ink(c), pc = p.pocc || '#FF9800', vc = RC.color.withAlpha(p.pocc || '#FF9800', 0.75);
      if (p.poc !== false) this._vpAxis.push({ pane, y: Y(P.pocP), txt: this.fmtPrice(pane, P.pocP), bg: pc, fg: ink(pc) });
      if (p.vav !== false) for (const pr of [P.vah, P.val]) this._vpAxis.push({ pane, y: Y(pr), txt: this.fmtPrice(pane, pr), bg: vc, fg: ink(vc) });
    }
  };
}

/* ---------- drawing tools: Fixed Range and Anchored Volume Profile ---------- */
if (RC.TOOLS && RC.TOOLS.fixedvp) {
  const T = RC.TOOLS, props = ['rows', 'va', 'wp', 'vmode', 'vals'], st = { rows: 24, va: 70, wp: 40, vmode: 'Up/Down', vals: false };
  const draw = (r, d, i0, i1) => {
    const ch = r.c, D = ch.d; if (!D || !D.n) return;
    const a = Math.max(0, Math.round(Math.min(i0, i1))), b = Math.min(D.n - 1, Math.round(Math.max(i0, i1))); if (b < a) return;
    const S = VP.collect(D, a, b, ch, 'Auto'), P = VP.build(S, { rows: d.st.rows || 24, va: d.st.va || 70 }); if (!P) return;
    const xa = r.ix(a - 0.5), xb = r.ix(b + 0.5), p = { vol: d.st.vmode || 'Up/Down', vals: !!d.st.vals, hist: true, poc: true, vav: true, upc: 'rgba(8,153,129,0.30)', dnc: 'rgba(242,54,69,0.30)', vau: 'rgba(8,153,129,0.62)', vad: 'rgba(242,54,69,0.62)', pocc: '#FF9800' };
    const g = { x0: xa, wmax: Math.max(1, xb - xa) * (d.st.wp || 40) / 100, right: false, xa, xb, yMin: r.top, yMax: r.bot };
    const Y = y => r.Y(y); VP.paint(ch, r.cx, P, Y, g, p, 'back'); VP.paint(ch, r.cx, P, Y, g, p, 'front');
    r.rect({ x: xa, y: r.Y(P.lo + P.n * P.step) }, { x: xb, y: r.Y(P.lo) }, 'rgba(41,98,255,0.04)', RC.color.withAlpha('#2962FF', 0.35), 1);
  };
  Object.assign(T.fixedvp, { props, st: Object.assign({}, T.fixedvp.st, st), draw(r, d) { draw(r, d, r.i(d.pts[0].t), r.i(d.pts[1].t)); } });
  Object.assign(T.anchoredvp, { props, st: Object.assign({}, T.anchoredvp.st, st), draw(r, d) { draw(r, d, r.i(d.pts[0].t), r.c.bars.length - 1); } });
}
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
