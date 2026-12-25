/* RACHEL CHART — application shell: settings, workspace (tabs, layouts, sync), toolbars, keyboard, install */
(function (RC) {
'use strict';
const h = RC.h, ui = RC.ui, IV = RC.IV;
const APPV = RC.APPV = '2026.12.25.2';

/* =================== settings =================== */
const S = RC.S = RC.merge(RC.settingsDefaults(), RC.store.get('settings', {}) || {});
let styleCache = null;
const app = RC.app = new RC.Emitter();
app.style = () => styleCache || (styleCache = (() => { const st = RC.chartStyle(S); const u = RC.uiColors(S); if (!st.crosshair.label) st.crosshair.label = RC.color.lum(u.bg) < 0.5 ? '#363a45' : '#131722'; return st; })());
app.saveSettings = RC.debounce(() => RC.store.set('settings', S), 250);
app.applySettings = function () { styleCache = null; RC.fmt.sep = !!S.sepThousands; RC.applyTheme(S); RC.bus.emit('style'); app.saveSettings(); for (const c of app.charts) { c._lsig = null; c.render(true); } };
RC.fmt.sep = !!S.sepThousands;

/* =================== workspace =================== */
const DEF_CHART = (sym, iv) => ({ symbol: sym || 'BYBIT:BTCUSDT', iv: iv || '60', type: 'candles', inds: [{ uid: RC.uid(), id: 'vol', inp: {}, st: {}, vis: true, pane: 'main' }], panes: [{ id: 'main', h: 3 }] });
function defaultWS() {
  const VPI = () => ({ uid: RC.uid(), id: 'vrvp', inp: {}, st: {}, vis: true, pane: 'main' });
  const b = DEF_CHART('BYBIT:BTCUSDT', '60'); b.inds.push(VPI());
  const t1 = { id: RC.uid(), name: 'Bitcoin', layout: '1', sync: { sym: false, iv: false, cross: true, time: false }, act: 0, charts: [b] };
  const g = DEF_CHART('OKX:XAUUSDT.P', '15'); g.inds.push({ uid: RC.uid(), id: 'ema', inp: { len: 50 }, st: {}, vis: true, pane: 'main' }, { uid: RC.uid(), id: 'ema', inp: { len: 200 }, st: { pl: { ma: { c: '#FF9800' } } }, vis: true, pane: 'main' }, VPI());
  const t2 = { id: RC.uid(), name: 'Gold', layout: '1', sync: { sym: false, iv: false, cross: true, time: false }, act: 0, charts: [g] };
  const t3 = { id: RC.uid(), name: 'Markets', layout: '4', sync: { sym: false, iv: true, cross: true, time: false }, act: 0, charts: [DEF_CHART('YF:^GSPC', '1D'), DEF_CHART('YF:EURUSD=X', '1D'), DEF_CHART('YF:DX-Y.NYB', '1D'), DEF_CHART('YF:GC=F', '1D')] };
  return { v: 1, active: t1.id, tabs: [t1, t2, t3] };
}
let ws = RC.store.get('ws', null);
const freshWS = !ws || !ws.tabs || !ws.tabs.length;
if (freshWS) ws = defaultWS();
const VP_IDS = ['vrvp', 'svp', 'aavp'];
let vpAdded = false;
if (freshWS) RC.store.set('mig.vp1', true);
else if (!RC.store.get('mig.vp1', false)) {
  for (const t of ws.tabs) {
    const cfg = t.charts && t.charts[Math.min(t.act || 0, t.charts.length - 1)]; if (!cfg) continue;
    cfg.inds = cfg.inds || []; if (cfg.inds.some(i => VP_IDS.includes(i.id))) continue;
    cfg.inds.push({ uid: RC.uid(), id: 'vrvp', inp: {}, st: {}, vis: true, pane: 'main' }); vpAdded = true;
  }
  RC.store.set('mig.vp1', true); RC.store.set('ws', ws);
}
if (!RC.store.get('mig.auto1', false)) {   // older versions could save a stretched manual price scale; start everyone on auto-fit
  for (const t of ws.tabs) for (const cfg of t.charts || []) for (const pn of cfg.panes || []) { delete pn.auto; delete pn.lo; delete pn.hi; }
  RC.store.set('mig.auto1', true); RC.store.set('ws', ws);
}
app.ws = ws;
app.saveWS = RC.debounce(() => { const tab = app.tab(); if (tab) tab.charts = app.charts.map(c => c.cfg); RC.store.set('ws', ws); }, 500);
app.tab = () => ws.tabs.find(t => t.id === ws.active) || ws.tabs[0];
app.charts = []; app.active = null; app.tool = null;

const LAYOUTS = {
  '1': { n: 1, c: '1fr', r: '1fr' }, '2h': { n: 2, c: '1fr 1fr', r: '1fr' }, '2v': { n: 2, c: '1fr', r: '1fr 1fr' }, '3h': { n: 3, c: '1fr 1fr 1fr', r: '1fr' }, '3v': { n: 3, c: '1fr', r: '1fr 1fr 1fr' },
  '3l': { n: 3, c: '2fr 1fr', r: '1fr 1fr', span: [[1, 2]] }, '3t': { n: 3, c: '1fr 1fr', r: '2fr 1fr', span: [[2, 1]] }, '4': { n: 4, c: '1fr 1fr', r: '1fr 1fr' }, '4h': { n: 4, c: 'repeat(4,1fr)', r: '1fr' },
  '4l': { n: 4, c: '2fr 1fr', r: '1fr 1fr 1fr', span: [[1, 3]] }, '5': { n: 5, c: '2fr 1fr 1fr', r: '1fr 1fr', span: [[1, 2]] }, '6': { n: 6, c: 'repeat(3,1fr)', r: '1fr 1fr' }, '6v': { n: 6, c: '1fr 1fr', r: 'repeat(3,1fr)' },
  '8': { n: 8, c: 'repeat(4,1fr)', r: '1fr 1fr' }, '9': { n: 9, c: 'repeat(3,1fr)', r: 'repeat(3,1fr)' }, '12': { n: 12, c: 'repeat(4,1fr)', r: 'repeat(3,1fr)' }, '16': { n: 16, c: 'repeat(4,1fr)', r: 'repeat(4,1fr)' }
};
app.LAYOUTS = LAYOUTS;

/* =================== tabs =================== */
function renderTabs() {
  const box = RC.$('#tabs'); box.innerHTML = '';
  for (const t of ws.tabs) {
    const b = h('div', { class: 'tab' + (t.id === ws.active ? ' on' : ''), draggable: 'true', title: t.name },
      h('span', { class: 'tn' }, t.name), h('button', { class: 'tc', title: 'Close tab', onclick: e => { e.stopPropagation(); app.closeTab(t.id); } }, '×'));
    b.addEventListener('click', () => app.openTab(t.id));
    b.addEventListener('dblclick', () => app.renameTab(t.id));
    b.addEventListener('contextmenu', e => { e.preventDefault(); ui.menu({ x: e.clientX, y: e.clientY }, [{ label: 'Rename', on: () => app.renameTab(t.id) }, { label: 'Duplicate', on: () => app.dupTab(t.id) }, { label: 'Close', on: () => app.closeTab(t.id) }, { sep: 1 }, { label: 'Close other tabs', on: () => { ws.tabs = ws.tabs.filter(x => x.id === t.id); app.openTab(t.id); } }]); });
    b.addEventListener('dragstart', e => { e.dataTransfer.setData('text/rc-tab', t.id); });
    b.addEventListener('dragover', e => e.preventDefault());
    b.addEventListener('drop', e => { e.preventDefault(); const id = e.dataTransfer.getData('text/rc-tab'); const a = ws.tabs.findIndex(x => x.id === id), z = ws.tabs.findIndex(x => x.id === t.id); if (a < 0 || z < 0 || a === z) return; const [m] = ws.tabs.splice(a, 1); ws.tabs.splice(z, 0, m); renderTabs(); app.saveWS(); });
    box.append(b);
  }
  const mt = RC.$('#mtab'); if (mt) mt.textContent = app.tab().name;
}
app.openTab = function (id) {
  const cur = app.tab(); if (cur && app.charts.length) cur.charts = app.charts.map(c => c.cfg);
  ws.active = id; renderTabs(); buildGrid(); app.saveWS(); app.emit('tab');
};
app.addTab = function (cfg) {
  const base = app.active ? app.active.cfg : DEF_CHART();
  const t = { id: RC.uid(), name: 'Tab ' + (ws.tabs.length + 1), layout: '1', sync: { sym: false, iv: false, cross: true, time: false }, act: 0, charts: [cfg || DEF_CHART(base.symbol, base.iv)] };
  ws.tabs.push(t); app.openTab(t.id);
};
app.closeTab = async function (id) {
  if (ws.tabs.length === 1) { ui.toast('This is your only tab'); return; }
  const k = ws.tabs.findIndex(t => t.id === id); if (k < 0) return;
  ws.tabs.splice(k, 1); if (ws.active === id) { ws.active = ws.tabs[Math.max(0, k - 1)].id; app.charts.forEach(c => c.destroy()); app.charts = []; buildGrid(); }
  renderTabs(); app.saveWS();
};
app.renameTab = async function (id) { const t = ws.tabs.find(x => x.id === id); if (!t) return; const n = await ui.prompt('Rename tab', t.name); if (n && n.trim()) { t.name = n.trim().slice(0, 40); renderTabs(); app.saveWS(); } };
app.dupTab = function (id) { const t = ws.tabs.find(x => x.id === id); if (!t) return; if (t.id === ws.active) t.charts = app.charts.map(c => c.cfg); const n = RC.clone(t); n.id = RC.uid(); n.name = t.name + ' copy'; n.charts.forEach(c => c.inds.forEach(i => { i.uid = RC.uid(); })); ws.tabs.push(n); app.openTab(n.id); };

/* =================== chart grid =================== */
function buildGrid() {
  const tab = app.tab(), L = LAYOUTS[tab.layout] || LAYOUTS['1'], grid = RC.$('#grid');
  for (const c of app.charts) c.destroy(); app.charts = []; grid.innerHTML = '';
  grid.style.gridTemplateColumns = L.c; grid.style.gridTemplateRows = L.r; grid.dataset.n = L.n;
  while (tab.charts.length < L.n) { const b = tab.charts[tab.charts.length - 1] || DEF_CHART(); tab.charts.push(DEF_CHART(b.symbol, b.iv)); }
  for (let k = 0; k < L.n; k++) {
    const cell = h('div', { class: 'cell', data: { k } }), host = h('div', { class: 'chost' }); cell.append(host);
    if (L.span && L.span[0] && k === 0) { const [cs, rs] = L.span[0]; if (cs > 1) cell.style.gridColumn = 'span ' + cs; if (rs > 1) cell.style.gridRow = 'span ' + rs; }
    grid.append(cell);
    const ch = new RC.Chart(host, tab.charts[k], app); ch.cell = cell; ch.k = k; wire(ch); app.charts.push(ch);
  }
  setActive(app.charts[Math.min(tab.act || 0, app.charts.length - 1)]);
  renderChips();
}
function renderChips() {
  const box = RC.$('#chips'); if (!box) return; box.innerHTML = ''; if (app.charts.length < 2) { box.hidden = true; return; } box.hidden = false;
  app.charts.forEach((c, k) => box.append(h('button', { class: c === app.active ? 'on' : '', onclick: () => setActive(c) }, (c.sym ? c.sym.s : '…') + ' ' + IV.label(c.cfg.iv))));
}
function setActive(ch) {
  if (!ch) return; const prev = app.active; app.active = ch;
  for (const c of app.charts) c.cell.classList.toggle('act', c === ch && app.charts.length > 1), c.cell.classList.toggle('shown', c === ch);
  const tab = app.tab(); tab.act = app.charts.indexOf(ch);
  if (prev !== ch) { app.emit('active', ch); refreshToolbar(); floatBar(); replayBar(); renderChips(); }
}
app.setActive = setActive;
function wire(ch) {
  ch.on('active', () => setActive(ch));
  ch.on('change', () => app.saveWS());
  ch.on('symbol', s => { if (ch === app.active) { refreshToolbar(); app.emit('symbol', s); } renderChips(); const t = app.tab(); if (t.sync.sym && !ch._syncSym) for (const c of app.charts) if (c !== ch) { c._syncSym = true; c.setSymbol(s.key).finally(() => { c._syncSym = false; }); } RC.recent.add(s.key); });
  ch.on('interval', iv => { if (ch === app.active) refreshToolbar(); renderChips(); const t = app.tab(); if (t.sync.iv && !ch._syncIv) for (const c of app.charts) if (c !== ch) { c._syncIv = true; c.setInterval(iv); c._syncIv = false; } });
  ch.on('type', () => { if (ch === app.active) refreshToolbar(); });
  ch.on('cross', ev => { const t = app.tab(); if (t.sync.cross) for (const c of app.charts) if (c !== ch) c.extCross(ev.t); if (ch === app.active) app.emit('cross', ev); });
  ch.on('view', ev => { const t = app.tab(); if (t.sync.time) for (const c of app.charts) if (c !== ch) c.syncView(ev.t, ev.sp); });
  ch.on('context', inf => chartMenu(ch, inf));
  ch.on('indsettings', ind => RC.dlg.indSettings(ch, ind));
  ch.on('indmenu', o => indMenu(ch, o.ind, o));
  ch.on('dsettings', d => RC.dlg.drawSettings(ch, d));
  ch.on('dselect', () => { if (ch === app.active) floatBar(); });
  ch.on('drawings', () => { if (ch === app.active) { floatBar(); app.emit('drawings'); } });
  ch.on('inds', () => { if (ch === app.active) app.emit('inds'); });
  ch.on('tool-done', () => { if (!S.stayDrawing) app.setTool(null); });
  ch.on('pick-symbol', () => RC.dlg.symbolSearch({ chart: ch }));
  ch.on('replay', () => { if (ch === app.active) replayBar(); });
  ch.on('data', k => { if (ch === app.active) app.emit('data', k); if (k === 'reset' && ch._pendingRange) applyRange(ch); });
  ch.on('bar', () => RC.alerts && RC.alerts.onBar && RC.alerts.onBar(ch));
}
app.setLayout = function (code) { const t = app.tab(); t.charts = app.charts.map(c => c.cfg); t.layout = code; buildGrid(); app.saveWS(); };

/* =================== tools =================== */
app.setTool = function (id) {
  app.tool = id && RC.TOOLS[id] ? id : null;
  if (id && RC.TOOLS[id]) { const g = RC.TOOL_GROUPS.find(x => x[2].includes(id)); if (g) { S.lastTool = S.lastTool || {}; S.lastTool[g[0]] = id; app.saveSettings(); } }
  for (const c of app.charts) if (c.dm && !app.tool && c.dm.creating) { c.dm.creating = null; c.render(); }
  renderDrawbar(); app.emit('tool', app.tool);
};
app.setCursor = function (c) { S.cursor = c; app.tool = null; app.saveSettings(); renderDrawbar(); for (const ch of app.charts) ch.renderOverlay(); };

/* =================== toolbar =================== */
const tb = {};
function tbtn(icon, label, title, on, cls) { const b = h('button', { class: 'tb' + (cls ? ' ' + cls : ''), title: title || label || '', onclick: on }, icon ? ui.ico(icon) : null, label ? h('span', { class: 'tl' }, label) : null); return b; }
function buildToolbar() {
  const bar = RC.$('#toolbar'); bar.innerHTML = '';
  tb.sym = h('button', { class: 'tb sym', title: 'Symbol search (type any symbol)', onclick: () => RC.dlg.symbolSearch({ chart: app.active }) }, ui.ico('search'), h('b', { class: 'symt' }, '…'), h('span', { class: 'symx' }));
  tb.cmp = tbtn('plus', null, 'Compare or add symbol', () => RC.dlg.symbolSearch({ chart: app.active, mode: 'compare' }));
  tb.ivs = h('div', { class: 'ivs' });
  tb.ivMore = tbtn('down', null, 'All intervals', e => intervalMenu(e.currentTarget));
  tb.type = h('button', { class: 'tb', title: 'Chart type', onclick: e => typeMenu(e.currentTarget) });
  tb.ind = tbtn('fx', 'Indicators', 'Indicators, metrics and strategies ( / )', () => RC.dlg.indicators(app.active));
  tb.vp = tbtn('vprofile', 'Profile', 'Volume profile', e => vpMenu(e.currentTarget));
  tb.alert = tbtn('alarm', 'Alert', 'Create alert (Alt+A)', () => RC.dlg.alert(app.active));
  tb.replay = tbtn('replay', 'Replay', 'Bar Replay', () => toggleReplay());
  tb.undo = tbtn('undo', null, 'Undo (Ctrl+Z)', () => app.undo()); tb.redo = tbtn('redo', null, 'Redo (Ctrl+Y)', () => app.redo());
  tb.layout = tbtn('grid', null, 'Chart layout and sync', e => layoutMenu(e.currentTarget));
  tb.shot = tbtn('camera', null, 'Take a snapshot', e => shotMenu(e.currentTarget));
  tb.full = tbtn('full', null, 'Fullscreen (Shift+F)', () => toggleFull());
  tb.set = tbtn('gear', null, 'Chart settings', () => RC.dlg.settings());
  tb.more = tbtn('more', null, 'More', e => moreMenu(e.currentTarget), 'mobi');
  bar.append(tb.sym, tb.cmp, h('i', { class: 'vsep' }), tb.ivs, tb.ivMore, h('i', { class: 'vsep' }), tb.type, h('i', { class: 'vsep' }), tb.ind, tb.vp, tb.alert, tb.replay, h('i', { class: 'vsep dsk' }), tb.undo, tb.redo, h('div', { class: 'sp' }), tb.layout, tb.shot, tb.full, tb.set, tb.more);
  for (const k of ['undo', 'redo', 'layout', 'shot', 'full', 'cmp', 'ind', 'alert', 'replay', 'set']) tb[k].classList.add('dsk');
}
function refreshToolbar() {
  const c = app.active; if (!c || !tb.sym) return;
  RC.$('.symt', tb.sym).textContent = c.sym ? c.sym.s : (c.cfg.symbol || '').split(':').pop();
  RC.$('.symx', tb.sym).textContent = c.sym ? (c.sym.ex === 'YF' ? (c.sym.exch || 'Yahoo') : RC.EX[c.sym.ex].name) : '';
  tb.ivs.innerHTML = '';
  const favs = S.favIntervals.slice(); if (!favs.includes(c.cfg.iv)) favs.push(c.cfg.iv);
  favs.sort((a, b) => IV.cmp(a, b)).forEach(iv => tb.ivs.append(h('button', { class: 'tb iv' + (iv === c.cfg.iv ? ' on' : ''), title: IV.long(iv), onclick: () => c.setInterval(iv) }, IV.label(iv))));
  tb.type.innerHTML = ''; tb.type.append(ui.ico(ui.TYPE_ICON[c.cfg.type] || 'candles'), h('span', { class: 'tl tlt' }, (RC.CHART_TYPES.find(t => t.id === c.cfg.type) || {}).name || ''));
  tb.replay.classList.toggle('on', !!(c.replay || c.selectingReplay));
  tb.vp.classList.toggle('on', c.inds.some(i => VP_IDS.includes(i.def.id)));
}
function vpMenu(anchor) {
  const c = app.active; if (!c) return;
  const has = id => c.inds.find(i => i.def.id === id), any = () => has('vrvp') || has('svp') || has('aavp');
  const tog = id => { const x = has(id); if (x) c.removeIndicator(x.uid); else c.addIndicator(id); refreshToolbar(); };
  ui.menu(anchor, [
    { head: 'Volume profile' },
    { label: 'Visible range (VPVR)', checked: !!has('vrvp'), on: () => tog('vrvp') },
    { label: 'Session (daily, with naked POCs)', checked: !!has('svp'), on: () => tog('svp') },
    { label: 'Auto anchored', checked: !!has('aavp'), on: () => tog('aavp') },
    { sep: 1 },
    { label: 'Fixed range: draw on chart', icon: 'vprofile', on: () => app.setTool('fixedvp') },
    { label: 'Anchored: click a starting bar', icon: 'vprofile', on: () => app.setTool('anchoredvp') },
    { sep: 1 },
    { label: 'Profile settings…', icon: 'gear', disabled: !any(), on: () => RC.dlg.indSettings(c, any()) }]);
}
app.vpMenu = vpMenu;
function intervalMenu(anchor) {
  const c = app.active, items = [];
  for (const [g, list] of IV.groups) {
    items.push({ head: g });
    for (const iv of list) {
      const fav = S.favIntervals.includes(iv);
      items.push({ label: IV.long(iv), checked: iv === c.cfg.iv, on: () => c.setInterval(iv), right: h('span', { class: 'star' + (fav ? ' on' : ''), title: fav ? 'Remove from favorites' : 'Add to favorites', onclick: e => { e.stopPropagation(); S.favIntervals = fav ? S.favIntervals.filter(x => x !== iv) : S.favIntervals.concat(iv); app.saveSettings(); refreshToolbar(); ui.closeMenus(); } }, '★') });
    }
  }
  items.push({ sep: 1 }, { label: 'Custom interval…', icon: 'plus', on: async () => { const v = await ui.prompt('Custom interval', '', { label: 'Examples: 7 (minutes), 90, 2h, 10h, 2D, 5D, 2W, 2M', placeholder: '45' }); if (v) c.setInterval(IV.norm(v)); } });
  ui.menu(anchor, items, { cls: 'ivmenu' });
}
function typeMenu(anchor) {
  const c = app.active, items = []; let g = null;
  for (const t of RC.CHART_TYPES) {
    if (t.g !== g) { g = t.g; items.push({ head: g }); }
    items.push({ label: t.name, icon: ui.TYPE_ICON[t.id], checked: c.cfg.type === t.id, on: () => c.setType(t.id) });
  }
  if (RC.isPriceType(c.cfg.type)) items.push({ sep: 1 }, { label: 'Box size & settings…', icon: 'gear', on: () => RC.dlg.settings(0) });
  ui.menu(anchor, items);
}
function layoutMenu(anchor) {
  const t = app.tab(), cur = t.layout, mk = code => { const L = LAYOUTS[code]; return { label: code === '1' ? '1 chart' : L.n + ' charts' + (code.length > 1 && !/^\d+$/.test(code) ? ' (' + { h: 'columns', v: 'rows', l: 'big left', t: 'big top' }[code.slice(-1)] + ')' : ''), checked: cur === code, on: () => app.setLayout(code) }; };
  const sync = (k, label) => ({ label, checked: !!t.sync[k], keep: true, on: () => { t.sync[k] = !t.sync[k]; app.saveWS(); layoutMenu(anchor); } });
  ui.menu(anchor, [{ head: 'Layout' }].concat(Object.keys(LAYOUTS).map(mk), [{ sep: 1 }, { head: 'Sync in layout' }, sync('sym', 'Symbol'), sync('iv', 'Interval'), sync('cross', 'Crosshair'), sync('time', 'Time'), { sep: 1 }, { label: 'Save layout as…', icon: 'save', on: () => RC.dlg.layouts(true) }, { label: 'Open layout…', icon: 'folder', on: () => RC.dlg.layouts() }]), { cls: 'tall' });
}
function shotMenu(anchor) {
  ui.menu(anchor, [
    { label: 'Download image', icon: 'install', kbd: 'Alt+S', on: () => app.snapshot('download') },
    { label: 'Copy image', icon: 'copy', on: () => app.snapshot('copy') },
    { label: 'Open in new tab', icon: 'link', on: () => app.snapshot('open') }]);
}
function moreMenu(anchor) {
  const c = app.active;
  ui.menu(anchor, [
    { label: 'Compare symbol', icon: 'plus', on: () => RC.dlg.symbolSearch({ chart: c, mode: 'compare' }) },
    { label: 'Undo', icon: 'undo', on: () => app.undo() }, { label: 'Redo', icon: 'redo', on: () => app.redo() },
    { label: 'Layout & sync', icon: 'grid', on: () => layoutMenu(anchor) },
    { label: 'Drawing tools', icon: 'pen', on: () => drawSheet() },
    { label: 'Snapshot', icon: 'camera', on: () => app.snapshot('download') },
    { label: 'Watchlist', icon: 'list', on: () => RC.panels.toggle('watchlist', true) }, { label: 'Alerts', icon: 'bell', on: () => RC.panels.toggle('alerts', true) },
    { label: 'Object tree', icon: 'tree', on: () => RC.panels.toggle('tree', true) }, { label: 'Data window', icon: 'data', on: () => RC.panels.toggle('dataw', true) },
    { label: 'Hotlist', icon: 'fire', on: () => RC.panels.toggle('hot', true) },
    { label: 'Fullscreen', icon: 'full', on: () => toggleFull() }, { label: 'Settings', icon: 'gear', on: () => RC.dlg.settings() }]);
}

/* =================== drawing toolbar (left) =================== */
const CURSORS = [['cross', 'Cross', 'cross'], ['dot', 'Dot', 'dot'], ['arrow', 'Arrow', 'arrow'], ['eraser', 'Eraser', 'eraser']];
function toolItems(g, close) {
  const favs = S.favTools || [];
  return g[2].map(id => { const t = RC.TOOLS[id], fav = favs.includes(id); return { label: t.name, icon: ui.TOOL_ICON[id], kbd: t.key || null, checked: app.tool === id, on: () => { app.setTool(id); if (close) close(); }, right: h('span', { class: 'star' + (fav ? ' on' : ''), onclick: e => { e.stopPropagation(); S.favTools = fav ? favs.filter(x => x !== id) : favs.concat(id); app.saveSettings(); renderDrawbar(); ui.closeMenus(); } }, '★') }; });
}
function renderDrawbar() {
  const bar = RC.$('#drawbar'); if (!bar) return; bar.innerHTML = '';
  const cur = S.cursor || 'cross';
  const cb = h('button', { class: 'db' + (!app.tool ? ' on' : ''), title: 'Cursor', onclick: () => app.setCursor(cur) }, ui.ico((CURSORS.find(c => c[0] === cur) || CURSORS[0])[2]));
  const cmore = h('button', { class: 'dbm', title: 'Cursors', onclick: e => ui.menu(e.currentTarget, CURSORS.map(c => ({ label: c[1], icon: c[2], checked: cur === c[0] && !app.tool, on: () => app.setCursor(c[0]) })), { side: 'right' }) }, '›');
  bar.append(h('div', { class: 'dgrp' }, cb, cmore));
  for (const g of RC.TOOL_GROUPS) {
    const last = (S.lastTool && S.lastTool[g[0]]) || g[2][0], active = g[2].includes(app.tool), id = active ? app.tool : last;
    const b = h('button', { class: 'db' + (active ? ' on' : ''), title: (RC.TOOLS[id] || {}).name || g[1], onclick: () => app.setTool(app.tool === id ? null : id) }, ui.ico(ui.TOOL_ICON[id] || 'trend'));
    const m = h('button', { class: 'dbm', title: g[1], onclick: e => ui.menu(e.currentTarget, toolItems(g), { side: 'right', title: g[1], cls: 'tall' }) }, '›');
    bar.append(h('div', { class: 'dgrp' }, b, m));
  }
  bar.append(h('i', { class: 'hsep' }));
  const act = (icon, title, on, isOn) => h('button', { class: 'db' + (isOn ? ' on' : ''), title, onclick: on }, ui.ico(icon));
  bar.append(act('ruler', 'Measure (Shift+click)', () => app.setTool(app.tool === 'measure' ? null : 'measure'), app.tool === 'measure'));
  bar.append(act('zoom', 'Zoom in', () => app.setTool(app.tool === 'zoombox' ? null : 'zoombox'), app.tool === 'zoombox'));
  bar.append(h('i', { class: 'hsep' }));
  const mg = h('div', { class: 'dgrp' }, act('magnet', 'Magnet: ' + (S.magnet || 'off') + ' (hold Ctrl for strong)', () => { S.magnet = S.magnet === 'off' || !S.magnet ? 'weak' : 'off'; app.saveSettings(); renderDrawbar(); }, S.magnet && S.magnet !== 'off'),
    h('button', { class: 'dbm', onclick: e => ui.menu(e.currentTarget, [['off', 'Magnet off'], ['weak', 'Weak magnet'], ['strong', 'Strong magnet']].map(([k, l]) => ({ label: l, checked: (S.magnet || 'off') === k, on: () => { S.magnet = k; app.saveSettings(); renderDrawbar(); } })), { side: 'right' }) }, '›'));
  bar.append(mg);
  bar.append(act('stay', 'Stay in drawing mode', () => { S.stayDrawing = !S.stayDrawing; app.saveSettings(); renderDrawbar(); }, S.stayDrawing));
  bar.append(act(S.lockAll ? 'lock' : 'unlock', 'Lock all drawings', () => { S.lockAll = !S.lockAll; for (const c of app.charts) if (c.dm) { for (const d of c.dm.list) d.lock = S.lockAll; c.dm.commit(); } app.saveSettings(); renderDrawbar(); }, S.lockAll));
  bar.append(act(S.hideDrawings ? 'eyeoff' : 'eye', S.hideDrawings ? 'Show all drawings' : 'Hide all drawings', () => { S.hideDrawings = !S.hideDrawings; app.saveSettings(); renderDrawbar(); for (const c of app.charts) c.render(); }, S.hideDrawings));
  bar.append(h('button', { class: 'db', title: 'Remove objects', onclick: e => ui.menu(e.currentTarget, [
    { label: 'Remove drawings (' + (app.active && app.active.dm ? app.active.dm.list.length : 0) + ')', icon: 'trash', on: () => app.active.dm.removeAll() },
    { label: 'Remove indicators (' + (app.active ? app.active.inds.length : 0) + ')', icon: 'fx', on: () => { for (const i of app.active.inds.slice()) app.active.removeIndicator(i.uid); } },
    { label: 'Remove drawings & indicators', icon: 'close', on: () => { app.active.dm.removeAll(); for (const i of app.active.inds.slice()) app.active.removeIndicator(i.uid); } }], { side: 'right' }) }, ui.ico('trash')));
  const favs = (S.favTools || []).filter(id => RC.TOOLS[id]);
  if (favs.length) { bar.append(h('i', { class: 'hsep' }), h('div', { class: 'dfav' }, favs.map(id => h('button', { class: 'db sm' + (app.tool === id ? ' on' : ''), title: RC.TOOLS[id].name + ' (favorite)', onclick: () => app.setTool(app.tool === id ? null : id) }, ui.ico(ui.TOOL_ICON[id] || 'trend'))))); }
  const fab = RC.$('#drawfab'); if (fab) fab.classList.toggle('on', !!app.tool);
}
function drawSheet() {
  const items = [];
  for (const g of RC.TOOL_GROUPS) { items.push({ head: g[1] }); items.push(...toolItems(g)); }
  items.push({ sep: 1 }, { label: 'Stay in drawing mode', checked: !!S.stayDrawing, on: () => { S.stayDrawing = !S.stayDrawing; app.saveSettings(); } }, { label: 'Magnet ' + (S.magnet === 'strong' ? '(strong)' : S.magnet === 'weak' ? '(weak)' : 'off'), on: () => { S.magnet = S.magnet === 'off' ? 'weak' : S.magnet === 'weak' ? 'strong' : 'off'; app.saveSettings(); renderDrawbar(); } }, { label: 'Exit drawing mode', icon: 'close', on: () => app.setTool(null) });
  ui.menu({ x: 8, y: 60 }, items, { cls: 'sheet tall', search: true, title: 'Drawing tools' });
}
app.drawSheet = drawSheet;

/* =================== floating drawing toolbar =================== */
function floatBar() {
  RC.$$('.fbar').forEach(x => x.remove());
  const c = app.active; if (!c || !c.dm || !c.dm.sel) return;
  const d = c.dm.byId(c.dm.sel); if (!d) return;
  const t = RC.TOOLS[d.tool] || {}, props = t.props || [], up = patch => c.dm.update(d.id, patch);
  const bar = h('div', { class: 'fbar' });
  if (props.includes('c')) bar.append(ui.colorBtn(d.st.c || '#2962FF', v => up({ st: { c: v } }), 'Line color'));
  if (props.includes('fill')) bar.append(ui.colorBtn(d.st.fill || 'rgba(41,98,255,0.15)', v => up({ st: { fill: v } }), 'Background'));
  if (props.includes('tc')) bar.append(ui.colorBtn(d.st.tc || '#2962FF', v => up({ st: { tc: v } }), 'Text color'));
  if (props.includes('w')) bar.append(ui.widthSel(d.st.w || 1, v => up({ st: { w: v } })));
  if (props.includes('ls')) bar.append(ui.styleSel(d.st.ls || 'solid', v => up({ st: { ls: v } })));
  const b = (icon, title, on, isOn) => h('button', { class: 'ib' + (isOn ? ' on' : ''), title, onclick: on }, ui.ico(icon));
  if (t.text || props.includes('txt')) bar.append(b('text', 'Edit text', () => c.dm.editText(d)));
  bar.append(b('gear', 'Settings', () => RC.dlg.drawSettings(c, d)));
  if (t.alert || t.axis) bar.append(b('alarm', 'Add alert on this drawing', () => RC.dlg.alert(c, { drawing: d })));
  bar.append(b(d.lock ? 'lock' : 'unlock', d.lock ? 'Unlock' : 'Lock', () => up({ lock: !d.lock }), d.lock));
  bar.append(b('copy', 'Clone (or Ctrl+drag)', () => c.dm.clone(d.id)));
  bar.append(b('trash', 'Remove (Del)', () => c.dm.remove(d.id)));
  bar.append(b('more', 'More', e => drawMenu(c, d, e.currentTarget)));
  c.cell.append(bar);
}
app.floatBar = floatBar;
function drawMenu(c, d, anchor) {
  ui.menu(anchor, [
    { label: 'Settings…', icon: 'gear', on: () => RC.dlg.drawSettings(c, d) },
    { label: 'Clone', icon: 'copy', on: () => c.dm.clone(d.id) },
    { label: d.lock ? 'Unlock' : 'Lock', icon: d.lock ? 'unlock' : 'lock', on: () => c.dm.update(d.id, { lock: !d.lock }) },
    { label: d.hide ? 'Show' : 'Hide', icon: d.hide ? 'eye' : 'eyeoff', on: () => c.dm.update(d.id, { hide: !d.hide }) },
    { label: 'Bring to front', on: () => c.dm.order(d.id, true) }, { label: 'Send to back', on: () => c.dm.order(d.id, false) },
    { label: 'Save style as default for ' + (RC.TOOLS[d.tool] || {}).name, icon: 'save', on: () => { S.toolDefaults = S.toolDefaults || {}; S.toolDefaults[d.tool] = RC.clone(d.st); if (d.lv) { S.toolLevels = S.toolLevels || {}; S.toolLevels[d.tool] = RC.clone(d.lv); } app.saveSettings(); ui.toast('Saved as default style'); } },
    { sep: 1 }, { label: 'Remove', icon: 'trash', cls: 'danger', on: () => c.dm.remove(d.id) }]);
}

/* =================== context menus =================== */
function chartMenu(c, inf) {
  if (inf.drawing) { c.dm.select(inf.drawing.d.id); drawMenu(c, inf.drawing.d, { x: inf.cx, y: inf.cy }); return; }
  const price = inf.pane.id === 'main' ? inf.price : null, pr = price != null ? RC.fmt.price(price, c.prec()) : '';
  const m = c.main;
  ui.menu({ x: inf.cx, y: inf.cy }, [
    { label: 'Reset chart view', icon: 'replay', kbd: 'Alt+R', on: () => c.resetView() },
    price != null ? { label: 'Add alert at ' + pr, icon: 'alarm', on: () => RC.dlg.alert(c, { price }) } : null,
    price != null ? { label: 'Draw horizontal line at ' + pr, icon: 'hline', on: () => { const d = c.dm.make('hline', [{ t: c.i2t(inf.i), p: price }], 'main'); c.dm.add(d); } } : null,
    price != null ? { label: 'Copy price ' + pr, icon: 'copy', on: () => RC.copyText(pr).then(ok => ui.toast(ok ? 'Copied ' + pr : 'Copy failed')) } : null,
    { sep: 1 },
    { label: 'Add indicator…', icon: 'fx', kbd: '/', on: () => RC.dlg.indicators(c) },
    { label: 'Chart type', icon: ui.TYPE_ICON[c.cfg.type], sub: () => RC.CHART_TYPES.map(t => ({ label: t.name, checked: c.cfg.type === t.id, on: () => c.setType(t.id) })) },
    { label: 'Scale', icon: 'log', sub: () => [
      { label: 'Auto (fit data)', checked: m.auto, on: () => { m.auto = true; c._savePanes(); c.render(true); } },
      { label: 'Regular', checked: m.mode === 'normal', on: () => { m.mode = 'normal'; c._savePanes(); c.render(true); } },
      { label: 'Logarithmic', kbd: 'Alt+L', checked: m.mode === 'log', on: () => { m.mode = 'log'; m.auto = true; c._savePanes(); c.render(true); } },
      { label: 'Percent', kbd: 'Alt+P', checked: m.mode === 'pct', on: () => { m.mode = 'pct'; m.auto = true; c._savePanes(); c.render(true); } },
      { label: 'Indexed to 100', checked: m.mode === 'idx', on: () => { m.mode = 'idx'; m.auto = true; c._savePanes(); c.render(true); } },
      { label: 'Invert scale', kbd: 'Alt+I', checked: m.inv, on: () => { m.inv = !m.inv; c._savePanes(); c.render(true); } }] },
    { label: S.hideDrawings ? 'Show drawings' : 'Hide drawings', icon: 'eyeoff', on: () => { S.hideDrawings = !S.hideDrawings; app.saveSettings(); renderDrawbar(); for (const x of app.charts) x.render(); } },
    { label: 'Remove all drawings', icon: 'trash', on: () => c.dm.removeAll() },
    { label: 'Remove all indicators', icon: 'trash', on: () => { for (const i of c.inds.slice()) c.removeIndicator(i.uid); } },
    { sep: 1 }, { label: 'Settings…', icon: 'gear', on: () => RC.dlg.settings() }]);
}
function indMenu(c, ind, o) {
  const panes = c.panes.filter(p => p.id !== ind.ic.pane);
  ui.menu({ x: o.x, y: o.y }, [
    { label: 'Settings…', icon: 'gear', on: () => RC.dlg.indSettings(c, ind) },
    { label: ind.ic.vis ? 'Hide' : 'Show', icon: ind.ic.vis ? 'eyeoff' : 'eye', on: () => c.updateIndicator(ind.uid, { vis: !ind.ic.vis }) },
    { label: 'Move to', icon: 'tree', sub: () => [{ label: 'New pane below', on: () => c.moveIndicator(ind.uid, 'new') }, { label: 'Main chart pane', on: () => c.moveIndicator(ind.uid, 'main') }].concat(panes.filter(p => p.id !== 'main').map((p, k) => ({ label: 'Pane ' + (k + 2), on: () => c.moveIndicator(ind.uid, p.id) }))) },
    ind.ic.pane !== 'main' ? { label: 'Move pane up', on: () => c.moveIndicator(ind.uid, 'up') } : null, ind.ic.pane !== 'main' ? { label: 'Move pane down', on: () => c.moveIndicator(ind.uid, 'down') } : null,
    { label: 'Duplicate', icon: 'copy', on: () => c.addIndicator(ind.def.id, { inp: RC.clone(ind.ic.inp), st: RC.clone(ind.ic.st), pane: ind.def.ov ? ind.ic.pane : undefined }) },
    { label: 'Add to favorites', icon: 'star', on: () => { if (!S.favIndicators.includes(ind.def.id)) S.favIndicators.push(ind.def.id); app.saveSettings(); } },
    { sep: 1 }, { label: 'Remove', icon: 'trash', cls: 'danger', on: () => c.removeIndicator(ind.uid) }]);
}

/* =================== replay =================== */
function toggleReplay() { const c = app.active; if (!c) return; if (c.replay || c.selectingReplay) { c.stopReplay(); c.selectingReplay = false; } else { c.selectingReplay = true; ui.toast('Click the chart to choose where the replay starts'); c.render(); } refreshToolbar(); replayBar(); }
function replayBar() {
  RC.$$('.rbar').forEach(x => x.remove()); const c = app.active; if (!c || (!c.replay && !c.selectingReplay)) { refreshToolbar(); return; }
  const r = c.replay, bar = h('div', { class: 'rbar' });
  const b = (icon, title, on, cls) => h('button', { class: 'ib' + (cls ? ' ' + cls : ''), title, onclick: on }, ui.ico(icon));
  bar.append(b('first', 'Select start bar', () => { c.selectingReplay = true; c.replayPause(); ui.toast('Click the chart to choose a new start'); }));
  if (r) {
    bar.append(r.playing ? b('pause', 'Pause', () => c.replayPause()) : b('play', 'Play', () => c.replayPlay(), 'p'));
    bar.append(b('step', 'Forward one bar (Shift+→)', () => c.replayStep(1)));
    bar.append(ui.sel(r.speed, [[3000, '0.3x'], [2000, '0.5x'], [1000, '1x'], [500, '2x'], [300, '3x'], [100, '10x'], [33, '30x']], v => c.replaySpeed(+v)));
    const fb = c.feed ? c.feed.bars : [], cur = fb[r.idx];
    bar.append(h('span', { class: 'rtime' }, cur ? RC.fdate(cur.t, c.tz, IV.parse(c.cfg.iv).intraday ? 'full' : 'fulld') : ''));
  } else bar.append(h('span', { class: 'rtime' }, 'Click a bar to start'));
  bar.append(b('close', 'Exit replay (back to real time)', () => { c.stopReplay(); c.selectingReplay = false; replayBar(); }));
  c.cell.append(bar); refreshToolbar();
}

/* =================== snapshot / fullscreen =================== */
app.snapshot = async function (mode) {
  const cs = app.charts.length > 1 && !RC.isPhone() ? app.charts : [app.active]; if (!cs[0]) return;
  const g = RC.$('#grid').getBoundingClientRect(), dpr = RC.dpr(), canvas = document.createElement('canvas');
  if (cs.length === 1) { const s = cs[0].snapshot(); canvas.width = s.width; canvas.height = s.height; canvas.getContext('2d').drawImage(s, 0, 0); }
  else { canvas.width = Math.round(g.width * dpr); canvas.height = Math.round((g.height + 28) * dpr); const x = canvas.getContext('2d'); x.fillStyle = app.style().bg.c1; x.fillRect(0, 0, canvas.width, canvas.height); for (const c of cs) { const r = c.cell.getBoundingClientRect(), s = c.snapshot(); x.drawImage(s, (r.left - g.left) * dpr, (r.top - g.top) * dpr, r.width * dpr, (r.height) * dpr); } }
  const name = 'RACHEL-CHART-' + (app.active.sym ? app.active.sym.s.replace(/[^A-Za-z0-9]+/g, '') : 'chart') + '-' + RC.fdate(Date.now(), RC.tz.local, 'iso') + '.png';
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (mode === 'copy') { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); ui.toast('Chart image copied'); } catch (e) { RC.download(name, blob); ui.toast('Copy not allowed here, so the image was downloaded'); } }
  else if (mode === 'open') { const u = URL.createObjectURL(blob); const w = window.open(u, '_blank'); if (!w) RC.download(name, blob); }
  else { RC.download(name, blob); ui.toast('Saved ' + name); }
};
function toggleFull() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { ui.toast('Fullscreen is not available here'); } }

