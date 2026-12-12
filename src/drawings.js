/* RACHEL CHART — drawing tools: storage, manager (create/select/move/handles/magnet/undo) */
(function (RC) {
'use strict';
const isN = v => typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity;
const CA = RC.color.withAlpha;

/* =================== storage (per symbol) =================== */
const store = RC.drawStore = {
  mem: {}, idx: RC.store.get('drawIdx', {}),
  list(key) { if (!this.mem[key]) this.mem[key] = RC.store.get('draw:' + key, []) || []; return this.mem[key]; },
  save: RC.debounce(function () { }, 0),
  _dirty: new Set(),
  touch(key) {
    this._dirty.add(key); clearTimeout(this._t);
    this._t = setTimeout(() => {
      for (const k of this._dirty) { const L = this.mem[k] || []; if (L.length) { RC.store.set('draw:' + k, L); this.idx[k] = L.length; } else { RC.store.del('draw:' + k); delete this.idx[k]; } }
      RC.store.set('drawIdx', this.idx); this._dirty.clear();
    }, 300);
    RC.bus.emit('drawings', key);
  },
  all() { const o = {}; for (const k in this.idx) o[k] = this.list(k); return o; },
  replaceAll(o) { for (const k in this.idx) RC.store.del('draw:' + k); this.mem = {}; this.idx = {}; for (const k in o) { this.mem[k] = o[k]; this.touch(k); } }
};

/* =================== tool registry =================== */
const T = RC.TOOLS = {}, ORDER = RC.TOOL_ORDER = [];
const BL = '#2962FF', RD = '#F23645', GR = '#089981', OR = '#FF9800';
const tool = (id, o) => { o.id = id; o.st = Object.assign({ c: BL, w: 2, ls: 'solid' }, o.st || {}); T[id] = o; ORDER.push(id); return o; };
RC.TOOL_GROUPS = [
  ['lines', 'Trend line tools', ['trendline', 'ray', 'infoline', 'extline', 'trendangle', 'hline', 'hray', 'vline', 'crossline', 'arrowline', 'channel', 'regression', 'flattop', 'disjoint', 'avwap']],
  ['fib', 'Gann and Fibonacci tools', ['fib', 'fibext', 'fibchannel', 'fibtime', 'fibfan', 'fibtimetrend', 'fibcircles', 'fibspiral', 'fibarcs', 'fibwedge', 'pitchfan', 'pitchfork', 'schiff', 'modschiff', 'insidepf', 'gannbox', 'gannsqfixed', 'gannsquare', 'gannfan']],
  ['patterns', 'Patterns', ['xabcd', 'cypher', 'hs', 'abcd', 'tripat', 'threedrives', 'ew12345', 'ewabc', 'ewabcde', 'ewwxy', 'ewwxyxz', 'cyclic', 'timecycles', 'sine']],
  ['forecast', 'Forecasting and measurement tools', ['longpos', 'shortpos', 'forecast', 'barspattern', 'ghostfeed', 'projection', 'pricerange', 'daterange', 'dpr', 'fixedvp', 'anchoredvp', 'sector']],
  ['shapes', 'Geometric shapes', ['brush', 'highlighter', 'rect', 'rotrect', 'path', 'circle', 'ellipse', 'polyline', 'triangle', 'arc', 'curve', 'dcurve']],
  ['text', 'Annotation tools', ['text', 'anchoredtext', 'note', 'anchorednote', 'pricenote', 'pin', 'table', 'callout', 'comment', 'pricelabel', 'signpost', 'flagmark', 'arrowmarker', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']],
  ['icons', 'Icons and emojis', ['icon']]
];

/* ---------- geometry helpers ---------- */
function extend(a, b, L, R, W, H) {
  let x1 = a.x, y1 = a.y, x2 = b.x, y2 = b.y; const dx = x2 - x1, dy = y2 - y1, big = 1e5 / (Math.hypot(dx, dy) || 1);
  if (L) { x1 -= dx * big; y1 -= dy * big; } if (R) { x2 += dx * big; y2 += dy * big; }
  return [{ x: x1, y: y1 }, { x: x2, y: y2 }];
}
function distSeg(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy; let t = L ? ((px - x1) * dx + (py - y1) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); }
function inPoly(px, py, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (((a.y > py) !== (b.y > py)) && (px < (b.x - a.x) * (py - a.y) / ((b.y - a.y) || 1e-9) + a.x)) c = !c; } return c; }
function circum(a, b, c) { const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)); if (Math.abs(d) < 1e-9) return null; const ux = ((a.x * a.x + a.y * a.y) * (b.y - c.y) + (b.x * b.x + b.y * b.y) * (c.y - a.y) + (c.x * c.x + c.y * c.y) * (a.y - b.y)) / d, uy = ((a.x * a.x + a.y * a.y) * (c.x - b.x) + (b.x * b.x + b.y * b.y) * (a.x - c.x) + (c.x * c.x + c.y * c.y) * (b.x - a.x)) / d; return { x: ux, y: uy, r: Math.hypot(a.x - ux, a.y - uy) }; }
RC.geo = { extend, distSeg, inPoly, circum };

/* ---------- renderer context ---------- */
class R {
  constructor(chart, pane, cx) { this.c = chart; this.pane = pane; this.cx = cx; this.W = chart.pw; this.top = pane.top; this.bot = pane.top + pane.height; }
  begin(d) { this.d = d; d._h = { s: [], p: [], r: [], c: [] }; this.st = d.st; }
  X(t) { return this.c.xOf(this.c.t2i(t)); }
  Y(p) { return this.pane.y(p); }
  pt(t, p) { return { x: this.X(t), y: this.Y(p) }; }
  ix(i) { return this.c.xOf(i); }
  i(t) { return this.c.t2i(t); }
  tOf(i) { return this.c.i2t(i); }
  pOf(y) { return this.pane.pOf(y); }
  fp(p) { return RC.fmt.price(p, this.c.prec()); }
  pen(c, w, ls) { const x = this.cx; x.strokeStyle = c; x.lineWidth = w || 1; RC.dash(x, ls || 'solid', Math.max(1, (w || 1) * 0.7)); }
  hitSeg(a, b) { this.d._h.s.push([a.x, a.y, b.x, b.y]); }
  line(a, b, c, w, ls, ext) {
    let p = a, q = b; if (ext && (ext.l || ext.r)) [p, q] = extend(a, b, ext.l, ext.r);
    this.pen(c || this.st.c, w || this.st.w, ls || this.st.ls); const x = this.cx; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); RC.dash(x); this.hitSeg(p, q); return [p, q];
  }
  hline(y, c, w, ls, x0, x1) { this.line({ x: x0 == null ? 0 : x0, y }, { x: x1 == null ? this.W : x1, y }, c, w, ls); }
  vline(x, c, w, ls) { this.line({ x, y: this.top }, { x, y: this.bot }, c, w, ls); }
  poly(pts, fill, stroke, w, closed, ls) {
    if (pts.length < 2) return; const x = this.cx; x.beginPath(); pts.forEach((p, k) => (k ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); if (closed !== false) x.closePath();
    if (fill) { x.fillStyle = fill; x.fill(); this.d._h.p.push(pts); }
    if (stroke) { this.pen(stroke, w || this.st.w, ls); x.stroke(); RC.dash(x); for (let k = 1; k < pts.length; k++) this.hitSeg(pts[k - 1], pts[k]); if (closed !== false) this.hitSeg(pts[pts.length - 1], pts[0]); }
  }
  rect(a, b, fill, stroke, w, ls) { this.poly([{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }], fill, stroke, w, true, ls); }
  circle(c, r, fill, stroke, w) { const x = this.cx; x.beginPath(); x.arc(c.x, c.y, Math.abs(r), 0, 6.2832); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { this.pen(stroke, w || this.st.w); x.stroke(); } this.d._h.c.push([c.x, c.y, Math.abs(r), !!fill]); }
  ellipse(c, rx, ry, fill, stroke, w, rot) { const x = this.cx; x.beginPath(); x.ellipse(c.x, c.y, Math.abs(rx), Math.abs(ry), rot || 0, 0, 6.2832); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { this.pen(stroke, w || this.st.w); x.stroke(); } const pts = []; for (let k = 0; k <= 32; k++) { const a = k / 32 * 6.2832, ca = Math.cos(rot || 0), sa = Math.sin(rot || 0), ex = Math.abs(rx) * Math.cos(a), ey = Math.abs(ry) * Math.sin(a); pts.push({ x: c.x + ex * ca - ey * sa, y: c.y + ex * sa + ey * ca }); } if (fill) this.d._h.p.push(pts); for (let k = 1; k < pts.length; k++) this.hitSeg(pts[k - 1], pts[k]); }
  path(pts, c, w, ls) { if (pts.length < 2) return; const x = this.cx; this.pen(c || this.st.c, w || this.st.w, ls); x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); pts.forEach((p, k) => (k ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke(); RC.dash(x); for (let k = 1; k < pts.length; k++) this.hitSeg(pts[k - 1], pts[k]); }
  arrow(a, b, c, size) { const x = this.cx, ang = Math.atan2(b.y - a.y, b.x - a.x), s = size || 10; x.fillStyle = c || this.st.c; x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(b.x - s * Math.cos(ang - 0.45), b.y - s * Math.sin(ang - 0.45)); x.lineTo(b.x - s * Math.cos(ang + 0.45), b.y - s * Math.sin(ang + 0.45)); x.closePath(); x.fill(); }
  text(s, x0, y0, o) {
    o = o || {}; if (s == null || s === '') return null; const x = this.cx, sz = o.size || this.st.ts || 13, lines = String(s).split('\n'), lh = Math.round(sz * 1.3);
    x.font = (o.italic || this.st.it ? 'italic ' : '') + (o.bold || this.st.bd ? '700 ' : '500 ') + sz + 'px ' + RC.fontStack(o.font || this.st.font || this.c.style.text.font);
    const w = Math.max(...lines.map(l => x.measureText(l).width)), pad = o.pad != null ? o.pad : (o.bg ? 5 : 0), W = w + pad * 2, H = lines.length * lh + pad * 2 - (lh - sz);
    let bx = x0, by = y0; const al = o.align || 'left', bs = o.base || 'top';
    if (al === 'center') bx -= W / 2; else if (al === 'right') bx -= W;
    if (bs === 'middle') by -= H / 2; else if (bs === 'bottom') by -= H;
    if (o.bg) { x.fillStyle = o.bg; x.beginPath(); x.roundRect ? x.roundRect(bx, by, W, H, o.radius != null ? o.radius : 4) : x.rect(bx, by, W, H); x.fill(); }
    if (o.border) { this.pen(o.border, 1); x.beginPath(); x.roundRect ? x.roundRect(bx + 0.5, by + 0.5, W - 1, H - 1, o.radius != null ? o.radius : 4) : x.rect(bx, by, W, H); x.stroke(); }
    x.fillStyle = o.color || this.st.tc || this.st.c; x.textBaseline = 'top'; x.textAlign = 'left';
    lines.forEach((l, k) => { const lw = x.measureText(l).width, lx = al === 'center' ? bx + (W - lw) / 2 : al === 'right' ? bx + W - pad - lw : bx + pad; x.fillText(l, lx, by + pad + k * lh); });
    this.d._h.r.push([bx, by, W, H]); return { x: bx, y: by, w: W, h: H };
  }
  levelLabel(txt, x, y, c, right) { return this.text(txt, right ? x - 4 : x + 4, y, { size: Math.max(10, (this.st.ts || 12) - 1), color: c, base: 'bottom', align: right ? 'right' : 'left', pad: 1 }); }
}
RC.DrawR = R;

/* =================== tools =================== */
const lineProps = ['c', 'w', 'ls', 'extL', 'extR', 'arrL', 'arrR', 'txt', 'stats'];
const statTxt = (r, a, b, pa, pb) => {
  const dp = pb.p - pa.p, pct = pa.p ? dp / pa.p * 100 : 0, bars = Math.round(r.i(pb.t) - r.i(pa.t)), dt = pb.t - pa.t, ang = Math.atan2(-(b.y - a.y), b.x - a.x) * 180 / Math.PI;
  return RC.fmt.signed(dp, r.c.prec()) + ' (' + RC.fmt.pct(pct) + ')\n' + bars + ' bars, ' + RC.fmt.dur(dt) + '\n∠ ' + ang.toFixed(2) + '°';
};
function trend(r, d, s, ext) {
  const st = d.st; const [p, q] = r.line(s[0], s[1], st.c, st.w, st.ls, ext || { l: st.extL, r: st.extR });
  if (st.arrR) r.arrow(s[0], s[1], st.c, 8 + st.w * 2); if (st.arrL) r.arrow(s[1], s[0], st.c, 8 + st.w * 2);
  if (st.stats) r.text(statTxt(r, s[0], s[1], d.pts[0], d.pts[1]), s[1].x + 8, s[1].y, { size: 11, bg: CA(st.c, 0.85), color: '#fff', base: 'middle' });
  if (d.text) { const mx = (s[0].x + s[1].x) / 2, my = (s[0].y + s[1].y) / 2; r.text(d.text, mx, my - 4, { align: 'center', base: 'bottom', color: st.tc || st.c, size: st.ts || 13 }); }
  void p; void q;
}
tool('trendline', { name: 'Trend Line', n: 2, key: 'Alt+T', props: lineProps, st: { extL: false, extR: false }, draw: trend, alert: true });
tool('ray', { name: 'Ray', n: 2, props: lineProps, st: { extR: true }, draw: trend, alert: true });
tool('infoline', { name: 'Info Line', n: 2, props: lineProps, st: { stats: true }, draw: trend });
tool('extline', { name: 'Extended Line', n: 2, props: lineProps, st: { extL: true, extR: true }, draw: trend, alert: true });
tool('trendangle', { name: 'Trend Angle', n: 2, props: lineProps, draw(r, d, s) { trend(r, d, s, { l: false, r: false }); const ang = Math.atan2(-(s[1].y - s[0].y), s[1].x - s[0].x), rad = 34, x = r.cx; r.pen(d.st.c, 1, 'dashed'); x.beginPath(); x.moveTo(s[0].x, s[0].y); x.lineTo(s[0].x + 60, s[0].y); x.stroke(); x.beginPath(); x.arc(s[0].x, s[0].y, rad, 0, -ang, ang > 0); x.stroke(); RC.dash(x); r.text((ang * 180 / Math.PI).toFixed(1) + '°', s[0].x + rad + 6, s[0].y - (ang > 0 ? 14 : -2), { size: 11, color: d.st.c }); } });
tool('arrowline', { name: 'Arrow', n: 2, props: lineProps, st: { arrR: true }, draw: trend });
tool('hline', { name: 'Horizontal Line', n: 1, key: 'Alt+H', props: ['c', 'w', 'ls', 'txt', 'showPrice'], st: { showPrice: true }, alert: true,
  draw(r, d, s) { r.hline(s[0].y, d.st.c, d.st.w, d.st.ls); if (d.text) r.text(d.text, r.W - 8, s[0].y - 3, { align: 'right', base: 'bottom', color: d.st.tc || d.st.c }); },
  axis(r, d, s) { return d.st.showPrice ? [{ y: s[0].y, p: d.pts[0].p, c: d.st.c }] : []; } });
tool('hray', { name: 'Horizontal Ray', n: 1, key: 'Alt+J', props: ['c', 'w', 'ls', 'txt', 'showPrice'], st: { showPrice: true }, alert: true,
  draw(r, d, s) { r.line(s[0], { x: r.W + 10, y: s[0].y }, d.st.c, d.st.w, d.st.ls); if (d.text) r.text(d.text, s[0].x + 6, s[0].y - 3, { base: 'bottom', color: d.st.tc || d.st.c }); },
  axis(r, d, s) { return d.st.showPrice ? [{ y: s[0].y, p: d.pts[0].p, c: d.st.c }] : []; } });
tool('vline', { name: 'Vertical Line', n: 1, key: 'Alt+V', props: ['c', 'w', 'ls', 'txt'], draw(r, d, s) { r.vline(s[0].x, d.st.c, d.st.w, d.st.ls); if (d.text) { const x = r.cx; x.save(); x.translate(s[0].x - 4, r.top + 10); x.rotate(-Math.PI / 2); r.text(d.text, -0, 0, { align: 'right', base: 'bottom', color: d.st.tc || d.st.c }); x.restore(); } } });
tool('crossline', { name: 'Cross Line', n: 1, key: 'Alt+C', props: ['c', 'w', 'ls'], draw(r, d, s) { r.vline(s[0].x, d.st.c, d.st.w, d.st.ls); r.hline(s[0].y, d.st.c, d.st.w, d.st.ls); }, axis(r, d, s) { return [{ y: s[0].y, p: d.pts[0].p, c: d.st.c }]; } });
tool('channel', { name: 'Parallel Channel', n: 3, props: ['c', 'w', 'ls', 'fill', 'extL', 'extR', 'mid'], st: { fill: 'rgba(41,98,255,0.12)', mid: true },
  draw(r, d, s) {
    const dy = s[2].y - s[1].y - (s[2].x - s[1].x) * ((s[1].y - s[0].y) / ((s[1].x - s[0].x) || 1e-9)), a2 = { x: s[0].x, y: s[0].y + dy }, b2 = { x: s[1].x, y: s[1].y + dy }, ext = { l: d.st.extL, r: d.st.extR };
    const [p1, q1] = extend(s[0], s[1], ext.l, ext.r), [p2, q2] = extend(a2, b2, ext.l, ext.r);
    r.poly([p1, q1, q2, p2], d.st.fill, null); r.line(s[0], s[1], null, null, null, ext); r.line(a2, b2, null, null, null, ext);
    if (d.st.mid) r.line({ x: (s[0].x + a2.x) / 2, y: (s[0].y + a2.y) / 2 }, { x: (s[1].x + b2.x) / 2, y: (s[1].y + b2.y) / 2 }, d.st.c, 1, 'dashed', ext);
  } });
tool('regression', { name: 'Regression Trend', n: 2, props: ['c', 'w', 'ls', 'fill', 'dev'], st: { c: '#FF5252', fill: 'rgba(41,98,255,0.1)', dev: 2 },
  draw(r, d) {
    const i0 = Math.round(Math.min(r.i(d.pts[0].t), r.i(d.pts[1].t))), i1 = Math.round(Math.max(r.i(d.pts[0].t), r.i(d.pts[1].t))), b = r.c.bars; if (i1 - i0 < 2 || i0 < 0 || i1 >= b.length) { r.line(r.pt(d.pts[0].t, d.pts[0].p), r.pt(d.pts[1].t, d.pts[1].p)); return; }
    const y = Float64Array.from({ length: i1 - i0 + 1 }, (_, k) => b[i0 + k].c), f = RC.ta.lsq(y, y.length - 1, y.length), dv = f.sd * (d.st.dev || 2);
    const A = v => ({ x: r.ix(i0), y: r.Y(f.icpt + v) }), B = v => ({ x: r.ix(i1), y: r.Y(f.icpt + f.slope * (y.length - 1) + v) });
    r.poly([A(dv), B(dv), B(-dv), A(-dv)], d.st.fill, null); r.line(A(0), B(0), d.st.c, d.st.w); r.line(A(dv), B(dv), BL, 1); r.line(A(-dv), B(-dv), BL, 1);
  } });
tool('flattop', { name: 'Flat Top/Bottom', n: 3, props: ['c', 'w', 'ls', 'fill'], st: { fill: 'rgba(41,98,255,0.12)' },
  draw(r, d, s) { const y = s[2].y; r.poly([s[0], s[1], { x: s[1].x, y }, { x: s[0].x, y }], d.st.fill, null); r.line(s[0], s[1]); r.line({ x: s[0].x, y }, { x: s[1].x, y }); } });
tool('disjoint', { name: 'Disjoint Channel', n: 3, props: ['c', 'w', 'ls', 'fill'], st: { fill: 'rgba(41,98,255,0.12)' },
  draw(r, d, s) { const e = { x: s[1].x, y: s[2].y - (s[1].y - s[0].y) }; r.poly([s[0], s[1], e, s[2]], d.st.fill, null); r.line(s[0], s[1]); r.line(s[2], e); } });
tool('avwap', { name: 'Anchored VWAP', n: 1, props: ['c', 'w', 'ls', 'bands'], st: { c: '#2962FF', bands: false },
  draw(r, d) {
    const b = r.c.bars, i0 = Math.max(0, Math.round(r.i(d.pts[0].t))); if (i0 >= b.length) return;
    let sv = 0, spv = 0, spv2 = 0; const P = [], U = [], L = [];
    for (let i = i0; i < b.length; i++) { const q = b[i], tp = (q.h + q.l + q.c) / 3, v = q.v || 0; sv += v; spv += tp * v; spv2 += tp * tp * v; const m = sv ? spv / sv : tp, sd = sv ? Math.sqrt(Math.max(0, spv2 / sv - m * m)) : 0; const x = r.ix(i); P.push({ x, y: r.Y(m) }); if (d.st.bands) { U.push({ x, y: r.Y(m + sd) }); L.push({ x, y: r.Y(m - sd) }); } }
    r.path(P, d.st.c, d.st.w); if (d.st.bands) { r.path(U, CA(d.st.c, 0.6), 1); r.path(L, CA(d.st.c, 0.6), 1); }
    r.circle({ x: r.ix(i0), y: r.Y(b[i0].c) }, 3, d.st.c);
  } });

/* ---------- fib & gann ---------- */
const FIBC = RC.FIBCOL || {};
const fibLv = (vals, on) => vals.map(v => ({ v, c: FIBC[v] || '#787B86', show: on ? on.includes(v) : true }));
const RETR = fibLv([0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618, 3.618, 4.236], [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618, 3.618, 4.236]);
const fibProps = ['c', 'w', 'ls', 'levels', 'extL', 'extR', 'rev', 'prices', 'lvLabels', 'bgFill', 'labelPos'];
function levelsOf(d) { return (d.lv || []).filter(l => l.show); }
function fibRetr(r, d, s) {
  const [A, B] = d.st.rev ? [d.pts[1], d.pts[0]] : [d.pts[0], d.pts[1]], L = levelsOf(d), x0 = Math.min(s[0].x, s[1].x), x1 = Math.max(s[0].x, s[1].x), xl = d.st.extL ? 0 : x0, xr = d.st.extR ? r.W : x1;
  let prev = null;
  L.sort((a, b) => a.v - b.v).forEach(l => {
    const p = B.p + (A.p - B.p) * l.v, y = r.Y(p);
    if (d.st.bgFill && prev) r.poly([{ x: xl, y: prev.y }, { x: xr, y: prev.y }, { x: xr, y }, { x: xl, y }], CA(l.c, 0.1), null);
    r.line({ x: xl, y }, { x: xr, y }, l.c, d.st.w === 2 ? 1 : d.st.w, d.st.ls);
    const lab = (d.st.lvLabels !== false ? l.v + (d.st.prices !== false ? ' ' : '') : '') + (d.st.prices !== false ? '(' + r.fp(p) + ')' : '');
    if (lab) r.levelLabel(lab, d.st.labelPos === 'right' ? xr : xl, y, l.c, d.st.labelPos === 'right');
    prev = { y };
  });
  r.line(s[0], s[1], CA(d.st.c, 0.6), 1, 'dashed');
}
tool('fib', { name: 'Fib Retracement', n: 2, key: 'Alt+F', props: fibProps, st: { c: '#787B86', w: 1, prices: true, lvLabels: true, bgFill: true, labelPos: 'left' }, lv: RETR, draw: fibRetr });
tool('fibext', { name: 'Trend-Based Fib Extension', n: 3, props: fibProps, st: { c: '#787B86', w: 1, prices: true, lvLabels: true, bgFill: true }, lv: fibLv([0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.414, 1.618, 2, 2.618, 3.618, 4.236], [0, 0.382, 0.618, 1, 1.272, 1.618, 2, 2.618]),
  draw(r, d, s) { const [A, B, C] = d.pts, L = levelsOf(d).sort((a, b) => a.v - b.v), xl = Math.min(s[1].x, s[2].x), xr = d.st.extR ? r.W : Math.max(s[2].x + 60, xl + 60); let prev = null;
    for (const l of L) { const p = C.p + (B.p - A.p) * l.v, y = r.Y(p); if (d.st.bgFill && prev) r.poly([{ x: xl, y: prev }, { x: xr, y: prev }, { x: xr, y }, { x: xl, y }], CA(l.c, 0.1), null); r.line({ x: xl, y }, { x: xr, y }, l.c, 1, d.st.ls); r.levelLabel(l.v + ' (' + r.fp(p) + ')', xl, y, l.c); prev = y; }
    r.path(s, CA(d.st.c, 0.6), 1, 'dashed'); } });
tool('fibchannel', { name: 'Fib Channel', n: 3, props: ['c', 'w', 'levels', 'extL', 'extR', 'bgFill'], st: { c: '#787B86', w: 1, bgFill: true, extR: true }, lv: RETR,
  draw(r, d, s) { const dy = s[2].y - s[0].y - (s[2].x - s[0].x) * ((s[1].y - s[0].y) / ((s[1].x - s[0].x) || 1e-9)); let prev = null;
    for (const l of levelsOf(d).sort((a, b) => a.v - b.v)) { const a = { x: s[0].x, y: s[0].y + dy * l.v }, b = { x: s[1].x, y: s[1].y + dy * l.v }, [p, q] = extend(a, b, d.st.extL, d.st.extR); if (d.st.bgFill && prev) r.poly([prev[0], prev[1], q, p], CA(l.c, 0.08), null); r.line(a, b, l.c, 1, 'solid', { l: d.st.extL, r: d.st.extR }); r.levelLabel(String(l.v), a.x, a.y, l.c); prev = [p, q]; } } });
tool('fibtime', { name: 'Fib Time Zone', n: 2, props: ['c', 'w', 'ls'], st: { c: '#2962FF', w: 1 },
  draw(r, d) { const i0 = r.i(d.pts[0].t), di = r.i(d.pts[1].t) - i0; if (!di) return; for (const k of [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]) { const x = r.ix(i0 + di * k); if (x > r.W + 2) break; r.vline(x, k <= 1 ? '#787B86' : d.st.c, d.st.w, d.st.ls); r.text(String(k), x + 3, r.top + 4, { size: 10, color: d.st.c }); } r.line(r.pt(d.pts[0].t, d.pts[0].p), r.pt(d.pts[1].t, d.pts[0].p), CA(d.st.c, 0.5), 1, 'dashed'); } });
tool('fibtimetrend', { name: 'Trend-Based Fib Time', n: 3, props: ['c', 'w', 'ls', 'levels'], st: { c: '#2962FF', w: 1 }, lv: fibLv([0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.382, 2.618, 3, 3.618, 4.236], [0, 0.382, 0.618, 1, 1.382, 1.618, 2, 2.618, 3, 4.236]),
  draw(r, d, s) { const i0 = r.i(d.pts[0].t), i1 = r.i(d.pts[1].t), i2 = r.i(d.pts[2].t); for (const l of levelsOf(d)) { const x = r.ix(i2 + (i1 - i0) * l.v); r.vline(x, l.c, 1, d.st.ls); r.text(String(l.v), x + 3, r.top + 4, { size: 10, color: l.c }); } r.path(s, CA(d.st.c, 0.6), 1, 'dashed'); } });
tool('fibfan', { name: 'Fib Speed Resistance Fan', n: 2, props: ['c', 'w', 'levels', 'grid'], st: { c: '#787B86', w: 1, grid: true }, lv: fibLv([0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]),
  draw(r, d, s) { const A = s[0], B = s[1]; for (const l of levelsOf(d)) { const py = { x: B.x, y: B.y + (A.y - B.y) * l.v }, px = { x: B.x + (A.x - B.x) * l.v, y: B.y }; r.line(A, py, l.c, 1, 'solid', { r: true }); r.line(A, px, l.c, 1, 'solid', { r: true }); if (d.st.grid) { r.line({ x: A.x, y: py.y }, py, CA(l.c, 0.4), 1, 'dotted'); r.line({ x: px.x, y: A.y }, px, CA(l.c, 0.4), 1, 'dotted'); } } r.rect(A, B, null, CA(d.st.c, 0.5), 1); } });
tool('fibcircles', { name: 'Fib Circles', n: 2, props: ['c', 'levels'], st: { c: '#787B86', w: 1 }, lv: fibLv([0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618, 3.618, 4.236], [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618]),
  draw(r, d, s) { const R0 = Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y); for (const l of levelsOf(d)) r.circle(s[0], R0 * l.v, null, l.c, 1); r.line(s[0], s[1], CA(d.st.c, 0.6), 1, 'dashed'); } });
tool('fibspiral', { name: 'Fib Spiral', n: 2, props: ['c', 'w'], st: { c: '#F23645', w: 1 },
  draw(r, d, s) { const a = Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y), th0 = Math.atan2(s[1].y - s[0].y, s[1].x - s[0].x), b = Math.log(1.618034) / (Math.PI / 2), pts = []; for (let th = -4 * Math.PI; th <= 3 * Math.PI; th += 0.05) { const rr = a * Math.exp(b * th); if (rr > 4000) break; pts.push({ x: s[0].x + rr * Math.cos(th0 + th), y: s[0].y + rr * Math.sin(th0 + th) }); } r.path(pts, d.st.c, d.st.w); r.line(s[0], s[1], CA(d.st.c, 0.6), 1, 'dashed'); } });
