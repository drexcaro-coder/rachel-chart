/* RACHEL CHART — right panels: watchlist + details, alerts, hotlist, economic calendar, object tree, data window */
(function (RC) {
'use strict';
const h = RC.h, ui = RC.ui, S = () => RC.S, app = () => RC.app;
const isN = v => typeof v === 'number' && isFinite(v);

/* =================== watchlists =================== */
const DEF_ITEMS = ['###Crypto', 'BYBIT:BTCUSDT', 'BYBIT:ETHUSDT', 'BYBIT:SOLUSDT', 'BYBIT:XRPUSDT', 'BYBIT:BNBUSDT', '###Gold & metals', 'OKX:XAUUSDT.P', 'BITGET:XAUUSDT.P', 'OKX:XAGUSDT.P', 'YF:GC=F',
  '###Forex', 'YF:EURUSD=X', 'YF:GBPUSD=X', 'YF:JPY=X', 'YF:DX-Y.NYB', '###Indices', 'YF:^GSPC', 'YF:^NDX', 'YF:^DJI', 'YF:^VIX', '###Stocks', 'YF:AAPL', 'YF:NVDA', 'YF:TSLA', 'YF:2222.SR'];
const W = RC.watch = new RC.Emitter();
W.data = RC.store.get('watch', null) || { act: 'w1', lists: [{ id: 'w1', name: 'My watchlist', items: DEF_ITEMS.slice() }] };
W.save = () => { RC.store.set('watch', W.data); W.emit('change'); };
W.cur = () => W.data.lists.find(l => l.id === W.data.act) || W.data.lists[0];
W.has = k => W.cur().items.includes(k);
W.add = (k, section) => { const L = W.cur(); if (L.items.includes(k)) return; if (section) { const i = L.items.indexOf(section); if (i >= 0) { let j = i + 1; while (j < L.items.length && !L.items[j].startsWith('###')) j++; L.items.splice(j, 0, k); W.save(); return; } } L.items.push(k); W.save(); };
W.remove = k => { const L = W.cur(); L.items = L.items.filter(x => x !== k); W.save(); };

const symShort = k => { const s = RC.symbols.index.get(k); if (s) return s.s; const v = k.slice(k.indexOf(':') + 1); return k.startsWith('YF:') && RC.yDisp ? RC.yDisp(v) : v; };
const icon = (k, s) => { const b = (s && (s.b || s.s)) || symShort(k), t = b.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase(), hue = [...b].reduce((a, c) => a + c.charCodeAt(0), 0) % 360; return h('span', { class: 'sico', style: { background: 'hsl(' + hue + ',55%,42%)' } }, t); };
const pdec = (s, v) => (s && s.prec != null && s.tick ? s.prec : RC.autoPrec(v));

function watchPanel(body, head) {
  const subs = new Map(); let rows = new Map(), dragK = null;
  const listBtn = h('button', { class: 'phbtn', onclick: e => listMenu(e.currentTarget) }), add = h('button', { class: 'ib', title: 'Add symbol', onclick: () => RC.dlg.symbolSearch({ mode: 'watch' }) }, ui.ico('plus')), more = h('button', { class: 'ib', title: 'Watchlist options', onclick: e => optMenu(e.currentTarget) }, ui.ico('more'));
  head.append(listBtn, h('div', { class: 'sp' }), add, more);
  const table = h('div', { class: 'wl' }), det = h('div', { class: 'det' });
  body.append(h('div', { class: 'wlh' }, h('span', { class: 'c1' }, 'Symbol'), h('span', { class: 'c2' }, 'Last'), h('span', { class: 'c3' }, 'Chg'), h('span', { class: 'c4' }, 'Chg%')), table, det);
  const listMenu = a => ui.menu(a, W.data.lists.map(l => ({ label: l.name + ' (' + l.items.filter(x => !x.startsWith('###')).length + ')', checked: l.id === W.data.act, on: () => { W.data.act = l.id; W.save(); } })).concat([{ sep: 1 },
    { label: 'Create new list…', icon: 'plus', on: async () => { const n = await ui.prompt('New watchlist', 'Watchlist ' + (W.data.lists.length + 1)); if (!n) return; const l = { id: RC.uid(), name: n, items: [] }; W.data.lists.push(l); W.data.act = l.id; W.save(); } },
    { label: 'Rename…', icon: 'pen', on: async () => { const n = await ui.prompt('Rename watchlist', W.cur().name); if (n) { W.cur().name = n; W.save(); } } },
    { label: 'Duplicate', icon: 'copy', on: () => { const l = RC.clone(W.cur()); l.id = RC.uid(); l.name += ' copy'; W.data.lists.push(l); W.data.act = l.id; W.save(); } },
    { label: 'Delete list', icon: 'trash', disabled: W.data.lists.length < 2, on: async () => { if (await ui.confirm('Delete the watchlist “' + W.cur().name + '”?', 'Delete')) { W.data.lists = W.data.lists.filter(l => l !== W.cur()); W.data.act = W.data.lists[0].id; W.save(); } } }]));
  const optMenu = a => ui.menu(a, [
    { label: 'Add section…', icon: 'plus', on: async () => { const n = await ui.prompt('Section name', 'Section'); if (n) { W.cur().items.push('###' + n); W.save(); } } },
    { head: 'Sort by' }, ...[['none', 'Manual order'], ['sym', 'Symbol'], ['last', 'Last price'], ['chgPct', 'Change %']].map(([k, l]) => ({ label: l, checked: (S().watchSort || 'none') === k, on: () => { S().watchSort = k; app().saveSettings(); draw(); } })),
    { sep: 1 }, { label: 'Add all open charts', icon: 'grid', on: () => { for (const c of app().charts) if (c.sym) W.add(c.sym.key); } },
    { label: 'Export list (.txt)', icon: 'install', on: () => RC.download(W.cur().name.replace(/[^\w ]+/g, '') + '.txt', W.cur().items.join('\n'), 'text/plain') },
    { label: 'Import list (.txt)…', icon: 'folder', on: () => { const i = h('input', { type: 'file', accept: '.txt,text/plain' }); i.onchange = () => { const f = i.files[0]; if (!f) return; f.text().then(t => { const L = W.cur(); for (let ln of t.split(/[\n,]+/)) { ln = ln.trim(); if (!ln) continue; const k = ln.startsWith('###') ? ln : (RC.symbols.alias(ln) || (ln.includes(':') ? ln.toUpperCase() : 'BYBIT:' + ln.toUpperCase())); if (!L.items.includes(k)) L.items.push(k); } W.save(); }); }; i.click(); } },
    { label: 'Clear list', icon: 'trash', on: async () => { if (await ui.confirm('Remove every symbol from “' + W.cur().name + '”?', 'Clear')) { W.cur().items = []; W.save(); } } }]);
  function sorted(items) {
    const k = S().watchSort || 'none'; if (k === 'none') return items;
    const out = [], secs = [[null, []]];
    for (const x of items) { if (x.startsWith('###')) secs.push([x, []]); else secs[secs.length - 1][1].push(x); }
    const val = key => { const t = RC.tickers.last[key]; return k === 'sym' ? symShort(key) : t ? t[k === 'last' ? 'last' : 'chgPct'] : -Infinity; };
    for (const [sec, arr] of secs) { if (sec) out.push(sec); arr.sort((a, b) => { const va = val(a), vb = val(b); return k === 'sym' ? String(va).localeCompare(String(vb)) : vb - va; }); out.push(...arr); }
    return out;
  }
  function row(k) {
    const r = h('div', { class: 'wr', draggable: 'true', data: { k } }), name = h('span', { class: 'c1' }, icon(k, RC.symbols.index.get(k)), h('b', null, symShort(k)));
    const last = h('span', { class: 'c2' }, '…'), chg = h('span', { class: 'c3' }), pct = h('span', { class: 'c4' });
    r.append(name, last, chg, pct, h('button', { class: 'wdel', title: 'Remove', onclick: e => { e.stopPropagation(); W.remove(k); } }, '×'));
    r.addEventListener('click', () => { const c = app().active; if (c) c.setSymbol(k); });
    r.addEventListener('contextmenu', e => { e.preventDefault(); rowMenu(k, { x: e.clientX, y: e.clientY }); });
    let lp = null; r.addEventListener('touchstart', e => { lp = setTimeout(() => { lp = null; const t = e.touches[0]; rowMenu(k, { x: t.clientX, y: t.clientY }); }, 550); }, { passive: true });
    r.addEventListener('touchend', () => { if (lp) clearTimeout(lp); }); r.addEventListener('touchmove', () => { if (lp) clearTimeout(lp); }, { passive: true });
    r.addEventListener('dragstart', e => { dragK = k; e.dataTransfer.setData('text/plain', k); r.classList.add('drag'); });
    r.addEventListener('dragend', () => { r.classList.remove('drag'); dragK = null; });
    r.addEventListener('dragover', e => { e.preventDefault(); r.classList.add('over'); }); r.addEventListener('dragleave', () => r.classList.remove('over'));
    r.addEventListener('drop', e => { e.preventDefault(); r.classList.remove('over'); if (!dragK || dragK === k) return; const L = W.cur().items, a = L.indexOf(dragK); L.splice(a, 1); L.splice(L.indexOf(k), 0, dragK); S().watchSort = 'none'; W.save(); });
    const state = { prev: null };
    RC.symbols.resolve(k).then(s => {
      if (!r.isConnected) return; name.querySelector('b').textContent = s.s; name.replaceChild(icon(k, s), name.firstChild); r.title = s.s + ' — ' + (s.desc || '') + ' · ' + (s.ex === 'YF' ? (s.exch || 'Yahoo') + ' · delayed' : ((RC.EX[s.ex] || {}).name || s.ex) + ' · live');
      const paint = ev => {
        const d = pdec(s, ev.last), up = ev.chgPct >= 0;
        last.textContent = RC.fmt.price(ev.last, d); chg.textContent = RC.fmt.signed(ev.chg, d); pct.textContent = RC.fmt.pct(ev.chgPct);
        chg.className = 'c3 ' + (up ? 'up' : 'dn'); pct.className = 'c4 ' + (up ? 'up' : 'dn');
        const now = Date.now();
        if (state.prev != null && ev.last !== state.prev && now - (state.fl || 0) > 1500) { state.fl = now; last.classList.remove('fu', 'fd'); void last.offsetWidth; last.classList.add(ev.last > state.prev ? 'fu' : 'fd'); }
        state.prev = ev.last;
      };
      const un = RC.tickers.watch(s, ev => { if (!isN(ev.last)) return; state.ev = ev; if (state.t) return; state.t = setTimeout(() => { state.t = 0; if (r.isConnected) paint(state.ev); }, 250); });
      subs.set(k, un);
    }).catch(() => { last.textContent = '—'; r.title = 'Symbol not found'; });
    return r;
  }
  function rowMenu(k, at) {
    ui.menu(at, [{ label: 'Open in active chart', icon: 'candles', on: () => app().active.setSymbol(k) }, { label: 'Open in new tab', icon: 'tabs', on: () => { const c = app().active; app().addTab({ symbol: k, iv: c ? c.cfg.iv : '60', type: c ? c.cfg.type : 'candles', inds: [{ uid: RC.uid(), id: 'vol', inp: {}, st: {}, vis: true, pane: 'main' }], panes: [{ id: 'main', h: 3 }] }); } },
      { label: 'Add alert…', icon: 'alarm', on: async () => { const c = app().active; await c.setSymbol(k); RC.dlg.alert(c); } },
      { label: 'Move to top', on: () => { const L = W.cur().items; L.splice(L.indexOf(k), 1); L.unshift(k); S().watchSort = 'none'; W.save(); } },
      { label: 'Copy symbol', icon: 'copy', on: () => RC.copyText(k) }, { sep: 1 }, { label: 'Remove from list', icon: 'trash', cls: 'danger', on: () => W.remove(k) }]);
  }
  function draw() {
    for (const un of subs.values()) un(); subs.clear(); rows = new Map(); table.innerHTML = '';
    listBtn.textContent = W.cur().name + ' ▾';
    const items = sorted(W.cur().items);
    if (!items.length) table.append(h('div', { class: 'sempty' }, 'Empty list. Tap + to add symbols.'));
    for (const k of items) {
      if (k.startsWith('###')) { const sec = h('div', { class: 'wsec', draggable: 'true' }, k.slice(3), h('button', { class: 'wdel', title: 'Remove section', onclick: e => { e.stopPropagation(); W.cur().items = W.cur().items.filter(x => x !== k); W.save(); } }, '×')); sec.addEventListener('dragover', e => e.preventDefault()); sec.addEventListener('drop', e => { e.preventDefault(); if (!dragK || dragK === k) return; const L = W.cur().items; L.splice(L.indexOf(dragK), 1); L.splice(L.indexOf(k) + 1, 0, dragK); W.save(); }); sec.addEventListener('dragstart', e => { dragK = k; e.dataTransfer.setData('text/plain', k); }); table.append(sec); continue; }
      const r = row(k); rows.set(k, r); table.append(r);
    }
    mark();
  }
  const mark = () => { const c = app().active, k = c && c.sym && c.sym.key; for (const [kk, r] of rows) r.classList.toggle('on', kk === k); details(); };
  let detUn = null;
  function details() {
    if (detUn) { detUn(); detUn = null; } det.innerHTML = '';
    const c = app().active, s = c && c.sym; if (!s) return;
    const px = h('b', { class: 'dpx' }, '…'), ch = h('span', { class: 'dch' }), rng = h('div', { class: 'drng' }), rb = h('i'), stats = h('div', { class: 'dst' });
    det.append(h('div', { class: 'dtop' }, icon(s.key, s), h('div', null, h('b', null, s.s), h('div', { class: 'muted' }, s.desc || ''))),
      h('div', { class: 'dmeta' }, h('span', null, s.ex === 'YF' ? (s.exch || 'Yahoo') : RC.EX[s.ex].name), h('span', null, s.ex === 'YF' ? s.cat : s.m === 'perp' ? 'Perpetual' : 'Spot'), h('span', { class: s.ex === 'YF' ? 'delay' : 'live' }, s.ex === 'YF' ? '● Delayed' : '● Live')),
      h('div', { class: 'drow' }, px, ch), h('div', { class: 'muted sm' }, s.ex === 'YF' ? 'Day range' : '24h range'), h('div', { class: 'drbar' }, rb), rng, stats);
    detUn = RC.tickers.watch(s, ev => {
      if (!isN(ev.last)) return; const d = pdec(s, ev.last), up = ev.chgPct >= 0;
      px.textContent = RC.fmt.price(ev.last, d); ch.textContent = RC.fmt.signed(ev.chg, d) + '  ' + RC.fmt.pct(ev.chgPct); ch.className = 'dch ' + (up ? 'up' : 'dn');
      if (isN(ev.high) && isN(ev.low) && ev.high > ev.low) { rb.style.left = RC.clamp((ev.last - ev.low) / (ev.high - ev.low) * 100, 0, 100) + '%'; rng.innerHTML = ''; rng.append(h('span', null, RC.fmt.price(ev.low, d)), h('span', null, RC.fmt.price(ev.high, d))); }
      stats.innerHTML = ''; if (isN(ev.vol)) stats.append(h('div', null, h('span', { class: 'muted' }, 'Volume'), h('b', null, RC.fmt.vol(ev.vol)))); if (isN(ev.qvol)) stats.append(h('div', null, h('span', { class: 'muted' }, 'Turnover'), h('b', null, RC.fmt.vol(ev.qvol))));
    });
  }
  W.on('change', draw); const offA = () => mark(); app().on('symbol', offA); app().on('active', offA);
  draw();
  return { destroy() { W.off('change', draw); app().off('symbol', offA); app().off('active', offA); for (const un of subs.values()) un(); if (detUn) detUn(); } };
}

/* =================== alerts panel =================== */
function alertsPanel(body, head) {
  let tab = 0;
  const tb = ui.seg(0, [[0, 'Alerts'], [1, 'Log']], v => { tab = +v; draw(); });
  head.append(tb, h('div', { class: 'sp' }), h('button', { class: 'ib', title: 'Create alert', onclick: () => RC.dlg.alert(app().active) }, ui.ico('plus')));
  const box = h('div', { class: 'alist' }); body.append(box);
  function draw() {
    box.innerHTML = ''; const A = RC.alerts;
    if (tab === 0) {
      if (!A.list.length) box.append(h('div', { class: 'sempty' }, 'No alerts yet. Right-click the chart or press Alt+A to add one. There is no limit on the number of alerts.'));
      for (const a of A.list) {
        const st = !a.on ? 'Stopped' : a.fired && a.trig === 'once' ? 'Triggered' : 'Active';
        box.append(h('div', { class: 'ar ' + st.toLowerCase(), onclick: () => { const c = app().active; c.setSymbol(a.sym); } },
          h('div', { class: 'at' }, h('b', null, a.symS), h('span', { class: 'ast' }, st)),
          h('div', { class: 'ad muted' }, RC.alerts.describe(a)), a.msg ? h('div', { class: 'ad' }, a.msg) : null,
          h('div', { class: 'aa' },
            h('button', { class: 'ib', title: a.on ? 'Stop' : 'Restart', onclick: e => { e.stopPropagation(); A.toggle(a.id); } }, ui.ico(a.on ? 'pause' : 'play')),
            h('button', { class: 'ib', title: 'Edit', onclick: async e => { e.stopPropagation(); const c = app().active; if (c.sym.key !== a.sym) await c.setSymbol(a.sym); RC.dlg.alert(c, { edit: a }); } }, ui.ico('pen')),
            h('button', { class: 'ib', title: 'Delete', onclick: e => { e.stopPropagation(); A.remove(a.id); } }, ui.ico('trash')))));
      }
      if (A.list.length) box.append(h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: async () => { if (await ui.confirm('Delete all alerts?', 'Delete all')) A.clear(); } }, 'Delete all')));
    } else {
      if (!A.log.length) box.append(h('div', { class: 'sempty' }, 'Triggered alerts appear here.'));
      for (const l of A.log) box.append(h('div', { class: 'ar' }, h('div', { class: 'at' }, h('b', null, l.symS), h('span', { class: 'muted' }, RC.fdate(l.at, RC.tz.local, 'full'))), h('div', { class: 'ad' }, l.text)));
      if (A.log.length) box.append(h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => A.clearLog() }, 'Clear log')));
    }
  }
  RC.alerts.on('change', draw); draw();
  return { destroy() { RC.alerts.off('change', draw); } };
}