/* =================== undo / redo =================== */
app.undo = () => { const c = app.active; if (c && c.dm && c.dm.undo()) return; ui.toast('Nothing to undo'); };
app.redo = () => { const c = app.active; if (c && c.dm && c.dm.redo()) return; ui.toast('Nothing to redo'); };

/* =================== bottom bar =================== */
const RANGES = [['1D', '1', 864e5], ['5D', '5', 5 * 864e5], ['1M', '30', 30.4 * 864e5], ['3M', '60', 91.3 * 864e5], ['6M', '120', 182.6 * 864e5], ['YTD', '1D', 'ytd'], ['1Y', '1D', 365 * 864e5], ['5Y', '1W', 5 * 365 * 864e5], ['All', '1M', 'all']];
function applyRange(c) {
  const r = c._pendingRange; c._pendingRange = null; if (!c.bars.length) return;
  const now = c.bars[c.bars.length - 1].t, from = r === 'all' ? c.bars[0].t : r === 'ytd' ? Date.UTC(new Date().getUTCFullYear(), 0, 1) : now - r;
  const i0 = Math.max(0, c.t2i(from)), n = c.bars.length, m = 4; c.sp = RC.clamp(c.pw / Math.max(5, n - 1 - i0 + m), 0.4, 60); c.ri = n - 1 + m; c._clampView(); c.render(true); c.saveView();
  if (r !== 'all' && from < c.bars[0].t && c.feed && !c.feed.done) c.feed.more();
}
function buildBottom() {
  const bar = RC.$('#bottombar'); bar.innerHTML = '';
  const rg = h('div', { class: 'ranges' }, RANGES.map(([lab, iv, span]) => h('button', { class: 'bb', title: 'Show ' + lab, onclick: () => { const c = app.active; c._pendingRange = span; if (c.cfg.iv === iv && c.bars.length) applyRange(c); else c.setInterval(iv); } }, lab)));
  const go = h('button', { class: 'bb', title: 'Go to date', onclick: () => RC.dlg.goto(app.active) }, ui.ico('calendar'));
  const clock = h('button', { class: 'bb clock', title: 'Time zone', onclick: e => tzMenu(e.currentTarget) });
  const sc = k => h('button', { class: 'bb sc', data: { k }, title: { pct: 'Percent scale (Alt+P)', log: 'Log scale (Alt+L)', auto: 'Auto scale' }[k], onclick: () => { const c = app.active, m = c.main; if (k === 'auto') m.auto = !m.auto; else m.mode = m.mode === k ? 'normal' : k; if (k !== 'auto') m.auto = true; c._savePanes(); c.render(true); c.emit('change'); refreshBottom(); } }, { pct: '%', log: 'log', auto: 'auto' }[k]);
  bar.append(rg, go, h('div', { class: 'sp' }), h('span', { id: 'netstat', class: 'net' }), clock, sc('pct'), sc('log'), sc('auto'));
  const tick = () => { const z = RC.tz.resolve(S.tz, app.active && app.active.sym), lab = RC.tz.label(z), m = lab.match(/\(([^)]+)\)/); clock.textContent = RC.fdate(Date.now(), z, 'times') + ' ' + (m ? m[1] : lab); };
  tick(); setInterval(tick, 1000);
}
function refreshBottom() { const c = app.active; if (!c) return; for (const b of RC.$$('#bottombar .sc')) { const k = b.dataset.k, m = c.main; b.classList.toggle('on', k === 'auto' ? m.auto : m.mode === k); } }
function tzMenu(anchor) { ui.menu(anchor, [['local', 'Local · ' + RC.tz.label(RC.tz.local)], ['exchange', 'Exchange'], ['UTC', 'UTC']].concat(RC.tz.list.filter(z => z !== 'UTC').map(z => [z, RC.tz.label(z)])).map(([v, l]) => ({ label: l, checked: S.tz === v, on: () => { S.tz = v; app.applySettings(); for (const c of app.charts) { c._rebuild(); c.recalc(true); c.render(true); } } })), { search: true, cls: 'tall' }); }
app.on('active', refreshBottom); app.on('symbol', refreshBottom);
app.on('inds', () => refreshToolbar());

