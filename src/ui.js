/* RACHEL CHART — UI kit: icons, menus, modals, toasts, color picker, form fields */
(function (RC) {
'use strict';
const h = RC.h;
const ui = RC.ui = {};

/* ---------- icons (18×18 strokes) ---------- */
const P = {
  cross: 'M9 2v14M2 9h14', dot: 'M9 7.5a1.5 1.5 0 1 0 0.01 0z', arrow: 'M4 3l10 5-4.5 1.5L8 14z', eraser: 'M3 12l6-7 6 6-4 4H7zM7 15h8',
  trend: 'M3 15L15 3M3 15h0M15 3h0', ray: 'M3 14L16 5', hline: 'M2 9h14', vline: 'M9 2v14', channel: 'M2 12L12 3M6 15L16 6', fib: 'M2 4h14M2 7h14M2 10h14M2 13h14M2 16h14',
  pitch: 'M3 15L9 9M9 9l6-6M9 9l6 1M9 9L7 3', gann: 'M3 15V3h12v12zM3 15L15 3M3 15l12-6M3 15l6-12', pattern: 'M2 14L6 5l4 7 3-6 3 4', elliott: 'M2 13l3-6 2 3 4-8 2 5 3-3',
  long: 'M3 3h12v6H3zM3 9h12v6H3zM3 9h12', ruler: 'M2 12L12 2l4 4L6 16zM5 9l2 2M7 7l2 2M9 5l2 2', brush: 'M3 15c3 0 3-3 5-5l6-6 1 1-6 6c-2 2-2 5-6 4z', rect: 'M3 4h12v10H3z',
  circle: 'M9 3a6 6 0 1 0 .01 0z', path: 'M3 14l4-7 4 4 4-8', text: 'M4 4h10M9 4v11', note: 'M4 3h10v9l-3 3H4zM11 15v-3h3', emoji: 'M9 2a7 7 0 1 0 .01 0zM6.5 7h0M11.5 7h0M6 11c1.5 2 4.5 2 6 0',
  magnet: 'M4 3v6a5 5 0 0 0 10 0V3h-3v6a2 2 0 0 1-4 0V3z', lock: 'M5 8h8v7H5zM6.5 8V6a2.5 2.5 0 0 1 5 0v2', unlock: 'M5 8h8v7H5zM6.5 8V6a2.5 2.5 0 0 1 4.8-1', eye: 'M1.5 9s3-5 7.5-5 7.5 5 7.5 5-3 5-7.5 5S1.5 9 1.5 9zM9 7a2 2 0 1 0 .01 0z', eyeoff: 'M2 2l14 14M4 6C2.5 7.5 1.5 9 1.5 9s3 5 7.5 5c1.3 0 2.4-.3 3.4-.8M7 4.2C7.6 4.1 8.3 4 9 4c4.5 0 7.5 5 7.5 5s-.6 1-1.8 2.3',
  trash: 'M3 5h12M7 5V3h4v2M5 5l1 11h6l1-11', zoom: 'M8 3a5 5 0 1 0 .01 0zM12 12l4 4M6 8h4M8 6v4', pen: 'M3 15l1-4 8-8 3 3-8 8zM11 4l3 3', star: 'M9 2l2.1 4.4 4.9.7-3.5 3.4.8 4.8L9 13l-4.3 2.3.8-4.8L2 7.1l4.9-.7z',
  gear: 'M9 6.5a2.5 2.5 0 1 0 .01 0zM9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.7 3.7l1.4 1.4M12.9 12.9l1.4 1.4M3.7 14.3l1.4-1.4M12.9 5.1l1.4-1.4', alarm: 'M9 4a5.5 5.5 0 1 0 .01 0zM9 6.5v3l2 1.5M3 2.5L1.5 4M15 2.5L16.5 4',
  replay: 'M3 9a6 6 0 1 0 2-4.5M3 3v3h3M8 6.5v5l4-2.5z', undo: 'M6 6H11a4 4 0 0 1 0 8H7M6 6l3-3M6 6l3 3', redo: 'M12 6H7a4 4 0 0 0 0 8h4M12 6L9 3M12 6L9 9', camera: 'M2 6h3l1.5-2h5L13 6h3v9H2zM9 8a2.5 2.5 0 1 0 .01 0z',
  full: 'M2 6V2h4M12 2h4v4M16 12v4h-4M6 16H2v-4', grid: 'M2 2h6v6H2zM10 2h6v6h-6zM2 10h6v6H2zM10 10h6v6h-6z', plus: 'M9 3v12M3 9h12', search: 'M8 3a5 5 0 1 0 .01 0zM12 12l4 4', close: 'M4 4l10 10M14 4L4 14', down: 'M5 7l4 4 4-4',
  fx: 'M5 15c2 0 2-2 2.5-5S9 4 11 4M5 9h6M11 9l4 5M15 9l-4 5', candles: 'M5 2v14M3 5h4v7H3zM12 3v13M10 7h4v5h-4z', bars: 'M5 3v12M3 6h2M5 12h2M12 4v11M10 7h2M12 11h2', line: 'M2 14l4-5 4 3 6-8', area: 'M2 14l4-5 4 3 6-8v12H2z',
  baseline: 'M2 9h14M2 12l4-6 4 4 6-6', heikin: 'M5 3v12M3 5h4v8H3zM12 3v12M10 6h4v5h-4z', renko: 'M2 12h4v4H2zM6 8h4v4H6zM10 4h4v4h-4z', menu: 'M3 5h12M3 9h12M3 13h12', more: 'M4 9h0M9 9h0M14 9h0', install: 'M9 2v9M5 8l4 4 4-4M3 15h12',
  tree: 'M3 3h5v4H3zM10 11h5v4h-5zM10 3h5v4h-5zM5.5 7v6H10M8 5h2', list: 'M6 4h10M6 9h10M6 14h10M2.5 4h0M2.5 9h0M2.5 14h0', bell: 'M5 13V8a4 4 0 0 1 8 0v5l1.5 1.5h-11zM7.5 16h3', data: 'M3 3h12v12H3zM3 7h12M7 7v8',
  info: 'M9 2a7 7 0 1 0 .01 0zM9 8v5M9 5.5h0', fire: 'M9 16c-3 0-5-2-5-5 0-4 4-5 4-9 3 2 6 5 6 9 0 3-2 5-5 5zM9 16c-1.5 0-2.5-1-2.5-2.5S9 10 9 10s2.5 2 2.5 3.5S10.5 16 9 16z', calendar: 'M3 4h12v11H3zM3 8h12M6 2v4M12 2v4', clock: 'M9 2a7 7 0 1 0 .01 0zM9 5v4l3 2',
  link: 'M7.5 10.5l3-3M6 8L4.5 9.5a2.5 2.5 0 0 0 3.5 3.5L9.5 12M12 10l1.5-1.5A2.5 2.5 0 0 0 10 5L8.5 6.5', save: 'M3 3h10l2 2v10H3zM6 3v4h6V3M5 15v-5h8v5', folder: 'M2 5h5l2 2h7v8H2z', tabs: 'M2 6h14v9H2zM2 6V3h5v3', copy: 'M6 6h9v9H6zM3 12V3h9',
  sun: 'M9 5a4 4 0 1 0 .01 0zM9 1v2M9 15v2M1 9h2M15 9h2M3.3 3.3l1.4 1.4M13.3 13.3l1.4 1.4M3.3 14.7l1.4-1.4M13.3 4.7l1.4-1.4', palette: 'M9 2a7 7 0 0 0 0 14c1 0 1.5-.7 1.5-1.5 0-1 1-1.5 2-1.5H14a2 2 0 0 0 2-2c0-5-3-9-7-9zM5.5 8h0M8 5h0M11.5 6h0',
  stay: 'M3 15l1-4 8-8 3 3-8 8zM2 2l14 14', keyboard: 'M2 5h14v9H2zM5 8h0M8 8h0M11 8h0M14 8h0M5 11h8', help: 'M9 2a7 7 0 1 0 .01 0zM7 7a2 2 0 1 1 3 1.7c-.6.4-1 .8-1 1.5M9 13h0', play: 'M5 3l10 6-10 6z', pause: 'M5 3h3v12H5zM10 3h3v12h-3z', step: 'M4 3l8 6-8 6zM13 3h2v12h-2z',
  vprofile: 'M3 3v12M3 4.5h5M3 7.5h9M3 10.5h12M3 13.5h7',
  first: 'M14 3L6 9l8 6zM3 3h2v12H3z', check: 'M3 9l4 4 8-8', drag: 'M6 4h0M12 4h0M6 9h0M12 9h0M6 14h0M12 14h0', percent: 'M4 14L14 4M5 4a1.5 1.5 0 1 0 .01 0zM13 11a1.5 1.5 0 1 0 .01 0z', log: 'M3 3v12h12M6 12c3 0 4-7 8-8', sync: 'M3 9a6 6 0 0 1 10.5-4M15 9A6 6 0 0 1 4.5 13M13 2v3h-3M5 16v-3h3', pin: 'M9 16V10M5 10h8M6 10V4h6v6M5 4h8'
};
ui.ico = function (name, cls) {
  const d = P[name] || P.dot, el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 18 18'); el.setAttribute('class', 'ic' + (cls ? ' ' + cls : '')); el.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); el.append(p); return el;
};
ui.TOOL_ICON = { trendline: 'trend', ray: 'ray', infoline: 'trend', extline: 'trend', trendangle: 'trend', hline: 'hline', hray: 'hline', vline: 'vline', crossline: 'cross', arrowline: 'trend', channel: 'channel', regression: 'channel', flattop: 'channel', disjoint: 'channel', avwap: 'line',
  fib: 'fib', fibext: 'fib', fibchannel: 'fib', fibtime: 'vline', fibfan: 'gann', fibtimetrend: 'vline', fibcircles: 'circle', fibspiral: 'circle', fibarcs: 'circle', fibwedge: 'gann', pitchfan: 'pitch', pitchfork: 'pitch', schiff: 'pitch', modschiff: 'pitch', insidepf: 'pitch', gannbox: 'gann', gannsqfixed: 'gann', gannsquare: 'gann', gannfan: 'gann',
  xabcd: 'pattern', cypher: 'pattern', hs: 'pattern', abcd: 'pattern', tripat: 'pattern', threedrives: 'pattern', ew12345: 'elliott', ewabc: 'elliott', ewabcde: 'elliott', ewwxy: 'elliott', ewwxyxz: 'elliott', cyclic: 'vline', timecycles: 'circle', sine: 'line',
  longpos: 'long', shortpos: 'long', forecast: 'trend', barspattern: 'candles', ghostfeed: 'candles', projection: 'trend', pricerange: 'ruler', daterange: 'ruler', dpr: 'ruler', fixedvp: 'vprofile', anchoredvp: 'vprofile', sector: 'circle',
  brush: 'brush', highlighter: 'brush', rect: 'rect', rotrect: 'rect', path: 'path', circle: 'circle', ellipse: 'circle', polyline: 'path', triangle: 'pattern', arc: 'circle', curve: 'path', dcurve: 'path',
  text: 'text', anchoredtext: 'text', note: 'note', anchorednote: 'note', pricenote: 'note', pin: 'pin', table: 'data', callout: 'note', comment: 'note', pricelabel: 'note', signpost: 'pin', flagmark: 'pin', arrowmarker: 'arrow', arrowup: 'arrow', arrowdown: 'arrow', arrowleft: 'arrow', arrowright: 'arrow', icon: 'emoji' };
ui.TYPE_ICON = { bars: 'bars', candles: 'candles', hollow: 'candles', volcandles: 'candles', line: 'line', linemk: 'line', step: 'line', area: 'area', hlcarea: 'area', baseline: 'baseline', columns: 'bars', hilo: 'bars', heikin: 'heikin', renko: 'renko', linebreak: 'renko', kagi: 'line', pnf: 'renko', range: 'bars' };

/* ---------- layer / overlays ---------- */
const layer = () => RC.$('#layer') || document.body;
let openMenus = [];
ui.closeMenus = function (keep) { for (const m of openMenus.slice()) if (!keep || !keep.includes(m)) { m.remove(); openMenus = openMenus.filter(x => x !== m); } };
document.addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('.menu,.cpk,.pop')) { if (openMenus.length) ui._popClosedAt = e.timeStamp; ui.closeMenus(); } }, true);
window.addEventListener('blur', () => ui.closeMenus());
function place(el, anchor, opts) {
  layer().append(el);
  const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
  const W = innerWidth, H = innerHeight, w = el.offsetWidth, hh = el.offsetHeight;
  let x = opts && opts.side === 'right' ? r.right + 4 : r.left, y = opts && opts.side === 'right' ? r.top : r.bottom + 4;
  if (opts && opts.align === 'right') x = r.right - w;
  if (x + w > W - 6) x = Math.max(6, (opts && opts.side === 'right' ? r.left - w - 4 : W - w - 6));
  if (y + hh > H - 6) y = Math.max(6, (opts && opts.side === 'right' ? H - hh - 6 : r.top - hh - 4));
  if (y < 6) y = 6;
  el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
}
/** items: {label, icon, kbd, on, checked, sub, sep, head, disabled, cls, right} */
ui.menu = function (anchor, items, opts) {
  opts = opts || {}; if (!opts.sub) ui.closeMenus();
  const m = h('div', { class: 'menu' + (opts.cls ? ' ' + opts.cls : ''), role: 'menu' });
  if (opts.title) m.append(h('div', { class: 'mh' }, opts.title));
  if (opts.search) {
    const inp = h('input', { class: 'msearch', placeholder: 'Search', oninput: () => { const q = inp.value.toLowerCase(); RC.$$('.mi', m).forEach(r => { r.style.display = !q || r.textContent.toLowerCase().includes(q) ? '' : 'none'; }); } });
    m.append(inp); setTimeout(() => inp.focus(), 10);
  }
  for (const it of items) {
    if (!it) continue;
    if (it.sep) { m.append(h('div', { class: 'msep' })); continue; }
    if (it.head) { m.append(h('div', { class: 'mhd' }, it.head)); continue; }
    if (it.node) { m.append(it.node); continue; }
    const row = h('button', { class: 'mi' + (it.checked ? ' on' : '') + (it.disabled ? ' dis' : '') + (it.cls ? ' ' + it.cls : ''), role: 'menuitem', disabled: it.disabled || null },
      it.checked != null ? h('span', { class: 'mck' }, it.checked ? '✓' : '') : null,
      it.icon ? (typeof it.icon === 'string' ? ui.ico(it.icon) : it.icon) : null,
      h('span', { class: 'ml' }, it.label), it.right || null, it.kbd ? h('kbd', null, it.kbd) : null, it.sub ? h('span', { class: 'msub' }, '›') : null);
    if (it.sub) {
      let sm = null;
      const open = () => { ui.closeMenus(openMenus.slice(0, openMenus.indexOf(m) + 1)); sm = ui.menu(row, typeof it.sub === 'function' ? it.sub() : it.sub, { sub: true, side: 'right' }); };
      row.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(); });
      row.addEventListener('click', e => { e.stopPropagation(); open(); });
      void sm;
    } else row.addEventListener('click', e => { e.stopPropagation(); if (it.disabled) return; if (!it.keep) ui.closeMenus(); if (it.on) it.on(e); });
    m.append(row);
  }
  place(m, anchor, opts); openMenus.push(m);
  return m;
};
ui.toast = function (msg, kind, ms) {
  let box = RC.$('#toasts'); if (!box) { box = h('div', { id: 'toasts' }); layer().append(box); }
  const t = h('div', { class: 'toast ' + (kind || '') }, typeof msg === 'string' ? h('span', null, msg) : msg, h('button', { class: 'tx', onclick: () => t.remove(), 'aria-label': 'Dismiss' }, '×'));
  box.append(t); if (ms !== 0) setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms || 3500);
  return t;
};
let modalStack = [];
ui.modal = function (o) {
  const bd = h('div', { class: 'mbd' }), box = h('div', { class: 'modal' + (o.wide ? ' wide' : '') + (o.cls ? ' ' + o.cls : ''), role: 'dialog', 'aria-modal': 'true' });
  const close = () => { if (!bd.isConnected) return; bd.remove(); modalStack = modalStack.filter(x => x !== api); if (o.onClose) o.onClose(); };
  const head = h('div', { class: 'mhead' }, h('h3', null, o.title || ''), o.headExtra || null, h('button', { class: 'ib', title: 'Close', onclick: close }, ui.ico('close')));
  box.append(head);
  const body = h('div', { class: 'mbody' }); if (o.body) body.append(o.body); box.append(body);
  if (o.foot) box.append(h('div', { class: 'mfoot' }, o.foot));
  bd.append(box); bd.addEventListener('pointerdown', e => { if (e.target === bd && !o.sticky && ui._popClosedAt !== e.timeStamp) close(); });   // a click outside an open picker/menu only closes that popup
  layer().append(bd);
  const api = { el: box, body, close, bd }; modalStack.push(api);
  setTimeout(() => { const f = box.querySelector('[autofocus],input:not([type=checkbox]),select,button.p'); if (f && !RC.isTouch()) f.focus(); }, 30);
  return api;
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (openMenus.length) { ui.closeMenus(); e.stopPropagation(); return; } const m = modalStack[modalStack.length - 1]; if (m) { m.close(); e.stopPropagation(); } } }, true);
ui.hasModal = () => modalStack.length > 0 || openMenus.length > 0;
ui.prompt = function (title, value, opts) {
  return new Promise(res => {
    const inp = h('input', { class: 'inp', value: value == null ? '' : value, placeholder: (opts && opts.placeholder) || '' });
    const m = ui.modal({ title, body: h('div', { class: 'col' }, opts && opts.label ? h('label', null, opts.label) : null, inp), foot: [h('button', { class: 'btn', onclick: () => { res(null); m.close(); } }, 'Cancel'), h('button', { class: 'btn p', onclick: () => { res(inp.value); m.close(); } }, (opts && opts.ok) || 'OK')], onClose: () => res(null) });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { res(inp.value); m.close(); } }); setTimeout(() => { inp.focus(); inp.select(); }, 40);
  });
};
ui.confirm = function (msg, ok) {
  return new Promise(res => { const m = ui.modal({ title: 'Please confirm', body: h('p', null, msg), foot: [h('button', { class: 'btn', onclick: () => { res(false); m.close(); } }, 'Cancel'), h('button', { class: 'btn p danger', onclick: () => { res(true); m.close(); } }, ok || 'OK')], onClose: () => res(false) }); });
};