/* =================== hotlist =================== */
function hotPanel(body, head) {
  let mode = 'gain', src = S().hotSrc || 'spot', timer = null, data = [];
  head.append(ui.seg(mode, [['gain', 'Gainers'], ['lose', 'Losers'], ['vol', 'Volume']], v => { mode = v; draw(); }), h('div', { class: 'sp' }), ui.sel(src, [['spot', 'Spot'], ['linear', 'Perps']], v => { src = v; S().hotSrc = v; app().saveSettings(); load(); }));
  const box = h('div', { class: 'wl' }); body.append(box, h('div', { class: 'fh' }, 'Top movers over the last 24 hours, refreshed every 30 seconds.'));
  async function load() {
    clearTimeout(timer);
    try { const j = await RC.net.get('https://api.bybit.com/v5/market/tickers?category=' + src, 'auto', 12000); data = ((j.result && j.result.list) || []).filter(t => /USDT$/.test(t.symbol) && +t.turnover24h > 250000).map(t => ({ k: 'BYBIT:' + t.symbol + (src === 'linear' ? '.P' : ''), s: t.symbol.replace(/USDT$/, ''), last: +t.lastPrice, pct: +t.price24hPcnt * 100, vol: +t.turnover24h })); draw(); }
    catch (e) { box.innerHTML = ''; box.append(h('div', { class: 'sempty' }, 'Could not load movers: ' + (e.message || e))); }
    timer = setTimeout(load, document.hidden ? 120000 : 30000);
  }
  function draw() {
    box.innerHTML = ''; const L = data.slice().sort((a, b) => mode === 'gain' ? b.pct - a.pct : mode === 'lose' ? a.pct - b.pct : b.vol - a.vol).slice(0, 40);
    for (const t of L) box.append(h('div', { class: 'wr', onclick: () => app().active.setSymbol(t.k) }, h('span', { class: 'c1' }, icon(t.k, { b: t.s }), h('b', null, t.s)), h('span', { class: 'c2' }, RC.fmt.price(t.last, RC.autoPrec(t.last))), h('span', { class: 'c3 muted' }, RC.fmt.vol(t.vol)), h('span', { class: 'c4 ' + (t.pct >= 0 ? 'up' : 'dn') }, RC.fmt.pct(t.pct))));
  }
  box.append(h('div', { class: 'sempty' }, 'Loading…')); load();
  return { destroy() { clearTimeout(timer); } };
}

