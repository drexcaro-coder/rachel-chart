/* RACHEL CHART — dialogs: symbol search, indicators, indicator/drawing settings, chart settings, alerts, layouts */
(function (RC) {
'use strict';
const h = RC.h, ui = RC.ui, IV = RC.IV, S = () => RC.S, app = () => RC.app;
const dlg = RC.dlg = {};
const CATS = [['', 'All'], ['crypto', 'Crypto'], ['perp', 'Perpetuals'], ['stock', 'Stocks'], ['fund', 'Funds'], ['forex', 'Forex'], ['index', 'Indices'], ['futures', 'Futures'], ['commodity', 'Commodities'], ['bond', 'Bonds']];
const CATNAME = { crypto: 'crypto', perp: 'perpetual', spot: 'spot', stock: 'stock', fund: 'fund', forex: 'forex', index: 'index', futures: 'futures', commodity: 'commodity', bond: 'bond' };
const symIcon = s => { const t = (s.b || s.s || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase(), hue = [...(s.b || s.s || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360; return h('span', { class: 'sico', style: { background: 'hsl(' + hue + ',55%,42%)' } }, t); };
const exName = s => (s.ex === 'YF' ? s.exch || 'Yahoo' : (RC.EX[s.ex] || {}).name || s.ex);
const typeTag = s => (s.ex === 'YF' ? CATNAME[s.cat] || s.cat : s.m === 'perp' ? (s.cat !== 'crypto' ? s.cat + ' perp' : 'perpetual') : 'spot');
function quickSym(key) {
  if (RC.symbols.index.has(key)) return RC.symbols.index.get(key);
  const [ex, s] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (ex === 'YF') return RC.EX.YF.mkSym(s);
  const perp = /\.P$/.test(s); return { key, ex, s, b: s.replace(/\.P$/, '').replace(/(USDT|USDC|USD|EUR|BTC)$/, ''), q: '', m: perp ? 'perp' : 'spot', cat: 'crypto', desc: '' };
}

/* =================== symbol search =================== */
dlg.symbolSearch = function (o) {
  o = o || {}; const chart = o.chart || (app() && app().active), mode = o.mode || 'set';
  const inp = h('input', { class: 'inp big', placeholder: 'Symbol, name or TradingView ticker — BTCUSDT, XAUUSD, AAPL, EURUSD, SPX, NASDAQ:NVDA…', value: o.text || '', autocomplete: 'off', spellcheck: 'false' });
  let cat = o.cat || '', ex = '', sel = 0, rows = [], yf = [], yfq = null;
  const catBar = h('div', { class: 'cats' }, CATS.map(([k, l]) => h('button', { class: k === cat ? 'on' : '', onclick: e => { cat = k; RC.$$('button', catBar).forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); render(); yahoo(); } }, l)));
  const exSel = ui.sel('', [['', 'All sources']].concat(RC.CRYPTO_EX.map(x => [x, RC.EX[x].name])).concat([['YF', 'Yahoo Finance (stocks, forex, indices)']]), v => { ex = v; render(); });
  const list = h('div', { class: 'slist', role: 'listbox' }), stat = h('div', { class: 'sstat' });
  const title = { set: 'Symbol search', compare: 'Compare symbol', watch: 'Add to watchlist', pick: 'Choose symbol', alert: 'Choose symbol' }[mode];
  const m = ui.modal({ title, wide: true, cls: 'ssearch', body: h('div', { class: 'col' }, h('div', { class: 'srow' }, inp, exSel), catBar, list, stat) });
  const choose = sym => {
    if (!sym) return;
    if (mode === 'watch') { RC.watch.add(sym.key); ui.toast('Added ' + sym.s + ' to the watchlist'); return; }
    m.close();
    if (mode === 'compare') { chart.addIndicator('compare', { inp: { sym: sym.key, col: ['#FF9800', '#E91E63', '#00BCD4', '#9C27B0', '#8BC34A'][chart.inds.filter(i => i.def.compare).length % 5] }, st: { pl: { c: { c: ['#FF9800', '#E91E63', '#00BCD4', '#9C27B0', '#8BC34A'][chart.inds.filter(i => i.def.compare).length % 5] } } } }); return; }
    if (o.onPick) { o.onPick(sym); return; }
    chart.setSymbol(sym.key);
  };
  const rowEl = (s, k) => {
    const r = h('div', { class: 'srw' + (k === sel ? ' on' : ''), role: 'option', onclick: () => choose(s), onpointermove: () => { if (sel !== k) { sel = k; mark(); } } },
      symIcon(s), h('b', { class: 'ss' }, s.s.replace(/\.P$/, ''), s.m === 'perp' ? h('i', { class: 'perp' }, 'PERP') : null),
      h('span', { class: 'sd' }, s.desc || ''), h('span', { class: 'st' }, typeTag(s)), h('span', { class: 'se' }, exName(s)),
      h('i', { class: 'slive ' + (s.ex === 'YF' ? 'delay' : 'live'), title: s.ex === 'YF' ? 'Delayed / polled data' : 'Live streaming data' }),
      h('button', { class: 'ib sadd', title: 'Add to watchlist', onclick: e => { e.stopPropagation(); RC.watch.add(s.key); ui.toast('Added ' + s.s + ' to the watchlist'); } }, ui.ico('plus')));
    return r;
  };
  const mark = () => RC.$$('.srw', list).forEach((r, k) => r.classList.toggle('on', k === sel));
  function render() {
    const q = inp.value.trim(); list.innerHTML = ''; sel = 0;
    if (!q) {
      const keys = [...new Set(RC.recent.list.concat(RC.symbols.popular))].slice(0, 30);
      rows = keys.map(quickSym).filter(s => (!ex || s.ex === ex) && catOk(s));
      list.append(h('div', { class: 'shd' }, RC.recent.list.length ? 'Recent and popular' : 'Popular'));
    } else {
      const al = RC.symbols.alias(q); const local = ex === 'YF' ? [] : RC.symbols.search(q, { cat: cat === 'crypto' ? 'crypto' : cat || undefined, ex: ex || undefined, limit: 60 });
      const ys = ex && ex !== 'YF' ? [] : yf.filter(catOk);
      rows = [];
      if (al) { const s = quickSym(al); if (catOk(s) && (!ex || s.ex === ex)) rows.push(Object.assign({}, s, { _alias: true })); }
      const seen = new Set(rows.map(r => r.key));
      const cryptoFirst = !cat || cat === 'crypto' || cat === 'perp' || cat === 'commodity';
      const merged = cryptoFirst ? local.slice(0, 40).concat(ys).concat(local.slice(40)) : ys.concat(local);
      for (const s of merged) if (!seen.has(s.key)) { seen.add(s.key); rows.push(s); }
      if (!rows.length) list.append(h('div', { class: 'sempty' }, yfq === q ? 'No symbols match “' + q + '”. Try a TradingView-style ticker such as NASDAQ:AAPL, FX:EURUSD or COMEX:GC1!.' : 'Searching…'));
    }
    rows.slice(0, 120).forEach((s, k) => list.append(rowEl(s, k)));
  }
  const catOk = s => { if (!cat) return true; if (cat === 'perp') return s.m === 'perp'; if (cat === 'crypto') return s.cat === 'crypto'; return s.cat === cat; };
  const yahoo = RC.debounce(async () => {
    const q = inp.value.trim(); if (!q || ex && ex !== 'YF' || cat === 'crypto' || cat === 'perp') { yf = []; return; }
    try { const r = await RC.EX.YF.search(q); if (inp.value.trim() === q) { yf = r; yfq = q; for (const s of r) if (!RC.symbols.index.has(s.key)) RC.symbols.index.set(s.key, s); render(); } }
    catch (e) { yfq = q; if (inp.value.trim() === q) { stat.textContent = 'Stocks/forex search needs the data proxy (Settings → Data). Crypto search works now.'; render(); } }
  }, 260);
  inp.addEventListener('input', () => { render(); yahoo(); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(rows.length - 1, sel + 1); mark(); const el = list.querySelectorAll('.srw')[sel]; if (el) el.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); const el = list.querySelectorAll('.srw')[sel]; if (el) el.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); if (rows[sel]) choose(rows[sel]); else { const q = inp.value.trim(); if (q) { const al = RC.symbols.alias(q); choose(quickSym(al || (q.includes(':') ? q.toUpperCase() : 'YF:' + q.toUpperCase()))); } } }
  });
  let done = 0; stat.textContent = 'Loading symbols from ' + RC.CRYPTO_EX.length + ' exchanges…';
  RC.symbols.loadAll((x, arr) => { done++; const tot = RC.CRYPTO_EX.reduce((a, k) => a + ((RC.symbols.lists[k] || []).length), 0); stat.textContent = done < RC.CRYPTO_EX.length ? 'Loaded ' + done + ' of ' + RC.CRYPTO_EX.length + ' exchanges · ' + tot.toLocaleString('en-US') + ' crypto pairs' : tot.toLocaleString('en-US') + ' crypto pairs from ' + RC.CRYPTO_EX.filter(k => (RC.symbols.lists[k] || []).length).length + ' exchanges, plus stocks, forex, indices and futures via Yahoo'; if (inp.value.trim()) render(); void arr; });
  render(); if (inp.value) yahoo();
  try { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* not focusable yet */ }
};

/* =================== indicators =================== */
const ICATS = ['Favorites', 'All', 'Moving averages', 'Trend', 'Oscillators', 'Momentum', 'Volatility', 'Volume', 'Bill Williams', 'Levels', 'Profiles', 'Statistics', 'Candlestick patterns', 'Templates'];
dlg.indicators = function (c) {
  if (!c) return; let cat = 'All';
  const inp = h('input', { class: 'inp', placeholder: 'Search ' + RC.INDLIST.length + ' indicators', autocomplete: 'off' });
  const side = h('div', { class: 'icats' }), list = h('div', { class: 'ilist' });
  const render = () => {
    side.innerHTML = ''; for (const k of ICATS) side.append(h('button', { class: k === cat ? 'on' : '', onclick: () => { cat = k; render(); } }, k, k === 'Favorites' ? h('span', { class: 'cnt' }, String(S().favIndicators.length)) : null));
    list.innerHTML = '';
    if (cat === 'Templates') { renderTemplates(); return; }
    const q = inp.value.trim().toLowerCase();
    let L = RC.INDLIST.filter(d => (cat === 'All' || (cat === 'Favorites' ? S().favIndicators.includes(d.id) : d.cat === cat)) && (!q || d.name.toLowerCase().includes(q) || d.short.toLowerCase().includes(q) || d.id.includes(q)));
    if (cat === 'All' && !q) L = L.filter(d => d.cat !== 'Candlestick patterns' || d.id === 'cp_all');
    L.sort((a, b) => a.name.localeCompare(b.name));
    if (!L.length) list.append(h('div', { class: 'sempty' }, cat === 'Favorites' ? 'Star indicators to keep them here.' : 'No indicators match.'));
    for (const d of L) {
      const fav = S().favIndicators.includes(d.id), on = c.inds.filter(x => x.def.id === d.id).length;
      list.append(h('div', { class: 'irow', onclick: () => { c.addIndicator(d.id); render(); } },
        h('button', { class: 'star' + (fav ? ' on' : ''), title: fav ? 'Remove from favorites' : 'Add to favorites', onclick: e => { e.stopPropagation(); const f = S().favIndicators; S().favIndicators = fav ? f.filter(x => x !== d.id) : f.concat(d.id); app().saveSettings(); render(); } }, '★'),
        h('span', { class: 'in' }, d.name), h('span', { class: 'ic2' }, d.cat), on ? h('span', { class: 'ion' }, '✓ ' + on) : null));
    }
  };
  const renderTemplates = () => {
    const T = S().indTemplates || (S().indTemplates = []);
    list.append(h('div', { class: 'row' }, h('button', { class: 'btn p', onclick: async () => { const n = await ui.prompt('Save indicator template', 'My template'); if (!n) return; T.push({ name: n, inds: c.cfg.inds.map(i => ({ id: i.id, inp: RC.clone(i.inp), st: RC.clone(i.st), ov: RC.IND[i.id] && RC.IND[i.id].ov })) }); app().saveSettings(); render(); } }, 'Save current indicators as template')));
    if (!T.length) list.append(h('div', { class: 'sempty' }, 'No templates yet.'));
    T.forEach((t, k) => list.append(h('div', { class: 'irow', onclick: () => { for (const i of t.inds) c.addIndicator(i.id, { inp: RC.clone(i.inp), st: RC.clone(i.st) }); ui.toast('Applied “' + t.name + '”'); } }, h('span', { class: 'in' }, t.name), h('span', { class: 'ic2' }, t.inds.length + ' indicators'), h('button', { class: 'ib', title: 'Delete template', onclick: e => { e.stopPropagation(); T.splice(k, 1); app().saveSettings(); render(); } }, ui.ico('trash')))));
  };
  inp.addEventListener('input', () => { if (cat === 'Templates' || cat === 'Favorites') cat = 'All'; render(); });
  ui.modal({ title: 'Indicators, metrics & strategies', wide: true, cls: 'idlg', body: h('div', { class: 'col' }, inp, h('div', { class: 'isplit' }, side, list), h('div', { class: 'fh' }, 'No limits: add as many indicators as you like. Click again to add another copy with different settings.')) });
  render();
};

/* =================== indicator settings =================== */
dlg.indSettings = function (c, ind) {
  if (!ind) return; const def = ind.def, snap = RC.clone({ inp: ind.ic.inp, st: ind.ic.st, visIv: ind.ic.visIv });
  const st = () => (ind.ic.st = ind.ic.st || {}), upSt = () => c.updateIndicator(ind.uid, { st: ind.ic.st });
  const p = c.inputs(ind);
  const inputs = () => {
    const box = h('div', { class: 'grid2' });
    if (!def.inp.length) box.append(h('p', { class: 'muted' }, 'This indicator has no inputs.'));
    for (const i of def.inp) {
      const set = v => c.updateIndicator(ind.uid, { inp: { [i.id]: v } }); let ctrl;
      switch (i.type) {
        case 'i': ctrl = ui.num(p[i.id], v => set(Math.round(v)), { step: 1, min: i.min, max: i.max }); break;
        case 'f': ctrl = ui.num(p[i.id], set, { step: i.step || 0.1, min: i.min, max: i.max }); break;
        case 'b': ctrl = ui.chk(p[i.id], set); break;
        case 'c': ctrl = ui.colorBtn(p[i.id], set); break;
        case 'sel': ctrl = ui.sel(p[i.id], i.opts, set); break;
        case 'str': ctrl = ui.txt(p[i.id], set); break;
        case 's': { const opts = RC.ta.SOURCES.map(s => [s, s]); for (const o of c.inds) if (o !== ind && o.res) for (const pl of o.def.pl) opts.push(['ind:' + o.uid + ':' + pl.id, o.def.short + ' · ' + pl.name]); ctrl = ui.sel(p[i.id], opts, set); break; }
        case 'sym': { const b = h('button', { class: 'btn', onclick: () => dlg.symbolSearch({ chart: c, mode: 'pick', onPick: s => { b.textContent = s.key; set(s.key); } }) }, p[i.id]); ctrl = b; break; }
        default: ctrl = ui.txt(p[i.id], set);
      }
      box.append(h('span', { class: 'fl' }, i.name), ctrl);
    }
    return box;
  };
  const style = () => {
    const box = h('div', { class: 'col' }), plSt = st().pl || (st().pl = {});
    for (const pl of def.pl) {
      const s = c.indStyle(ind, pl), o = plSt[pl.id] || (plSt[pl.id] = {});
      const set = (k, v) => { o[k] = v; upSt(); };
      box.append(h('div', { class: 'srow2' }, ui.chk(s.v, v => set('v', v)), h('span', { class: 'fl' }, pl.name), ui.colorBtn(s.c, v => set('c', v)), (s.c2 || pl.c2 || pl.updown) ? ui.colorBtn(s.c2 || pl.c2 || s.c, v => set('c2', v), 'Second color') : null, ui.widthSel(s.w, v => set('w', v)),
        ui.sel(s.t, [['l', 'Line'], ['st', 'Step line'], ['h', 'Histogram'], ['c', 'Columns'], ['a', 'Area'], ['ci', 'Circles'], ['x', 'Cross']], v => set('t', v)), ui.styleSel(s.s, v => set('s', v))));
    }
    const lvs = c._levels(ind);
    if (lvs.length) { box.append(h('div', { class: 'mhd' }, 'Levels')); const arr = st().lv || (st().lv = lvs.map(() => ({}))); lvs.forEach((l, k) => { const o = arr[k] || (arr[k] = {}); const set = (kk, v) => { o[kk] = v; upSt(); }; box.append(h('div', { class: 'srow2' }, ui.chk(l.show, v => set('show', v)), h('span', { class: 'fl' }, l.name), ui.num(l.v, v => set('v', v), { step: 'any' }), ui.colorBtn(l.c, v => set('c', v)), ui.styleSel(l.s, v => set('s', v)))); }); }
    if (def.fl.length) { box.append(h('div', { class: 'mhd' }, 'Backgrounds')); const fo = st().fl || (st().fl = {}); def.fl.forEach((f, k) => { const cur = c._fill(ind, k), o = fo[k] || (fo[k] = {}); box.append(h('div', { class: 'srow2' }, ui.chk(cur.show, v => { o.show = v; upSt(); }), h('span', { class: 'fl' }, f.name || 'Background ' + (k + 1)), ui.colorBtn(cur.c, v => { o.c = v; upSt(); }), cur.c2 ? ui.colorBtn(cur.c2, v => { o.c2 = v; upSt(); }, 'Second color') : null)); }); }
    box.append(h('div', { class: 'mhd' }, 'Output'), h('div', { class: 'srow2' }, h('span', { class: 'fl' }, 'Precision'), ui.sel(st().prec == null ? 'auto' : st().prec, [['auto', 'Default']].concat([0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, String(n) + ' decimals'])), v => { st().prec = v === 'auto' ? null : +v; upSt(); })),
      h('div', { class: 'srow2' }, ui.chk(!st().nolab, v => { st().nolab = !v; upSt(); }, 'Labels on price scale')));
    return box;
  };
  const vis = () => {
    const box = h('div', { class: 'col' }), cur = ind.ic.visIv || {};
    for (const [k, l] of [['m', 'Minutes'], ['h', 'Hours'], ['D', 'Days'], ['W', 'Weeks'], ['M', 'Months']]) box.append(ui.chk(cur[k] !== false, v => { ind.ic.visIv = Object.assign({}, ind.ic.visIv || {}, { [k]: v }); c.updateIndicator(ind.uid, {}); }, l));
    return box;
  };
  const tabs = ui.tabs(['Inputs', 'Style', 'Visibility'], k => [inputs, style, vis][k]());
  const m = ui.modal({ title: def.name, body: tabs, cls: 'isdlg', foot: [
    h('button', { class: 'btn', onclick: e => ui.menu(e.currentTarget, [{ label: 'Reset settings', on: () => { ind.ic.inp = {}; ind.ic.st = {}; ind.ic.visIv = null; c.updateIndicator(ind.uid, { inp: {}, st: {} }); m.close(); } }, { label: 'Save as default', on: () => { S().indDefaults = S().indDefaults || {}; S().indDefaults[def.id] = { inp: RC.clone(ind.ic.inp), st: RC.clone(ind.ic.st) }; app().saveSettings(); ui.toast('Saved as default for ' + def.short); } }]) }, 'Defaults ▾'),
    h('div', { class: 'sp' }),
    h('button', { class: 'btn', onclick: () => { ind.ic.inp = snap.inp; ind.ic.st = snap.st; ind.ic.visIv = snap.visIv; c.updateIndicator(ind.uid, { inp: {}, st: snap.st }); m.close(); } }, 'Cancel'),
    h('button', { class: 'btn p', onclick: () => m.close() }, 'OK')] });
};