/* ---------- color picker ---------- */
let recent = RC.store.get('recentColors', []);
ui.colorPicker = function (anchor, color, onChange) {
  ui.closeMenus(openMenus.filter(x => !x.classList.contains('cpk')));
  const c0 = RC.color.parse(color || '#2962FF'); let cur = { r: c0.r, g: c0.g, b: c0.b, a: c0.a };
  const el = h('div', { class: 'cpk pop' });
  const emit = () => { const s = RC.color.rgba(cur); hex.value = RC.color.hex(s); sl.value = Math.round(cur.a * 100); slv.textContent = Math.round(cur.a * 100) + '%'; prev.style.background = s; onChange(cur.a >= 1 ? RC.color.hex(s) : s); };
  const grid = h('div', { class: 'cpg' });
  for (const c of RC.PALETTE) grid.append(h('button', { class: 'sw', style: { background: c }, title: c, onclick: () => { const p = RC.color.parse(c); cur = { r: p.r, g: p.g, b: p.b, a: cur.a || 1 }; emit(); rememberColor(c); } }));
  const rec = h('div', { class: 'cpr' }, recent.map(c => h('button', { class: 'sw', style: { background: c }, title: c, onclick: () => { const p = RC.color.parse(c); cur = p; emit(); } })));
  const hex = h('input', { class: 'inp sm', value: RC.color.hex(color || '#2962FF'), maxlength: 9, onchange: () => { const p = RC.color.parse(hex.value); cur = { r: p.r, g: p.g, b: p.b, a: cur.a }; emit(); rememberColor(RC.color.hex(hex.value)); } });
  const native = h('input', { type: 'color', value: RC.color.hex(color || '#2962FF'), oninput: () => { const p = RC.color.parse(native.value); cur = { r: p.r, g: p.g, b: p.b, a: cur.a }; emit(); }, title: 'Custom color' });
  const sl = h('input', { type: 'range', min: 0, max: 100, value: Math.round(cur.a * 100), oninput: () => { cur.a = sl.value / 100; emit(); } }), slv = h('span', { class: 'muted' }, Math.round(cur.a * 100) + '%');
  const prev = h('span', { class: 'cpp', style: { background: RC.color.rgba(cur) } });
  el.append(...[grid, recent.length ? h('div', { class: 'mhd' }, 'Recent') : null, recent.length ? rec : null, h('div', { class: 'row' }, prev, hex, native), h('div', { class: 'row' }, h('span', { class: 'muted' }, 'Opacity'), sl, slv)].filter(Boolean));
  place(el, anchor); openMenus.push(el);
  return el;
};
function rememberColor(c) { recent = [c].concat(recent.filter(x => x !== c)).slice(0, 10); RC.store.set('recentColors', recent); }