/* =================== economic calendar =================== */
const CAL_CC = { USD: 'us', EUR: 'eu', GBP: 'gb', JPY: 'jp', AUD: 'au', CAD: 'ca', CHF: 'ch', NZD: 'nz', CNY: 'cn' };
let calWidget = false;   // Forex Factory rate-limits shared cloud IPs; after a refusal use the embeddable calendar for this session
function calPanel(body, head) {
  let imp = S().calImp || { High: true, Medium: true, Low: false, Holiday: false }, cur = S().calCur || '', timer = null, ev = [];
  const chips = h('div', { class: 'cchips' }, ['High', 'Medium', 'Low', 'Holiday'].map(k => { const b = h('button', { class: 'chip i' + k + (imp[k] ? ' on' : ''), onclick: () => { imp[k] = !imp[k]; b.classList.toggle('on', imp[k]); S().calImp = imp; app().saveSettings(); draw(); } }, k); return b; }));
  head.append(h('b', null, 'This week'), h('div', { class: 'sp' }), ui.sel(cur, [['', 'All'], 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'CNY'], v => { cur = v; S().calCur = v; app().saveSettings(); draw(); }));
  const box = h('div', { class: 'cal' }), note = h('div', { class: 'fh' }, 'Source: Forex Factory weekly calendar. Times in your time zone.');
  body.append(chips, box, note);
  function widget() {
    box.innerHTML = ''; box.className = 'cal tvcal'; note.textContent = 'Economic calendar widget by TradingView (the Forex Factory feed is busy right now).';
    const wrap = h('div', { class: 'tradingview-widget-container' }, h('div', { class: 'tradingview-widget-container__widget' }));
    const sc = document.createElement('script'); sc.type = 'text/javascript'; sc.async = true; sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-events.js';
    sc.textContent = JSON.stringify({ colorTheme: document.documentElement.dataset.dark === '0' ? 'light' : 'dark', isTransparent: true, width: '100%', height: '100%', locale: 'en',
      importanceFilter: imp.Low ? '-1,0,1' : imp.Medium === false ? '1' : '0,1', countryFilter: cur && CAL_CC[cur] ? CAL_CC[cur] : 'us,eu,gb,jp,cn,ca,au,nz,ch' });
    wrap.append(sc); box.append(wrap);
  }
  async function load() {
    clearTimeout(timer);
    if (calWidget && !ev.length) { widget(); timer = setTimeout(retry, 30 * 60000); return; }
    try { await fetchFF(); draw(); timer = setTimeout(load, 15 * 60000); }
    catch (e) { if (!ev.length) { calWidget = true; widget(); } timer = setTimeout(retry, (ev.length ? 5 : 30) * 60000); }
  }
  async function fetchFF() {
    const j = await RC.net.get('https://nfs.faireconomy.media/ff_calendar_thisweek.json', 'proxy', 12000);
    ev = (Array.isArray(j) ? j : []).map(e => ({ t: Date.parse(e.date), title: e.title, ccy: e.country, imp: e.impact, f: e.forecast, p: e.previous, a: e.actual })).filter(e => isFinite(e.t)).sort((a, b) => a.t - b.t);
    if (!ev.length) throw new Error('empty calendar');
    calWidget = false; box.className = 'cal'; note.textContent = 'Source: Forex Factory weekly calendar. Times in your time zone.';
  }
  async function retry() { try { await fetchFF(); draw(); timer = setTimeout(load, 15 * 60000); } catch (e) { timer = setTimeout(retry, 30 * 60000); } }
  function draw() {
    chips.hidden = calWidget && !ev.length;
    if (calWidget && !ev.length) { widget(); return; }
    box.innerHTML = ''; const now = Date.now(), tz = RC.tz.local; let day = '', nextMarked = false;
    const L = ev.filter(e => imp[e.imp] !== false && (imp[e.imp] || !(e.imp in imp)) && (!cur || e.ccy === cur));
    if (!L.length) box.append(h('div', { class: 'sempty' }, ev.length ? 'No events match the filters.' : 'Loading…'));
    for (const e of L) {
      const d = RC.fdate(e.t, tz, 'fulld'); if (d !== day) { day = d; box.append(h('div', { class: 'cday' }, RC.fdate(e.t, tz, 'dm') + ' · ' + new Date(e.t).toLocaleDateString('en-US', { weekday: 'long', timeZone: tz === 'local' ? undefined : tz }))); }
      const next = !nextMarked && e.t >= now; if (next) nextMarked = true;
      box.append(h('div', { class: 'cev' + (e.t < now ? ' past' : '') + (next ? ' next' : '') },
        h('span', { class: 'ctm' }, RC.fdate(e.t, tz, 'time')), h('span', { class: 'cim i' + e.imp, title: e.imp + ' impact' }), h('b', { class: 'ccy' }, e.ccy), h('span', { class: 'cti' }, e.title),
        h('span', { class: 'cvals' }, e.a ? h('span', null, 'A ', h('b', null, e.a)) : null, e.f ? h('span', null, 'F ', e.f) : null, e.p ? h('span', null, 'P ', e.p) : null)));
    }
    const n = RC.$('.cev.next', box); if (n) setTimeout(() => n.scrollIntoView({ block: 'center' }), 30);
  }
  if (!calWidget) draw(); load();
  return { destroy() { clearTimeout(timer); } };
}