/* =================== keyboard =================== */
function typing(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); }
function bindKeys() {
  document.addEventListener('keydown', e => {
    if (typing(e) || ui.hasModal()) return;
    const c = app.active; if (!c) return;
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (c.dm && c.dm.onKey(e)) { e.preventDefault(); if (k === 'Escape') app.setTool(null); return; }
    if (k === 'Escape') { if (app.tool) app.setTool(null); if (c.selectingReplay) { c.selectingReplay = false; replayBar(); } return; }
    if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) app.redo(); else app.undo(); return; }
    if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); app.redo(); return; }
    if (mod && (k === 'k' || k === 'K')) { e.preventDefault(); RC.dlg.symbolSearch({ chart: c }); return; }
    if (e.altKey) {
      const map = { t: 'trendline', h: 'hline', j: 'hray', v: 'vline', c: 'crossline', f: 'fib' }, kk = k.toLowerCase();
      if (e.shiftKey && kk === 'r') { e.preventDefault(); app.setTool('rect'); return; }
      if (map[kk] && !e.shiftKey) { e.preventDefault(); app.setTool(map[kk]); return; }
      if (kk === 'r') { e.preventDefault(); c.resetView(); return; }
      if (kk === 'l' || kk === 'p' || kk === 'i') { e.preventDefault(); const m = c.main; if (kk === 'i') m.inv = !m.inv; else { const mode = kk === 'l' ? 'log' : 'pct'; m.mode = m.mode === mode ? 'normal' : mode; m.auto = true; } c._savePanes(); c.render(true); refreshBottom(); return; }
      if (kk === 's') { e.preventDefault(); app.snapshot('download'); return; }
      if (kk === 'a') { e.preventDefault(); RC.dlg.alert(c); return; }
      if (kk === 'w') { e.preventDefault(); if (c.sym) RC.watch.add(c.sym.key); return; }
      return;
    }
    if (e.shiftKey && k === 'F') { e.preventDefault(); toggleFull(); return; }
    if (e.shiftKey && k === 'ArrowRight' && c.replay) { e.preventDefault(); c.replayStep(1); return; }
    if (k === 'ArrowLeft') { e.preventDefault(); c.scrollBars(-1 * (e.shiftKey ? 10 : 1)); return; }
    if (k === 'ArrowRight') { e.preventDefault(); c.scrollBars(e.shiftKey ? 10 : 1); return; }
    if (k === 'ArrowUp') { e.preventDefault(); c.zoom(1.15); return; }
    if (k === 'ArrowDown') { e.preventDefault(); c.zoom(1 / 1.15); return; }
    if (k === '/' || k === '?') { e.preventDefault(); if (k === '?') RC.dlg.shortcuts(); else RC.dlg.indicators(c); return; }
    if (!mod && k.length === 1 && /[0-9]/.test(k)) { e.preventDefault(); RC.dlg.quickInterval(c, k); return; }
    if (!mod && k.length === 1 && /[A-Za-z]/.test(k)) { e.preventDefault(); RC.dlg.symbolSearch({ chart: c, text: k }); }
  });
}