/* =================== drawing settings =================== */
const PROPN = { c: 'Line', w: 'Width', ls: 'Style', fill: 'Background', extL: 'Extend left', extR: 'Extend right', arrL: 'Left arrow', arrR: 'Right arrow', stats: 'Show stats', showPrice: 'Price label', rev: 'Reverse', prices: 'Prices', lvLabels: 'Levels', bgFill: 'Background fill', labelPos: 'Labels position', mid: 'Middle line', dev: 'Deviation', bands: 'Bands', grid: 'Grid', labels: 'Labels', angles: 'Angles', rows: 'Rows', va: 'Value area %', wp: 'Width %', account: 'Account size', risk: 'Risk', riskMode: 'Risk in', lot: 'Lot size', qp: 'Qty decimals', pf: 'Profit background', lf: 'Stop background', tc: 'Text color', ts: 'Font size', bd: 'Bold', it: 'Italic', bg: 'Text background', border: 'Text border', glyph: 'Icon', mode: 'Mode', vmode: 'Volume', vals: 'Volume values', wp: 'Width %' };
dlg.drawSettings = function (c, d) {
  if (!d) return; const t = RC.TOOLS[d.tool], snap = RC.clone(d), props = t.props || [];
  const up = patch => c.dm.update(d.id, patch, true);
  const styleTab = () => {
    const box = h('div', { class: 'grid2' });
    for (const k of props) {
      if (k === 'txt' || k === 'levels') continue;
      const v = d.st[k], set = x => up({ st: { [k]: x } }); let ctrl;
      if (['c', 'fill', 'tc', 'pf', 'lf', 'bg', 'border'].includes(k)) ctrl = ui.colorBtn(v || (k === 'fill' ? 'rgba(41,98,255,0.15)' : '#2962FF'), set);
      else if (k === 'w') ctrl = ui.widthSel(v || 1, set);
      else if (k === 'ls') ctrl = ui.styleSel(v || 'solid', set);
      else if (k === 'labelPos') ctrl = ui.sel(v || 'left', [['left', 'Left'], ['right', 'Right']], set);
      else if (k === 'riskMode') ctrl = ui.sel(v || '%', [['%', '% of account'], ['$', 'Amount']], set);
      else if (k === 'glyph') { ctrl = h('div', { class: 'emojis' }, RC.EMOJIS.map(e => h('button', { class: 'emo' + (e === v ? ' on' : ''), onclick: () => { set(e); RC.$$('.emo', ctrl).forEach(b => b.classList.toggle('on', b.textContent === e)); } }, e))); }
      else if (['dev', 'rows', 'va', 'wp', 'account', 'risk', 'lot', 'qp', 'ts'].includes(k)) ctrl = ui.num(v, set, { step: k === 'dev' || k === 'risk' ? 0.1 : 1 });
      else if (k === 'mode') ctrl = ui.sel(v || 'bars', [['bars', 'Bars'], ['line', 'Line']], set);
      else if (k === 'vmode') ctrl = ui.sel(v || 'Up/Down', ['Up/Down', 'Total', 'Delta'], set);
      else ctrl = ui.chk(v, set);
      box.append(h('span', { class: 'fl' }, PROPN[k] || k), ctrl);
    }
    if (props.includes('levels') && d.lv) {
      const lv = h('div', { class: 'col lvls' }), draw = () => { lv.innerHTML = ''; d.lv.forEach((l, k) => lv.append(h('div', { class: 'srow2' }, ui.chk(l.show, v => { l.show = v; up({ lv: d.lv }); }), ui.num(l.v, v => { l.v = v; up({ lv: d.lv }); }, { step: 'any' }), ui.colorBtn(l.c, v => { l.c = v; up({ lv: d.lv }); }), h('button', { class: 'ib', title: 'Remove level', onclick: () => { d.lv.splice(k, 1); up({ lv: d.lv }); draw(); } }, ui.ico('trash'))))); lv.append(h('button', { class: 'btn sm', onclick: () => { d.lv.push({ v: 1.272, c: '#9C27B0', show: true }); up({ lv: d.lv }); draw(); } }, '+ Add level')); };
      draw(); return h('div', { class: 'col' }, box, h('div', { class: 'mhd' }, 'Levels'), lv);
    }
    return box;
  };
  const textTab = () => h('div', { class: 'col' }, h('textarea', { class: 'inp ta', rows: 5, placeholder: d.tool === 'table' ? 'Row 1 cell | cell\nRow 2 cell | cell' : 'Text', oninput: e => up({ text: e.target.value }) }, d.text || ''),
    h('div', { class: 'grid2' }, h('span', { class: 'fl' }, 'Text color'), ui.colorBtn(d.st.tc || d.st.c || '#2962FF', v => up({ st: { tc: v } })), h('span', { class: 'fl' }, 'Font size'), ui.sel(d.st.ts || 14, [10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40], v => up({ st: { ts: +v } })), h('span', { class: 'fl' }, 'Bold'), ui.chk(d.st.bd, v => up({ st: { bd: v } })), h('span', { class: 'fl' }, 'Italic'), ui.chk(d.st.it, v => up({ st: { it: v } }))));
  const coordTab = () => {
    const box = h('div', { class: 'col' }), tz = c.tz;
    if (d.anchor) { box.append(h('p', { class: 'muted' }, 'This object is anchored to the screen, so it stays put when you scroll.')); return box; }
    d.pts.forEach((p0, k) => {
      const dt = h('input', { class: 'inp sm', type: 'datetime-local', value: RC.fdate(p0.t, tz, 'isot') });
      dt.addEventListener('change', () => { const v = dt.value; if (!v) return; const [ymd, hm] = v.split('T'), [y, mo, dd] = ymd.split('-').map(Number), [hh, mi] = (hm || '00:00').split(':').map(Number); const guess = Date.UTC(y, mo - 1, dd, hh, mi); d.pts[k].t = guess - RC.tz.offset(guess, tz); up({ pts: d.pts }); });
      box.append(h('div', { class: 'srow2' }, h('span', { class: 'fl' }, '#' + (k + 1)), ui.num(+p0.p.toFixed(c.prec() + 2), v => { d.pts[k].p = v; up({ pts: d.pts }); }, { step: 'any' }), dt));
    });
    return box;
  };
  const names = ['Style'], fns = [styleTab]; if (t.text || props.includes('txt')) { names.push('Text'); fns.push(textTab); } names.push('Coordinates'); fns.push(coordTab);
  const tabs = ui.tabs(names, k => fns[k]());
  const m = ui.modal({ title: t.name, body: tabs, foot: [
    h('button', { class: 'btn', onclick: e => ui.menu(e.currentTarget, [{ label: 'Save as default', on: () => { S().toolDefaults = S().toolDefaults || {}; S().toolDefaults[d.tool] = RC.clone(d.st); if (d.lv) { S().toolLevels = S().toolLevels || {}; S().toolLevels[d.tool] = RC.clone(d.lv); } app().saveSettings(); ui.toast('Default saved'); } }, { label: 'Reset to defaults', on: () => { if (S().toolDefaults) delete S().toolDefaults[d.tool]; if (S().toolLevels) delete S().toolLevels[d.tool]; app().saveSettings(); up({ st: RC.clone(t.st), lv: t.lv ? RC.clone(t.lv) : d.lv }); m.close(); } }]) }, 'Template ▾'),
    h('div', { class: 'sp' }), h('button', { class: 'btn', onclick: () => { Object.assign(d, RC.clone(snap)); c.dm.commit(); m.close(); } }, 'Cancel'), h('button', { class: 'btn p', onclick: () => { c.dm.commit(); m.close(); } }, 'OK')] });
};