/* =================== object tree =================== */
function treePanel(body, head) {
  head.append(h('b', null, 'Object tree'), h('div', { class: 'sp' }), h('button', { class: 'ib', title: 'Remove all drawings', onclick: () => { const c = app().active; if (c && c.dm) c.dm.removeAll(); } }, ui.ico('trash')));
  const box = h('div', { class: 'tree' }); body.append(box);
  function draw() {
    box.innerHTML = ''; const c = app().active; if (!c) return;
    box.append(h('div', { class: 'thd' }, (c.sym ? c.sym.s : '') + ' · ' + RC.IV.label(c.cfg.iv)));
    box.append(h('div', { class: 'tsec' }, 'Indicators (' + c.inds.length + ')'));
    for (const ind of c.inds) box.append(h('div', { class: 'tr' + (ind.ic.vis ? '' : ' off') }, ui.ico('fx'), h('span', { class: 'tn', onclick: () => RC.dlg.indSettings(c, ind) }, ind.def.short || ind.def.name),
      h('button', { class: 'ib', title: ind.ic.vis ? 'Hide' : 'Show', onclick: () => c.updateIndicator(ind.uid, { vis: !ind.ic.vis }) }, ui.ico(ind.ic.vis ? 'eye' : 'eyeoff')), h('button', { class: 'ib', title: 'Settings', onclick: () => RC.dlg.indSettings(c, ind) }, ui.ico('gear')), h('button', { class: 'ib', title: 'Remove', onclick: () => c.removeIndicator(ind.uid) }, ui.ico('trash'))));
    const L = c.dm ? c.dm.list.filter(d => !RC.TOOLS[d.tool] || !RC.TOOLS[d.tool].temp) : [];
    box.append(h('div', { class: 'tsec' }, 'Drawings (' + L.length + ')'));
    if (!L.length) box.append(h('div', { class: 'sempty' }, 'No drawings on this symbol yet.'));
    for (const d of L.slice().sort((a, b) => (b.z || 0) - (a.z || 0))) {
      const t = RC.TOOLS[d.tool] || { name: d.tool };
      box.append(h('div', { class: 'tr' + (d.hide ? ' off' : '') + (c.dm.sel === d.id ? ' on' : '') }, ui.ico(ui.TOOL_ICON[d.tool] || 'trend'), h('span', { class: 'tn', onclick: () => { c.dm.select(d.id); const i = c.t2i(d.pts[0].t); if (i < c.ri - c.vis().n || i > c.ri) { c.ri = i + c.vis().n / 2; c._clampView(); c.render(true); } } }, t.name + (d.text ? ' · ' + String(d.text).slice(0, 18) : '')),
        h('button', { class: 'ib', title: d.hide ? 'Show' : 'Hide', onclick: () => c.dm.update(d.id, { hide: !d.hide }) }, ui.ico(d.hide ? 'eyeoff' : 'eye')), h('button', { class: 'ib', title: d.lock ? 'Unlock' : 'Lock', onclick: () => c.dm.update(d.id, { lock: !d.lock }) }, ui.ico(d.lock ? 'lock' : 'unlock')), h('button', { class: 'ib', title: 'Remove', onclick: () => c.dm.remove(d.id) }, ui.ico('trash'))));
    }
  }
  const ev = ['drawings', 'inds', 'active', 'symbol']; const f = RC.debounce(draw, 60); ev.forEach(e => app().on(e, f)); draw();
  return { destroy() { ev.forEach(e => app().off(e, f)); } };
}