tool('fibarcs', { name: 'Fib Speed Resistance Arcs', n: 2, props: ['c', 'levels'], st: { c: '#787B86', w: 1 }, lv: fibLv([0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618]),
  draw(r, d, s) { const R0 = Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y), up = s[0].y > s[1].y, x = r.cx; for (const l of levelsOf(d)) { const rr = R0 * l.v; r.pen(l.c, 1); x.beginPath(); x.arc(s[1].x, s[1].y, rr, up ? 0 : Math.PI, up ? Math.PI : 2 * Math.PI); x.stroke(); r.d._h.c.push([s[1].x, s[1].y, rr, false]); r.text(String(l.v), s[1].x + 2, s[1].y + (up ? rr : -rr) + (up ? 2 : -14), { size: 10, color: l.c }); } r.line(s[0], s[1], CA(d.st.c, 0.6), 1, 'dashed'); } });
tool('fibwedge', { name: 'Fib Wedge', n: 3, props: ['c', 'levels'], st: { c: '#787B86', w: 1 }, lv: fibLv([0.236, 0.382, 0.5, 0.618, 0.786, 1]),
  draw(r, d, s) { const A = s[0], R0 = Math.hypot(s[1].x - A.x, s[1].y - A.y), a1 = Math.atan2(s[1].y - A.y, s[1].x - A.x), a2 = Math.atan2(s[2].y - A.y, s[2].x - A.x), x = r.cx; r.line(A, s[1]); r.line(A, { x: A.x + R0 * Math.cos(a2), y: A.y + R0 * Math.sin(a2) }); for (const l of levelsOf(d)) { r.pen(l.c, 1); x.beginPath(); x.arc(A.x, A.y, R0 * l.v, a1, a2, ((a2 - a1 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI < 0); x.stroke(); r.d._h.c.push([A.x, A.y, R0 * l.v, false]); } } });
tool('pitchfan', { name: 'Pitchfan', n: 3, props: ['c', 'w', 'levels'], st: { c: '#2962FF', w: 1 }, lv: fibLv([0.25, 0.382, 0.5, 0.618, 0.75], [0.25, 0.5, 0.75]),
  draw(r, d, s) { const [A, B, C] = s; r.line(B, C, d.st.c, 1); for (const l of [{ v: 0, c: d.st.c }, { v: 1, c: d.st.c }].concat(levelsOf(d))) { const P = { x: B.x + (C.x - B.x) * l.v, y: B.y + (C.y - B.y) * l.v }; r.line(A, P, l.v === 0.5 ? RD : l.c, 1, 'solid', { r: true }); } } });
function pitch(r, d, s, kind) {
  let [A, B, C] = s; if (kind === 'schiff') A = { x: A.x, y: (A.y + B.y) / 2 }; else if (kind === 'mod') A = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const M = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 }, dx = M.x - A.x, dy = M.y - A.y, far = (P, k) => ({ x: P.x + dx * (k || 40), y: P.y + dy * (k || 40) });
  const lv = kind === 'inside' ? [0.5] : levelsOf(d).map(l => l.v), half = { x: (C.x - B.x) / 2, y: (C.y - B.y) / 2 };
  const pts = l => ({ x: M.x + half.x * l, y: M.y + half.y * l });
  if (d.st.fill) { const up = pts(Math.max(...lv, 1)), lo = pts(-Math.max(...lv, 1)); r.poly([up, far(up), far(lo), lo], d.st.fill, null); }
  r.line(A, far(M), RD, d.st.w); r.line(B, C, d.st.c, 1, 'dashed');
  for (const l of [1].concat(lv.filter(v => v !== 1))) for (const sg of [1, -1]) { const P = pts(l * sg); r.line(P, far(P), l === 1 ? d.st.c : CA(d.st.c, 0.6), l === 1 ? d.st.w : 1); }
}
const pfProps = ['c', 'w', 'levels', 'fill'];
tool('pitchfork', { name: 'Pitchfork', n: 3, props: pfProps, st: { c: '#2962FF', w: 1, fill: 'rgba(41,98,255,0.06)' }, lv: fibLv([0.25, 0.382, 0.5, 0.618, 0.75, 1, 1.5, 1.75, 2], [0.5, 1]), draw: (r, d, s) => pitch(r, d, s, 'andrews') });
tool('schiff', { name: 'Schiff Pitchfork', n: 3, props: pfProps, st: { c: '#2962FF', w: 1, fill: 'rgba(41,98,255,0.06)' }, lv: fibLv([0.25, 0.5, 0.75, 1, 1.5, 2], [0.5, 1]), draw: (r, d, s) => pitch(r, d, s, 'schiff') });
tool('modschiff', { name: 'Modified Schiff Pitchfork', n: 3, props: pfProps, st: { c: '#2962FF', w: 1, fill: 'rgba(41,98,255,0.06)' }, lv: fibLv([0.25, 0.5, 0.75, 1, 1.5, 2], [0.5, 1]), draw: (r, d, s) => pitch(r, d, s, 'mod') });
tool('insidepf', { name: 'Inside Pitchfork', n: 3, props: pfProps, st: { c: '#2962FF', w: 1, fill: 'rgba(41,98,255,0.06)' }, lv: fibLv([0.5]), draw: (r, d, s) => pitch(r, d, s, 'inside') });
const GLV = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1];
function gannGrid(r, d, A, B) {
  const cols = ['#787B86', '#FF9800', '#00BCD4', '#4CAF50', '#089981', '#2962FF', '#787B86'];
  GLV.forEach((l, k) => { const y = A.y + (B.y - A.y) * l, x = A.x + (B.x - A.x) * l; r.line({ x: A.x, y }, { x: B.x, y }, cols[k], 1); r.line({ x, y: A.y }, { x, y: B.y }, cols[k], 1); });
  if (d.st.fill) for (let k = 1; k < GLV.length; k++) { const y0 = A.y + (B.y - A.y) * GLV[k - 1], y1 = A.y + (B.y - A.y) * GLV[k]; r.poly([{ x: A.x, y: y0 }, { x: B.x, y: y0 }, { x: B.x, y: y1 }, { x: A.x, y: y1 }], CA(cols[k], 0.07), null); }
  if (d.st.angles) { r.line(A, B, RD, 1); r.line({ x: A.x, y: B.y }, { x: B.x, y: A.y }, RD, 1); }
}
tool('gannbox', { name: 'Gann Box', n: 2, props: ['fill', 'angles'], st: { fill: true, angles: true }, draw(r, d, s) { gannGrid(r, d, s[0], s[1]); } });
tool('gannsqfixed', { name: 'Gann Square Fixed', n: 2, props: ['fill', 'angles'], st: { fill: true, angles: true }, draw(r, d, s) { const w = s[1].x - s[0].x, B = { x: s[1].x, y: s[0].y + Math.sign(s[1].y - s[0].y || 1) * Math.abs(w) }; gannGrid(r, d, s[0], B); } });
tool('gannsquare', { name: 'Gann Square', n: 2, props: ['fill', 'angles'], st: { fill: true, angles: true },
  draw(r, d, s) { gannGrid(r, d, s[0], s[1]); const A = s[0], B = s[1], x = r.cx; for (const l of [0.25, 0.5, 0.75, 1]) { r.pen('#9C27B0', 1); x.beginPath(); x.ellipse(A.x, A.y, Math.abs(B.x - A.x) * l, Math.abs(B.y - A.y) * l, 0, 0, 6.2832); x.stroke(); } } });