/* =================== chart settings =================== */
function setPath(obj, path, v) { const ks = path.split('.'); let o = obj; for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; } o[ks[ks.length - 1]] = v; }
function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
const isColor = v => typeof v === 'string' && /^(#|rgb)/i.test(v);
function stripColors(o) { const r = {}; for (const k in o) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { const s = stripColors(v); if (Object.keys(s).length) r[k] = s; } else if (!isColor(v)) r[k] = v; } return r; }
dlg.settings = function (tabIdx) {
  const A = app(), c = A.active, st = () => A.style();
  const setC = (path, v) => { setPath(S().chart, path, v); A.applySettings(); };
  const getC = path => getPath(st(), path);
  const col = (label, path) => [h('span', { class: 'fl' }, label), ui.colorBtn(getC(path) || '#000', v => setC(path, v))];
  const chk = (label, path) => [h('span', { class: 'fl' }, label), ui.chk(getC(path), v => setC(path, v))];
  const sel = (label, path, opts) => [h('span', { class: 'fl' }, label), ui.sel(getC(path), opts, v => setC(path, v))];
  const num = (label, path, o) => [h('span', { class: 'fl' }, label), ui.num(getC(path), v => setC(path, v), o)];
  const sec = (title, ...rows) => h('div', { class: 'sec' }, h('div', { class: 'mhd' }, title), h('div', { class: 'grid2' }, rows.flat()));
  const symbolTab = () => {
    const t = c.cfg.type, box = h('div', { class: 'col' });
    box.append(h('div', { class: 'srow2' }, h('span', { class: 'fl' }, 'Chart type'), ui.sel(t, RC.CHART_TYPES.map(x => [x.id, x.name]), v => { c.setType(v); ui.closeMenus(); m.body.innerHTML = ''; m.body.append(tabs); tabs.show(0); })));
    if (['candles', 'hollow', 'volcandles', 'heikin', 'renko', 'linebreak', 'range'].includes(t)) box.append(sec('Candles', chk('Body', 'candles.body'), col('Body up', 'candles.upBody'), col('Body down', 'candles.downBody'), chk('Borders', 'candles.border'), col('Border up', 'candles.upBorder'), col('Border down', 'candles.downBorder'), chk('Wick', 'candles.wick'), col('Wick up', 'candles.upWick'), col('Wick down', 'candles.downWick'), chk('Color based on previous close', 'candles.prevClose')));
    if (t === 'bars') box.append(sec('Bars', col('Up color', 'bars.up'), col('Down color', 'bars.down'), chk('Thin bars', 'bars.thin'), chk('HLC bars', 'bars.hlc'), chk('Color based on previous close', 'bars.prevClose')));
    if (['line', 'linemk', 'step'].includes(t)) box.append(sec('Line', col('Color', 'line.color'), [h('span', { class: 'fl' }, 'Width'), ui.widthSel(getC('line.width'), v => setC('line.width', v))], [h('span', { class: 'fl' }, 'Style'), ui.styleSel(getC('line.style'), v => setC('line.style', v))], sel('Source', 'line.src', RC.ta.SOURCES)));
    if (t === 'area') box.append(sec('Area', col('Line', 'area.line'), [h('span', { class: 'fl' }, 'Width'), ui.widthSel(getC('area.width'), v => setC('area.width', v))], col('Fill top', 'area.top'), col('Fill bottom', 'area.bottom'), sel('Source', 'area.src', RC.ta.SOURCES)));
    if (t === 'hlcarea') box.append(sec('HLC area', col('High line', 'hlcArea.high'), col('Low line', 'hlcArea.low'), col('Close line', 'hlcArea.close'), col('Up fill', 'hlcArea.upFill'), col('Down fill', 'hlcArea.downFill')));
    if (t === 'baseline') box.append(sec('Baseline', num('Base level (%)', 'baseline.level', { min: 0, max: 100, step: 1 }), col('Top line', 'baseline.topLine'), col('Top fill 1', 'baseline.topFill1'), col('Top fill 2', 'baseline.topFill2'), col('Bottom line', 'baseline.botLine'), col('Bottom fill 1', 'baseline.botFill1'), col('Bottom fill 2', 'baseline.botFill2'), sel('Source', 'baseline.src', RC.ta.SOURCES)));
    if (t === 'columns') box.append(sec('Columns', col('Up', 'columns.up'), col('Down', 'columns.down'), sel('Source', 'columns.src', RC.ta.SOURCES)));
    if (t === 'hilo') box.append(sec('High-low', col('Body', 'hilo.body'), col('Border', 'hilo.border')));
    if (t === 'kagi') box.append(sec('Kagi colors', col('Yang (up)', 'kagi.up'), col('Yin (down)', 'kagi.down')));
    if (t === 'pnf') box.append(sec('Point & figure colors', col('X (up)', 'pnf.up'), col('O (down)', 'pnf.down')));
    if (RC.isPriceType(t)) {
      const o = Object.assign({}, RC.TYPE_OPTS[t], c.cfg.typeOpts[t] || {}), set = (k, v) => c.setTypeOpts(t, { [k]: v }), rows = [];
      if (t === 'renko' || t === 'pnf') rows.push([h('span', { class: 'fl' }, 'Box size assignment'), ui.sel(o.boxType, [['atr', 'ATR'], ['traditional', 'Traditional'], ['percent', 'Percentage']], v => set('boxType', v))], [h('span', { class: 'fl' }, 'Box size (traditional or %)'), ui.num(o.box, v => set('box', v), { step: 'any' })], [h('span', { class: 'fl' }, 'ATR length'), ui.num(o.atrLen, v => set('atrLen', Math.round(v)), { step: 1, min: 1 })]);
      if (t === 'renko') rows.push([h('span', { class: 'fl' }, 'Source'), ui.sel(o.src, [['close', 'Close'], ['hl', 'High/Low']], v => set('src', v))], [h('span', { class: 'fl' }, 'Wicks'), ui.chk(o.wicks, v => set('wicks', v))]);
      if (t === 'pnf') rows.push([h('span', { class: 'fl' }, 'Reversal amount'), ui.num(o.reversal, v => set('reversal', Math.round(v)), { step: 1, min: 1 })], [h('span', { class: 'fl' }, 'Source'), ui.sel(o.src, [['hl', 'High/Low'], ['close', 'Close']], v => set('src', v))]);
      if (t === 'linebreak') rows.push([h('span', { class: 'fl' }, 'Number of lines'), ui.num(o.lines, v => set('lines', Math.round(v)), { step: 1, min: 1 })]);
      if (t === 'kagi') rows.push([h('span', { class: 'fl' }, 'Reversal type'), ui.sel(o.revType, [['atr', 'ATR'], ['traditional', 'Traditional'], ['percent', 'Percentage']], v => set('revType', v))], [h('span', { class: 'fl' }, 'Reversal amount'), ui.num(o.rev, v => set('rev', v), { step: 'any' })], [h('span', { class: 'fl' }, 'ATR length'), ui.num(o.atrLen, v => set('atrLen', Math.round(v)), { step: 1 })]);
      if (t === 'range') rows.push([h('span', { class: 'fl' }, 'Range (0 = auto)'), ui.num(o.range, v => set('range', v), { step: 'any' })]);
      box.append(sec('Price-based settings', ...rows));
    }
    box.append(sec('Data', [h('span', { class: 'fl' }, 'Precision'), ui.sel(getC('precision'), [['auto', 'Default']].concat([0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, n + ' decimals'])), v => setC('precision', v === 'auto' ? 'auto' : +v))],
      [h('span', { class: 'fl' }, 'Time zone'), ui.sel(S().tz, [['local', 'Local · ' + RC.tz.label(RC.tz.local)], ['exchange', 'Exchange'], ['UTC', 'UTC']].concat(RC.tz.list.filter(z => z !== 'UTC').map(z => [z, RC.tz.label(z)])), v => { S().tz = v; A.applySettings(); for (const x of A.charts) { x._rebuild(); x.recalc(true); x.render(true); } })],
      [h('span', { class: 'fl' }, 'Thousands separator'), ui.chk(S().sepThousands, v => { S().sepThousands = v; A.applySettings(); })]));
    return box;
  };
  const statusTab = () => h('div', { class: 'col' }, sec('Status line', sel('Title', 'status.title', [['ticker', 'Ticker'], ['description', 'Description']]), chk('Open/high/low/close values', 'status.ohlc'), chk('Bar change', 'status.change'), chk('Volume', 'status.volume'), chk('Indicator inputs', 'status.indInputs'), chk('Indicator values', 'status.indValues')));
  const scalesTab = () => h('div', { class: 'col' },
    sec('Price line', chk('Show last price line', 'lastLine.show'), sel('Line style', 'lastLine.style', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']]), [h('span', { class: 'fl' }, 'Line width'), ui.widthSel(getC('lastLine.width'), v => setC('lastLine.width', v))], chk('Countdown to bar close', 'countdown'), chk('Previous day close line', 'prevCloseLine.show'), col('Previous close color', 'prevCloseLine.color')),
    sec('Labels', chk('Symbol last price label', 'labels.last'), chk('Indicator value labels', 'labels.indLast'), chk('High and low price marks', 'labels.hiLo')),
    sec('Crosshair', col('Color', 'crosshair.color'), [h('span', { class: 'fl' }, 'Width'), ui.widthSel(getC('crosshair.width'), v => setC('crosshair.width', v))], sel('Style', 'crosshair.style', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']]), col('Label background', 'crosshair.label'),
      [h('span', { class: 'fl' }, 'Cursor'), ui.sel(S().cursor || 'cross', [['cross', 'Cross'], ['dot', 'Dot'], ['arrow', 'Arrow']], v => A.setCursor(v))], [h('span', { class: 'fl' }, 'Magnet'), ui.sel(S().magnet || 'off', [['off', 'Off'], ['weak', 'Weak'], ['strong', 'Strong']], v => { S().magnet = v; A.saveSettings(); })]),
    sec('Margins', num('Top (%)', 'margins.top', { min: 0, max: 40, step: 1 }), num('Bottom (%)', 'margins.bottom', { min: 0, max: 40, step: 1 }), num('Right (bars)', 'margins.right', { min: 0, max: 200, step: 1 })));
  const canvasTab = () => h('div', { class: 'col' },
    sec('Background', sel('Type', 'bg.type', [['solid', 'Solid'], ['gradient', 'Gradient']]), col('Color 1', 'bg.c1'), col('Color 2 (gradient)', 'bg.c2')),
    sec('Grid', chk('Vertical lines', 'gridV.show'), col('Vertical color', 'gridV.color'), sel('Vertical style', 'gridV.style', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']]), chk('Horizontal lines', 'gridH.show'), col('Horizontal color', 'gridH.color'), sel('Horizontal style', 'gridH.style', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']]), chk('Session breaks', 'sessionBreaks.show'), col('Session break color', 'sessionBreaks.color')),
    sec('Scales', col('Text color', 'text.color'), sel('Font size', 'text.size', [10, 11, 12, 13, 14, 15, 16].map(n => [n, n + 'px'])), sel('Chart font', 'text.font', RC.FONTS.map(f => [f[0], f[0]])), col('Scale lines', 'scaleLine')),
    sec('Watermark', chk('Show watermark', 'watermark.show'), sel('Content', 'watermark.mode', [['symbol', 'Symbol and interval'], ['custom', 'Custom text']]), [h('span', { class: 'fl' }, 'Custom text'), ui.txt(getC('watermark.text'), v => setC('watermark.text', v))], col('Color', 'watermark.color')));
  const appearTab = () => {
    const box = h('div', { class: 'col' }), grid = h('div', { class: 'themes' });
    const all = RC.THEMES.map(t => ({ id: t.id, name: t.name, ui: t.ui })).concat((S().myThemes || []).map((t, k) => ({ id: 'my:' + k, name: t.name, ui: Object.assign({}, RC.themeById(t.base).ui, t.ui), my: t })));
    for (const t of all) {
      const on = (t.my ? S().theme === t.my.base && JSON.stringify(S().ui) === JSON.stringify(t.my.ui) : S().theme === t.id && !Object.keys(S().ui || {}).length);
      grid.append(h('button', { class: 'thm' + (on ? ' on' : ''), title: t.name, onclick: () => { if (t.my) { S().theme = t.my.base; S().ui = RC.clone(t.my.ui); S().chart = RC.merge(stripColors(S().chart), RC.clone(t.my.chart)); } else { S().theme = t.id; S().ui = {}; S().chart = stripColors(S().chart); } A.applySettings(); m.body.innerHTML = ''; m.body.append(tabs); tabs.show(4); } },
        h('span', { class: 'tp', style: { background: t.ui.bg } }, h('i', { style: { background: t.ui.accent } }), h('i', { style: { background: t.ui.up } }), h('i', { style: { background: t.ui.down } })), h('span', null, t.name)));
    }
    const uc = RC.uiColors(S()), ucol = (label, k) => [h('span', { class: 'fl' }, label), ui.colorBtn(uc[k], v => { S().ui = Object.assign({}, S().ui, { [k]: v }); A.applySettings(); })];
    box.append(h('div', { class: 'mhd' }, 'Themes'), grid,
      sec('Interface colors', ucol('App background', 'bg'), ucol('Panels', 'panel'), ucol('Panels 2 / hover', 'panel2'), ucol('Hover', 'hover'), ucol('Borders', 'border'), ucol('Text', 'text'), ucol('Muted text', 'muted'), ucol('Accent', 'accent'), ucol('Text on accent', 'accentInk'), ucol('Up / positive', 'up'), ucol('Down / negative', 'down')),
      sec('Fonts', [h('span', { class: 'fl' }, 'Interface font'), ui.sel(S().uiFont, RC.FONTS.map(f => [f[0], f[0]]), v => { S().uiFont = v; A.applySettings(); })], [h('span', { class: 'fl' }, 'Interface size'), ui.sel(S().uiSize || 13, [12, 13, 14, 15, 16].map(n => [n, n + 'px']), v => { S().uiSize = +v; A.applySettings(); })], [h('span', { class: 'fl' }, 'Chart font'), ui.sel(getC('text.font'), RC.FONTS.map(f => [f[0], f[0]]), v => setC('text.font', v))], [h('span', { class: 'fl' }, 'Custom font (installed on device)'), ui.txt('', v => { if (v.trim().length > 2) { S().uiFont = v.trim(); A.applySettings(); } }, 'e.g. Helvetica Neue')]),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', onclick: async () => { const n = await ui.prompt('Save my theme', 'My theme'); if (!n) return; const col = RC.chartStyle(S()), keep = {}; (function pick(src, dst) { for (const k in src) { const v = src[k]; if (v && typeof v === 'object') { const sub = {}; pick(v, sub); if (Object.keys(sub).length) dst[k] = sub; } else if (isColor(v)) dst[k] = v; } })(col, keep); (S().myThemes = S().myThemes || []).push({ name: n, base: S().theme, ui: RC.clone(S().ui || {}), chart: keep }); A.saveSettings(); m.body.innerHTML = ''; m.body.append(tabs); tabs.show(4); } }, 'Save as my theme'),
        h('button', { class: 'btn', onclick: () => RC.download('rachel-theme.json', JSON.stringify({ theme: S().theme, ui: S().ui, chart: S().chart, uiFont: S().uiFont }, null, 2), 'application/json') }, 'Export theme'),
        fileBtn('Import theme', txt => { const j = JSON.parse(txt); if (j.theme) S().theme = j.theme; S().ui = j.ui || {}; S().chart = j.chart || {}; if (j.uiFont) S().uiFont = j.uiFont; A.applySettings(); ui.toast('Theme imported'); }),
        h('button', { class: 'btn danger', onclick: () => { S().ui = {}; S().chart = {}; A.applySettings(); m.body.innerHTML = ''; m.body.append(tabs); tabs.show(4); } }, 'Reset all colors')));
    return box;
  };
  const dataTab = () => {
    const box = h('div', { class: 'col' });
    const prox = h('textarea', { class: 'inp ta', rows: 3 }, (S().proxies || []).join('\n'));
    prox.addEventListener('change', () => { S().proxies = prox.value.split(/\s+/).filter(x => /^https:\/\//.test(x)); A.saveSettings(); RC.net.good = null; ui.toast('Data proxy list saved'); });
    const res = h('div', { class: 'col tests' });
    box.append(
      h('p', { class: 'muted' }, 'Crypto streams live from Binance, Bybit, OKX, Coinbase, Kraken, Bitget and Gate. Gold, silver, oil and some stock perpetuals stream live through OKX, Bitget, Bybit and Gate. Stocks, ETFs, indices, forex and futures come from Yahoo Finance through a data proxy and can be delayed by the exchange.'),
      sec('Data proxy', [h('span', { class: 'fl' }, 'Proxy URLs (one per line)'), prox]),
      h('p', { class: 'fh' }, 'When RACHEL CHART runs on its own Cloudflare Worker, it uses its built-in /api/proxy first. The URLs above are fallbacks.'),
      sec('Refresh', [h('span', { class: 'fl' }, 'Yahoo refresh (seconds)'), ui.num(S().yahooPoll || 4, v => { S().yahooPoll = Math.max(2, Math.round(v)); A.saveSettings(); }, { min: 2, step: 1 })]),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn p', onclick: () => testSources(res) }, 'Test data sources'), h('button', { class: 'btn', onclick: async () => { for (const ex of RC.CRYPTO_EX) await RC.idb.set('syms2:' + ex, null); RC.symbols.lists = {}; ui.toast('Symbol lists will reload on next search'); } }, 'Refresh symbol lists')), res);
    return box;
  };
  const introColors = () => {
    const box = h('div', { class: 'row wrap', id: 'introColors' }), draw = () => {
      const cur = S().introColors, set = (i, v) => { const n = cur.slice(); n[i] = RC.color.hex(v); S().introColors = n; A.saveSettings(); };
      box.replaceChildren(ui.colorBtn(cur[0], v => set(0, v), 'Top color'), ui.colorBtn(cur[1], v => set(1, v), 'Bottom color'), h('button', { class: 'btn', onclick: () => { S().introColors = RC.settingsDefaults().introColors; A.saveSettings(); draw(); } }, 'Reset'));
    };
    draw(); return [h('span', { class: 'fl' }, 'Logo colors'), box];
  };
  const appTab = () => h('div', { class: 'col' },
    sec('Intro animation', [h('span', { class: 'fl' }, 'Play 3D intro'), ui.sel(S().intro, [['always', 'Every launch'], ['daily', 'Once a day'], ['never', 'Never']], v => { S().intro = v; A.saveSettings(); })], introColors(), [h('span', { class: 'fl' }, 'Preview'), h('button', { class: 'btn', onclick: () => { m.close(); RC.intro.play(true); } }, 'Play intro now')]),
    sec('Alerts', [h('span', { class: 'fl' }, 'Sound'), ui.chk(S().sound, v => { S().sound = v; A.saveSettings(); })], [h('span', { class: 'fl' }, 'Browser notifications'), ui.chk(S().notify, v => { S().notify = v; A.saveSettings(); if (v && 'Notification' in window) Notification.requestPermission().catch(() => { }); })]),
    sec('Backup', [h('span', { class: 'fl' }, 'All tabs, drawings, alerts, watchlists, themes'), h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => RC.download('rachel-chart-backup-' + RC.fdate(Date.now(), RC.tz.local, 'iso') + '.json', JSON.stringify(RC.store.all()), 'application/json') }, 'Export backup'), fileBtn('Import backup', txt => { const j = JSON.parse(txt); for (const k in j) RC.store.set(k, j[k]); ui.toast('Backup imported. Reloading…'); setTimeout(() => location.reload(), 800); }))],
      [h('span', { class: 'fl' }, 'Start over'), h('button', { class: 'btn danger', onclick: async () => { if (await ui.confirm('Reset RACHEL CHART? This removes your tabs, drawings, alerts and settings on this device.', 'Reset')) { try { Object.keys(localStorage).filter(k => k.startsWith('rc.')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ } location.reload(); } } }, 'Reset app')]),
    sec('Help', [h('span', { class: 'fl' }, 'Keyboard shortcuts'), h('button', { class: 'btn', onclick: () => dlg.shortcuts() }, 'Show shortcuts')], [h('span', { class: 'fl' }, 'Install on this device'), h('button', { class: 'btn', onclick: () => dlg.installHelp() }, 'How to install')]),
    h('p', { class: 'fh' }, 'RACHEL CHART ' + RC.APPV + ' · ' + RC.INDLIST.length + ' indicators · ' + RC.TOOL_ORDER.filter(k => !RC.TOOLS[k].hidden).length + ' drawing tools · ' + RC.CHART_TYPES.length + ' chart types. Market data: Binance, Bybit, OKX, Coinbase, Kraken, Bitget, Gate and Yahoo Finance. Not financial advice.'));
  const names = ['Symbol', 'Status line', 'Scales & lines', 'Canvas', 'Appearance', 'Data', 'App'];
  const tabs = ui.tabs(names, k => [symbolTab, statusTab, scalesTab, canvasTab, appearTab, dataTab, appTab][k]());
  const m = ui.modal({ title: 'Settings', wide: true, cls: 'setdlg', body: tabs, foot: [h('button', { class: 'btn', onclick: () => { S().chart = {}; A.applySettings(); m.body.innerHTML = ''; m.body.append(tabs); tabs.show(0); } }, 'Reset chart style'), h('div', { class: 'sp' }), h('button', { class: 'btn p', onclick: () => m.close() }, 'Done')] });
  if (tabIdx) tabs.show(tabIdx);
};
function fileBtn(label, onText) {
  const inp = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  inp.addEventListener('change', () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { onText(String(r.result)); } catch (e) { ui.toast('That file could not be read: ' + e.message, 'err'); } }; r.readAsText(f); });
  return h('span', null, inp, h('button', { class: 'btn', onclick: () => inp.click() }, label));
}
async function testSources(box) {
  box.innerHTML = '';
  const tests = [['Bybit', 'BYBIT:BTCUSDT'], ['OKX', 'OKX:XAUUSDT.P'], ['Coinbase', 'COINBASE:BTCUSD'], ['Kraken', 'KRAKEN:BTCUSD'], ['Bitget', 'BITGET:XAUUSDT.P'], ['Gate', 'GATE:BTCUSDT'], ['Binance', 'BINANCE:BTCUSDT'], ['Yahoo (stocks/forex)', 'YF:AAPL']];
  for (const [name, key] of tests) {
    const row = h('div', { class: 'srow2' }, h('span', { class: 'fl' }, name), h('span', { class: 'muted' }, 'testing…')); box.append(row);
    (async () => { const t0 = performance.now(); try { const s = await RC.symbols.resolve(key); const ad = RC.EX[s.ex], iv = ad.iv['60'] ? '60' : Object.keys(ad.iv)[0]; const b = await ad.hist(s, iv, Date.now() + 3600e3, 5); row.lastChild.textContent = b.length ? '✓ ' + Math.round(performance.now() - t0) + ' ms' : '✗ no data'; row.lastChild.className = b.length ? 'okc' : 'errc'; } catch (e) { row.lastChild.textContent = '✗ ' + (e.message || e); row.lastChild.className = 'errc'; } })();
  }
}

