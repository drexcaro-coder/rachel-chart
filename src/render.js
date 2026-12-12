/* RACHEL CHART — rendering: layout, scales, series types, indicator outputs, axes, legend, crosshair */
(function (RC) {
'use strict';
const P = RC.Chart.prototype, IV = RC.IV, TIME_H = RC.TIME_H;
const isN = v => typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity;
const CA = RC.color.withAlpha;
const dash = (cx, s, w) => cx.setLineDash(s === 'dashed' ? [6 * (w || 1), 4 * (w || 1)] : s === 'dotted' ? [1.2 * (w || 1), 3 * (w || 1)] : s === 'sparse' ? [2, 6] : []);
RC.dash = dash;

P.render = function (force) {
  if (force) this.layoutDirty = true;
  if (this._raf || this._dead) return;
  this._raf = requestAnimationFrame(() => { this._raf = 0; if (this._dead) return; try { this.draw(); this.renderOverlay(); this.updateLegend(); } catch (e) { console.error('[RC] render', e); } });
};

/* ---------------- layout & scales ---------------- */
function nice(x) { if (!(x > 0)) return 1; const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
P.fmtPrice = function (pane, v) {
  if (pane.mode === 'pct') return RC.fmt.pct(pane.tf(v), 2);
  if (pane.mode === 'idx') return (pane.tf(v)).toFixed(2);
  if (pane.id === 'main') return RC.fmt.price(v, this.prec());
  return this.fmtInd(pane._ind, v);
};
P.fmtInd = function (ind, v) {
  if (!isN(v)) return '—';
  const def = ind && ind.def, st = ind && ind.ic.st;
  if (st && st.prec != null && st.prec !== 'auto') return RC.fmt.price(v, +st.prec);
  if (def && def.fmt === 'vol') return RC.fmt.vol(v);
  if (def && def.ov) return RC.fmt.price(v, this.prec());
  const a = Math.abs(v); return RC.fmt.price(v, def && def.prec != null ? def.prec : a >= 1000 ? 1 : a >= 10 ? 2 : a >= 1 ? 3 : 4);
};
P.layout = function () {
  const st = this.style, fs = st.text.size || 12;
  this.font = fs + 'px ' + RC.fontStack(st.text.font); this.fontB = '600 ' + this.font; this.fs = fs;
  if (!this.axW) this.axW = 64;
  for (let pass = 0; pass < 2; pass++) {
    const H = this.H - TIME_H, maxed = this.panes.find(p => p.max);
    let y = 0;
    if (maxed) { for (const p of this.panes) { p.top = p === maxed ? 0 : -9999; p.height = p === maxed ? H : 0; } }
    else {
      const tot = this.panes.reduce((s, p) => s + p.h, 0) || 1;
      this.panes.forEach((p, k) => { p.top = y; p.height = Math.max(24, Math.round((H - (this.panes.length - 1)) * p.h / tot)); y += p.height + 1; });
      const last = this.panes[this.panes.length - 1]; last.height = Math.max(24, H - last.top);
    }
    const v = this.vis();
    for (const p of this.panes) this._autoscale(p, v);
    const cx = this.cx; cx.font = this.font; let w = 40;
    for (const p of this.panes) { if (p.height <= 0) continue; for (const tk of this._priceTicks(p)) w = Math.max(w, cx.measureText(this.fmtPrice(p, tk)).width); }
    const lb = this.bars[this.bars.length - 1]; if (lb) w = Math.max(w, cx.measureText(RC.fmt.price(lb.c, this.prec())).width);
    const nw = RC.clamp(Math.ceil(w + 16), 48, 140);
    if (Math.abs(nw - this.axW) <= 2) break;
    this.axW = nw;
  }
  this.layoutDirty = false;
};
P._seriesRange = function (v) {
  let lo = Infinity, hi = -Infinity; const b = this.bars, t = this.cfg.type, srcK = ['line', 'linemk', 'step', 'area', 'baseline', 'columns'].includes(t) ? (this.style[t === 'linemk' || t === 'step' ? 'line' : t] || {}).src || 'close' : null;
  const srcArr = srcK ? this.d.srcOf(srcK) : null;
  for (let i = v.i0; i <= v.i1; i++) { const q = b[i]; if (!q) continue; if (srcArr) { const x = srcArr[i]; if (x < lo) lo = x; if (x > hi) hi = x; } else { if (q.l < lo) lo = q.l; if (q.h > hi) hi = q.h; } }
  return [lo, hi];
};
P._autoscale = function (pane, v) {
  if (pane.mode === 'pct' || pane.mode === 'idx') { const b = this.bars[Math.max(0, v.i0)]; pane.base = b ? (pane.id === 'main' ? b.c : pane.base || 1) : 1; if (!(pane.base > 0) && pane.mode !== 'pct') pane.base = 1; }
  if (!pane.auto || !this.bars.length) return;
  let lo = Infinity, hi = -Infinity; const add = x => { if (!isN(x)) return; const tv = pane.tf(x); if (!isN(tv)) return; if (tv < lo) lo = tv; if (tv > hi) hi = tv; };
  if (pane.id === 'main') { const [a, b] = this._seriesRange(v); add(a); add(b); }
  for (const ind of this.inds) {
    if (ind.ic.pane !== pane.id || !this._shown(ind)) continue;
    const def = ind.def; if (def.scale === 'own') continue;
    for (const pl of def.pl) {
      const s = this.indStyle(ind, pl); if (!s.v || (ind.res.$show && ind.res.$show[pl.id] === false)) continue; if (pl.own) continue;
      const a = ind.res[pl.id]; if (!a) continue; const off = (ind.res.$off && ind.res.$off[pl.id]) || 0;
      for (let i = v.i0 - Math.max(0, off); i <= v.i1 - Math.min(0, off); i++) { if (i < 0 || i >= a.length) continue; add(a[i]); }
      if (pane.id !== 'main' && (s.t === 'h' || s.t === 'c' || s.t === 'a')) add(0);
    }
    if (pane.id !== 'main') for (const lv of this._levels(ind)) if (lv.show) add(lv.v);
  }
  if (!(hi >= lo)) { if (pane.id === 'main' && this.bars.length) { const q = this.bars[this.bars.length - 1]; lo = pane.tf(q.l); hi = pane.tf(q.h); } else { lo = 0; hi = 1; } }
  if (hi - lo < 1e-12) { const m = Math.abs(hi) * 0.01 || 1; lo -= m; hi += m; }
  const mg = this.style.margins || {}, mt = (pane.id === 'main' ? (mg.top != null ? mg.top : 10) : 8) / 100, mb = (pane.id === 'main' ? (mg.bottom != null ? mg.bottom : 8) : 8) / 100;
  const span = hi - lo; pane.lo = lo - span * mb / Math.max(0.2, 1 - mt - mb); pane.hi = hi + span * mt / Math.max(0.2, 1 - mt - mb);
};
P._priceTicks = function (pane) {
  const res = []; if (pane.height < 20) return res;
  const lo = Math.min(pane.lo, pane.hi), hi = Math.max(pane.lo, pane.hi), target = Math.max(28, (this.fs || 12) * 2.8);
  if (pane.mode === 'log' && hi - lo > 0.3) {
    const per = [1, 2, 5], cand = [];
    for (let e = Math.floor(lo) - 1; e <= Math.ceil(hi) + 1; e++) for (const m of [1, 1.5, 2, 3, 5, 7]) { const p = m * Math.pow(10, e), lv = Math.log10(p); if (lv >= lo && lv <= hi) cand.push([lv, p, per.includes(m)]); }
    let last = -Infinity; for (const c of cand) { const y = pane.yv(c[0]); if (Math.abs(y - last) >= target) { res.push(c[1]); last = y; } }
    return res;
  }
  const step = nice((hi - lo) * target / pane.height);
  for (let v = Math.ceil(lo / step) * step, k = 0; v <= hi && k < 200; v += step, k++) res.push(pane.itf(+v.toPrecision(12)));
  return res;
};
const STEPS = [60e3, 120e3, 300e3, 600e3, 900e3, 1800e3, 3600e3, 7200e3, 10800e3, 14400e3, 21600e3, 43200e3, 864e5, 2 * 864e5, 3 * 864e5, 7 * 864e5, 14 * 864e5, 30.44 * 864e5, 61 * 864e5, 91.3 * 864e5, 182.6 * 864e5, 365.25 * 864e5, 730.5 * 864e5, 1826 * 864e5, 3652 * 864e5];
P._timeTicks = function () {
  // TradingView-style: every bar boundary gets a weight (year > month > day > round hours); keep the heaviest marks that fit
  const n = this.bars.length; if (!n) return [];
  const intraday = IV.parse(this.cfg.iv).intraday, tz = !intraday && this.sym && this.sym.ex !== 'YF' ? 'UTC' : this.tz;
  const v = this.vis(), i0 = Math.max(-1, v.i0 - 1), i1 = Math.ceil(v.f1) + 1, cand = [];
  const HP = [720, 360, 240, 180, 120, 60, 30, 15, 10, 5, 1];
  let q = null;
  for (let i = i0 - 1; i <= i1; i++) {
    const t = i >= 0 && i < n ? this.bars[i].t : this.i2t(i), p = RC.tparts(t, tz);
    if (q && i >= i0) {
      let w = 0, txt;
      if (p.y !== q.y) { w = 100; txt = String(p.y); }
      else if (p.mo !== q.mo) { w = 90; txt = RC.MON[p.mo]; }
      else if (p.d !== q.d) { w = 80 - (p.d % 2 ? 1 : 0) - (p.d % 7 === 1 || p.d === 15 ? -2 : 0); txt = String(p.d); }
      else if (intraday) {
        const m = p.h * 60 + p.mi, m0 = q.h * 60 + q.mi, k = HP.findIndex(P => Math.floor(m / P) !== Math.floor(m0 / P));
        if (k >= 0) { w = 60 - k * 3; txt = String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0'); }
      }
      if (w) { const x = this.xOf(i); if (x > 0 && x < this.pw) cand.push({ x, txt, w, i, bold: intraday ? w >= 80 : w >= 90 }); }
    }
    q = p;
  }
  cand.sort((a, b) => b.w - a.w || a.i - b.i);
  const minGap = Math.max(58, 6.2 * ((this.style.text && this.style.text.size) || 12)), xs = [], out = [];
  for (const c of cand) {
    let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < c.x) lo = m + 1; else hi = m; }
    if ((lo < xs.length && xs[lo] - c.x < minGap) || (lo > 0 && c.x - xs[lo - 1] < minGap)) continue;
    xs.splice(lo, 0, c.x); out.push(c);
  }
  return out.sort((a, b) => a.x - b.x);
};

/* ---------------- main draw ---------------- */
P.draw = function () {
  if (!this.W) return;
  if (this.layoutDirty || !this.font) this.layout();
  const cx = this.cx, dpr = this.dpr, st = this.style, W = this.W, H = this.H, pw = this.pw;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
  // background
  if (st.bg.type === 'gradient') { const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, st.bg.c1); g.addColorStop(1, st.bg.c2); cx.fillStyle = g; } else cx.fillStyle = st.bg.c1;
  cx.fillRect(0, 0, W, H);
  const v = this.vis(), tticks = this._timeTicks();
  // grid
  cx.lineWidth = 1;
  if (st.gridV.show) { cx.strokeStyle = st.gridV.color; dash(cx, st.gridV.style); cx.beginPath(); for (const t of tticks) { const x = Math.round(t.x) + 0.5; for (const p of this.panes) if (p.height > 0) { cx.moveTo(x, p.top); cx.lineTo(x, p.top + p.height); } } cx.stroke(); }
  if (st.gridH.show) { cx.strokeStyle = st.gridH.color; dash(cx, st.gridH.style); cx.beginPath(); for (const p of this.panes) { if (p.height <= 0) continue; for (const tk of this._priceTicks(p)) { const y = Math.round(p.y(tk)) + 0.5; cx.moveTo(0, y); cx.lineTo(pw, y); } } cx.stroke(); }
  dash(cx);
  if (st.sessionBreaks && st.sessionBreaks.show && IV.parse(this.cfg.iv).intraday) {
    cx.strokeStyle = st.sessionBreaks.color; dash(cx, st.sessionBreaks.style); cx.beginPath(); let pd = null;
    for (let i = v.i0; i <= v.i1; i++) { const p = RC.tparts(this.bars[i].t, this.tz), k = p.y * 400 + p.mo * 32 + p.d; if (pd != null && k !== pd) { const x = Math.round(this.xOf(i - 0.5)) + 0.5; cx.moveTo(x, 0); cx.lineTo(x, H - TIME_H); } pd = k; }
    cx.stroke(); dash(cx);
  }
  // watermark
  if (st.watermark.show && this.sym && this.main.height > 60) {
    const m = this.main, txt = st.watermark.mode === 'custom' ? st.watermark.text : this.sym.s + ', ' + IV.label(this.cfg.iv), sz = RC.clamp(Math.round(Math.min(pw / Math.max(6, txt.length) * 1.4, m.height * 0.22)), 18, 96);
    cx.fillStyle = st.watermark.color; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = '700 ' + sz + 'px ' + RC.fontStack(st.text.font); cx.fillText(txt, pw / 2, m.top + m.height / 2 - sz * 0.15);
    if (st.watermark.mode !== 'custom') { cx.font = '500 ' + Math.round(sz * 0.32) + 'px ' + RC.fontStack(st.text.font); cx.fillText(this.sym.desc || '', pw / 2, m.top + m.height / 2 + sz * 0.62); }
  }
  // panes
  for (const pane of this.panes) {
    if (pane.height <= 0) continue;
    pane._ind = this.inds.find(x => x.ic.pane === pane.id);
    cx.save(); cx.beginPath(); cx.rect(0, pane.top, pw, pane.height); cx.clip();
    const inds = this.inds.filter(x => x.ic.pane === pane.id && this._shown(x));
    for (const ind of inds) this._drawIndBack(ind, pane, v);
    if (pane.id === 'main' && this.bars.length) this._drawSeries(v);
    for (const ind of inds) this._drawInd(ind, pane, v);
    if (this.dm) this.dm.draw(cx, pane);
    if (pane.id === 'main') this._drawHiLo(v);
    cx.restore();
    for (const ind of inds) if (ind.res.$tbl) this._drawTable(ind.res.$tbl, pane);
  }
  this._drawPriceAxis(v);
  this._drawTimeAxis(tticks);
  // separators
  cx.fillStyle = st.scaleLine; for (let k = 1; k < this.panes.length; k++) { const p = this.panes[k]; if (p.height > 0) cx.fillRect(0, p.top - 1, W, 1); }
  // replay curtain
  if (this.replay) { cx.fillStyle = CA(st.text.color, 0.06); const x = this.xOf(this.bars.length - 0.5); if (x < pw) cx.fillRect(x, 0, pw - x, H - TIME_H); }
  this.rtBtn.classList.toggle('on', this.bars.length > 0 && this.iOf(this.pw) < this.bars.length - 1 - 1);
};

/* ---------------- series ---------------- */
P._barColorOverride = function () { for (const ind of this.inds) if (this._shown(ind) && ind.res.$bar) return ind.res.$bar; return null; };
P._drawSeries = function (v) {
  const cx = this.cx, st = this.style, t = this.cfg.type, b = this.bars, pane = this.main, dpr = this.dpr;
  const i0 = Math.max(0, v.i0 - 1), i1 = Math.min(b.length - 1, v.i1 + 1);
  const bwD = Math.max(1, Math.floor(this.sp * dpr * 0.8)), bw = (bwD - (bwD > 3 && bwD % 2 === 0 ? 1 : 0));
  const ov = this._barColorOverride();
  const xs = i => Math.round(this.xOf(i) * dpr);
  const Y = p => pane.y(p) * dpr;
  if (['candles', 'hollow', 'volcandles', 'heikin', 'renko', 'linebreak', 'range'].includes(t)) {
    const C = st.candles, hollow = t === 'hollow', vc = t === 'volcandles', noWick = t === 'linebreak' || (t === 'renko' && !(this.cfg.typeOpts.renko || RC.TYPE_OPTS.renko).wicks);
    let vmax = 0; if (vc) for (let i = i0; i <= i1; i++) vmax = Math.max(vmax, b[i].v || 0);
    cx.setTransform(1, 0, 0, 1, 0, 0);
    const groups = new Map(), add = (k, f) => { let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(f); };
    const wd = Math.max(1, Math.round(dpr));
    for (let i = i0; i <= i1; i++) {
      const q = b[i]; if (!q) continue;
      let up = (C.prevClose || hollow) && i > 0 ? q.c >= b[i - 1].c : q.c >= q.o;
      if (t === 'renko' || t === 'linebreak') up = q.c >= q.o;
      const x = xs(i), o = Y(q.o), c = Y(q.c), hh = Y(q.h), ll = Y(q.l);
      const w = vc && vmax > 0 ? Math.max(1, Math.round(bw * (0.15 + 0.85 * (q.v || 0) / vmax))) : bw;
      const ocol = ov && ov[i];
      const bodyC = ocol || (up ? C.upBody : C.downBody), bordC = ocol || (up ? C.upBorder : C.downBorder), wickC = ocol || (up ? C.upWick : C.downWick);
      const top = Math.round(Math.min(o, c)), bot = Math.round(Math.max(o, c)), hgt = Math.max(1, bot - top), x0 = x - (w >> 1);
      if (C.wick && !noWick) { const wx = x - (wd >> 1); add('w' + wickC, () => { cx.rect(wx, Math.round(hh), wd, Math.max(1, Math.round(ll) - Math.round(hh))); }); }
      const hollowBody = hollow && q.c > q.o;
      if (C.body && !hollowBody) add('b' + bodyC, () => cx.rect(x0, top, w, hgt));
      if ((C.border || hollowBody) && w > 2) add('s' + bordC, () => cx.rect(x0 + 0.5, top + 0.5, w - 1, Math.max(0, hgt - 1)));
    }
    for (const [k, fs] of groups) {
      if (k[0] === 's') continue; cx.beginPath(); for (const f of fs) f(); cx.fillStyle = k.slice(1); cx.fill();
    }
    for (const [k, fs] of groups) {
      if (k[0] !== 's') continue; cx.beginPath(); for (const f of fs) f(); cx.strokeStyle = k.slice(1); cx.lineWidth = 1; cx.stroke();
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (t === 'renko' || t === 'linebreak' || t === 'range') this._lastForming = null;
    return;
  }
  if (t === 'bars') {
    const B = st.bars, tw = Math.max(1, Math.round(bw / 2)), lw = B.thin ? Math.max(1, Math.round(dpr)) : Math.max(1, Math.round(Math.min(3, Math.max(1, this.sp / 6)) * dpr));
    cx.setTransform(1, 0, 0, 1, 0, 0);
    const paths = { u: new Path2D(), d: new Path2D() };
    for (let i = i0; i <= i1; i++) {
      const q = b[i], up = B.prevClose && i > 0 ? q.c >= b[i - 1].c : q.c >= q.o, pth = paths[up ? 'u' : 'd'], x = xs(i) - (lw >> 1);
      const hh = Math.round(Y(q.h)), ll = Math.round(Y(q.l));
      pth.rect(x, hh, lw, Math.max(1, ll - hh));
      if (!B.hlc) pth.rect(x - tw, Math.round(Y(q.o)) - (lw >> 1), tw, lw);
      pth.rect(x + lw, Math.round(Y(q.c)) - (lw >> 1), tw, lw);
    }
    cx.fillStyle = B.up; cx.fill(paths.u); cx.fillStyle = B.down; cx.fill(paths.d);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); return;
  }
  if (t === 'hilo') {
    const Hc = st.hilo; cx.beginPath();
    for (let i = i0; i <= i1; i++) { const q = b[i], x = this.xOf(i), w = Math.max(1, bw / dpr); cx.rect(x - w / 2, pane.y(q.h), w, Math.max(1, pane.y(q.l) - pane.y(q.h))); }
    cx.fillStyle = Hc.body; cx.fill(); cx.strokeStyle = Hc.border; cx.lineWidth = 1; cx.stroke(); return;
  }
  if (t === 'columns') {
    const Co = st.columns, src = this.d.srcOf(Co.src || 'close'), bot = pane.top + pane.height, w = Math.max(1, bw / dpr);
    const pu = new Path2D(), pd = new Path2D();
    for (let i = i0; i <= i1; i++) { const y = pane.y(src[i]), up = i > 0 ? src[i] >= src[i - 1] : true; (up ? pu : pd).rect(this.xOf(i) - w / 2, y, w, bot - y); }
    cx.fillStyle = Co.up; cx.fill(pu); cx.fillStyle = Co.down; cx.fill(pd); return;
  }
  if (t === 'kagi') { this._drawKagi(i0, i1); return; }
  if (t === 'pnf') { this._drawPnf(i0, i1, bw / dpr); return; }
  // line family
  const L = t === 'area' ? st.area : t === 'baseline' ? st.baseline : t === 'hlcarea' ? st.hlcArea : st.line;
  const src = this.d.srcOf((L && L.src) || 'close');
  if (t === 'hlcarea') {
    const hp = [], lp = [], cp = [];
    for (let i = i0; i <= i1; i++) { const x = this.xOf(i); hp.push([x, pane.y(b[i].h)]); lp.push([x, pane.y(b[i].l)]); cp.push([x, pane.y(b[i].c)]); }
    const band = (a, c2, col) => { cx.beginPath(); a.forEach((p, k) => (k ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); for (let k = c2.length - 1; k >= 0; k--) cx.lineTo(c2[k][0], c2[k][1]); cx.closePath(); cx.fillStyle = col; cx.fill(); };
    band(hp, cp, L.upFill); band(cp, lp, L.downFill);
    const line = (a, col) => { cx.beginPath(); a.forEach((p, k) => (k ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.strokeStyle = col; cx.lineWidth = 1; cx.stroke(); };
    line(hp, L.high); line(lp, L.low); line(cp, L.close); return;
  }
  const pts = []; for (let i = i0; i <= i1; i++) if (isN(src[i])) pts.push([this.xOf(i), pane.y(src[i])]);
  if (!pts.length) return;
  const path = new Path2D();
  if (t === 'step') pts.forEach((p, k) => { if (!k) path.moveTo(p[0] - this.sp / 2, p[1]); else { path.lineTo(p[0] - this.sp / 2, pts[k - 1][1]); path.lineTo(p[0] - this.sp / 2, p[1]); } if (k === pts.length - 1) path.lineTo(p[0] + this.sp / 2, p[1]); });
  else pts.forEach((p, k) => (k ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
  if (t === 'area') {
    const g = cx.createLinearGradient(0, pane.top, 0, pane.top + pane.height); g.addColorStop(0, L.top); g.addColorStop(1, L.bottom);
    const fp = new Path2D(path); fp.lineTo(pts[pts.length - 1][0], pane.top + pane.height); fp.lineTo(pts[0][0], pane.top + pane.height); fp.closePath();
    cx.fillStyle = g; cx.fill(fp); cx.strokeStyle = L.line; cx.lineWidth = L.width || 2; cx.lineJoin = 'round'; cx.stroke(path); return;
  }
  if (t === 'baseline') {
    const by = pane.top + pane.height * (1 - (L.level != null ? L.level : 50) / 100);
    const fp = new Path2D(path); fp.lineTo(pts[pts.length - 1][0], by); fp.lineTo(pts[0][0], by); fp.closePath();
    cx.save(); cx.beginPath(); cx.rect(0, pane.top, this.pw, by - pane.top); cx.clip();
    let g = cx.createLinearGradient(0, pane.top, 0, by); g.addColorStop(0, L.topFill1); g.addColorStop(1, L.topFill2); cx.fillStyle = g; cx.fill(fp); cx.strokeStyle = L.topLine; cx.lineWidth = L.width || 2; cx.stroke(path); cx.restore();
    cx.save(); cx.beginPath(); cx.rect(0, by, this.pw, pane.top + pane.height - by); cx.clip();
    g = cx.createLinearGradient(0, by, 0, pane.top + pane.height); g.addColorStop(0, L.botFill1); g.addColorStop(1, L.botFill2); cx.fillStyle = g; cx.fill(fp); cx.strokeStyle = L.botLine; cx.lineWidth = L.width || 2; cx.stroke(path); cx.restore();
    cx.strokeStyle = CA(st.text.color, 0.35); dash(cx, 'dashed'); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(0, by + 0.5); cx.lineTo(this.pw, by + 0.5); cx.stroke(); dash(cx); return;
  }
  cx.strokeStyle = L.color; cx.lineWidth = L.width || 2; cx.lineJoin = 'round'; dash(cx, L.style, 1); cx.stroke(path); dash(cx);
  if (t === 'linemk') { cx.fillStyle = L.color; const r = Math.max(1.5, Math.min(3.5, this.sp / 4)); for (const p of pts) { cx.beginPath(); cx.arc(p[0], p[1], r, 0, 6.283); cx.fill(); } }
};
P._drawKagi = function (i0, i1) {
  const cx = this.cx, b = this.bars, pane = this.main, K = this.style.kagi; let px = null, py = null;
  for (let i = i0; i <= i1; i++) {
    const s = b[i], x = this.xOf(i), yo = pane.y(s.o), yc = pane.y(s.c);
    const seg = (y1, y2, yang) => { cx.beginPath(); cx.moveTo(x, y1); cx.lineTo(x, y2); cx.strokeStyle = yang ? K.up : K.down; cx.lineWidth = yang ? 3 : 1.2; cx.stroke(); };
    if (px != null) { cx.beginPath(); cx.moveTo(px, py); cx.lineTo(x, yo); cx.strokeStyle = s.y0 ? K.up : K.down; cx.lineWidth = s.y0 ? 3 : 1.2; cx.stroke(); }
    if (s.sw != null) { const ys = pane.y(s.sw); seg(yo, ys, s.y0); seg(ys, yc, s.y1); } else seg(yo, yc, s.y1);
    px = x; py = yc;
  }
};
P._drawPnf = function (i0, i1, bw) {
  const cx = this.cx, b = this.bars, pane = this.main, Pf = this.style.pnf;
  for (let i = i0; i <= i1; i++) {
    const c = b[i], box = c.box, x = this.xOf(i), bh = Math.abs(pane.y(c.lo) - pane.y(c.lo + box)), sz = Math.max(2, Math.min(bw, bh) * 0.42);
    cx.lineWidth = Math.max(1, Math.min(2, sz / 4)); cx.strokeStyle = c.type === 'X' ? Pf.up : Pf.down; cx.beginPath();
    for (let L = c.lo, k = 0; L <= c.hi + box * 1e-6 && k < 4000; L += box, k++) {
      const y = pane.y(L);
      if (c.type === 'X') { cx.moveTo(x - sz, y - sz); cx.lineTo(x + sz, y + sz); cx.moveTo(x + sz, y - sz); cx.lineTo(x - sz, y + sz); }
      else { cx.moveTo(x + sz, y); cx.arc(x, y, sz, 0, 6.283); }
    }
    cx.stroke();
  }
};
P._drawHiLo = function (v) {
  const st = this.style; if (!st.labels.hiLo || !this.bars.length || v.n < 3 || RC.isPriceType(this.cfg.type)) return;
  let hi = -Infinity, lo = Infinity, hiI = -1, loI = -1;
  for (let i = v.i0; i <= v.i1; i++) { const q = this.bars[i]; if (q.h > hi) { hi = q.h; hiI = i; } if (q.l < lo) { lo = q.l; loI = i; } }
  const cx = this.cx, p = this.main; cx.font = (this.fs - 1) + 'px ' + RC.fontStack(st.text.font); cx.fillStyle = st.text.color; cx.strokeStyle = CA(st.text.color, 0.5); cx.lineWidth = 1;
  const lb = this._legMain, lh = lb && lb.isConnected ? lb.offsetHeight + 6 : 0, lw = lb && lb.isConnected ? lb.offsetWidth + 8 : 0;
  const mark = (i, price, above) => {
    const x = this.xOf(i), y = p.y(price), dir = x > this.pw * 0.6 ? -1 : 1, txt = (above ? 'High ' : 'Low ') + RC.fmt.price(price, this.prec());
    const tw = cx.measureText(txt).width, tx0 = dir > 0 ? x : x - 17 - tw;
    if (y - 8 < p.top + lh && tx0 < lw) return;
    cx.beginPath(); cx.moveTo(x, y + (above ? -2 : 2)); cx.lineTo(x + dir * 14, y + (above ? -2 : 2)); cx.stroke();
    cx.textAlign = dir > 0 ? 'left' : 'right'; cx.textBaseline = 'middle'; cx.fillText(txt, x + dir * 17, y + (above ? -2 : 2));
  };
  if (hiI >= 0) mark(hiI, hi, true); if (loI >= 0) mark(loI, lo, false);
};

/* ---------------- indicators ---------------- */
P._shown = function (ind) {
  if (!ind.ic.vis || !ind.res) return false; const vi = ind.ic.visIv; if (!vi) return true;
  const v = RC.IV.parse(this.cfg.iv), k = v.u === 'm' ? (v.n % 60 === 0 ? 'h' : 'm') : v.u === 'S' ? 'm' : v.u; return vi[k] !== false;
};
P._levels = function (ind) {
  const ov = (ind.ic.st && ind.ic.st.lv) || [];
  return ind.def.lv.map((l, k) => { const o = ov[k] || {}; return { v: o.v != null ? +o.v : l.v, c: o.c || l.c, s: o.s || l.s, w: o.w || 1, show: o.show != null ? o.show : true, name: l.name }; });
};
P._fill = function (ind, k) { const f = ind.def.fl[k], o = (ind.ic.st && ind.ic.st.fl && ind.ic.st.fl[k]) || {}; return { a: f.a, b: f.b, c: o.c || f.c, c2: o.c2 || f.c2, show: o.show != null ? o.show : !f.hide }; };
P._xi = function (i, off) { return this.xOf(i + (off || 0)); };
P._ownScale = function (ind, pane, v) {
  const def = ind.def, h = pane.height * (def.scaleH || 0.22), bot = pane.top + pane.height; let mx = 0;
  for (const pl of def.pl) { const a = ind.res[pl.id]; if (!a) continue; for (let i = v.i0; i <= v.i1; i++) if (a[i] > mx) mx = a[i]; }
  return { y: val => bot - (mx > 0 ? val / mx : 0) * h, bot, top: bot - h, max: mx };
};
P._drawIndBack = function (ind, pane, v) {
  const r = ind.res, cx = this.cx;
  if (r.$bg) { const w = Math.max(1, this.sp); for (let i = v.i0; i <= v.i1; i++) { const c = r.$bg[i]; if (!c) continue; cx.fillStyle = c; cx.fillRect(this.xOf(i) - w / 2, pane.top, w, pane.height); } }
  if (r.$poly) for (const q of r.$poly) { cx.beginPath(); q.pts.forEach((p, k) => { const x = this.xOf(p[0]), y = pane.y(p[1]); if (k) cx.lineTo(x, y); else cx.moveTo(x, y); }); cx.closePath(); cx.fillStyle = q.bg; cx.fill(); }
  if (r.$bx) for (const q of r.$bx) {
    const x1 = this.xOf(q.i1), x2 = this.xOf(q.i2); if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > this.pw) continue;
    const y1 = pane.y(q.p1), y2 = pane.y(q.p2), x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
    if (q.bg) { cx.fillStyle = q.bg; cx.fillRect(x, y, w, h); } if (q.bc) { cx.strokeStyle = q.bc; cx.lineWidth = q.w || 1; cx.strokeRect(x + 0.5, y + 0.5, w, h); }
    if (q.t && w > 30) { cx.font = (this.fs - 1) + 'px ' + RC.fontStack(this.style.text.font); cx.fillStyle = q.tc || this.style.text.color; cx.textAlign = 'left'; cx.textBaseline = 'top'; cx.fillText(q.t, x + 4, y + 3); }
  }
  // fills
  ind.def.fl.forEach((f0, k) => {
    const f = this._fill(ind, k); if (!f.show) return;
    const getY = key => {
      if (key[0] === 'L' && /^L\d+$/.test(key)) { const lv = this._levels(ind)[+key.slice(1)]; return lv && lv.show ? () => pane.y(lv.v) : null; }
      const pl = ind.def.pl.find(x => x.id === key); if (!pl) return null; const s = this.indStyle(ind, pl); if (!s.v || (r.$show && r.$show[key] === false)) return null;
      const a = r[key]; if (!a) return null; const off = (r.$off && r.$off[key]) || 0; return { a, off };
    };
    const A = getY(f.a), B = getY(f.b); if (!A || !B) return;
    if (typeof A === 'function' && typeof B === 'function') { const y1 = A(), y2 = B(); cx.fillStyle = f.c; cx.fillRect(0, Math.min(y1, y2), this.pw, Math.abs(y2 - y1)); return; }
    const off = typeof A === 'function' ? B.off : A.off;
    const va = i => (typeof A === 'function' ? null : A.a[i]), vb = i => (typeof B === 'function' ? null : B.a[i]);
    const ya = i => (typeof A === 'function' ? A() : pane.y(va(i))), yb = i => (typeof B === 'function' ? B() : pane.y(vb(i)));
    const lo = Math.max(0, v.i0 - 1 - Math.max(0, off)), hi = Math.min((A.a || B.a).length - 1, v.i1 + 1 - Math.min(0, off));
    let seg = [], sign = 0;
    const flush = () => { if (seg.length > 1) { cx.beginPath(); seg.forEach((p, k) => (k ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); for (let k = seg.length - 1; k >= 0; k--) cx.lineTo(seg[k][0], seg[k][2]); cx.closePath(); cx.fillStyle = f.c2 && sign < 0 ? f.c2 : f.c; cx.fill(); } seg = []; };
    for (let i = lo; i <= hi + Math.max(0, off); i++) {
      const okA = typeof A === 'function' || isN(va(i)), okB = typeof B === 'function' || isN(vb(i));
      if (!okA || !okB) { flush(); continue; }
      const x = this.xOf(i + off), y1 = ya(i), y2 = yb(i), sg = f.c2 ? Math.sign((typeof A === 'function' ? 0 : va(i)) - (typeof B === 'function' ? 0 : vb(i))) || sign : 1;
      if (f.c2 && sign && sg !== sign && seg.length) { const pv = seg[seg.length - 1], d1 = pv[1] - pv[2], d2 = y1 - y2, tt = d1 / (d1 - d2 || 1), xm = pv[0] + (x - pv[0]) * tt, ym = pv[1] + (y1 - pv[1]) * tt; seg.push([xm, ym, ym]); flush(); seg.push([xm, ym, ym]); }
      sign = sg; seg.push([x, y1, y2]);
    }
    flush();
  });
  // levels
  if (pane.id !== 'main' || ind.def.lv.length) for (const lv of this._levels(ind)) { if (!lv.show) continue; const y = Math.round(pane.y(lv.v)) + 0.5; cx.strokeStyle = lv.c; cx.lineWidth = lv.w; dash(cx, lv.s); cx.beginPath(); cx.moveTo(0, y); cx.lineTo(this.pw, y); cx.stroke(); dash(cx); }
};
P._plotColor = function (r, pl, s, i, val) {
  const c = r.$col && r.$col[pl.id] && r.$col[pl.id][i]; if (c) return c;
  const d = r.$dir && r.$dir[pl.id]; if (d) return d[i] >= 0 ? s.c : (s.c2 || s.c);
  return s.c2 && val < 0 ? s.c2 : s.c;
};
P._drawInd = function (ind, pane, v) {
  const cx = this.cx, r = ind.res, def = ind.def, own = def.scale === 'own' ? this._ownScale(ind, pane, v) : null;
  const sel = this.selInd === ind.uid;
  for (const pl of def.pl) {
    const s = this.indStyle(ind, pl); if (!s.v || (r.$show && r.$show[pl.id] === false)) continue;
    const a = r[pl.id]; if (!a || !a.length) continue;
    const off = (r.$off && r.$off[pl.id]) || 0, lo = Math.max(0, v.i0 - 1 - Math.max(0, off)), hi = Math.min(a.length - 1, v.i1 + 1 - Math.min(0, off));
    let Y = own ? own.y : x => pane.y(x);
    if (pl.own && (pane.mode === 'pct' || pane.mode === 'idx')) {
      let base = NaN; for (let i = Math.max(0, v.i0); i <= hi; i++) if (isN(a[i])) { base = a[i]; break; }
      if (isN(base)) Y = x => pane.yv(pane.mode === 'pct' ? (x / base - 1) * 100 : x / base * 100);
    }
    const t = s.t, w = s.w + (sel ? 1 : 0);
    if (t === 'h' || t === 'c') {
      const base = own ? own.bot : pane.y(pl.base || 0), bwid = t === 'c' ? Math.max(1, this.sp * 0.8) : Math.max(1, Math.min(this.sp * 0.8, w * 2));
      const groups = new Map();
      for (let i = lo; i <= hi; i++) { const val = a[i]; if (!isN(val)) continue; const col = this._plotColor(r, pl, s, i, val), y = Y(val), x = this._xi(i, off); let g = groups.get(col); if (!g) groups.set(col, g = new Path2D()); g.rect(x - bwid / 2, Math.min(y, base), bwid, Math.max(own ? 0.5 : 1, Math.abs(base - y))); }
      for (const [col, g] of groups) { cx.fillStyle = col; cx.fill(g); }
      continue;
    }
    if (t === 'ci' || t === 'x' || t === 'cr') {
      const rad = Math.max(1.5, w * 1.6);
      for (let i = lo; i <= hi; i++) { const val = a[i]; if (!isN(val)) continue; const x = this._xi(i, off), y = Y(val), col = this._plotColor(r, pl, s, i, val); cx.fillStyle = col; cx.strokeStyle = col; cx.lineWidth = Math.max(1, w * 0.9);
        if (t === 'ci') { cx.beginPath(); cx.arc(x, y, rad, 0, 6.283); cx.fill(); } else { cx.beginPath(); cx.moveTo(x - rad, y); cx.lineTo(x + rad, y); cx.moveTo(x, y - rad); cx.lineTo(x, y + rad); cx.stroke(); } }
      continue;
    }
    // line / step / area
    cx.lineWidth = w; cx.lineJoin = 'round'; dash(cx, s.s, 1);
    let path = null, curCol = null, lastXY = null; const stroke = () => { if (path) { cx.strokeStyle = curCol; cx.stroke(path); } path = null; };
    const area = t === 'a', basY = own ? own.bot : pane.y(pl.base != null ? pl.base : (pane.lo <= 0 && pane.hi >= 0 ? 0 : pane.lo));
    const apts = [];
    for (let i = lo; i <= hi; i++) {
      const val = a[i]; if (!isN(val)) { stroke(); lastXY = null; if (area && apts.length) { this._areaFill(apts, basY, s.c); apts.length = 0; } continue; }
      const x = this._xi(i, off), y = Y(val), col = this._plotColor(r, pl, s, i, val);
      if (area) apts.push([x, y]);
      if (col !== curCol || !path) { stroke(); path = new Path2D(); curCol = col; if (lastXY) { if (t === 'st') { path.moveTo(lastXY[0], lastXY[1]); path.lineTo(x, lastXY[1]); } else path.moveTo(lastXY[0], lastXY[1]); } else path.moveTo(x, y); }
      if (t === 'st' && lastXY) { path.lineTo(x, lastXY[1]); path.lineTo(x, y); } else path.lineTo(x, y);
      lastXY = [x, y];
    }
    stroke(); dash(cx);
    if (area && apts.length) this._areaFill(apts, basY, s.c);
  }
  if (r.$vp) for (const vp of r.$vp) this._drawVP(vp, pane, v);
  if (r.$ln) for (const q of r.$ln) {
    let x1 = this.xOf(q.i1), x2 = this.xOf(q.i2), y1 = pane.y(q.p1), y2 = pane.y(q.p2);
    if (q.ext) { const dx = x2 - x1, dy = y2 - y1, L = 1e5; if (q.ext === 'r' || q.ext === 'b') { if (dx || dy) { const k = L / Math.hypot(dx, dy); x2 += dx * k; y2 += dy * k; } } if (q.ext === 'l' || q.ext === 'b') { if (dx || dy) { const k = L / Math.hypot(dx, dy); x1 -= dx * k; y1 -= dy * k; } } }
    if (Math.max(x1, x2) < -10 || Math.min(x1, x2) > this.pw + 10) continue;
    cx.strokeStyle = q.c; cx.lineWidth = q.w || 1; dash(cx, q.s, 1); cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); dash(cx);
  }
  if (r.$mk) this._drawMarks(r.$mk, pane, v, def.ov);
  if (r.$lb) for (const q of r.$lb) this._label(q, pane);
};
P._areaFill = function (pts, by, col) {
  const cx = this.cx; cx.beginPath(); pts.forEach((p, k) => (k ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.lineTo(pts[pts.length - 1][0], by); cx.lineTo(pts[0][0], by); cx.closePath();
  cx.fillStyle = CA(col, Math.min(0.25, RC.color.alpha(col) * 0.25)); cx.fill();
};
P._drawVP = function (vp, pane, v) {
  const cx = this.cx, p = vp.st || {}, rows = vp.rows, max = Math.max(...rows.map(q => q.up + q.dn)) || 1;
  let x0, wmax, right;
  if (vp.mode === 'vis') { wmax = this.pw * (p.w || 30) / 100; right = (p.side || 'Right') === 'Right'; x0 = right ? this.pw : 0; }
  else { const xa = this.xOf(vp.i0 - 0.5), xb = this.xOf(vp.i1 + 0.5); if (xb < 0 || xa > this.pw) return; wmax = (xb - xa) * (p.w || 70) / 100; right = (p.side || 'Left') === 'Right'; x0 = right ? xb : xa; }
  rows.forEach((q, k) => {
    const y1 = pane.y(q.hi), y2 = pane.y(q.lo), h = Math.max(1, Math.abs(y2 - y1) - 1), y = Math.min(y1, y2) + 0.5, inVA = k >= vp.vaA && k <= vp.vaB;
    const wu = wmax * q.up / max, wd = wmax * q.dn / max;
    cx.fillStyle = inVA ? p.vau || 'rgba(8,153,129,0.75)' : p.upc || 'rgba(8,153,129,0.45)';
    cx.fillRect(right ? x0 - wu : x0, y, wu, h);
    cx.fillStyle = inVA ? p.vad || 'rgba(242,54,69,0.75)' : p.dnc || 'rgba(242,54,69,0.45)';
    cx.fillRect(right ? x0 - wu - wd : x0 + wu, y, wd, h);
  });
  const yP = pane.y(vp.poc); cx.strokeStyle = p.pocc || '#FF9800'; cx.lineWidth = 1.5;
  cx.beginPath(); cx.moveTo(vp.mode === 'vis' ? 0 : this.xOf(vp.i0 - 0.5), yP); cx.lineTo(vp.mode === 'vis' ? this.pw : this.xOf(vp.i1 + 0.5), yP); cx.stroke();
  if (p.vav !== false) { cx.strokeStyle = CA(p.pocc || '#FF9800', 0.45); dash(cx, 'dashed'); cx.lineWidth = 1; for (const pr of [vp.vah, vp.val]) { const y = pane.y(pr); cx.beginPath(); cx.moveTo(vp.mode === 'vis' ? 0 : this.xOf(vp.i0 - 0.5), y); cx.lineTo(vp.mode === 'vis' ? this.pw : this.xOf(vp.i1 + 0.5), y); cx.stroke(); } dash(cx); }
};
const SZ = { s: 6, m: 9, l: 13 };
P._drawMarks = function (mk, pane, v, overlay) {
  const cx = this.cx, b = this.bars, font = RC.fontStack(this.style.text.font);
  for (const m of mk) {
    if (m.i < v.i0 - 2 || m.i > v.i1 + 2) continue;
    const x = this.xOf(m.i), s = SZ[m.sz || 'm'] || 9, gap = 4; let y;
    if (m.p != null) y = pane.y(m.p);
    else if (overlay && b[m.i]) y = m.pos === 'be' ? pane.y(b[m.i].l) + gap + s : pane.y(b[m.i].h) - gap - s;
    else y = m.pos === 'be' ? pane.top + pane.height - s - 2 : pane.top + s + 2;
    cx.fillStyle = m.c; cx.strokeStyle = m.c; cx.lineWidth = 1.5;
    switch (m.sh) {
      case 'tu': cx.beginPath(); cx.moveTo(x, y - s); cx.lineTo(x + s * 0.85, y + s * 0.6); cx.lineTo(x - s * 0.85, y + s * 0.6); cx.closePath(); cx.fill(); break;
      case 'td': cx.beginPath(); cx.moveTo(x, y + s); cx.lineTo(x + s * 0.85, y - s * 0.6); cx.lineTo(x - s * 0.85, y - s * 0.6); cx.closePath(); cx.fill(); break;
      case 'au': case 'ad': { const d = m.sh === 'au' ? 1 : -1; cx.beginPath(); cx.moveTo(x, y - d * s); cx.lineTo(x + s * 0.7, y - d * s * 0.2); cx.lineTo(x + s * 0.28, y - d * s * 0.2); cx.lineTo(x + s * 0.28, y + d * s); cx.lineTo(x - s * 0.28, y + d * s); cx.lineTo(x - s * 0.28, y - d * s * 0.2); cx.lineTo(x - s * 0.7, y - d * s * 0.2); cx.closePath(); cx.fill(); if (m.t) { cx.font = '600 10px ' + font; cx.textAlign = 'center'; cx.textBaseline = d > 0 ? 'top' : 'bottom'; cx.fillText(m.t, x, y + d * (s + 3)); } break; }
      case 'ci': cx.beginPath(); cx.arc(x, y, s * 0.6, 0, 6.283); cx.fill(); break;
      case 'co': cx.beginPath(); cx.arc(x, y, s * 0.6, 0, 6.283); cx.stroke(); break;
      case 'xc': cx.beginPath(); cx.moveTo(x - s * 0.6, y - s * 0.6); cx.lineTo(x + s * 0.6, y + s * 0.6); cx.moveTo(x + s * 0.6, y - s * 0.6); cx.lineTo(x - s * 0.6, y + s * 0.6); cx.lineWidth = 2; cx.stroke(); break;
      case 'di': cx.beginPath(); cx.moveTo(x, y - s); cx.lineTo(x + s * 0.7, y); cx.lineTo(x, y + s); cx.lineTo(x - s * 0.7, y); cx.closePath(); cx.fill(); break;
      case 'sq': cx.fillRect(x - s * 0.6, y - s * 0.6, s * 1.2, s * 1.2); break;
      case 'lu': case 'ld': case 'tx': this._label({ x, y: m.sh === 'lu' ? y - s + 2 : m.sh === 'ld' ? y + s - 2 : y, t: m.t || '', bg: m.sh === 'tx' ? 'transparent' : m.c, tc: m.sh === 'tx' ? m.c : m.tc || '#fff', st: m.sh === 'lu' ? 'up' : m.sh === 'ld' ? 'down' : 'none', sz: m.sz }, pane); break;
      default: cx.beginPath(); cx.arc(x, y, s * 0.5, 0, 6.283); cx.fill();
    }
  }
};
P._label = function (q, pane) {
  const cx = this.cx, fsz = q.sz === 's' ? this.fs - 1 : q.sz === 'l' ? this.fs + 2 : this.fs;
  const x = q.x != null ? q.x : this.xOf(q.i), y = q.y != null ? q.y : pane.y(q.p);
  if (x < -100 || x > this.pw + 100) return;
  cx.font = '600 ' + fsz + 'px ' + RC.fontStack(this.style.text.font);
  const lines = String(q.t || '').split('\n'), lh = fsz + 3, tw = Math.max(...lines.map(s => cx.measureText(s).width)), pad = 4, w = tw + pad * 2, h = lines.length * lh + pad;
  let bx = x - w / 2, by = y - h / 2;
  if (q.st === 'up') by = y + 6; else if (q.st === 'down') by = y - h - 6; else if (q.st === 'left') { bx = x + 6; } else if (q.st === 'right') { bx = x - w - 6; }
  if (q.bg && q.bg !== 'transparent') {
    cx.fillStyle = q.bg; cx.beginPath(); cx.roundRect ? cx.roundRect(bx, by, w, h, 3) : cx.rect(bx, by, w, h); cx.fill();
    if (q.st === 'up' || q.st === 'down') { cx.beginPath(); const ty = q.st === 'up' ? by : by + h, d = q.st === 'up' ? -5 : 5; cx.moveTo(x - 4, ty); cx.lineTo(x, ty + d); cx.lineTo(x + 4, ty); cx.fill(); }
  }
  cx.fillStyle = q.tc || this.style.text.color; cx.textAlign = 'center'; cx.textBaseline = 'top';
  lines.forEach((s, k) => cx.fillText(s, bx + w / 2, by + pad / 2 + 1 + k * lh));
};
P._drawTable = function (tb, pane) {
  const cx = this.cx, fsz = tb.small ? this.fs - 2 : this.fs - 1; cx.font = fsz + 'px ' + RC.fontStack(this.style.text.font);
  const rows = tb.rows, ncol = Math.max(...rows.map(r => r.length)), cw = new Array(ncol).fill(0), rh = fsz + 9;
  rows.forEach(r => r.forEach((c, k) => { cw[k] = Math.max(cw[k], cx.measureText(c.t || '').width + 12); }));
  const W = cw.reduce((a, b) => a + b, 0), H = rows.length * rh, m = 8;
  const pos = tb.pos || 'tr', x0 = pos[1] === 'r' ? this.pw - W - m : m + (pane.id === 'main' ? 0 : 0), y0 = pos[0] === 't' ? pane.top + m + (pane.id === 'main' ? 30 : 18) : pane.top + pane.height - H - m;
  let y = y0;
  for (const r of rows) { let x = x0; r.forEach((c, k) => { cx.fillStyle = c.bg || 'rgba(42,46,57,0.85)'; cx.fillRect(x, y, cw[k] - 1, rh - 1); cx.fillStyle = c.c || '#fff'; cx.font = (c.b ? '700 ' : '') + fsz + 'px ' + RC.fontStack(this.style.text.font); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(c.t || '', x + cw[k] / 2, y + rh / 2); x += cw[k]; }); y += rh; }
};

/* ---------------- axes ---------------- */
P._axisLabel = function (y, txt, bg, fg, sub) {
  const cx = this.cx, x = this.pw, h = this.fs + 8 + (sub ? this.fs + 2 : 0), yy = Math.round(y - (this.fs + 8) / 2);
  cx.fillStyle = bg; cx.beginPath(); cx.roundRect ? cx.roundRect(x + 1, yy, this.axW - 3, h, 2) : cx.rect(x + 1, yy, this.axW - 3, h); cx.fill();
  cx.fillStyle = fg; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.font = this.fontB; cx.fillText(txt, x + 6, yy + (this.fs + 8) / 2);
  if (sub) { cx.font = this.font; cx.fillText(sub, x + 6, yy + (this.fs + 8) / 2 + this.fs + 2); }
};
P._drawPriceAxis = function (v) {
  const cx = this.cx, st = this.style, pw = this.pw, H = this.H;
  cx.fillStyle = st.bg.type === 'gradient' ? st.bg.c1 : st.bg.c1; cx.fillRect(pw, 0, this.axW, H);
  cx.fillStyle = st.scaleLine; cx.fillRect(pw, 0, 1, H - TIME_H);
  cx.font = this.font; cx.fillStyle = st.text.color; cx.textAlign = 'left'; cx.textBaseline = 'middle';
  for (const p of this.panes) { if (p.height <= 0) continue; for (const tk of this._priceTicks(p)) { const y = p.y(tk); if (y < p.top + 6 || y > p.top + p.height - 6) continue; cx.fillText(this.fmtPrice(p, tk), pw + 7, y); } }
  // last price
  const b = this.bars; if (!b.length) return;
  const last = b[b.length - 1], prev = b[b.length - 2], m = this.main, prec = this.prec(), Q = [];
  const lastC = this.cfg.type === 'renko' && last.last != null ? last.last : last.c;
  const up = last.c >= last.o, col = (st.lastLine.color && st.lastLine.color !== 'auto') ? st.lastLine.color : up ? st.candles.upBody : st.candles.downBody;
  const y = m.y(lastC);
  if (st.lastLine.show && y >= m.top && y <= m.top + m.height) { cx.strokeStyle = col; cx.lineWidth = st.lastLine.width || 1; dash(cx, st.lastLine.style || 'dotted'); cx.beginPath(); cx.moveTo(0, Math.round(y) + 0.5); cx.lineTo(pw, Math.round(y) + 0.5); cx.stroke(); dash(cx); }
  if (st.prevCloseLine.show && this.sym && this.sym.meta && this.sym.meta.prev) { const yp = m.y(this.sym.meta.prev); cx.strokeStyle = st.prevCloseLine.color; dash(cx, st.prevCloseLine.style); cx.beginPath(); cx.moveTo(0, yp); cx.lineTo(pw, yp); cx.stroke(); dash(cx); Q.push({ pane: m, y: yp, txt: RC.fmt.price(this.sym.meta.prev, prec), bg: st.prevCloseLine.color, fg: '#fff' }); }
  // indicator last values
  if (st.labels.indLast) for (const ind of this.inds) {
    if (!this._shown(ind) || (ind.ic.st && ind.ic.st.nolab)) continue; const pane = this.pane(ind.ic.pane); if (!pane || pane.height <= 0) continue;
    const own = ind.def.scale === 'own' ? this._ownScale(ind, pane, v) : null;
    for (const pl of ind.def.pl) {
      const s = this.indStyle(ind, pl); if (!s.v || pl.nolegend || (ind.res.$show && ind.res.$show[pl.id] === false)) continue;
      const a = ind.res[pl.id]; if (!a) continue; let k = a.length - 1; while (k >= 0 && !isN(a[k])) k--; if (k < 0 || k < a.length - 3) continue;
      const val = a[k], yy = own ? own.y(val) : pane.y(val); if (yy < pane.top || yy > pane.top + pane.height) continue;
      const c = this._plotColor(ind.res, pl, s, k, val); Q.push({ pane, y: yy, txt: own ? RC.fmt.vol(val) : this.fmtInd(ind, val), bg: c, fg: RC.color.ink(c) });
    }
  }
  if (this.dm) for (const mk of this.dm.axisMarks()) { if (mk.y < mk.pane.top || mk.y > mk.pane.top + mk.pane.height) continue; Q.push({ pane: mk.pane, y: mk.y, txt: this.fmtPrice(mk.pane, mk.p), bg: mk.c, fg: RC.color.ink(mk.c) }); }
  if (st.labels.last && y >= m.top - 4 && y <= m.top + m.height + 4) {
    let sub = null;
    const ivp = IV.parse(this.cfg.iv);
    if (st.countdown && this.sym && !RC.isPriceType(this.cfg.type) && ivp.u !== 'M' && (this.sym.ex !== 'YF' || ivp.intraday)) {
      const end = IV.next(last.t, this.cfg.iv), rem = end - Date.now(); if (rem > 0 && rem < IV.ms(this.cfg.iv) * 1.5) sub = RC.fmt.countdown(rem);
    }
    Q.push({ pane: m, y, txt: m.mode === 'pct' ? RC.fmt.pct(m.tf(lastC)) : RC.fmt.price(lastC, prec), bg: col, fg: RC.color.ink(col), sub, main: true });
  }
  void prev;
  this._flushLabels(Q);
};
/** draw price-axis labels per pane, nudged so they never overlap (like TradingView) */
P._flushLabels = function (Q) {
  const base = this.fs + 8, by = new Map();
  for (const q of Q) { q.h = base + (q.sub ? this.fs + 2 : 0); q.top = q.y - base / 2; const L = by.get(q.pane) || []; L.push(q); by.set(q.pane, L); }
  for (const [pane, L] of by) {
    L.sort((a, b) => a.y - b.y || (a.main ? -1 : 1));
    for (let i = 1; i < L.length; i++) if (L[i].top < L[i - 1].top + L[i - 1].h + 1) L[i].top = L[i - 1].top + L[i - 1].h + 1;
    const maxB = pane.top + pane.height;
    for (let i = L.length - 1; i >= 0; i--) { if (L[i].top + L[i].h > maxB) L[i].top = maxB - L[i].h; if (i > 0 && L[i - 1].top + L[i - 1].h + 1 > L[i].top) L[i - 1].top = L[i].top - L[i - 1].h - 1; }
    for (const q of L) { q.top = Math.max(pane.top, q.top); this._axisLabel(q.top + base / 2, q.txt, q.bg, q.fg, q.sub); }
  }
};
P._drawTimeAxis = function (ticks) {
  const cx = this.cx, st = this.style, y = this.H - TIME_H;
  cx.fillStyle = st.bg.type === 'gradient' ? st.bg.c2 : st.bg.c1; cx.fillRect(0, y, this.W, TIME_H);
  cx.fillStyle = st.scaleLine; cx.fillRect(0, y, this.W, 1);
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const t of ticks) { cx.font = t.bold ? this.fontB : this.font; cx.fillStyle = st.text.color; cx.fillText(t.txt, t.x, y + TIME_H / 2 + 1); }
};

/* ---------------- overlay: crosshair ---------------- */
P.renderOverlay = function () {
  const ox = this.ox, dpr = this.dpr, st = this.style; if (!ox) return;
  ox.setTransform(dpr, 0, 0, dpr, 0, 0); ox.clearRect(0, 0, this.W, this.H);
  if (this.layoutDirty && this.W) this.layout();
  if (!this.bars.length) return;
  const cr = st.crosshair, cur = (RC.S && RC.S.cursor) || 'cross';
  const drawV = (x, col) => { ox.strokeStyle = col; ox.lineWidth = cr.width || 1; dash(ox, cr.style || 'dashed'); ox.beginPath(); ox.moveTo(Math.round(x) + 0.5, 0); ox.lineTo(Math.round(x) + 0.5, this.H - TIME_H); ox.stroke(); dash(ox); };
  const tlabel = (x, t) => {
    const iv = IV.parse(this.cfg.iv), txt = RC.fdate(t, !iv.intraday && this.sym && this.sym.ex !== 'YF' ? 'UTC' : this.tz, iv.intraday ? 'full' : 'fulld');
    ox.font = this.font; const w = ox.measureText(txt).width + 14, y = this.H - TIME_H + 2, bx = RC.clamp(x - w / 2, 0, this.W - w);
    ox.fillStyle = cr.label || '#363a45'; ox.fillRect(bx, y, w, TIME_H - 4);
    ox.fillStyle = '#fff'; ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.fillText(txt, bx + w / 2, y + (TIME_H - 4) / 2);
  };
  if (this.selectingReplay && this.cross) { const x = this.cross.x; ox.strokeStyle = '#2962FF'; ox.lineWidth = 2; ox.beginPath(); ox.moveTo(x, 0); ox.lineTo(x, this.H - TIME_H); ox.stroke(); ox.fillStyle = 'rgba(41,98,255,0.08)'; ox.fillRect(x, 0, this.pw - x, this.H - TIME_H); }
  if (this.ext && !this.cross && this.ext.t != null) { const i = this.t2i(this.ext.t), x = this.xOf(Math.round(i)); if (x >= 0 && x <= this.pw) { drawV(x, cr.color); tlabel(x, this.ext.t); } }
  if (!this.cross) return;
  const c = this.cross, i = Math.round(c.i), x = c.snap ? c.snap.x : this.xOf(i), y = c.snap ? c.snap.y : c.y;
  if (cur !== 'arrow' && cur !== 'none') {
    if (cur !== 'dot') {
      drawV(x, cr.color);
      if (y >= 0 && y < this.H - TIME_H) { ox.strokeStyle = cr.color; ox.lineWidth = cr.width || 1; dash(ox, cr.style || 'dashed'); ox.beginPath(); ox.moveTo(0, Math.round(y) + 0.5); ox.lineTo(this.pw, Math.round(y) + 0.5); ox.stroke(); dash(ox); }
    } else { ox.fillStyle = cr.color; ox.beginPath(); ox.arc(x, y, 3.5, 0, 6.283); ox.fill(); }
  }
  // price label
  const pane = c.pane;
  if (pane && y >= pane.top && y <= pane.top + pane.height) {
    const val = c.snap ? c.snap.price : pane.pOf(y), txt = this.fmtPrice(pane, val), h = this.fs + 8;
    ox.fillStyle = cr.label || '#363a45'; ox.fillRect(this.pw + 1, Math.round(y - h / 2), this.axW - 2, h);
    ox.fillStyle = '#fff'; ox.font = this.fontB; ox.textAlign = 'left'; ox.textBaseline = 'middle'; ox.fillText(txt, this.pw + 6, y);
  }
  tlabel(x, this.i2t(i));
};

/* ---------------- legend ---------------- */
P.updateLegend = function () {
  if (!this.legend) return;
  const sig = this.panes.map(p => p.id + ':' + p.top + ':' + p.height).join('|') + '#' + this.inds.map(x => x.uid + (x.ic.vis ? 1 : 0) + JSON.stringify(x.ic.inp) + JSON.stringify(x.ic.st || {}) + JSON.stringify(x.ic.visIv || 0)).join(',') + '#' + (this.sym && this.sym.key) + this.cfg.iv + (this.legendCollapsed ? 'c' : '') + (this.sym && this.sym.desc);
  if (sig !== this._lsig) { this._lsig = sig; this._buildLegend(); }
  const n = this.bars.length; if (!n) return;
  const i = this.cross ? RC.clamp(Math.round(this.cross.i), 0, n - 1) : n - 1, b = this.bars[i], pb = this.bars[i - 1], prec = this.prec(), st = this.style;
  const L = this._leg; if (!L) return;
  if (L.ohlc && b) {
    const up = b.c >= b.o, col = up ? st.candles.upBody : st.candles.downBody, chg = pb ? b.c - pb.c : b.c - b.o, pct = pb ? (b.c / pb.c - 1) * 100 : (b.c / b.o - 1) * 100;
    const set = (el, v) => { el.textContent = v; el.style.color = col; };
    set(L.o, RC.fmt.price(b.o, prec)); set(L.h, RC.fmt.price(b.h, prec)); set(L.l, RC.fmt.price(b.l, prec)); set(L.c, RC.fmt.price(b.c, prec)); set(L.chg, RC.fmt.signed(chg, prec) + ' (' + RC.fmt.pct(pct) + ')');
    if (L.vol) L.vol.textContent = RC.fmt.vol(b.v);
  }
  for (const it of L.inds) {
    const ind = it.ind, r = ind.res; if (!r) { it.vals.forEach(v => { v.el.textContent = ''; }); continue; }
    for (const v of it.vals) { const a = r[v.pl.id], off = (r.$off && r.$off[v.pl.id]) || 0, val = a ? a[i - off] : NaN; v.el.textContent = isN(val) ? (ind.def.scale === 'own' ? RC.fmt.vol(val) : this.fmtInd(ind, val)) : '∅'; v.el.style.color = isN(val) ? this._plotColor(r, v.pl, this.indStyle(ind, v.pl), i - off, val) : ''; }
  }
};
P._buildLegend = function () {
  const h = RC.h, lg = this.legend; lg.innerHTML = ''; const st = this.style.status || {};
  const L = this._leg = { inds: [] };
  for (const pane of this.panes) {
    if (pane.height <= 0) continue;
    const box = h('div', { class: 'lg', style: { top: (pane.top + 4) + 'px' } }); lg.append(box); if (pane.id === 'main') this._legMain = box;
    if (pane.id === 'main' && this.sym) {
      const s = this.sym, live = s.ex !== 'YF';
      const title = h('div', { class: 'lgt' },
        h('button', { class: 'lgs', title: 'Change symbol', onclick: e => { e.stopPropagation(); this.emit('pick-symbol'); } }, st.title === 'description' ? s.desc : s.s),
        h('span', { class: 'lgx' }, '· ' + IV.label(this.cfg.iv) + ' · ' + (s.ex === 'YF' ? (s.exch || 'Yahoo') : RC.EX[s.ex] ? RC.EX[s.ex].name : s.ex)),
        h('i', { class: 'dot ' + (live ? 'live' : 'delay'), title: live ? 'Live data (streaming)' : 'Delayed data (refreshes every few seconds)' }));
      const vals = h('div', { class: 'lgv' });
      if (st.ohlc !== false) { L.o = h('b'); L.h = h('b'); L.l = h('b'); L.c = h('b'); vals.append(h('span', null, 'O', L.o), h('span', null, 'H', L.h), h('span', null, 'L', L.l), h('span', null, 'C', L.c)); L.ohlc = true; }
      if (st.change !== false) { L.chg = h('b', { class: 'chg' }); vals.append(L.chg); if (!L.ohlc) { L.o = L.h = L.l = L.c = h('b'); L.ohlc = true; } }
      if (st.volume !== false && !this.inds.some(x => x.def.id === 'vol' && x.ic.pane === 'main')) { L.vol = h('b'); vals.append(h('span', null, 'Vol', L.vol)); }
      box.append(h('div', { class: 'lgr' }, title, vals));
      if (this.replay) box.append(h('div', { class: 'lgrp' }, 'Bar Replay'));
    }
    const inds = this.inds.filter(x => x.ic.pane === pane.id);
    if (pane.id === 'main' && inds.length > 1) box.append(h('button', { class: 'lgcol', title: this.legendCollapsed ? 'Show indicator legend' : 'Hide indicator legend', onclick: e => { e.stopPropagation(); this.legendCollapsed = !this.legendCollapsed; this._lsig = null; this.updateLegend(); } }, this.legendCollapsed ? '▸ ' + inds.length + ' indicators' : '▾'));
    if (pane.id === 'main' && this.legendCollapsed) continue;
    for (const ind of inds) {
      const p = this.inputs(ind), def = ind.def, inpTxt = st.indInputs === false ? '' : def.inp.filter(x => ['i', 'f', 's', 'sel', 'sym'].includes(x.type) && String(p[x.id]) !== 'None' && !(/^(off|offset|disp|shift)/i.test(x.id) && +p[x.id] === 0)).slice(0, 4).map(x => String(p[x.id]).replace(/^ind:.*$/, 'ind')).join(' ');
      const vals = []; const row = h('div', { class: 'lgi' + (ind.ic.vis ? '' : ' off') + (ind.err ? ' err' : '') + (this.selInd === ind.uid ? ' sel' : '') });
      const name = h('span', { class: 'lgn', title: def.name + (ind.err ? ' — ' + ind.err : ''), onclick: e => { e.stopPropagation(); this.selInd = this.selInd === ind.uid ? null : ind.uid; this._lsig = null; this.render(); } }, (ind.res && ind.res.$title) || def.short, inpTxt ? h('span', { class: 'lgp' }, ' ' + inpTxt) : null);
      row.append(name);
      if (st.indValues !== false) for (const pl of def.pl) { const s = this.indStyle(ind, pl); if (!s.v || pl.nolegend) continue; const el = h('b'); vals.push({ pl, el }); row.append(el); }
      const btn = (t, tip, f) => h('button', { title: tip, onclick: e => { e.stopPropagation(); f(e); } }, t);
      row.append(h('span', { class: 'lgb' },
        btn(ind.ic.vis ? '👁' : '◌', ind.ic.vis ? 'Hide' : 'Show', () => this.updateIndicator(ind.uid, { vis: !ind.ic.vis })),
        btn('⚙', 'Settings', () => this.emit('indsettings', ind)),
        btn('✕', 'Remove', () => this.removeIndicator(ind.uid)),
        btn('⋯', 'More', e => this.emit('indmenu', { ind, x: e.clientX, y: e.clientY }))));
      box.append(row); L.inds.push({ ind, vals });
    }
    if (pane.id !== 'main') {
      const pb = h('div', { class: 'pb', style: { top: (pane.top + 4) + 'px', right: (this.axW + 6) + 'px' } },
        h('button', { title: 'Move pane up', onclick: () => { const ind = inds[0]; if (ind) this.moveIndicator(ind.uid, 'up'); } }, '↑'),
        h('button', { title: 'Move pane down', onclick: () => { const ind = inds[0]; if (ind) this.moveIndicator(ind.uid, 'down'); } }, '↓'),
        h('button', { title: pane.max ? 'Restore pane' : 'Maximize pane', onclick: () => { const m = !pane.max; this.panes.forEach(q => { q.max = false; }); pane.max = m; this.layoutDirty = true; this._lsig = null; this.render(true); } }, pane.max ? '⤡' : '⤢'),
        h('button', { title: 'Remove pane', onclick: () => { for (const ind of inds.slice()) this.removeIndicator(ind.uid); } }, '✕'));
      lg.append(pb);
    }
  }
  this.legend.style.setProperty('--axw', this.axW + 'px');
};
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