tool('gannfan', { name: 'Gann Fan', n: 2, props: ['c', 'labels'], st: { c: '#2962FF', w: 1, labels: true },
  draw(r, d, s) { const A = s[0], B = s[1], dx = B.x - A.x, dy = B.y - A.y, R = [[1, 8], [1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [8, 1]], cols = ['#F23645', '#FF9800', '#FFEB3B', '#4CAF50', '#089981', '#00BCD4', '#2962FF', '#9C27B0', '#E91E63'];
    R.forEach(([a, b], k) => { const Q = a / b <= 1 ? { x: A.x + dx, y: A.y + dy * a / b } : { x: A.x + dx * b / a, y: A.y + dy }; r.line(A, Q, cols[k], 1, 'solid', { r: true }); if (d.st.labels) r.text(a + 'x' + b, Q.x + 3, Q.y, { size: 10, color: cols[k], base: 'middle' }); }); } });

/* ---------- patterns ---------- */
function ratio(a, b) { return b ? Math.abs(a / b).toFixed(3) : '—'; }
function legs(r, d, s, names, fill) {
  if (fill) for (let k = 2; k < s.length; k += 2) r.poly([s[k - 2], s[k - 1], s[k]], fill, null);
  r.path(s, d.st.c, d.st.w);
  s.forEach((p, k) => { const up = k > 0 ? p.y < s[k - 1].y : s[1] ? p.y < s[1].y : true; if (names[k]) r.text(names[k], p.x, up ? p.y - 6 : p.y + 6, { align: 'center', base: up ? 'bottom' : 'top', bg: d.st.c, color: '#fff', size: 11, pad: 3 }); });
}
const harm = (names) => function (r, d, s) {
  legs(r, d, s, names, d.st.fill); const P = d.pts.map(p => p.p);
  const lab = (a, b, txt) => { if (!s[a] || !s[b]) return; r.line(s[a], s[b], CA(d.st.c, 0.5), 1, 'dashed'); r.text(txt, (s[a].x + s[b].x) / 2, (s[a].y + s[b].y) / 2, { align: 'center', base: 'middle', size: 10, bg: CA(d.st.c, 0.85), color: '#fff', pad: 2 }); };
  if (s.length >= 3) lab(0, 2, ratio(P[2] - P[1], P[1] - P[0]));
  if (s.length >= 4) lab(1, 3, ratio(P[3] - P[2], P[2] - P[1]));
  if (s.length >= 5) { lab(2, 4, ratio(P[4] - P[3], P[3] - P[2])); lab(0, 4, ratio(P[4] - P[1], P[1] - P[0])); }
};
tool('xabcd', { name: 'XABCD Pattern', n: 5, props: ['c', 'w', 'fill'], st: { fill: 'rgba(41,98,255,0.15)' }, draw: harm(['X', 'A', 'B', 'C', 'D']) });
tool('cypher', { name: 'Cypher Pattern', n: 5, props: ['c', 'w', 'fill'], st: { c: '#089981', fill: 'rgba(8,153,129,0.15)' }, draw: harm(['X', 'A', 'B', 'C', 'D']) });
tool('abcd', { name: 'ABCD Pattern', n: 4, props: ['c', 'w'], st: { c: '#089981' }, draw: harm(['A', 'B', 'C', 'D']) });
tool('tripat', { name: 'Triangle Pattern', n: 4, props: ['c', 'w', 'fill'], st: { c: '#9C27B0', fill: 'rgba(156,39,176,0.12)' }, draw(r, d, s) { legs(r, d, s, ['A', 'B', 'C', 'D'], null); if (s.length === 4) { r.poly([s[0], s[1], s[3], s[2]], d.st.fill, null); r.line(s[0], s[2], d.st.c, 1, 'dashed', { r: true }); r.line(s[1], s[3], d.st.c, 1, 'dashed', { r: true }); } } });
tool('threedrives', { name: 'Three Drives Pattern', n: 7, props: ['c', 'w'], st: { c: '#FF9800' }, draw(r, d, s) { legs(r, d, s, ['', '1', '', '2', '', '3', ''], null); } });
tool('hs', { name: 'Head and Shoulders', n: 7, props: ['c', 'w', 'fill'], st: { c: '#00BCD4', fill: 'rgba(0,188,212,0.15)' },
  draw(r, d, s) { if (d.st.fill && s.length === 7) { r.poly([s[1], s[2], s[0]], d.st.fill, null); r.poly([s[2], s[3], s[4]], d.st.fill, null); r.poly([s[4], s[5], s[6]], d.st.fill, null); } legs(r, d, s, ['', 'Left Shoulder', '', 'Head', '', 'Right Shoulder', ''], null); if (s.length >= 5) r.line(s[2], s[4], RD, 1, 'solid', { l: true, r: true }); } });
const ew = names => function (r, d, s) { r.path(s, d.st.c, d.st.w); s.forEach((p, k) => { if (!names[k]) return; const up = k > 0 ? p.y < s[k - 1].y : s[1] ? p.y < s[1].y : true; r.text(names[k], p.x, up ? p.y - 4 : p.y + 4, { align: 'center', base: up ? 'bottom' : 'top', color: d.st.c, size: 12, bold: true }); }); };
tool('ew12345', { name: 'Elliott Impulse Wave (12345)', n: 6, props: ['c', 'w'], st: { c: '#3D85C6' }, draw: ew(['(0)', '(1)', '(2)', '(3)', '(4)', '(5)']) });
tool('ewabc', { name: 'Elliott Correction Wave (ABC)', n: 4, props: ['c', 'w'], st: { c: '#3D85C6' }, draw: ew(['(0)', '(A)', '(B)', '(C)']) });
tool('ewabcde', { name: 'Elliott Triangle Wave (ABCDE)', n: 6, props: ['c', 'w'], st: { c: '#FF9800' }, draw: ew(['(0)', '(A)', '(B)', '(C)', '(D)', '(E)']) });
tool('ewwxy', { name: 'Elliott Double Combo Wave (WXY)', n: 4, props: ['c', 'w'], st: { c: '#6AA84F' }, draw: ew(['(0)', '(W)', '(X)', '(Y)']) });
tool('ewwxyxz', { name: 'Elliott Triple Combo Wave (WXYXZ)', n: 6, props: ['c', 'w'], st: { c: '#6AA84F' }, draw: ew(['(0)', '(W)', '(X)', '(Y)', '(X)', '(Z)']) });
tool('cyclic', { name: 'Cyclic Lines', n: 2, props: ['c', 'w', 'ls'], st: { c: '#2962FF', w: 1 }, draw(r, d) { const i0 = r.i(d.pts[0].t), di = r.i(d.pts[1].t) - i0; if (Math.abs(di) < 0.5) return; for (let k = -200; k <= 400; k++) { const x = r.ix(i0 + di * k); if (x < -2) continue; if (x > r.W + 2) break; r.vline(x, d.st.c, d.st.w, d.st.ls); } } });
tool('timecycles', { name: 'Time Cycles', n: 2, props: ['c', 'w', 'fill'], st: { c: '#9C27B0', w: 1, fill: 'rgba(156,39,176,0.08)' },
  draw(r, d, s) { const w = s[1].x - s[0].x, y = s[0].y, x = r.cx; if (Math.abs(w) < 2) return; for (let k = -50; k < 200; k++) { const c = s[0].x + w * k + w / 2; if (c + Math.abs(w) < 0) continue; if (c - Math.abs(w) > r.W) break; x.beginPath(); x.ellipse(c, y, Math.abs(w) / 2, Math.abs(w) / 2, 0, Math.PI, 2 * Math.PI); if (d.st.fill) { x.fillStyle = d.st.fill; x.fill(); } r.pen(d.st.c, d.st.w); x.stroke(); r.d._h.c.push([c, y, Math.abs(w) / 2, false]); } } });
tool('sine', { name: 'Sine Line', n: 2, props: ['c', 'w'], st: { c: '#2962FF', w: 1 }, draw(r, d, s) { const half = s[1].x - s[0].x, amp = (s[1].y - s[0].y) / 2, mid = (s[0].y + s[1].y) / 2, pts = []; if (Math.abs(half) < 2) return; for (let x = -50; x <= r.W + 50; x += 3) pts.push({ x, y: mid - amp * Math.cos(Math.PI * (x - s[0].x) / half) }); r.path(pts, d.st.c, d.st.w); } });

/* ---------- forecasting & measurement ---------- */
function position(r, d, s, long) {
  const st = d.st, [E, Tg, Sp] = d.pts, x0 = s[0].x, x1 = Math.max(s[1].x, x0 + 20), yE = s[0].y, yT = r.Y(Tg.p), yS = r.Y(Sp.p), prec = r.c.prec();
  r.rect({ x: x0, y: yE }, { x: x1, y: yT }, st.pf || 'rgba(8,153,129,0.22)', null); r.rect({ x: x0, y: yE }, { x: x1, y: yS }, st.lf || 'rgba(242,54,69,0.22)', null);
  r.line({ x: x0, y: yE }, { x: x1, y: yE }, st.ec || '#787B86', 1);
  const risk = Math.abs(E.p - Sp.p), reward = Math.abs(Tg.p - E.p), rr = risk ? reward / risk : 0;
  const acct = +st.account || 1000, rk = st.riskMode === '$' ? +st.risk || 0 : acct * (+st.risk || 0) / 100, qty = risk ? rk / risk / (+st.lot || 1) : 0;
  const pct = p => (p / E.p - 1) * 100, last = r.c.bars.length ? r.c.bars[r.c.bars.length - 1].c : E.p;
  if (st.labels !== false) {
    const fs = 11, col = '#fff';
    r.text('Target: ' + RC.fmt.price(Tg.p, prec) + ' (' + RC.fmt.pct(pct(Tg.p)) + ')  ' + RC.fmt.price(reward, prec) + '\nAmount: ' + (qty * reward * (+st.lot || 1)).toFixed(2), (x0 + x1) / 2, long ? yT - 4 : yT + 4, { align: 'center', base: long ? 'bottom' : 'top', bg: CA('#089981', 0.92), color: col, size: fs });
    r.text('Stop: ' + RC.fmt.price(Sp.p, prec) + ' (' + RC.fmt.pct(pct(Sp.p)) + ')  ' + RC.fmt.price(risk, prec) + '\nAmount: ' + (qty * risk * (+st.lot || 1)).toFixed(2), (x0 + x1) / 2, long ? yS + 4 : yS - 4, { align: 'center', base: long ? 'top' : 'bottom', bg: CA('#F23645', 0.92), color: col, size: fs });
    const pnl = (long ? last - E.p : E.p - last) * qty * (+st.lot || 1);
    r.text((long ? 'Long' : 'Short') + '  Qty: ' + RC.fmt.num(qty, +st.qp || 3) + '\nRisk/Reward: ' + rr.toFixed(2) + '\nOpen P&L: ' + pnl.toFixed(2), (x0 + x1) / 2, yE, { align: 'center', base: 'middle', bg: CA(pnl >= 0 ? '#089981' : '#F23645', 0.85), color: col, size: fs });
  }
}
const posProps = ['account', 'risk', 'riskMode', 'lot', 'qp', 'pf', 'lf', 'labels'];
const posHandles = (r, d, s) => [{ x: s[0].x, y: s[0].y, k: 0 }, { x: s[0].x, y: r.Y(d.pts[1].p), k: 1, py: true }, { x: s[0].x, y: r.Y(d.pts[2].p), k: 2, py: true }, { x: Math.max(s[1].x, s[0].x + 20), y: s[0].y, k: 3, tx: true }];
const posPlace = long => (d, chart) => {
  const v = chart.vis(), m = chart.main; let lo = Infinity, hi = -Infinity; for (let i = v.i0; i <= v.i1; i++) { const b = chart.bars[i]; if (b) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); } }
  const R0 = isN(hi - lo) && hi > lo ? hi - lo : d.pts[0].p * 0.02, e = d.pts[0].p, tg = long ? e + R0 * 0.16 : e - R0 * 0.16, sp = long ? e - R0 * 0.08 : e + R0 * 0.08;
  const t1 = chart.i2t(chart.t2i(d.pts[0].t) + Math.max(15, Math.round(v.n * 0.18)));
  d.pts = [d.pts[0], { t: t1, p: tg }, { t: t1, p: sp }]; void m;
};
tool('longpos', { name: 'Long Position', n: 1, props: posProps, st: { account: 1000, risk: 1, riskMode: '%', lot: 1, qp: 3, labels: true, pf: 'rgba(8,153,129,0.22)', lf: 'rgba(242,54,69,0.22)' }, place: posPlace(true), handles: posHandles, draw: (r, d, s) => position(r, d, s, true), ptsN: 3 });
tool('shortpos', { name: 'Short Position', n: 1, props: posProps, st: { account: 1000, risk: 1, riskMode: '%', lot: 1, qp: 3, labels: true, pf: 'rgba(8,153,129,0.22)', lf: 'rgba(242,54,69,0.22)' }, place: posPlace(false), handles: posHandles, draw: (r, d, s) => position(r, d, s, false), ptsN: 3 });
tool('forecast', { name: 'Position Forecast', n: 2, props: ['c', 'w'], st: { c: '#2962FF' },
  draw(r, d, s) { const up = d.pts[1].p >= d.pts[0].p, c = up ? '#089981' : '#F23645'; r.line(s[0], s[1], c, 2); r.arrow(s[0], s[1], c, 10); r.circle(s[0], 4, c); r.text(RC.fmt.signed(d.pts[1].p - d.pts[0].p, r.c.prec()) + ' (' + RC.fmt.pct((d.pts[1].p / d.pts[0].p - 1) * 100) + ')\n' + Math.round(r.i(d.pts[1].t) - r.i(d.pts[0].t)) + ' bars', s[1].x + 8, s[1].y, { base: 'middle', bg: CA(c, 0.9), color: '#fff', size: 11 }); } });