/* =================== alerts =================== */
dlg.alert = function (c, o) {
  o = o || {}; if (!c || !c.sym) return;
  const d = o.drawing, last = c.bars.length ? c.bars[c.bars.length - 1].c : 0;
  const a = o.edit ? RC.clone(o.edit) : { id: RC.uid(), sym: c.sym.key, symS: c.sym.s, src: d ? 'drawing' : 'price', did: d ? d.id : null, dtool: d ? d.tool : null, op: 'cross', v: o.price != null ? +o.price.toFixed(c.prec()) : +last.toFixed(c.prec()), trig: 'once', exp: '', msg: '', sound: true, notify: true, on: true, created: Date.now(), iv: c.cfg.iv };
  const box = h('div', { class: 'grid2' });
  box.append(h('span', { class: 'fl' }, 'Symbol'), h('b', null, a.symS), h('span', { class: 'fl' }, 'Condition'), h('span', null, a.src === 'drawing' ? (RC.TOOLS[a.dtool] || {}).name || 'Drawing' : 'Price'));
  box.append(h('span', { class: 'fl' }, ''), ui.sel(a.op, [['cross', 'Crossing'], ['up', 'Crossing up'], ['down', 'Crossing down'], ['gt', 'Greater than'], ['lt', 'Less than']], v => { a.op = v; }));
  if (a.src === 'price') box.append(h('span', { class: 'fl' }, 'Value'), ui.num(a.v, v => { a.v = v; }, { step: 'any' }));
  box.append(h('span', { class: 'fl' }, 'Trigger'), ui.sel(a.trig, [['once', 'Only once'], ['bar', 'Once per bar'], ['every', 'Every time']], v => { a.trig = v; }));
  box.append(h('span', { class: 'fl' }, 'Expires'), (() => { const i = h('input', { class: 'inp sm', type: 'datetime-local', value: a.exp ? RC.fdate(a.exp, RC.tz.local, 'isot') : '' }); i.addEventListener('change', () => { a.exp = i.value ? new Date(i.value).getTime() : ''; }); return i; })());
  box.append(h('span', { class: 'fl' }, 'Message'), ui.txt(a.msg, v => { a.msg = v; }, a.symS + ' alert'));
  box.append(h('span', { class: 'fl' }, 'Play sound'), ui.chk(a.sound, v => { a.sound = v; }), h('span', { class: 'fl' }, 'Browser notification'), ui.chk(a.notify, v => { a.notify = v; }));
  const m = ui.modal({ title: o.edit ? 'Edit alert' : 'Create alert', body: h('div', { class: 'col' }, box, h('p', { class: 'fh' }, 'Alerts run while RACHEL CHART is open on this device (it can stay in the background).')), foot: [h('div', { class: 'sp' }), h('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'), h('button', { class: 'btn p', onclick: () => { if (a.notify && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => { }); RC.alerts.save(a); m.close(); ui.toast('Alert ' + (o.edit ? 'saved' : 'created') + ' for ' + a.symS); } }, o.edit ? 'Save' : 'Create')] });
};