/* =================== recent symbols & watchlist store =================== */
RC.recent = { list: RC.store.get('recent', []), add(k) { this.list = [k].concat(this.list.filter(x => x !== k)).slice(0, 20); RC.store.set('recent', this.list); } };

/* =================== install (PWA) =================== */
let deferred = null;
function setupInstall() {
  const btn = RC.$('#installBtn'), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; btn.hidden = false; });
  window.addEventListener('appinstalled', () => { btn.hidden = true; ui.toast('RACHEL CHART is installed'); });
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (iOS) btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (deferred) { deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; if (r && r.outcome === 'accepted') btn.hidden = true; return; }
    RC.dlg.installHelp();
  });
  setTimeout(() => { if (!deferred && !iOS && location.protocol === 'https:') btn.hidden = false; }, 4000);
}
function registerSW() {
  if (!('serviceWorker' in navigator) || !/^https:$|^http:$/.test(location.protocol)) return;
  if (location.protocol === 'http:' && !/^(localhost|127\.)/.test(location.hostname)) return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (!w) return; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { const t = ui.toast(h('span', null, 'A new version of RACHEL CHART is ready. ', h('button', { class: 'btn sm p', onclick: () => { t.remove(); location.reload(); } }, 'Reload')), 'info', 0); } }); });
  }).catch(() => { });
  setInterval(async () => { try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (j.v && j.v !== APPV && !app._updToast) { app._updToast = ui.toast(h('span', null, 'Update available (' + j.v + '). ', h('button', { class: 'btn sm p', onclick: () => location.reload() }, 'Reload')), 'info', 0); } } catch (e) { /* offline */ } }, 10 * 60000);
}