tool('barspattern', { name: 'Bars Pattern', n: 3, props: ['c', 'mode'], st: { c: 'rgba(41,98,255,0.55)', mode: 'bars' },
  draw(r, d, s) { const b = r.c.bars, i0 = Math.round(Math.min(r.i(d.pts[0].t), r.i(d.pts[1].t))), i1 = Math.round(Math.max(r.i(d.pts[0].t), r.i(d.pts[1].t))); if (i0 < 0 || i1 >= b.length || i1 <= i0) { r.line(s[0], s[1]); return; }
    r.rect({ x: r.ix(i0 - 0.5), y: r.top + 2 }, { x: r.ix(i1 + 0.5), y: r.top + 8 }, CA(d.st.c, 0.4), null);
    const ia = r.i(d.pts[2].t), base = b[i0].c, dp = d.pts[2].p - base, w = Math.max(1, r.c.sp * 0.6), x = r.cx;
    for (let k = 0; k <= i1 - i0; k++) { const q = b[i0 + k], xx = r.ix(ia + k); x.strokeStyle = d.st.c; x.lineWidth = 1; x.beginPath(); x.moveTo(xx, r.Y(q.h + dp)); x.lineTo(xx, r.Y(q.l + dp)); x.stroke(); x.fillStyle = d.st.c; const yo = r.Y(q.o + dp), yc = r.Y(q.c + dp); x.fillRect(xx - w / 2, Math.min(yo, yc), w, Math.max(1, Math.abs(yc - yo))); }
    r.d._h.r.push([r.ix(ia) - 4, Math.min(s[2].y, r.Y(b[i0].h + dp)) - 4, r.ix(ia + i1 - i0) - r.ix(ia) + 8, 40]); } });