/* ---------- form fields ---------- */
ui.colorBtn = function (val, onChange, title) {
  const b = h('button', { class: 'cbtn', title: title || 'Color' }), sw = h('span', { style: { background: val } }); b.append(sw);
  b.addEventListener('click', e => { e.stopPropagation(); ui.colorPicker(b, val, c => { val = c; sw.style.background = c; onChange(c); }); });
  return b;
};
ui.field = function (label, ctrl, hint) { return h('label', { class: 'fld' }, h('span', { class: 'fl' }, label), ctrl, hint ? h('span', { class: 'fh' }, hint) : null); };
ui.num = (v, on, o) => { const i = h('input', { class: 'inp sm', type: 'number', value: v, step: (o && o.step) || 'any', min: o && o.min, max: o && o.max }); i.addEventListener('input', () => { if (i.value !== '' && isFinite(+i.value)) on(+i.value); }); return i; };
ui.txt = (v, on, ph) => { const i = h('input', { class: 'inp', value: v == null ? '' : v, placeholder: ph || '' }); i.addEventListener('input', () => on(i.value)); return i; };
ui.chk = (v, on, label) => { const i = h('input', { type: 'checkbox' }); i.checked = !!v; i.addEventListener('change', () => on(i.checked)); return label ? h('label', { class: 'chk' }, i, h('span', null, label)) : i; };
ui.sel = (v, opts, on) => { const s = h('select', { class: 'inp sm' }, opts.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o]; const op = h('option', { value: val }, lab); if (String(val) === String(v)) op.selected = true; return op; })); s.addEventListener('change', () => on(s.value)); return s; };
ui.seg = (v, opts, on) => { const w = h('div', { class: 'seg' }); for (const o of opts) { const [val, lab] = Array.isArray(o) ? o : [o, o]; const b = h('button', { class: String(val) === String(v) ? 'on' : '', onclick: () => { RC.$$('button', w).forEach(x => x.classList.remove('on')); b.classList.add('on'); on(val); } }, lab); w.append(b); } return w; };
ui.widthSel = (v, on) => ui.sel(v, [[1, '1px'], [2, '2px'], [3, '3px'], [4, '4px']], x => on(+x));
ui.styleSel = (v, on) => ui.sel(v, [['solid', '━━ Solid'], ['dashed', '╍╍ Dashed'], ['dotted', '┅┅ Dotted']], on);
ui.tabs = function (names, render) {
  const bar = h('div', { class: 'tabsbar' }), body = h('div', { class: 'tabbody' }), wrap = h('div', { class: 'tabwrap' }, bar, body);
  const show = k => { RC.$$('button', bar).forEach((b, i) => b.classList.toggle('on', i === k)); body.innerHTML = ''; body.append(render(k)); };
  names.forEach((n, k) => bar.append(h('button', { onclick: () => show(k) }, n)));
  show(0); wrap.show = show; return wrap;
};
ui.beep = function (kind) {
  try {
    const ac = ui._ac || (ui._ac = new (window.AudioContext || window.webkitAudioContext)()), t = ac.currentTime;
    const notes = kind === 'alert' ? [880, 1175, 1568] : [660];
    notes.forEach((f, k) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + k * 0.16); g.gain.exponentialRampToValueAtTime(0.25, t + k * 0.16 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.16 + 0.15); o.connect(g).connect(ac.destination); o.start(t + k * 0.16); o.stop(t + k * 0.16 + 0.17); });
  } catch (e) { /* audio blocked */ }
};
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