/* =================== layouts =================== */
dlg.layouts = function (saveNow) {
  const A = app(), L = RC.store.get('layouts', []), list = h('div', { class: 'col' });
  const save = async () => { const n = await ui.prompt('Save layout as', A.tab().name); if (!n) return; const t = A.tab(); t.charts = A.charts.map(c => c.cfg); L.push({ id: RC.uid(), name: n, at: Date.now(), tab: RC.clone(t) }); RC.store.set('layouts', L); draw(); ui.toast('Layout saved'); };
  const draw = () => {
    list.innerHTML = ''; if (!L.length) list.append(h('p', { class: 'muted' }, 'No saved layouts yet. Save the current tab to reuse it later. There is no limit.'));
    L.forEach((x, k) => list.append(h('div', { class: 'srow2 lrow' }, h('b', { class: 'fl' }, x.name), h('span', { class: 'muted' }, (x.tab.charts || []).length + ' chart' + ((x.tab.charts || []).length > 1 ? 's' : '') + ' · ' + RC.fdate(x.at, RC.tz.local, 'date')),
      h('button', { class: 'btn sm p', onclick: () => { const t = RC.clone(x.tab); t.id = RC.uid(); t.name = x.name; t.charts.forEach(cc => (cc.inds || []).forEach(i => { i.uid = RC.uid(); })); A.ws.tabs.push(t); A.openTab(t.id); m.close(); } }, 'Open'),
      h('button', { class: 'ib', title: 'Rename', onclick: async () => { const n = await ui.prompt('Rename layout', x.name); if (n) { x.name = n; RC.store.set('layouts', L); draw(); } } }, ui.ico('pen')),
      h('button', { class: 'ib', title: 'Delete', onclick: () => { L.splice(k, 1); RC.store.set('layouts', L); draw(); } }, ui.ico('trash')))));
  };
  const m = ui.modal({ title: 'Layouts', body: h('div', { class: 'col' }, h('div', { class: 'row wrap' }, h('button', { class: 'btn p', onclick: save }, 'Save current tab'), h('button', { class: 'btn', onclick: () => RC.download('rachel-layouts.json', JSON.stringify(L, null, 1), 'application/json') }, 'Export'), fileBtn('Import', txt => { const j = JSON.parse(txt); if (Array.isArray(j)) { L.push(...j); RC.store.set('layouts', L); draw(); } })), list) });
  draw(); if (saveNow) save();
};