tool('ghostfeed', { name: 'Ghost Feed', multi: true, n: 99, props: ['c'], st: { c: 'rgba(120,123,134,0.75)' },
  draw(r, d, s) { const x = r.cx; for (let k = 1; k < d.pts.length; k++) { const a = d.pts[k - 1], b = d.pts[k], ia = r.i(a.t), ib = r.i(b.t), n = Math.max(1, Math.round(ib - ia)); for (let j = 0; j < n; j++) { const f0 = j / n, f1 = (j + 1) / n, o = a.p + (b.p - a.p) * f0, c = a.p + (b.p - a.p) * f1, amp = Math.abs(c - o) * 0.6 + Math.abs(b.p) * 0.0006, h = Math.max(o, c) + amp, l = Math.min(o, c) - amp, xx = r.ix(ia + j + 0.5), w = Math.max(1, r.c.sp * 0.6); x.strokeStyle = d.st.c; x.beginPath(); x.moveTo(xx, r.Y(h)); x.lineTo(xx, r.Y(l)); x.stroke(); x.fillStyle = c >= o ? CA('#089981', 0.5) : CA('#F23645', 0.5); x.fillRect(xx - w / 2, Math.min(r.Y(o), r.Y(c)), w, Math.max(1, Math.abs(r.Y(o) - r.Y(c)))); } } r.path(s, CA(d.st.c, 0.3), 1, 'dotted'); } });
tool('projection', { name: 'Projection', n: 3, props: ['c', 'w'], st: { c: '#2962FF', w: 1 },
  draw(r, d, s) { const [A, B, C] = d.pts, Dp = C.p + (B.p - A.p), Dt = r.tOf(r.i(C.t) + (r.i(B.t) - r.i(A.t))), D = r.pt(Dt, Dp); r.path([s[0], s[1], s[2]], d.st.c, d.st.w); r.line(s[2], D, d.st.c, d.st.w, 'dashed'); r.arrow(s[2], D, d.st.c, 9); r.text(RC.fmt.signed(Dp - C.p, r.c.prec()) + ' (' + RC.fmt.pct((Dp / C.p - 1) * 100) + ')', D.x + 6, D.y, { base: 'middle', size: 11, bg: CA(d.st.c, 0.9), color: '#fff' }); } });
function measure(r, d, s, price, date) {
  const st = d.st, [A, B] = d.pts, up = B.p >= A.p, c = st.c || (up ? '#2962FF' : '#F23645'), x0 = s[0].x, x1 = s[1].x, y0 = s[0].y, y1 = s[1].y;
  r.rect({ x: x0, y: y0 }, { x: x1, y: y1 }, CA(c, 0.16), null);
  if (price) r.line({ x: (x0 + x1) / 2, y: y0 }, { x: (x0 + x1) / 2, y: y1 }, c, 1);
  if (date) r.line({ x: x0, y: (y0 + y1) / 2 }, { x: x1, y: (y0 + y1) / 2 }, c, 1);
  if (price) r.arrow({ x: (x0 + x1) / 2, y: y0 }, { x: (x0 + x1) / 2, y: y1 }, c, 7);
  if (date) r.arrow({ x: x0, y: (y0 + y1) / 2 }, { x: x1, y: (y0 + y1) / 2 }, c, 7);
  const lines = [], ia = r.i(A.t), ib = r.i(B.t);
  if (price) { const tick = (r.c.sym && r.c.sym.tick) || Math.pow(10, -r.c.prec()); lines.push(RC.fmt.signed(B.p - A.p, r.c.prec()) + ' (' + RC.fmt.pct((B.p / A.p - 1) * 100) + ') ' + Math.round((B.p - A.p) / tick).toLocaleString('en-US') + ' ticks'); }
  if (date) { let vol = 0; const b = r.c.bars; for (let i = Math.max(0, Math.round(Math.min(ia, ib))); i <= Math.min(b.length - 1, Math.round(Math.max(ia, ib))); i++) vol += b[i].v || 0; lines.push(Math.round(ib - ia) + ' bars, ' + RC.fmt.dur(B.t - A.t) + '\nVol ' + RC.fmt.vol(vol)); }
  r.text(lines.join('\n'), (x0 + x1) / 2, Math.max(y0, y1) + 6, { align: 'center', base: 'top', bg: CA(c, 0.92), color: '#fff', size: 11 });
}
tool('pricerange', { name: 'Price Range', n: 2, props: ['c'], st: { c: null }, draw: (r, d, s) => measure(r, d, s, true, false) });
tool('daterange', { name: 'Date Range', n: 2, props: ['c'], st: { c: null }, draw: (r, d, s) => measure(r, d, s, false, true) });
tool('dpr', { name: 'Date and Price Range', n: 2, props: ['c'], st: { c: null }, draw: (r, d, s) => measure(r, d, s, true, true) });
tool('measure', { name: 'Measure', n: 2, temp: true, hidden: true, props: [], st: { c: null }, draw: (r, d, s) => measure(r, d, s, true, true) });
tool('zoombox', { name: 'Zoom In', n: 2, temp: true, hidden: true, props: [], st: { c: '#2962FF' }, draw(r, d, s) { r.rect(s[0], s[1], 'rgba(41,98,255,0.12)', '#2962FF', 1, 'dashed'); }, done(d, chart) { const a = chart.t2i(d.pts[0].t), b = chart.t2i(d.pts[1].t), i0 = Math.min(a, b), i1 = Math.max(a, b); if (i1 - i0 >= 3) { chart.sp = RC.clamp(chart.pw / (i1 - i0 + 1), 0.4, 120); chart.ri = i1 + 0.5; chart._clampView(); chart.render(true); chart._viewChanged(); } return 'remove'; } });
function vpDraw(r, d, i0, i1) {
  const ch = r.c, vp = RC.volProfile(ch.d, Math.round(i0), Math.round(i1), d.st.rows || 24, d.st.va || 70); if (!vp) return;
  const x0 = r.ix(vp.i0 - 0.5), x1 = r.ix(vp.i1 + 0.5), w = (x1 - x0) * (d.st.wp || 40) / 100, max = Math.max(...vp.rows.map(q => q.up + q.dn)) || 1, x = r.cx;
  vp.rows.forEach((q, k) => { const y1 = r.Y(q.hi), y2 = r.Y(q.lo), h = Math.max(1, Math.abs(y2 - y1) - 1), yy = Math.min(y1, y2), va = k >= vp.vaA && k <= vp.vaB, wu = w * q.up / max, wd = w * q.dn / max; x.fillStyle = va ? 'rgba(8,153,129,0.65)' : 'rgba(8,153,129,0.3)'; x.fillRect(x0, yy, wu, h); x.fillStyle = va ? 'rgba(242,54,69,0.65)' : 'rgba(242,54,69,0.3)'; x.fillRect(x0 + wu, yy, wd, h); });
  r.line({ x: x0, y: r.Y(vp.poc) }, { x: x1, y: r.Y(vp.poc) }, '#FF9800', 1.5);
  r.rect({ x: x0, y: r.Y(vp.rows[vp.rows.length - 1].hi) }, { x: x1, y: r.Y(vp.rows[0].lo) }, 'rgba(41,98,255,0.04)', CA('#2962FF', 0.35), 1);
}
tool('fixedvp', { name: 'Fixed Range Volume Profile', n: 2, props: ['rows', 'va', 'wp'], st: { rows: 24, va: 70, wp: 40 }, draw(r, d) { const a = r.i(d.pts[0].t), b = r.i(d.pts[1].t); vpDraw(r, d, Math.min(a, b), Math.max(a, b)); } });
tool('anchoredvp', { name: 'Anchored Volume Profile', n: 1, props: ['rows', 'va', 'wp'], st: { rows: 24, va: 70, wp: 40 }, draw(r, d) { vpDraw(r, d, r.i(d.pts[0].t), r.c.bars.length - 1); } });
tool('sector', { name: 'Sector', n: 3, props: ['c', 'w', 'fill'], st: { fill: 'rgba(41,98,255,0.15)' },
  draw(r, d, s) { const A = s[0], R0 = Math.hypot(s[1].x - A.x, s[1].y - A.y), a1 = Math.atan2(s[1].y - A.y, s[1].x - A.x), a2 = Math.atan2(s[2].y - A.y, s[2].x - A.x), pts = [A]; let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; for (let k = 0; k <= 30; k++) { const a = a1 + da * k / 30; pts.push({ x: A.x + R0 * Math.cos(a), y: A.y + R0 * Math.sin(a) }); } r.poly(pts, d.st.fill, d.st.c, 1); r.text(Math.abs(da * 180 / Math.PI).toFixed(1) + '°', A.x + 6, A.y + 4, { size: 11, color: d.st.c }); } });