/* =================== data window =================== */
function dataPanel(body, head) {
  head.append(h('b', null, 'Data window'));
  const box = h('div', { class: 'dw' }); body.append(box);
  function draw() {
    box.innerHTML = ''; const c = app().active; if (!c || !c.bars.length) return;
    const n = c.bars.length, i = c.cross ? RC.clamp(Math.round(c.cross.i), 0, n - 1) : n - 1, b = c.bars[i], pb = c.bars[i - 1], p = c.prec(), iv = RC.IV.parse(c.cfg.iv);
    const row = (k, v, col) => box.append(h('div', { class: 'dwr' }, h('span', null, k), h('b', { style: col ? { color: col } : null }, v)));
    box.append(h('div', { class: 'tsec' }, (c.sym ? c.sym.s : '') + ' · ' + RC.IV.label(c.cfg.iv)));
    row('Date', RC.fdate(b.t, c.tz, 'date')); if (iv.intraday) row('Time', RC.fdate(b.t, c.tz, 'time'));
    row('Open', RC.fmt.price(b.o, p)); row('High', RC.fmt.price(b.h, p)); row('Low', RC.fmt.price(b.l, p)); row('Close', RC.fmt.price(b.c, p));
    if (pb) { const ch = b.c - pb.c; row('Change', RC.fmt.signed(ch, p) + ' (' + RC.fmt.pct((b.c / pb.c - 1) * 100) + ')', ch >= 0 ? 'var(--up)' : 'var(--down)'); }
    row('Volume', RC.fmt.vol(b.v));
    for (const ind of c.inds) {
      if (!ind.res) continue; box.append(h('div', { class: 'tsec' }, ind.def.short || ind.def.name));
      for (const pl of ind.def.pl) { if (!c.indStyle(ind, pl).v) continue; const a = ind.res[pl.id], off = (ind.res.$off && ind.res.$off[pl.id]) || 0, v = a ? a[i - off] : NaN; if (!a) continue; row(pl.name, isN(v) ? c.fmtInd(ind, v) : '∅', isN(v) ? c._plotColor(ind.res, pl, c.indStyle(ind, pl), i - off, v) : null); }
    }
  }
  const f = RC.throttle ? RC.throttle(draw, 80) : draw; ['cross', 'data', 'active', 'symbol', 'inds'].forEach(e => app().on(e, f)); draw();
  return { destroy() { ['cross', 'data', 'active', 'symbol', 'inds'].forEach(e => app().off(e, f)); } };
}