/* =================== network status =================== */
function netStatus() {
  const el = RC.$('#netstat'); if (!el) return;
  const up = navigator.onLine, sts = Object.values(RC.streams), open = sts.filter(s => s.status === 'open').length, bad = sts.filter(s => s.subs.size && s.status !== 'open').length;
  el.className = 'net ' + (!up ? 'off' : bad ? 'warn' : 'ok'); el.title = !up ? 'Offline' : bad ? bad + ' live feed(s) reconnecting' : open + ' live feed(s) connected';
  el.textContent = !up ? 'Offline' : bad ? 'Reconnecting' : 'Live';
}

/* =================== boot =================== */
app.boot = function () {
  RC.applyTheme(S);
  buildToolbar(); renderDrawbar(); buildBottom(); renderTabs();
  RC.$('#addTab').addEventListener('click', () => app.addTab());
  RC.$('#settingsBtn').addEventListener('click', () => RC.dlg.settings());
  RC.$('#layoutsBtn').addEventListener('click', () => RC.dlg.layouts());
  const mt = RC.$('#mtab'); if (mt) mt.addEventListener('click', e => ui.menu(e.currentTarget, ws.tabs.map(t => ({ label: t.name, checked: t.id === ws.active, on: () => app.openTab(t.id) })).concat([{ sep: 1 }, { label: 'New tab', icon: 'plus', on: () => app.addTab() }, { label: 'Rename tab', on: () => app.renameTab(ws.active) }, { label: 'Close tab', on: () => app.closeTab(ws.active) }])));
  const fab = RC.$('#drawfab'); if (fab) fab.addEventListener('click', () => (app.tool ? app.setTool(null) : drawSheet()));
  const mnav = RC.$('#mnav');
  if (mnav) {
    const nb = (icon, label, on, p) => { const b = h('button', { onclick: on, data: p ? { p } : null }, ui.ico(icon), h('span', null, label)); return b; };
    mnav.append(nb('candles', 'Chart', () => RC.panels.toggle(null, false)), nb('list', 'Watchlist', () => RC.panels.toggle('watchlist'), 'watchlist'), nb('fx', 'Indicators', () => RC.dlg.indicators(app.active)),
      nb('alarm', 'Alerts', () => RC.panels.toggle('alerts'), 'alerts'), nb('menu', 'More', e => ui.menu(e.currentTarget, [
        { label: 'Volume profile', icon: 'vprofile', on: () => vpMenu({ x: 8, y: innerHeight - 80 }) },
        { label: 'Hotlist', icon: 'fire', on: () => RC.panels.toggle('hot', true) }, { label: 'Economic calendar', icon: 'calendar', on: () => RC.panels.toggle('calendar', true) },
        { label: 'Object tree', icon: 'tree', on: () => RC.panels.toggle('tree', true) }, { label: 'Data window', icon: 'data', on: () => RC.panels.toggle('dataw', true) },
        { sep: 1 }, { label: 'Layout & sync', icon: 'grid', on: () => layoutMenu({ x: 8, y: innerHeight - 80 }) }, { label: 'Layouts', icon: 'folder', on: () => RC.dlg.layouts() },
        { label: 'Snapshot', icon: 'camera', on: () => app.snapshot('download') }, { label: 'Bar replay', icon: 'replay', on: () => toggleReplay() }, { label: 'Go to date', icon: 'calendar', on: () => RC.dlg.goto(app.active) },
        { label: 'Settings', icon: 'gear', on: () => RC.dlg.settings() }], { cls: 'sheet' })));
  }
  buildGrid();
  try { const q = new URLSearchParams(location.search), qs = q.get('s') || q.get('symbol'); if (qs) app.active.setSymbol(RC.symbols.alias(qs) || (qs.includes(':') ? qs : 'BYBIT:' + qs.toUpperCase())); const qi = q.get('i'); if (qi) app.active.setInterval(IV.norm(qi)); } catch (e) { /* bad params */ }
  if (RC.panels) RC.panels.init();
  bindKeys(); setupInstall(); registerSW();
  setInterval(netStatus, 2000); window.addEventListener('online', netStatus); window.addEventListener('offline', netStatus);
  window.addEventListener('beforeunload', () => { const t = app.tab(); if (t) t.charts = app.charts.map(c => c.cfg); RC.store.set('ws', ws); RC.store.set('settings', S); });
  if (RC.alerts) RC.alerts.init();
  RC.bus.on('intro-out', () => app.charts.forEach(c => c.render(true)));
  if (RC.intro && RC.intro.should(S)) RC.intro.play();
  document.documentElement.classList.remove('introwait');
  const afterIntro = (fn, ms) => { if (!(RC.intro && RC.intro.running)) { setTimeout(fn, ms); return; } const off = RC.bus.on('intro-done', () => { off(); setTimeout(fn, 300); }); };
  if (vpAdded) afterIntro(() => ui.toast(h('span', null, 'Volume Profile is on your charts. Use the ', h('b', null, 'Profile'), ' button to switch types, open settings or remove it.'), 'info', 9000), 1500);
  if (!RC.store.get('welcomed', false)) afterIntro(() => { if (!ui.hasModal()) { RC.store.set('welcomed', true); RC.dlg.welcome(); } }, 600);
};
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => app.boot()); else setTimeout(() => app.boot(), 0); }
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