/* ---------- shapes ---------- */
const shapeProps = ['c', 'w', 'ls', 'fill', 'txt'];
tool('brush', { name: 'Brush', free: true, props: ['c', 'w'], st: { c: '#2962FF', w: 2 }, draw(r, d, s) { r.path(s, d.st.c, d.st.w); } });
tool('highlighter', { name: 'Highlighter', free: true, props: ['c', 'w'], st: { c: 'rgba(255,235,59,0.35)', w: 14 }, draw(r, d, s) { const x = r.cx; x.save(); x.globalCompositeOperation = 'source-over'; r.path(s, d.st.c, d.st.w); x.restore(); } });
tool('rect', { name: 'Rectangle', n: 2, key: 'Alt+Shift+R', props: ['c', 'w', 'ls', 'fill', 'txt', 'extL', 'extR'], st: { c: '#9C27B0', w: 1, fill: 'rgba(156,39,176,0.16)' },
  draw(r, d, s) { const a = { x: d.st.extL ? 0 : Math.min(s[0].x, s[1].x), y: s[0].y }, b = { x: d.st.extR ? r.W : Math.max(s[0].x, s[1].x), y: s[1].y }; r.rect(a, b, d.st.fill, d.st.c, d.st.w, d.st.ls); if (d.text) r.text(d.text, (a.x + b.x) / 2, (a.y + b.y) / 2, { align: 'center', base: 'middle', color: d.st.tc || d.st.c }); },
  handles(r, d, s) { return [s[0], s[1], { x: s[0].x, y: s[1].y, k: 'c01' }, { x: s[1].x, y: s[0].y, k: 'c10' }]; } });
tool('rotrect', { name: 'Rotated Rectangle', n: 3, props: shapeProps, st: { c: '#9C27B0', w: 1, fill: 'rgba(156,39,176,0.16)' },
  draw(r, d, s) { const [A, B, C] = s, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, h = (C.x - A.x) * nx + (C.y - A.y) * ny; r.poly([A, B, { x: B.x + nx * h, y: B.y + ny * h }, { x: A.x + nx * h, y: A.y + ny * h }], d.st.fill, d.st.c, d.st.w); } });
tool('path', { name: 'Path', multi: true, n: 99, props: ['c', 'w', 'ls', 'arrR'], st: { arrR: true }, draw(r, d, s) { r.path(s, d.st.c, d.st.w, d.st.ls); if (d.st.arrR && s.length > 1) r.arrow(s[s.length - 2], s[s.length - 1], d.st.c, 9 + d.st.w * 2); } });
tool('circle', { name: 'Circle', n: 2, props: shapeProps, st: { c: '#FF9800', w: 1, fill: 'rgba(255,152,0,0.14)' }, draw(r, d, s) { r.circle(s[0], Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y), d.st.fill, d.st.c, d.st.w); if (d.text) r.text(d.text, s[0].x, s[0].y, { align: 'center', base: 'middle', color: d.st.tc || d.st.c }); } });
tool('ellipse', { name: 'Ellipse', n: 2, props: shapeProps, st: { c: '#F23645', w: 1, fill: 'rgba(242,54,69,0.12)' }, draw(r, d, s) { r.ellipse({ x: (s[0].x + s[1].x) / 2, y: (s[0].y + s[1].y) / 2 }, (s[1].x - s[0].x) / 2, (s[1].y - s[0].y) / 2, d.st.fill, d.st.c, d.st.w); if (d.text) r.text(d.text, (s[0].x + s[1].x) / 2, (s[0].y + s[1].y) / 2, { align: 'center', base: 'middle', color: d.st.tc || d.st.c }); } });
tool('polyline', { name: 'Polyline', multi: true, n: 99, props: ['c', 'w', 'ls', 'fill'], st: { c: '#2962FF', fill: 'rgba(41,98,255,0.12)' }, draw(r, d, s) { if (d.closed) r.poly(s, d.st.fill, d.st.c, d.st.w, true, d.st.ls); else r.path(s, d.st.c, d.st.w, d.st.ls); } });
tool('triangle', { name: 'Triangle', n: 3, props: shapeProps, st: { c: '#00BCD4', w: 1, fill: 'rgba(0,188,212,0.14)' }, draw(r, d, s) { r.poly(s, d.st.fill, d.st.c, d.st.w); } });
tool('arc', { name: 'Arc', n: 3, props: ['c', 'w', 'fill'], st: { c: '#9C27B0', w: 2, fill: null },
  draw(r, d, s) { const cc = circum(s[0], s[1], s[2]); if (!cc || cc.r > 20000) { r.path(s); return; } const a0 = Math.atan2(s[0].y - cc.y, s[0].x - cc.x), a1 = Math.atan2(s[1].y - cc.y, s[1].x - cc.x), a2 = Math.atan2(s[2].y - cc.y, s[2].x - cc.x); const norm = a => ((a % 6.2832) + 6.2832) % 6.2832, ccw = norm(a1 - a0) > norm(a2 - a0); const pts = []; let sweep = ccw ? -norm(a0 - a2) : norm(a2 - a0); for (let k = 0; k <= 40; k++) { const a = a0 + sweep * k / 40; pts.push({ x: cc.x + cc.r * Math.cos(a), y: cc.y + cc.r * Math.sin(a) }); } if (d.st.fill) r.poly(pts, d.st.fill, null); r.path(pts, d.st.c, d.st.w); } });
tool('curve', { name: 'Curve', n: 3, props: ['c', 'w', 'ls'], draw(r, d, s) { const pts = []; for (let k = 0; k <= 40; k++) { const t = k / 40, u = 1 - t; pts.push({ x: u * u * s[0].x + 2 * u * t * s[1].x + t * t * s[2].x, y: u * u * s[0].y + 2 * u * t * s[1].y + t * t * s[2].y }); } r.path(pts, d.st.c, d.st.w, d.st.ls); } });
tool('dcurve', { name: 'Double Curve', n: 4, props: ['c', 'w', 'ls'], draw(r, d, s) { const pts = []; for (let k = 0; k <= 50; k++) { const t = k / 50, u = 1 - t; pts.push({ x: u * u * u * s[0].x + 3 * u * u * t * s[1].x + 3 * u * t * t * s[2].x + t * t * t * s[3].x, y: u * u * u * s[0].y + 3 * u * u * t * s[1].y + 3 * u * t * t * s[2].y + t * t * t * s[3].y }); } r.path(pts, d.st.c, d.st.w, d.st.ls); } });

