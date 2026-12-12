/* RACHEL CHART — chart engine: panes, scales, data binding, indicators, interaction (rendering lives in render.js) */
(function (RC) {
'use strict';
const IV = RC.IV, ta = RC.ta, isN = v => typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity;
const TIME_H = 26, SEP = 6;
let CID = 0;

class Pane {
  constructor(id, h) { this.id = id; this.h = h || 1; this.top = 0; this.height = 100; this.mode = 'normal'; this.inv = false; this.auto = true; this.lo = 0; this.hi = 1; this.base = 1; this.max = false; this.collapsed = false; }
  tf(p) { switch (this.mode) { case 'log': return p > 0 ? Math.log10(p) : NaN; case 'pct': return (p / this.base - 1) * 100; case 'idx': return p / this.base * 100; default: return p; } }
  itf(v) { switch (this.mode) { case 'log': return Math.pow(10, v); case 'pct': return (v / 100 + 1) * this.base; case 'idx': return v / 100 * this.base; default: return v; } }
  yv(v) { const r = (v - this.lo) / (this.hi - this.lo || 1); return this.inv ? this.top + r * this.height : this.top + (1 - r) * this.height; }
  y(p) { return this.yv(this.tf(p)); }
  vOf(y) { let r = (y - this.top) / this.height; if (!this.inv) r = 1 - r; return this.lo + r * (this.hi - this.lo); }
  pOf(y) { return this.itf(this.vOf(y)); }
}
RC.Pane = Pane;

class Chart extends RC.Emitter {
  constructor(host, cfg, app) {
    super();
    this.id = ++CID; this.app = app; this.host = host; this.cfg = cfg;
    cfg.inds = cfg.inds || []; cfg.panes = cfg.panes || [{ id: 'main', h: 3 }]; cfg.type = cfg.type || 'candles'; cfg.typeOpts = cfg.typeOpts || {};
    this.sp = cfg.sp || 7; this.ri = 0; this.follow = true; this.bars = []; this.base = []; this.inds = []; this.panes = []; this.cross = null; this.ext = null;
    this.replay = null; this.selInd = null; this.dirty = true;
    this._buildDom();
    this._initPanes();
    this.dm = RC.DrawingManager ? new RC.DrawingManager(this) : null;
    for (const ic of cfg.inds) this._mkInd(ic, true);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this._onFont = () => { this.layoutDirty = true; this.render(); }; RC.bus.on('fonts', this._onFont);
    this._onStyle = () => { this.render(true); }; RC.bus.on('style', this._onStyle);
    this.resize();
    if (cfg.symbol) this.setSymbol(cfg.symbol, true);
  }
  get style() { return this.app ? this.app.style() : RC.chartStyle(RC.S || RC.settingsDefaults()); }
  get tz() { return RC.tz.resolve((RC.S && RC.S.tz) || 'local', this.sym); }
  get ivMs() { return IV.ms(this.cfg.iv || '60'); }

  /* ---------------- DOM ---------------- */
  _buildDom() {
    const h = RC.h, host = this.host;
    host.classList.add('chart'); host.innerHTML = '';
    this.cv = h('canvas', { class: 'cv' }); this.ov = h('canvas', { class: 'ov', tabindex: 0 });
    this.legend = h('div', { class: 'legend' });
    this.msgEl = h('div', { class: 'cmsg' });
    this.nav = h('div', { class: 'navbtns' },
      h('button', { title: 'Zoom out', onclick: () => this.zoom(0.8) }, '−'), h('button', { title: 'Zoom in', onclick: () => this.zoom(1.25) }, '+'),
      h('button', { title: 'Scroll left', onclick: () => this.scrollBars(-Math.round(this.vis().n / 4)) }, '‹'), h('button', { title: 'Scroll right', onclick: () => this.scrollBars(Math.round(this.vis().n / 4)) }, '›'),
      h('button', { title: 'Reset chart', onclick: () => this.resetView() }, '⟲'));
    this.rtBtn = h('button', { class: 'rtbtn', title: 'Scroll to the most recent bar', onclick: () => this.scrollToRealtime() }, '»');
    this.autoBtn = h('button', { class: 'autobtn', title: 'Auto-fit the price scale', onclick: e => { e.stopPropagation(); this._autoScaleAll(); this.render(true); this.emit('change'); } }, 'A');
    this.paneBtns = h('div', { class: 'panebtns' });
    host.append(this.cv, this.ov, this.legend, this.paneBtns, this.nav, this.rtBtn, this.autoBtn, this.msgEl);
    this.cx = this.cv.getContext('2d'); this.ox = this.ov.getContext('2d');
    this._bindInput();
  }
  _initPanes() {
    this.panes = this.cfg.panes.map(p => { const P = new Pane(p.id, p.h); if (p.mode) P.mode = p.mode; if (p.inv) P.inv = true; if (p.auto === false) { P.auto = false; P.lo = p.lo; P.hi = p.hi; } return P; });
    if (!this.panes.length || this.panes[0].id !== 'main') this.panes.unshift(new Pane('main', 3));
  }
  _savePanes() { this.cfg.panes = this.panes.map(p => { const o = { id: p.id, h: +p.h.toFixed(3) }; if (p.mode !== 'normal') o.mode = p.mode; if (p.inv) o.inv = true; if (!p.auto) { o.auto = false; o.lo = p.lo; o.hi = p.hi; } return o; }); }
  pane(id) { return this.panes.find(p => p.id === id); }
  get main() { return this.panes[0]; }
  resize() {
    const r = this.host.getBoundingClientRect(), dpr = RC.dpr();
    this.W = Math.max(50, Math.floor(r.width)); this.H = Math.max(50, Math.floor(r.height)); this.dpr = dpr;
    for (const c of [this.cv, this.ov]) { c.width = Math.round(this.W * dpr); c.height = Math.round(this.H * dpr); c.style.width = this.W + 'px'; c.style.height = this.H + 'px'; }
    this.layoutDirty = true; this.render(true);
  }
  destroy() {
    this._dead = true; this.ro.disconnect(); RC.bus.off('fonts', this._onFont); RC.bus.off('style', this._onStyle);
    this._unbindFeed(); for (const ind of this.inds) this._unExt(ind);
    if (this.dm) this.dm.destroy(); clearInterval(this._cdT); if (this.replay) this.stopReplay(true);
    this.host.innerHTML = '';
  }

  /* ---------------- symbol / interval / type ---------------- */
  async setSymbol(key, initial) {
    key = RC.symbols.alias(key) || key;
    const my = this._symReq = (this._symReq || 0) + 1;
    this.msg('Loading ' + key.replace(/^YF:/, '') + '…', 'load');
    let sym;
    try { sym = await RC.symbols.resolve(key); } catch (e) { this.msg('Unknown symbol ' + key, 'err'); return; }
    if (my !== this._symReq || this._dead) return;
    if (this.replay) this.stopReplay(true);
    const changed = !this.sym || this.sym.key !== sym.key;
    this.sym = sym; this.cfg.symbol = sym.key;
    if (changed && !initial) this._autoScaleAll();
    this._bindFeed(initial);
    if (this.dm) this.dm.setSymbol(sym.key);
    this.emit('symbol', sym); this.emit('change');
  }
  /** like TradingView: a new symbol or interval returns every price scale to auto */
  _autoScaleAll() { let any = false; for (const p of this.panes) if (!p.auto) { p.auto = true; any = true; } if (any) { this._savePanes(); this.layoutDirty = true; } }
  setInterval(iv) { iv = IV.norm(iv); if (iv === this.cfg.iv && this.feed) return; this.cfg.iv = iv; if (this.replay) this.stopReplay(true); this._autoScaleAll(); if (this.sym) this._bindFeed(); for (const ind of this.inds) this._bindExt(ind); this.emit('interval', iv); this.emit('change'); }
  setType(t) {
    if (t === this.cfg.type) return; const was = RC.isPriceType(this.cfg.type), now = RC.isPriceType(t);
    this.cfg.type = t; this._rebuild(); if (was || now) this.fitView(); this.recalc(true); this.render(true); this.emit('type', t); this.emit('change');
  }
  setTypeOpts(t, o) { this.cfg.typeOpts[t] = Object.assign({}, this.cfg.typeOpts[t] || {}, o); if (this.cfg.type === t) { this._rebuild(); this.fitView(); this.recalc(true); this.render(true); } this.emit('change'); }
  _unbindFeed() { if (this.feed) { this.feed.off('data', this._fd); this.feed.off('state', this._fs); this.feed.release(); this.feed = null; } }
  _bindFeed(initial) {
    this._unbindFeed();
    const f = this.feed = RC.feed(this.sym, this.cfg.iv || '60');
    this._fd = ev => this._onData(ev); this._fs = () => this._onState(); f.on('data', this._fd); f.on('state', this._fs); f.retain();
    this.base = []; this.bars = []; this._fitPending = !initial || !this.cfg.view;
    if (f.bars.length) this._onData({ kind: 'reset' }); else if (!f.loading) f.load(); else this.msg('Loading…', 'load');
    this._startCountdown();
  }
  _onState() { if (this.feed && this.feed.loading && !this.bars.length) this.msg('Loading ' + this.sym.s + '…', 'load'); }
  _onData(ev) {
    if (this._dead || !this.feed) return;
    if (ev.kind === 'error') { this.msg(this._errText(ev.err), 'err'); this.emit('status', 'error'); return; }
    if (ev.kind === 'moreerr') return;
    const prevN = this.bars.length, atEdge = this.ri >= prevN - 1 - 0.5;
    this._rebuild();
    const n = this.bars.length;
    if (ev.kind === 'reset') {
      this.msg('');
      if (this._fitPending || !prevN) { this._fitPending = false; this._applySavedView() || this.fitView(); }
      this.recalc(true);
    } else if (ev.kind === 'prepend') { this.ri += n - prevN; this.recalc(true); }
    else if (ev.kind === 'append' || ev.kind === 'update') { if (this.follow && atEdge) this.ri += n - prevN; this.recalc(ev.kind === 'update'); if (ev.kind === 'append') this.emit('bar'); }
    else this.recalc(false);
    this.emit('data', ev.kind);
    this.render();
  }
  _errText(e) {
    const m = (e && e.message) || String(e), ex = this.sym && this.sym.ex;
    if (ex === 'YF' && /proxy|reach|Network|Failed/i.test(m)) return 'Stocks, forex and indices need the RACHEL data proxy. Deploy the app to Cloudflare (see README) or add a proxy in Settings → Data.';
    if (ex === 'BINANCE' && /proxy|Network|Failed|fetch/i.test(m)) return 'Binance didn’t answer on this connection (some networks block it). Open the same pair on Bybit, OKX or Bitget instead.';
    return 'Couldn’t load ' + (this.sym ? this.sym.s : 'symbol') + ': ' + m;
  }
  msg(t, kind) {
    this.msgEl.textContent = ''; this.msgEl.className = 'cmsg' + (t ? ' on ' + (kind || '') : '');
    if (!t) return;
    this.msgEl.append(RC.h('span', null, t));
    if (kind === 'err') this.msgEl.append(RC.h('button', { onclick: () => { if (this.feed) { this.feed.err = null; this.feed.load(); } } }, 'Retry'));
  }
  /** rebuild display bars from the feed (chart type, replay) */
  _rebuild() {
    let base = this.feed ? this.feed.bars : [];
    if (this.replay && this.replay.idx != null) base = base.slice(0, this.replay.idx + 1);
    this.base = base;
    const t = this.cfg.type, tick = this.sym ? this.sym.tick : 0;
    this.bars = t === 'heikin' || RC.isPriceType(t) ? RC.applyType(base, t, this.cfg.typeOpts[t], tick) : base;
    const n = this.bars.length, b = this.bars;
    const D = this.d = { n, o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), v: new Float64Array(n), t: new Float64Array(n), sym: this.sym, iv: this.cfg.iv, tz: this.tz, prec: this.prec(), x: {} };
    let hasTb = false;
    for (let i = 0; i < n; i++) { const q = b[i]; D.o[i] = q.o; D.h[i] = q.h; D.l[i] = q.l; D.c[i] = q.c; D.v[i] = q.v || 0; D.t[i] = q.t; if (q.tb != null) hasTb = true; }
    if (hasTb) { D.tb = new Float64Array(n); for (let i = 0; i < n; i++) D.tb[i] = b[i].tb != null ? b[i].tb : NaN; }
    const cache = {}; D.srcOf = name => {
      if (cache[name]) return cache[name];
      if (typeof name === 'string' && name.startsWith('ind:')) { const [, uid, pid] = name.split(':'); const ind = this.inds.find(x => x.uid === uid); const r = ind && ind.res && ind.res[pid]; return (cache[name] = r && r.length === n ? r : ta.out(n)); }
      return (cache[name] = ta.src(D, name));
    };
    this.layoutDirty = true;
  }
  prec() {
    const st = this.style;
    if (st.precision !== 'auto' && st.precision != null) return +st.precision;
    if (this.sym && this.sym.prec != null) return this.sym.prec;
    const b = this.feed && this.feed.bars; return b && b.length ? RC.autoPrec(b[b.length - 1].c) : 2;
  }

  /* ---------------- view ---------------- */
  get pw() { return this.W - this.axW; }
  xOf(i) { return this.pw - (this.ri - i) * this.sp; }
  iOf(x) { return this.ri - (this.pw - x) / this.sp; }
  vis() { const i0 = Math.max(0, Math.floor(this.iOf(0))), i1 = Math.min(this.bars.length - 1, Math.ceil(this.iOf(this.pw))); return { i0, i1, n: Math.max(0, i1 - i0 + 1), f0: this.iOf(0), f1: this.iOf(this.pw) }; }
  fitView() { const n = this.bars.length; this.sp = RC.clamp(this.sp || 7, 2, 30); const m = (this.style.margins && this.style.margins.right) || 8; this.ri = n - 1 + m; this.follow = true; for (const p of this.panes) p.auto = true; this._savePanes(); this.layoutDirty = true; }
  _applySavedView() { const v = this.cfg.view; if (!v || !this.bars.length) return false; this.sp = RC.clamp(v.sp || 7, 0.4, 120); const m = (this.style.margins && this.style.margins.right) || 8; this.ri = this.bars.length - 1 + (v.off != null ? v.off : m); this.follow = v.off == null || v.off >= 0; return true; }
  saveView() { if (!this.bars.length) return; this.cfg.view = { sp: +this.sp.toFixed(2), off: +(this.ri - (this.bars.length - 1)).toFixed(2) }; }
  resetView() { this.fitView(); this.render(true); this.saveView(); this.emit('change'); }
  zoom(k, ax) {
    const x = ax == null ? this.pw : ax, i = this.iOf(x), ns = RC.clamp(this.sp * k, 0.4, 120);
    this.sp = ns; this.ri = i + (this.pw - x) / ns; this._clampView(); this.layoutDirty = true; this.render(); this._viewChanged();
  }
  scrollBars(n) { this.ri += n; this._clampView(); this.layoutDirty = true; this.render(); this._viewChanged(); }
  scrollToRealtime() { const m = (this.style.margins && this.style.margins.right) || 8; this._animTo(this.bars.length - 1 + m); this.follow = true; }
  _animTo(target) {
    cancelAnimationFrame(this._anim); const s = this.ri, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 260), e = 1 - Math.pow(1 - k, 3); this.ri = s + (target - s) * e; this.layoutDirty = true; this.render(); if (k < 1) this._anim = requestAnimationFrame(step); else this._viewChanged(); };
    this._anim = requestAnimationFrame(step);
  }
  _clampView() {
    const n = this.bars.length, vb = this.pw / this.sp;
    this.ri = RC.clamp(this.ri, Math.min(2, n - 1), n - 1 + Math.max(5, vb * 0.85));
    this.follow = this.ri >= n - 1;
  }
  _viewChanged() {
    this.saveView();
    const v = this.vis();
    if (v.f0 < 40 && this.feed && !this.feed.done && !this.feed.loading && !this.replay) this.feed.more();
    if (this.inds.some(x => x.def.dyn)) { clearTimeout(this._dynT); this._dynT = setTimeout(() => { this.recalcDyn(); this.render(); }, 120); }
    clearTimeout(this._vcT); this._vcT = setTimeout(() => this.emit('change'), 400);
    if (!this._syncing) this.emit('view', { t: this.i2t(this.ri), sp: this.sp });
  }
  /** time ↔ fractional bar index (extrapolates outside data) */
  t2i(t) {
    const b = this.bars, n = b.length, ms = this.ivMs; if (!n) return 0;
    if (t <= b[0].t) return (t - b[0].t) / ms;
    if (t >= b[n - 1].t) return n - 1 + (t - b[n - 1].t) / ms;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m].t <= t) lo = m; else hi = m; }
    const dt = b[hi].t - b[lo].t; return lo + (dt > 0 ? (t - b[lo].t) / dt : 0);
  }
  i2t(i) {
    const b = this.bars, n = b.length, ms = this.ivMs; if (!n) return Date.now();
    if (i <= 0) return b[0].t + i * ms;
    if (i >= n - 1) return b[n - 1].t + (i - (n - 1)) * ms;
    const k = Math.floor(i), f = i - k; return b[k].t + (b[k + 1].t - b[k].t) * f;
  }
  syncView(t, sp) { if (!this.bars.length) return; this._syncing = true; this.sp = sp; this.ri = this.t2i(t); this._clampView(); this.layoutDirty = true; this.render(); this._syncing = false; }

  /* ---------------- indicators ---------------- */
  addIndicator(id, opts) {
    const def = RC.IND[id]; if (!def) return null;
    const dflt = (RC.S && RC.S.indDefaults && RC.S.indDefaults[id]) || null;
    const ic = Object.assign({ uid: RC.uid(), id, inp: dflt ? RC.clone(dflt.inp || {}) : {}, st: dflt ? RC.clone(dflt.st || {}) : {}, vis: true }, opts || {});
    if (!ic.pane) {
      if (def.ov) ic.pane = 'main';
      else { const pid = 'p' + RC.uid(); this.panes.push(new Pane(pid, 1)); ic.pane = pid; }
    } else if (!this.pane(ic.pane)) this.panes.push(new Pane(ic.pane, 1));
    if (def.compare && this.main.mode === 'normal' && !this.inds.some(x => x.def.compare)) this.main.mode = 'pct';
    this.cfg.inds.push(ic); const ind = this._mkInd(ic); this._savePanes();
    this.recalc(true); this.render(true); this.emit('inds'); this.emit('change');
    return ind;
  }
  _mkInd(ic, restoring) {
    const def = RC.IND[ic.id]; if (!def) return null;
    if (restoring && !this.pane(ic.pane)) this.panes.push(new Pane(ic.pane || 'p' + RC.uid(), 1));
    const ind = { uid: ic.uid, ic, def, res: null, err: null };
    this.inds.push(ind); this._bindExt(ind); return ind;
  }
  inputs(ind) { const p = {}; for (const i of ind.def.inp) p[i.id] = ind.ic.inp[i.id] !== undefined ? ind.ic.inp[i.id] : i.def; return p; }
  removeIndicator(uid) {
    const k = this.inds.findIndex(x => x.uid === uid); if (k < 0) return;
    const ind = this.inds[k]; this._unExt(ind); this.inds.splice(k, 1);
    const ci = this.cfg.inds.findIndex(x => x.uid === uid); if (ci >= 0) this.cfg.inds.splice(ci, 1);
    this._prunePanes(); if (ind.def.compare && !this.inds.some(x => x.def.compare) && this.main.mode === 'pct') this.main.mode = 'normal';
    if (this.selInd === uid) this.selInd = null;
    this.recalc(true); this.render(true); this.emit('inds'); this.emit('change');
  }
  _prunePanes() {
    const used = new Set(this.inds.map(x => x.ic.pane)); used.add('main');
    const gone = this.panes.filter(p => !used.has(p.id)).map(p => p.id);
    this.panes = this.panes.filter(p => used.has(p.id));
    if (this.dm && gone.length) this.dm.dropPanes(gone);
    this._savePanes(); this.layoutDirty = true;
  }
  updateIndicator(uid, patch) {
    const ind = this.inds.find(x => x.uid === uid); if (!ind) return;
    if (patch.inp) Object.assign(ind.ic.inp, patch.inp);
    if (patch.st) ind.ic.st = patch.st;
    if (patch.vis != null) ind.ic.vis = patch.vis;
    if (patch.inp && ind.def.inp.some(i => i.type === 'sym')) this._bindExt(ind);
    this.recalc(true); this.render(true); this.emit('inds'); this.emit('change');
  }
  moveIndicator(uid, where) {
    const ind = this.inds.find(x => x.uid === uid); if (!ind) return;
    const cur = ind.ic.pane, idx = this.panes.findIndex(p => p.id === cur);
    if (where === 'main') ind.ic.pane = 'main';
    else if (where === 'new') { const pid = 'p' + RC.uid(); this.panes.splice(idx + 1, 0, new Pane(pid, 1)); ind.ic.pane = pid; }
    else if (where === 'up' || where === 'down') {
      if (cur === 'main') return; const j = idx + (where === 'up' ? -1 : 1);
      if (j < 1 || j >= this.panes.length) return; [this.panes[idx], this.panes[j]] = [this.panes[j], this.panes[idx]];
    } else if (this.pane(where)) ind.ic.pane = where;
    this._prunePanes(); this.recalc(true); this.render(true); this.emit('inds'); this.emit('change');
  }
  _unExt(ind) { if (ind.ext) for (const k in ind.ext) { const e = ind.ext[k]; e.feed.off('data', e.fn); e.feed.release(); } ind.ext = null; }
  _bindExt(ind) {
    this._unExt(ind);
    const symInps = ind.def.inp.filter(i => i.type === 'sym'); if (!symInps.length) return;
    ind.ext = {};
    const p = this.inputs(ind);
    for (const si of symInps) {
      const key = RC.symbols.alias(p[si.id]) || p[si.id]; if (!key) continue;
      RC.symbols.resolve(key).then(sym => {
        if (this._dead || !ind.ext) return;
        const feed = RC.feed(sym, this.cfg.iv || '60'), fn = RC.throttle(() => { this.recalc(true); this.render(); }, 500);
        feed.on('data', fn); feed.retain(); ind.ext[si.id] = { feed, fn, sym };
        if (!feed.bars.length && !feed.loading) feed.load(); else fn();
      }).catch(() => { });
    }
  }
  _alignExt(ind) {
    const out = {}; if (!ind.ext) return out;
    for (const k in ind.ext) {
      const fb = ind.ext[k].feed.bars, n = this.d.n, c = new Float64Array(n).fill(NaN);
      if (fb.length) { let j = 0; for (let i = 0; i < n; i++) { const t = this.d.t[i]; while (j + 1 < fb.length && fb[j + 1].t <= t) j++; if (fb[j].t <= t) c[i] = fb[j].c; } }
      out[k] = { c, sym: ind.ext[k].sym };
    }
    return out;
  }
  _order() { // dependency order for indicator-on-indicator sources
    const byId = new Map(this.inds.map(x => [x.uid, x])), seen = new Set(), res = [];
    const visit = ind => { if (seen.has(ind.uid)) return; seen.add(ind.uid); const p = this.inputs(ind); for (const k in p) { const v = p[k]; if (typeof v === 'string' && v.startsWith('ind:')) { const dep = byId.get(v.split(':')[1]); if (dep && dep !== ind) visit(dep); } } res.push(ind); };
    for (const x of this.inds) visit(x); return res;
  }
  _calcOne(ind) {
    if (!this.d || !this.d.n) { ind.res = null; return; }
    const p = this.inputs(ind), d = this.d; d.x = this._alignExt(ind);
    try { const t0 = performance.now(); ind.res = ind.def.calc.call(ind.def, d, p, { vis: this.vis(), chart: this }) || {}; ind.err = null; ind.ms = performance.now() - t0; }
    catch (e) { ind.res = {}; ind.err = e.message || String(e); console.warn('[RC] indicator', ind.def.id, e); }
  }
  recalc(now) {
    if (!now) { if (this._rcT) return; this._rcT = setTimeout(() => { this._rcT = null; this.recalc(true); this.render(); }, 280); return; }
    clearTimeout(this._rcT); this._rcT = null;
    if (!this.d) return;
    for (const ind of this._order()) this._calcOne(ind);
    this.layoutDirty = true; this.emit('calc');
  }
  recalcDyn() { for (const ind of this.inds) if (ind.def.dyn) this._calcOne(ind); this.layoutDirty = true; }
  indStyle(ind, pl) { const o = (ind.ic.st && ind.ic.st.pl && ind.ic.st.pl[pl.id]) || {}; return { c: o.c || pl.c, c2: o.c2 || pl.c2, w: o.w || pl.w, t: o.t || pl.t, s: o.s || pl.style || 'solid', v: o.v != null ? o.v : !pl.hide }; }

  /* ---------------- replay ---------------- */
  startReplay(idx) {
    if (!this.feed || !this.feed.bars.length) return;
    const fb = this.feed.bars; idx = RC.clamp(idx == null ? Math.max(0, fb.length - 200) : idx, 1, fb.length - 1);
    this.replay = { idx, playing: false, speed: (this.replay && this.replay.speed) || 1000 };
    this._rebuild(); this.recalc(true); const m = 10; this.ri = this.bars.length - 1 + m; this.render(true); this.emit('replay', this.replay);
  }
  replayStep(n) {
    if (!this.replay || !this.feed) return; const fb = this.feed.bars;
    this.replay.idx = Math.min(fb.length - 1, this.replay.idx + (n || 1));
    const prevN = this.bars.length; this._rebuild(); this.ri += this.bars.length - prevN; this.recalc(true); this.render(); this.emit('replay', this.replay);
    if (this.replay.idx >= fb.length - 1) this.replayPause();
  }
  replayPlay() { if (!this.replay) return; this.replay.playing = true; clearInterval(this._rpT); this._rpT = setInterval(() => this.replayStep(1), this.replay.speed); this.emit('replay', this.replay); }
  replayPause() { if (!this.replay) return; this.replay.playing = false; clearInterval(this._rpT); this.emit('replay', this.replay); }
  replaySpeed(ms) { if (!this.replay) return; this.replay.speed = ms; if (this.replay.playing) this.replayPlay(); else this.emit('replay', this.replay); }
  stopReplay(silent) { clearInterval(this._rpT); this.replay = null; this.selectingReplay = false; if (!silent) { this._rebuild(); this.recalc(true); this.fitView(); this.render(true); } this.emit('replay', null); }

  /* ---------------- countdown ---------------- */
  _startCountdown() { clearInterval(this._cdT); this._cdT = setInterval(() => { if (!document.hidden && this.style.countdown) this.render(); }, 1000); }

  /* ---------------- input ---------------- */
  region(x, y) {
    if (y >= this.H - TIME_H) return { r: 'time' };
    for (let k = 1; k < this.panes.length; k++) { const p = this.panes[k]; if (Math.abs(y - (p.top - 1)) <= 3) return { r: 'sep', k }; }
    const pane = this.panes.find(p => y >= p.top && y < p.top + p.height) || this.panes[this.panes.length - 1];
    if (x >= this.pw) return { r: 'price', pane };
    return { r: 'plot', pane };
  }
  _pos(e) { const r = this.ov.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  info(x, y) {
    const rg = this.region(x, y), pane = rg.pane || this.main, i = this.iOf(x), ri = Math.round(i);
    return { x, y, i, ri, t: this.i2t(i), price: pane.pOf(y), pane, rg };
  }
  snap(info, force) {
    const st = RC.S || {}; const mode = force ? 'strong' : st.magnet;
    if (!mode || mode === 'off' || info.pane.id !== 'main') return null;
    const i = RC.clamp(Math.round(info.i), 0, this.bars.length - 1), b = this.bars[i]; if (!b) return null;
    let best = null, bd = Infinity;
    for (const p of [b.o, b.h, b.l, b.c]) { const dy = Math.abs(this.main.y(p) - info.y); if (dy < bd) { bd = dy; best = p; } }
    if (mode === 'weak' && bd > 30) return null;
    return { i, t: b.t, price: best, x: this.xOf(i), y: this.main.y(best) };
  }
  _bindInput() {
    const ov = this.ov; let drag = null, pinch = null, lp = null, lastTap = 0;
    const pts = new Map();
    ov.addEventListener('contextmenu', e => { e.preventDefault(); const p = this._pos(e); this.emit('context', Object.assign(this.info(p.x, p.y), { cx: e.clientX, cy: e.clientY, drawing: this.dm ? this.dm.hitTest(p.x, p.y) : null })); });
    ov.addEventListener('pointerdown', e => {
      ov.focus({ preventScroll: true }); this.emit('active', this);
      ov.setPointerCapture(e.pointerId); pts.set(e.pointerId, this._pos(e));
      const p = this._pos(e), inf = this.info(p.x, p.y), touch = e.pointerType !== 'mouse';
      this._touch = touch; cancelAnimationFrame(this._kin); cancelAnimationFrame(this._anim);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.abs(a.x - b.x) || 1, sp: this.sp, cx: (a.x + b.x) / 2, i: this.iOf((a.x + b.x) / 2) }; drag = null; clearTimeout(lp); if (this.dm) this.dm.cancelPress(); return; }
      if (e.button === 2) return;
      if (this.selectingReplay && inf.rg.r === 'plot') { this.selectingReplay = false; const fbI = this.feed ? Math.min(this.feed.bars.length - 1, Math.max(1, Math.round(this._baseIndex(inf.i)))) : 0; this.startReplay(fbI); return; }
      if (inf.rg.r === 'plot' && this.dm && this.dm.down(e, inf, touch)) { drag = { kind: 'dm' }; return; }
      if (inf.rg.r === 'price') { drag = { kind: 'price', pane: inf.pane, y: p.y, lo: inf.pane.lo, hi: inf.pane.hi }; return; }
      if (inf.rg.r === 'time') { drag = { kind: 'time', x: p.x, sp: this.sp, anchor: this.ri }; return; }
      if (inf.rg.r === 'sep') { const k = inf.rg.k; drag = { kind: 'sep', k, y: p.y, a: this.panes[k - 1].height, b: this.panes[k].height, ha: this.panes[k - 1].h, hb: this.panes[k].h }; return; }
      drag = { kind: 'pan', x: p.x, y: p.y, ri: this.ri, pane: inf.pane, lo: inf.pane.lo, hi: inf.pane.hi, hist: [[performance.now(), this.ri]], moved: false };
      if (touch) lp = setTimeout(() => { if (drag && !drag.moved) { drag = { kind: 'xhair' }; this.setCross(p.x, p.y, true); } }, 420);
    });
    ov.addEventListener('pointermove', e => {
      const p = this._pos(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, p);
      if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()], dd = Math.abs(a.x - b.x) || 1, cx = (a.x + b.x) / 2; this.sp = RC.clamp(pinch.sp * dd / pinch.d, 0.4, 120); this.ri = pinch.i + (this.pw - cx) / this.sp; this._clampView(); this.layoutDirty = true; this.render(); return; }
      if (!drag) { if (e.pointerType === 'mouse') this.setCross(p.x, p.y); this._hoverCursor(p); return; }
      switch (drag.kind) {
        case 'dm': this.dm.move(e, this.info(p.x, p.y)); this.setCross(p.x, p.y, this._touch); break;
        case 'xhair': this.setCross(p.x, p.y, true); break;
        case 'price': {
          const P = drag.pane, k = Math.exp((p.y - drag.y) * 0.006), c = (drag.lo + drag.hi) / 2, half = (drag.hi - drag.lo) / 2 * k;
          P.auto = false; P.lo = c - half; P.hi = c + half; this._savePanes(); this.render(); break;
        }
        case 'time': { const dx = p.x - drag.x; this.sp = RC.clamp(drag.sp * Math.exp(dx * 0.008), 0.4, 120); this._clampView(); this.layoutDirty = true; this.render(); break; }
        case 'sep': {
          const dy = p.y - drag.y, a = Math.max(30, drag.a + dy), b = Math.max(30, drag.b - dy), tot = drag.ha + drag.hb;
          this.panes[drag.k - 1].h = tot * a / (a + b); this.panes[drag.k].h = tot * b / (a + b); this._savePanes(); this.layoutDirty = true; this.render(); break;
        }
        case 'pan': {
          const dx = p.x - drag.x, dy = p.y - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; clearTimeout(lp); }
          this.ri = drag.ri - dx / this.sp; this._clampView();
          if (!drag.pane.auto) { const P = drag.pane, span = (drag.hi - drag.lo) * (P.inv ? -1 : 1), dv = dy / P.height * span; P.lo = drag.lo + dv; P.hi = drag.hi + dv; }
          drag.hist.push([performance.now(), this.ri]); if (drag.hist.length > 6) drag.hist.shift();
          this.layoutDirty = true; this.render(); if (!this._touch) this.setCross(p.x, p.y); break;
        }
      }
    });
    const end = e => {
      pts.delete(e.pointerId); clearTimeout(lp);
      if (pinch) { if (pts.size < 2) { pinch = null; this._viewChanged(); } return; }
      const p = this._pos(e);
      if (!drag) return;
      const k = drag.kind;
      if (k === 'dm') this.dm.up(e, this.info(p.x, p.y));
      else if (k === 'pan') {
        if (!drag.moved) {
          const now = Date.now();
          if (this._touch) { if (now - lastTap < 300) this.emit('dbltap', this.info(p.x, p.y)); lastTap = now; this.setCross(p.x, p.y, true); this._crossSticky = !this._crossSticky; if (!this._crossSticky) this.clearCross(); }
          this.emit('click', this.info(p.x, p.y));
        } else {
          const h = drag.hist, a = h[0], b = h[h.length - 1], dt = b[0] - a[0];
          if (dt > 0 && dt < 120) { let v = (b[1] - a[1]) / dt * 16; if (Math.abs(v) > 0.6) this._kinetic(v); }
          this._viewChanged();
        }
      } else if (k === 'price' || k === 'time' || k === 'sep') { this._viewChanged(); this.emit('change'); }
      else if (k === 'xhair') { if (this._touch) this.clearCross(); }
      drag = null;
    };
    ov.addEventListener('pointerup', end); ov.addEventListener('pointercancel', end);
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) this.clearCross(); });
    ov.addEventListener('dblclick', e => {
      const p = this._pos(e), inf = this.info(p.x, p.y);
      if (inf.rg.r === 'price') { inf.pane.auto = true; this._savePanes(); this.render(true); this.emit('change'); return; }
      if (inf.rg.r === 'time') { this.resetView(); return; }
      if (this.dm && this.dm.dbl(inf)) return;
      const hit = this.hitInd(p.x, p.y); if (hit) this.emit('indsettings', hit);
    });
    ov.addEventListener('wheel', e => {
      e.preventDefault(); const p = this._pos(e); cancelAnimationFrame(this._kin);
      const inf = this.region(p.x, p.y);
      if (inf.r === 'price' && inf.pane) { const P = inf.pane, k = Math.exp(e.deltaY * 0.0015), c = (P.lo + P.hi) / 2, half = (P.hi - P.lo) / 2 * k; P.auto = false; P.lo = c - half; P.hi = c + half; this._savePanes(); this.render(); return; }
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { const dx = e.shiftKey ? e.deltaY : e.deltaX; this.ri += dx / this.sp * 0.8; this._clampView(); this.layoutDirty = true; this.render(); this._viewChanged(); return; }
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022));
      this.zoom(k, inf.r === 'plot' ? p.x : this.pw);
    }, { passive: false });
  }
  _baseIndex(di) { // display index → base (feed) index for replay start
    const b = this.bars[RC.clamp(Math.round(di), 0, this.bars.length - 1)]; if (!b || !this.feed) return di;
    if (b.src != null && this.bars !== this.feed.bars) return b.src;
    return RC.clamp(Math.round(di), 0, this.feed.bars.length - 1);
  }
  _kinetic(v) {
    const step = () => { v *= 0.93; this.ri += v; this._clampView(); this.layoutDirty = true; this.render(); if (Math.abs(v) > 0.05) this._kin = requestAnimationFrame(step); else this._viewChanged(); };
    this._kin = requestAnimationFrame(step);
  }
  _hoverCursor(p) {
    const rg = this.region(p.x, p.y);
    let c = 'crosshair';
    if (rg.r === 'price') c = 'ns-resize'; else if (rg.r === 'time') c = 'ew-resize'; else if (rg.r === 'sep') c = 'row-resize';
    else if (this.selectingReplay) c = 'col-resize';
    else if (this.dm) { const hc = this.dm.hover(p.x, p.y); if (hc) c = hc; }
    if ((RC.S && RC.S.cursor) === 'dot' && c === 'crosshair') c = 'none';
    if ((RC.S && RC.S.cursor) === 'arrow' && c === 'crosshair') c = 'default';
    this.ov.style.cursor = c;
  }
  setCross(x, y, touch) {
    const inf = this.info(x, y); if (inf.rg.r === 'time' || x > this.pw) { if (!touch) { this.cross = null; this.renderOverlay(); this.updateLegend(); } return; }
    const sn = this.snap(inf);
    this.cross = { x, y, i: inf.i, pane: inf.pane, snap: sn };
    this.renderOverlay(); this.updateLegend();
    this.emit('cross', { t: this.i2t(Math.round(inf.i)), chart: this });
  }
  clearCross() { this.cross = null; this._crossSticky = false; this.renderOverlay(); this.updateLegend(); this.emit('cross', { t: null, chart: this }); }
  extCross(t) { this.ext = t == null ? null : { t }; this.renderOverlay(); }
  /** indicator under point (for dblclick → settings) */
  hitInd(x, y) {
    const inf = this.info(x, y); if (inf.rg.r !== 'plot') return null; const i = Math.round(inf.i);
    for (const ind of this.inds) {
      if (ind.ic.pane !== inf.pane.id || !this._shown(ind)) continue;
      for (const pl of ind.def.pl) { const a = ind.res[pl.id]; if (!a) continue; const v = a[i - ((ind.res.$off && ind.res.$off[pl.id]) || 0)]; if (isN(v) && Math.abs(inf.pane.y(v) - y) < 6) return ind; }
    }
    return null;
  }

  /* ---------------- snapshot ---------------- */
  snapshot() {
    this.draw(); const dpr = this.dpr, W = this.W, H = this.H, c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round((H + 28) * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr); const st = this.style;
    x.fillStyle = st.bg.c1; x.fillRect(0, 0, W, H + 28); x.drawImage(this.cv, 0, 0, W, H);
    x.font = '600 13px ' + RC.fontStack(st.text.font); x.fillStyle = st.text.color; x.textBaseline = 'top';
    const lb = this.bars[this.bars.length - 1];
    x.fillText((this.sym ? this.sym.s + ' · ' + (this.sym.ex === 'YF' ? this.sym.exch || 'Yahoo' : this.sym.ex) : '') + ' · ' + IV.label(this.cfg.iv) + (lb ? '   O ' + RC.fmt.price(lb.o, this.prec()) + '  H ' + RC.fmt.price(lb.h, this.prec()) + '  L ' + RC.fmt.price(lb.l, this.prec()) + '  C ' + RC.fmt.price(lb.c, this.prec()) : ''), 10, 8);
    x.font = '600 11px ' + RC.fontStack('Inter'); x.fillStyle = st.text.color; x.textBaseline = 'middle';
    x.fillText('RACHEL CHART  ·  ' + RC.fdate(Date.now(), this.tz, 'full'), 10, H + 14);
    return c;
  }
}
RC.Chart = Chart;
RC.TIME_H = TIME_H; RC.SEP = SEP;
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