/* =================== small dialogs =================== */
dlg.goto = function (c) {
  if (!c) return; const i = h('input', { class: 'inp', type: 'datetime-local', value: RC.fdate(Date.now() - 7 * 864e5, c.tz, 'isot') });
  const go = async () => {
    const v = i.value; if (!v) return; const [ymd, hm] = v.split('T'), [y, mo, d] = ymd.split('-').map(Number), [hh, mi] = (hm || '00:00').split(':').map(Number), g = Date.UTC(y, mo - 1, d, hh, mi), t = g - RC.tz.offset(g, c.tz);
    m.close(); let guard = 0;
    while (c.bars.length && c.bars[0].t > t && c.feed && !c.feed.done && guard++ < 25) { ui.toast('Loading older history…', 'info', 1200); await c.feed.more(); }
    const k = c.t2i(t); c.ri = k + c.vis().n / 2; c._clampView(); c.render(true); c._viewChanged();
  };
  const m = ui.modal({ title: 'Go to', body: h('div', { class: 'col' }, i, h('p', { class: 'fh' }, 'Time zone: ' + RC.tz.label(c.tz))), foot: [h('div', { class: 'sp' }), h('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'), h('button', { class: 'btn p', onclick: go }, 'Go to')] });
};
dlg.quickInterval = function (c, first) {
  const inp = h('input', { class: 'inp big qiv', value: first || '', placeholder: '5, 15, 1h, 4h, 1D, 1W…' });
  const hint = h('div', { class: 'fh' });
  const upd = () => { const v = inp.value.trim(); hint.textContent = v ? 'Change interval to ' + IV.long(IV.norm(/^\d+$/.test(v) ? v : v)) : ''; };
  const m = ui.modal({ title: 'Change interval', cls: 'qdlg', body: h('div', { class: 'col' }, inp, hint) });
  inp.addEventListener('input', upd); upd();
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const v = inp.value.trim(); if (v) c.setInterval(IV.norm(v)); m.close(); } });
  setTimeout(() => { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 30);
};
dlg.shortcuts = function () {
  const rows = [['Type any letter', 'Symbol search'], ['Type a number', 'Change interval'], ['/', 'Indicators'], ['Ctrl+K', 'Symbol search'], ['Alt+T', 'Trend line'], ['Alt+H', 'Horizontal line'], ['Alt+J', 'Horizontal ray'], ['Alt+V', 'Vertical line'], ['Alt+C', 'Cross line'], ['Alt+F', 'Fib retracement'], ['Alt+Shift+R', 'Rectangle'], ['Shift (while drawing)', 'Snap angle to 45°'], ['Ctrl (while drawing)', 'Strong magnet'], ['Ctrl/Alt + drag', 'Clone drawing'], ['Delete', 'Remove selected drawing'], ['Esc', 'Cancel tool / deselect'], ['Ctrl+Z / Ctrl+Y', 'Undo / redo'], ['Alt+R', 'Reset chart view'], ['Alt+L', 'Log scale'], ['Alt+P', 'Percent scale'], ['Alt+I', 'Invert scale'], ['Alt+A', 'Create alert'], ['Alt+W', 'Add to watchlist'], ['Alt+S', 'Snapshot'], ['← →', 'Scroll (Shift = 10 bars)'], ['↑ ↓', 'Zoom'], ['Shift+→', 'Replay: next bar'], ['Shift+F', 'Fullscreen'], ['Mouse wheel', 'Zoom · Shift+wheel scrolls'], ['Drag price scale', 'Scale price · double-click resets'], ['Drag time scale', 'Scale time'], ['Long press (touch)', 'Crosshair']];
  ui.modal({ title: 'Keyboard & mouse shortcuts', body: h('div', { class: 'kb' }, rows.map(([k, v]) => h('div', { class: 'kbr' }, h('kbd', null, k), h('span', null, v)))) });
};
dlg.installHelp = function () {
  ui.modal({ title: 'Install RACHEL CHART', body: h('div', { class: 'col steps' },
    h('div', null, h('b', null, 'Android (Chrome or Edge)'), h('p', null, 'Open the site, tap ⋮ (menu), then “Install app” or “Add to Home screen”.')),
    h('div', null, h('b', null, 'iPhone or iPad (Safari)'), h('p', null, 'Tap the Share button, then “Add to Home Screen”.')),
    h('div', null, h('b', null, 'Windows or Mac (Chrome or Edge)'), h('p', null, 'Click the install icon at the right of the address bar, or menu → “Install RACHEL CHART”.')),
    h('p', { class: 'fh' }, 'Installing needs the hosted https version of the app (for example your Cloudflare link). Your tabs, drawings and alerts are saved on each device; use Settings → App → Export backup to move them.')) });
};
dlg.welcome = function () {
  const m = ui.modal({ title: 'Welcome to RACHEL CHART', body: h('div', { class: 'col steps' },
    h('p', null, 'Your own charting platform: every chart type, ' + RC.INDLIST.length + ' indicators and ' + RC.TOOL_ORDER.filter(k => !RC.TOOLS[k].hidden).length + ' drawing tools, with no limits on tabs, charts, indicators or drawings.'),
    h('div', null, h('b', null, 'Find any market'), h('p', null, 'Start typing on the chart, or use the search box. Crypto from 7 exchanges streams live. Type XAUUSD for live gold. Stocks, forex, indices and futures work once the app runs with its data proxy.')),
    h('div', null, h('b', null, 'Make it yours'), h('p', null, 'Settings → Appearance changes every color and font. Right-click (or long-press) the chart for quick actions.'))),
    foot: [h('button', { class: 'btn', onclick: () => { m.close(); dlg.shortcuts(); } }, 'Shortcuts'), h('div', { class: 'sp' }), h('button', { class: 'btn p', onclick: () => m.close() }, 'Start charting')] });
};
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