/* ---------- annotations ---------- */
const txtProps = ['tc', 'ts', 'bd', 'it', 'bg', 'border', 'txt'];
tool('text', { name: 'Text', n: 1, text: true, props: txtProps, st: { tc: '#2962FF', ts: 14, bg: null, border: null }, draw(r, d, s) { r.text(d.text || 'Text', s[0].x, s[0].y, { color: d.st.tc, size: d.st.ts, bg: d.st.bg, border: d.st.border, base: 'middle' }); } });
tool('anchoredtext', { name: 'Anchored Text', n: 1, text: true, anchored: true, props: txtProps, st: { tc: '#2962FF', ts: 14 }, draw(r, d) { const a = d.anchor || { x: 0.5, y: 0.2 }; r.text(d.text || 'Text', a.x * r.W, r.top + a.y * (r.bot - r.top), { color: d.st.tc, size: d.st.ts, bg: d.st.bg, border: d.st.border, base: 'middle', align: 'center' }); } });
function pinIcon(r, x, y, c, glyph) { const cx = r.cx; cx.fillStyle = c; cx.beginPath(); cx.arc(x, y - 14, 9, Math.PI * 0.8, Math.PI * 2.2); cx.lineTo(x, y); cx.closePath(); cx.fill(); cx.fillStyle = '#fff'; cx.font = '700 10px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(glyph || '✎', x, y - 14); r.d._h.c.push([x, y - 12, 11, true]); }
tool('note', { name: 'Note', n: 1, text: true, props: ['c', 'tc', 'ts', 'txt'], st: { c: '#2962FF', tc: '#fff', ts: 13 }, draw(r, d, s, sel) { pinIcon(r, s[0].x, s[0].y, d.st.c, '✎'); if (sel || d.st.always) r.text(d.text || 'Note', s[0].x + 14, s[0].y - 28, { bg: CA(d.st.c, 0.95), color: d.st.tc, size: d.st.ts }); } });
tool('anchorednote', { name: 'Anchored Note', n: 1, text: true, anchored: true, props: ['c', 'tc', 'ts', 'txt'], st: { c: '#2962FF', tc: '#fff', ts: 13 }, draw(r, d, s, sel) { const a = d.anchor || { x: 0.5, y: 0.3 }, x = a.x * r.W, y = r.top + a.y * (r.bot - r.top); pinIcon(r, x, y, d.st.c, '✎'); if (sel || d.st.always) r.text(d.text || 'Note', x + 14, y - 28, { bg: CA(d.st.c, 0.95), color: d.st.tc, size: d.st.ts }); } });
tool('pricenote', { name: 'Price Note', n: 2, props: ['c', 'w', 'tc', 'ts'], st: { c: '#2962FF', tc: '#fff' }, draw(r, d, s) { r.line(s[0], s[1], d.st.c, 1); r.circle(s[0], 3, d.st.c); r.text(r.fp(d.pts[0].p) + (d.text ? '  ' + d.text : ''), s[1].x, s[1].y, { base: 'middle', align: s[1].x >= s[0].x ? 'left' : 'right', bg: d.st.c, color: d.st.tc, size: d.st.ts || 12 }); } });
tool('pin', { name: 'Pin', n: 1, text: true, props: ['c', 'tc', 'txt'], st: { c: '#F23645', tc: '#fff' }, draw(r, d, s, sel) { pinIcon(r, s[0].x, s[0].y, d.st.c, '•'); if (sel && d.text) r.text(d.text, s[0].x + 14, s[0].y - 28, { bg: CA(d.st.c, 0.95), color: d.st.tc, size: 12 }); } });
tool('table', { name: 'Table', n: 1, text: true, props: ['tc', 'ts', 'bg', 'border', 'txt'], st: { tc: '#d1d4dc', ts: 12, bg: 'rgba(42,46,57,0.92)', border: '#434651' },
  draw(r, d, s) { const rows = String(d.text || 'Column 1|Column 2\nValue|Value').split('\n').map(l => l.split('|')), x = r.cx, fs = d.st.ts || 12; x.font = fs + 'px ' + RC.fontStack(r.c.style.text.font); const nc = Math.max(...rows.map(q => q.length)), cw = new Array(nc).fill(30); rows.forEach(q => q.forEach((c, k) => { cw[k] = Math.max(cw[k], x.measureText(c).width + 14); })); const rh = fs + 10, W = cw.reduce((a, b) => a + b, 0), H = rows.length * rh;
    x.fillStyle = d.st.bg || 'rgba(42,46,57,0.92)'; x.fillRect(s[0].x, s[0].y, W, H); x.strokeStyle = d.st.border || '#434651'; x.lineWidth = 1; let yy = s[0].y; rows.forEach((q, ri) => { let xx = s[0].x; q.forEach((c, k) => { x.strokeRect(xx + 0.5, yy + 0.5, cw[k], rh); x.fillStyle = d.st.tc; x.font = (ri === 0 ? '700 ' : '') + fs + 'px ' + RC.fontStack(r.c.style.text.font); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(c, xx + 7, yy + rh / 2); xx += cw[k]; }); yy += rh; }); r.d._h.r.push([s[0].x, s[0].y, W, H]); } });
tool('callout', { name: 'Callout', n: 2, text: true, props: ['c', 'tc', 'ts', 'txt'], st: { c: '#2962FF', tc: '#fff', ts: 13 }, draw(r, d, s) { const b = r.text(d.text || 'Callout', s[1].x, s[1].y, { bg: d.st.c, color: d.st.tc, size: d.st.ts, base: 'middle', align: 'center', pad: 8 }); if (b) { const cx = b.x + b.w / 2, cy = b.y + b.h / 2; r.poly([{ x: cx - 8, y: cy }, { x: cx + 8, y: cy }, s[0]], d.st.c, null); } } });
tool('comment', { name: 'Comment', n: 1, text: true, props: ['c', 'tc', 'ts', 'txt'], st: { c: '#2962FF', tc: '#fff', ts: 13 }, draw(r, d, s) { const b = r.text(d.text || 'Comment', s[0].x + 6, s[0].y - 12, { bg: d.st.c, color: d.st.tc, size: d.st.ts, base: 'bottom', pad: 7, radius: 10 }); if (b) r.poly([{ x: s[0].x, y: s[0].y }, { x: b.x + 8, y: b.y + b.h - 1 }, { x: b.x + 22, y: b.y + b.h - 1 }], d.st.c, null); } });
tool('pricelabel', { name: 'Price Label', n: 1, props: ['c', 'tc', 'ts'], st: { c: '#2962FF', tc: '#fff' }, draw(r, d, s) { const b = r.text(r.fp(d.pts[0].p), s[0].x + 10, s[0].y, { bg: d.st.c, color: d.st.tc, size: d.st.ts || 12, base: 'middle' }); if (b) r.poly([{ x: s[0].x, y: s[0].y }, { x: b.x + 1, y: s[0].y - 6 }, { x: b.x + 1, y: s[0].y + 6 }], d.st.c, null); } });
tool('signpost', { name: 'Signpost', n: 1, text: true, props: ['c', 'tc', 'ts', 'txt'], st: { c: '#2962FF', tc: '#fff', ts: 12 }, draw(r, d, s) { const top = Math.max(r.top + 30, s[0].y - 70); r.line(s[0], { x: s[0].x, y: top }, d.st.c, 2); r.circle(s[0], 3, d.st.c); r.text(d.text || 'Signpost', s[0].x, top, { bg: d.st.c, color: d.st.tc, size: d.st.ts, align: 'center', base: 'bottom', pad: 6 }); } });
tool('flagmark', { name: 'Flag Mark', n: 1, props: ['c'], st: { c: '#F23645' }, draw(r, d, s) { const x = s[0].x, y = s[0].y; r.line({ x, y }, { x, y: y - 26 }, d.st.c, 2); r.poly([{ x, y: y - 26 }, { x: x + 18, y: y - 21 }, { x, y: y - 15 }], d.st.c, null); } });
tool('arrowmarker', { name: 'Arrow Marker', n: 2, text: true, props: ['c', 'tc', 'txt'], st: { c: '#2962FF', tc: '#2962FF' },
  draw(r, d, s) { const [A, B] = s, ang = Math.atan2(B.y - A.y, B.x - A.x), L = Math.hypot(B.x - A.x, B.y - A.y), w = 6, hw = 14, hl = Math.min(22, L * 0.5), ca = Math.cos(ang), sa = Math.sin(ang), P = (u, v) => ({ x: A.x + u * ca - v * sa, y: A.y + u * sa + v * ca }); r.poly([P(0, -w), P(L - hl, -w), P(L - hl, -hw), P(L, 0), P(L - hl, hw), P(L - hl, w), P(0, w)], d.st.c, null); if (d.text) r.text(d.text, A.x, A.y + 10, { align: 'center', color: d.st.tc, size: 12 }); } });
const arrowMark = (dir) => function (r, d, s) { const x = s[0].x, y = s[0].y, S = 10, P = { up: [[0, -S], [S, 0], [S * 0.4, 0], [S * 0.4, S], [-S * 0.4, S], [-S * 0.4, 0], [-S, 0]], down: [[0, S], [S, 0], [S * 0.4, 0], [S * 0.4, -S], [-S * 0.4, -S], [-S * 0.4, 0], [-S, 0]], left: [[-S, 0], [0, -S], [0, -S * 0.4], [S, -S * 0.4], [S, S * 0.4], [0, S * 0.4], [0, S]], right: [[S, 0], [0, -S], [0, -S * 0.4], [-S, -S * 0.4], [-S, S * 0.4], [0, S * 0.4], [0, S]] }[dir]; r.poly(P.map(([a, b]) => ({ x: x + a, y: y + b })), d.st.c, null); if (d.text) r.text(d.text, x, dir === 'up' ? y + S + 4 : y - S - 4, { align: 'center', base: dir === 'up' ? 'top' : 'bottom', color: d.st.c, size: 12 }); };
tool('arrowup', { name: 'Arrow Mark Up', n: 1, text: false, props: ['c', 'txt'], st: { c: '#089981' }, draw: arrowMark('up') });
tool('arrowdown', { name: 'Arrow Mark Down', n: 1, props: ['c', 'txt'], st: { c: '#F23645' }, draw: arrowMark('down') });
tool('arrowleft', { name: 'Arrow Mark Left', n: 1, props: ['c', 'txt'], st: { c: '#2962FF' }, draw: arrowMark('left') });
tool('arrowright', { name: 'Arrow Mark Right', n: 1, props: ['c', 'txt'], st: { c: '#2962FF' }, draw: arrowMark('right') });
tool('icon', { name: 'Icon / Emoji', n: 1, props: ['glyph', 'ts', 'tc'], st: { glyph: '⭐', ts: 28, tc: '#FFB300' }, draw(r, d, s) { r.text(d.st.glyph || '⭐', s[0].x, s[0].y, { size: d.st.ts || 28, color: d.st.tc, align: 'center', base: 'middle', font: 'Arial' }); } });
RC.EMOJIS = ['⭐', '🔥', '🚀', '💎', '🐂', '🐻', '✅', '❌', '⚠️', '📈', '📉', '💰', '🎯', '⏰', '🔔', '📌', '💡', '❤️', '👍', '👎', '😀', '😎', '🤔', '😱', '🙏', '👀', '🏁', '⚡', '🌙', '☀️', '🔺', '🔻', '▲', '▼', '◆', '●', '■', '★', '✚', '✖', '➜', '⬆', '⬇', '⬅', '➡', '♛', '$', '€', '₿', '¥'];

/* =================== manager =================== */
class DrawingManager extends RC.Emitter {
  constructor(chart) {
    super(); this.c = chart; this.key = null; this.creating = null; this.drag = null; this.sel = null; this.hov = null; this.undoS = []; this.redoS = [];
    this._onBus = k => { if (k === this.key) this.c.render(); }; RC.bus.on('drawings', this._onBus);
  }
  destroy() { RC.bus.off('drawings', this._onBus); this._closeEditor(); }
  setSymbol(k) { this.key = k; this.creating = null; this.sel = null; this.undoS = []; this.redoS = []; this.c.render(); }
  get list() { return this.key ? store.list(this.key) : []; }
  get tool() { return this.c.app ? this.c.app.tool : null; }
  snapshot() { this.undoS.push(JSON.stringify(this.list)); if (this.undoS.length > 120) this.undoS.shift(); this.redoS = []; }
  commit() { store.touch(this.key); this.emit('change'); this.c.emit('drawings'); this.c.render(); }
  undo() { if (!this.undoS.length) return false; this.redoS.push(JSON.stringify(this.list)); this._restore(this.undoS.pop()); return true; }
  redo() { if (!this.redoS.length) return false; this.undoS.push(JSON.stringify(this.list)); this._restore(this.redoS.pop()); return true; }
  _restore(json) { const L = this.list; L.length = 0; for (const d of JSON.parse(json)) L.push(d); this.sel = null; this.emit('select', null); this.commit(); }
  byId(id) { return this.list.find(d => d.id === id); }
  dropPanes(ids) { const L = this.list, n = L.length; for (let k = L.length - 1; k >= 0; k--) if (ids.includes(L[k].pane)) L.splice(k, 1); if (L.length !== n) this.commit(); }
  make(toolId, pts, pane) {
    const t = T[toolId], d = { id: RC.uid(), tool: toolId, pts, pane: pane || 'main', st: Object.assign({}, t.st, (RC.S && RC.S.toolDefaults && RC.S.toolDefaults[toolId]) || {}), z: Date.now() };
    if (t.lv) d.lv = RC.clone((RC.S && RC.S.toolLevels && RC.S.toolLevels[toolId]) || t.lv);
    return d;
  }
  add(d) { this.snapshot(); this.list.push(d); this.commit(); }
  remove(id) { const L = this.list, k = L.findIndex(d => d.id === id); if (k < 0) return; this.snapshot(); L.splice(k, 1); if (this.sel === id) { this.sel = null; this.emit('select', null); } this.commit(); }
  removeAll(filter) { const L = this.list; if (!L.length) return; this.snapshot(); for (let k = L.length - 1; k >= 0; k--) if (!filter || filter(L[k])) L.splice(k, 1); this.sel = null; this.emit('select', null); this.commit(); }
  update(id, patch, noUndo) { const d = this.byId(id); if (!d) return; if (!noUndo) this.snapshot(); if (patch.st) Object.assign(d.st, patch.st); for (const k in patch) if (k !== 'st') d[k] = patch[k]; this.commit(); }
  clone(id) { const d = this.byId(id); if (!d) return null; const n = RC.clone(d); n.id = RC.uid(); n.z = Date.now(); const di = Math.max(3, Math.round(this.c.vis().n * 0.03)); n.pts = n.pts.map(p => ({ t: this.c.i2t(this.c.t2i(p.t) + di), p: p.p })); this.add(n); this.select(n.id); return n; }
  order(id, front) { const d = this.byId(id); if (!d) return; this.snapshot(); const zs = this.list.map(x => x.z); d.z = front ? Math.max(...zs) + 1 : Math.min(...zs) - 1; this.commit(); }
  select(id) { this.sel = id; this.emit('select', id ? this.byId(id) : null); this.c.emit('dselect', id ? this.byId(id) : null); this.c.render(); }
  /* ---------- render ---------- */
  sp(d, pane) { const p = pane || this.c.pane(d.pane) || this.c.main; return d.pts.map(q => ({ x: this.c.xOf(this.c.t2i(q.t)), y: p.y(q.p) })); }
  draw(cx, pane) {
    const L = this.list.filter(d => d.pane === pane.id && !d.hide && (!RC.S || !RC.S.hideDrawings)).sort((a, b) => a.z - b.z);
    let all = this.creating && this.creating.d.pane === pane.id ? L.concat([this.creating.d]) : L;
    if (this._temp && this._temp.pane === pane.id) all = all.concat([this._temp]);
    if (!all.length) return;
    const r = new R(this.c, pane, cx);
    for (const d of all) {
      const t = T[d.tool]; if (!t) continue; r.begin(d);
      let s; try { s = this.sp(d, pane); } catch (e) { continue; }
      const sel = d.id === this.sel || (this.creating && this.creating.d === d), hov = d.id === this.hov;
      cx.save(); if (hov && !sel) cx.globalAlpha = 0.92;
      try { t.draw(r, d, s, sel); } catch (e) { console.warn('[RC] draw', d.tool, e); }
      cx.restore();
      if (sel) this._handles(cx, r, d, s);
    }
  }
  _handles(cx, r, d, s) {
    const t = T[d.tool], hs = t.handles ? t.handles(r, d, s) : (t.free ? [] : s);
    d._hs = hs; const col = (RC.uiColors && RC.S) ? RC.uiColors(RC.S).accent : '#2962FF';
    for (const h of hs) { cx.beginPath(); cx.arc(h.x, h.y, 5, 0, 6.2832); cx.fillStyle = this.c.style.bg.c1; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = col; cx.stroke(); }
    if (d.lock) { const b = s[0]; if (b) { cx.font = '12px sans-serif'; cx.fillStyle = col; cx.fillText('🔒', b.x + 8, b.y - 8); } }
  }
  /* ---------- hit testing ---------- */
  hitTest(x, y) {
    const tol = this.c._touch ? 12 : 6, L = this.list.filter(d => !d.hide && (!RC.S || !RC.S.hideDrawings)).sort((a, b) => b.z - a.z);
    const sd = this.sel && this.byId(this.sel);
    if (sd && sd._hs) for (let k = 0; k < sd._hs.length; k++) { const h = sd._hs[k]; if (Math.hypot(h.x - x, h.y - y) <= tol + 2) return { d: sd, h: k }; }
    for (const d of L) {
      const H = d._h; if (!H) continue; const pane = this.c.pane(d.pane); if (!pane || y < pane.top || y > pane.top + pane.height) continue;
      for (const s of H.s) if (distSeg(x, y, s[0], s[1], s[2], s[3]) <= tol) return { d };
      for (const r of H.r) if (x >= r[0] - 2 && x <= r[0] + r[2] + 2 && y >= r[1] - 2 && y <= r[1] + r[3] + 2) return { d };
      for (const c of H.c) { const dd = Math.hypot(x - c[0], y - c[1]); if ((c[3] && dd <= c[2]) || Math.abs(dd - c[2]) <= tol) return { d }; }
      for (const p of H.p) if (p.length > 2 && inPoly(x, y, p)) return { d };
    }
    return null;
  }
  hover(x, y) {
    const tl = this.tool;
    if (tl && T[tl]) return 'crosshair';
    if ((RC.S && RC.S.cursor) === 'eraser') { const h = this.hitTest(x, y); return h ? 'not-allowed' : 'cell'; }
    const h = this.hitTest(x, y), id = h ? h.d.id : null;
    if (id !== this.hov) { this.hov = id; this.c.render(); }
    if (!h) return null; return h.h != null ? 'pointer' : h.d.lock ? 'default' : 'move';
  }
  /* ---------- point from pointer ---------- */
  pt(inf, e, prev) {
    let p = { t: this.c.i2t(inf.i), p: inf.price };
    const sn = this.c.snap(inf, e && (e.ctrlKey || e.metaKey));
    if (sn) p = { t: sn.t, p: sn.price };
    if (e && e.shiftKey && prev) {
      const pane = inf.pane, ax = this.c.xOf(this.c.t2i(prev.t)), ay = pane.y(prev.p), dx = inf.x - ax, dy = inf.y - ay, a = Math.atan2(dy, dx), q = Math.round(a / (Math.PI / 4)) * (Math.PI / 4), L = Math.hypot(dx, dy);
      const nx = ax + L * Math.cos(q), ny = ay + L * Math.sin(q); p = { t: this.c.i2t(this.c.iOf(nx)), p: pane.pOf(ny) };
      if (Math.abs(Math.sin(q)) < 1e-6) p.p = prev.p;
    }
    return p;
  }
  /* ---------- pointer flow ---------- */
  down(e, inf, touch) {
    const tl = this.tool, pane = inf.pane;
    if (this._temp) { this._temp = null; this.c.render(); }
    if ((RC.S && RC.S.cursor) === 'eraser' && !tl) { const h = this.hitTest(inf.x, inf.y); if (h) { this.remove(h.d.id); return true; } return false; }
    if (tl && T[tl]) {
      const t = T[tl];
      if (this.creating) {
        const cr = this.creating, d = cr.d;
        if (t.multi) {
          const first = this.sp(d)[0];
          if (tl === 'polyline' && d.pts.length > 2 && Math.hypot(first.x - inf.x, first.y - inf.y) < 10) { d.pts.pop(); d.closed = true; this._finish(); return true; }
          d.pts[d.pts.length - 1] = this.pt(inf, e, d.pts[d.pts.length - 2]); d.pts.push(Object.assign({}, d.pts[d.pts.length - 1])); this.c.render(); return true;
        }
        d.pts[cr.k] = this.pt(inf, e, d.pts[cr.k - 1]); cr.k++;
        if (cr.k >= t.n) this._finish(); else { for (let k = cr.k; k < t.n; k++) d.pts[k] = Object.assign({}, d.pts[cr.k - 1]); this.c.render(); }
        return true;
      }
      const p0 = this.pt(inf, e);
      const d = this.make(tl, [p0], pane.id);
      if (t.anchored) d.anchor = { x: inf.x / this.c.pw, y: (inf.y - pane.top) / pane.height };
      if (t.free) { this.creating = { d, k: 1, free: true }; this.c.render(); return true; }
      if (t.n === 1) { if (t.place) t.place(d, this.c); this.creating = { d, k: 1 }; this._finish(); return true; }
      for (let k = 1; k < (t.multi ? 2 : t.n); k++) d.pts.push(Object.assign({}, p0));
      this.creating = { d, k: 1, x0: inf.x, y0: inf.y, touch }; this.c.render(); return true;
    }
    if (this.creating) return true;
    const h = this.hitTest(inf.x, inf.y);
    if (!h) { if (this.sel) this.select(null); return false; }
    const d = h.d; if (d.id !== this.sel) this.select(d.id);
    if (d.lock) return true;
    let tgt = d;
    if (h.h == null && (e.altKey || e.ctrlKey || e.metaKey)) { const n = RC.clone(d); n.id = RC.uid(); n.z = Date.now(); this.add(n); tgt = n; this.select(n.id); }
    this.drag = { d: tgt, h: h.h, i0: inf.i, v0: inf.pane.vOf(inf.y), orig: RC.clone(tgt.pts), anchor: tgt.anchor ? Object.assign({}, tgt.anchor) : null, x0: inf.x, y0: inf.y, moved: false, snap: JSON.stringify(this.list) };
    return true;
  }
  move(e, inf) {
    if (this.creating) {
      const cr = this.creating, d = cr.d, t = T[d.tool];
      if (cr.free) { const last = d.pts[d.pts.length - 1], lx = this.c.xOf(this.c.t2i(last.t)), ly = (this.c.pane(d.pane) || this.c.main).y(last.p); if (Math.hypot(lx - inf.x, ly - inf.y) >= 3) d.pts.push({ t: this.c.i2t(inf.i), p: inf.price }); }
      else if (t.multi) d.pts[d.pts.length - 1] = this.pt(inf, e, d.pts[d.pts.length - 2]);
      else for (let k = cr.k; k < t.n; k++) d.pts[k] = this.pt(inf, e, d.pts[cr.k - 1]);
      this.c.render(); return;
    }
    const g = this.drag; if (!g) return;
    if (Math.abs(inf.x - g.x0) + Math.abs(inf.y - g.y0) > 2) g.moved = true;
    const d = g.d, t = T[d.tool];
    if (g.h != null) {
      const hs = d._hs || [], h = hs[g.h] || {}, k = h.k != null ? h.k : g.h, p = this.pt(inf, e, d.pts[k > 0 && typeof k === 'number' ? k - 1 : 0]);
      if (k === 'c01') { d.pts[0].t = p.t; d.pts[1].p = p.p; }
      else if (k === 'c10') { d.pts[1].t = p.t; d.pts[0].p = p.p; }
      else if (h.py) d.pts[k].p = p.p;
      else if (h.tx) { d.pts[1].t = p.t; d.pts[2].t = p.t; }
      else if (t.ptsN === 3 && k === 0) d.pts[0] = p;
      else d.pts[k] = p;
    } else if (d.anchor && g.anchor) { const pane = this.c.pane(d.pane) || this.c.main; d.anchor = { x: RC.clamp(g.anchor.x + (inf.x - g.x0) / this.c.pw, 0, 1), y: RC.clamp(g.anchor.y + (inf.y - g.y0) / pane.height, 0, 1) }; }
    else {
      const pane = this.c.pane(d.pane) || this.c.main, di = inf.i - g.i0, dv = pane.vOf(inf.y) - g.v0;
      const sn = this.c.snap(inf, e.ctrlKey || e.metaKey);
      d.pts = g.orig.map((p, k) => { let np = { t: this.c.i2t(this.c.t2i(p.t) + di), p: pane.itf(pane.tf(p.p) + dv) }; if (k === 0 && sn) { const dd = sn.price - np.p; np.p = sn.price; g._dd = dd; } else if (sn && g._dd != null) np.p += g._dd; return np; });
      g._dd = null;
    }
    this.c.render();
  }
  up(e, inf) {
    if (this.creating) {
      const cr = this.creating, d = cr.d, t = T[d.tool];
      if (cr.free) { if (d.pts.length > 1) this._finish(); else this.creating = null; return; }
      if (!t.multi && t.n === 2 && cr.k === 1 && Math.hypot(inf.x - cr.x0, inf.y - cr.y0) > 8) { d.pts[1] = this.pt(inf, e, d.pts[0]); cr.k = 2; this._finish(); }
      return;
    }
    const g = this.drag; this.drag = null; if (!g) return;
    if (g.moved) { this.undoS.push(g.snap); this.redoS = []; this.commit(); this.emit('moved', g.d); }
  }
  dbl(inf) {
    if (this.creating && T[this.creating.d.tool].multi) { const d = this.creating.d; d.pts.pop(); if (d.pts.length > 1 && Math.hypot(this.sp(d)[d.pts.length - 1].x - this.sp(d)[d.pts.length - 2].x, 0) < 3) d.pts.pop(); this._finish(); return true; }
    const h = this.hitTest(inf.x, inf.y); if (h) { this.select(h.d.id); if (T[h.d.tool].text) this.editText(h.d); else this.c.emit('dsettings', h.d); return true; }
    return false;
  }
  onKey(e) {
    if (e.key === 'Escape') { if (this.creating) { const cr = this.creating; if (T[cr.d.tool].multi && cr.d.pts.length > 2) { cr.d.pts.pop(); this._finish(); } else { this.creating = null; this.c.render(); } return true; } if (this.sel) { this.select(null); return true; } return false; }
    if (e.key === 'Enter' && this.creating && T[this.creating.d.tool].multi) { this.creating.d.pts.pop(); this._finish(); return true; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) { this.remove(this.sel); return true; }
    return false;
  }
  cancelPress() { if (this.creating && !T[this.creating.d.tool].multi && !this.creating.free) { this.creating = null; this.c.render(); } }
  _finish() {
    const cr = this.creating; if (!cr) return; this.creating = null;
    const d = cr.d, t = T[d.tool];
    if (t.multi && d.pts.length < 2) { this.c.render(); return; }
    if (t.done) { const r = t.done(d, this.c); if (r === 'remove') { this.c.render(); this.c.emit('tool-done', d); return; } }
    if (t.temp) { this._temp = d; this.c.render(); this.c.emit('tool-done', d); return; }
    this.add(d); this.select(d.id);
    if (t.text && d.tool !== 'table') setTimeout(() => this.editText(d), 30);
    this.c.emit('tool-done', d);
  }
  /* ---------- inline text editor ---------- */
  editText(d) {
    this._closeEditor(); const s = this.sp(d)[0] || { x: 40, y: 40 }, pane = this.c.pane(d.pane) || this.c.main;
    let x = s.x, y = s.y; if (d.anchor) { x = d.anchor.x * this.c.pw; y = pane.top + d.anchor.y * pane.height; }
    const ta = RC.h('textarea', { class: 'dtext', placeholder: 'Type text…', style: { left: Math.min(this.c.pw - 220, Math.max(4, x)) + 'px', top: Math.max(4, y - 18) + 'px', color: d.st.tc || d.st.c || '#fff', fontSize: (d.st.ts || 14) + 'px' } });
    ta.value = d.text || '';
    const done = ok => { if (!ta.isConnected) return; const v = ta.value; ta.remove(); this._ed = null; if (ok && v !== (d.text || '')) this.update(d.id, { text: v }); else this.c.render(); };
    ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') done(false); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey && d.tool !== 'table')) { e.preventDefault(); done(true); } });
    ta.addEventListener('blur', () => done(true));
    this.c.host.append(ta); this._ed = ta; setTimeout(() => { ta.focus(); ta.select(); }, 0);
  }
  _closeEditor() { if (this._ed) { const e = this._ed; this._ed = null; e.blur(); e.remove(); } }
  /** price-axis labels: horizontal-line drawings and the selected drawing's anchors */
  axisMarks() {
    const out = []; if (RC.S && RC.S.hideDrawings) return out;
    for (const d of this.list) {
      if (d.hide) continue; const t = T[d.tool], pane = this.c.pane(d.pane) || this.c.main;
      if (t && t.axis && d.st.showPrice !== false && d.pts[0]) out.push({ y: pane.y(d.pts[0].p), p: d.pts[0].p, c: d.st.c, pane });
      else if (d.id === this.sel && t && !t.free && !t.anchored) for (const q of d.pts) out.push({ y: pane.y(q.p), p: q.p, c: RC.color.withAlpha(d.st.c || '#2962FF', 0.55), pane, soft: true });
    }
    return out;
  }
}
RC.DrawingManager = DrawingManager;
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