/* =================== panel host =================== */
const DEFS = [
  { id: 'watchlist', icon: 'list', title: 'Watchlist, details', mount: watchPanel },
  { id: 'alerts', icon: 'alarm', title: 'Alerts', mount: alertsPanel },
  { id: 'hot', icon: 'fire', title: 'Hotlist (top movers)', mount: hotPanel },
  { id: 'calendar', icon: 'calendar', title: 'Economic calendar', mount: calPanel },
  { id: 'tree', icon: 'tree', title: 'Object tree', mount: treePanel },
  { id: 'dataw', icon: 'data', title: 'Data window', mount: dataPanel }];
const P = RC.panels = { cur: null, inst: null, DEFS };
P.init = function () {
  const rail = RC.$('#rail'); rail.innerHTML = '';
  for (const d of DEFS) rail.append(h('button', { class: 'rb', data: { p: d.id }, title: d.title, onclick: () => P.toggle(d.id) }, ui.ico(d.icon)));
  rail.append(h('div', { class: 'sp' }), h('button', { class: 'rb', title: 'Keyboard shortcuts & help', onclick: () => RC.dlg.shortcuts() }, ui.ico('help')));
  const rp = RC.$('#rpanel'), grip = h('div', { class: 'rgrip', title: 'Drag to resize' });
  rp.innerHTML = ''; rp.append(grip, h('div', { class: 'rph' }), h('div', { class: 'rpb' }));
  grip.addEventListener('pointerdown', e => { e.preventDefault(); const x0 = e.clientX, w0 = rp.offsetWidth; const mv = ev => { const w = RC.clamp(w0 - (ev.clientX - x0), 220, Math.min(640, innerWidth * 0.5)); rp.style.width = w + 'px'; }; const upf = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', upf); S().rightW = rp.offsetWidth; app().saveSettings(); for (const c of app().charts) c.resize(); }; addEventListener('pointermove', mv); addEventListener('pointerup', upf); });
  if (S().rightW) rp.style.width = S().rightW + 'px';
  if (S().rightOpen !== false && !RC.isPhone()) P.toggle(S().rightPanel || 'watchlist', true); else P.toggle(null, false);
};
P.toggle = function (id, force) {
  const open = force != null ? force && !!id : !(P.cur === id);
  if (P.inst) { try { P.inst.destroy(); } catch (e) { console.warn(e); } P.inst = null; }
  const rp = RC.$('#rpanel'), root = document.documentElement;
  RC.$$('#rail .rb, #mnav button').forEach(b => b.classList.toggle('on', open && b.dataset.p === id));
  if (!open) { P.cur = null; root.classList.remove('rp-open'); if (!RC.isPhone()) { S().rightOpen = false; app().saveSettings(); } setTimeout(() => app().charts.forEach(c => c.resize()), 0); return; }
  const def = DEFS.find(d => d.id === id) || DEFS[0];
  P.cur = def.id; root.classList.add('rp-open');
  if (!RC.isPhone()) { S().rightPanel = def.id; S().rightOpen = true; app().saveSettings(); }
  const head = RC.$('.rph', rp), body = RC.$('.rpb', rp); head.innerHTML = ''; body.innerHTML = ''; body.className = 'rpb p-' + def.id;
  const hb = h('div', { class: 'rphb' }); head.append(hb, h('button', { class: 'ib rpx', title: 'Close panel', onclick: () => P.toggle(def.id, false) }, ui.ico('close')));
  P.inst = def.mount(body, hb) || { destroy() { } };
  setTimeout(() => app().charts.forEach(c => c.resize()), 0);
};
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
