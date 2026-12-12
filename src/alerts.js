/* RACHEL CHART — alerts engine: price and drawing alerts, live while the app is open */
(function (RC) {
'use strict';
const h = RC.h, ui = () => RC.ui, S = () => RC.S || {};
const isN = v => typeof v === 'number' && isFinite(v);
const OPS = { cross: 'Crossing', up: 'Crossing up', down: 'Crossing down', gt: 'Greater than', lt: 'Less than' };
const TRIG = { once: 'Only once', bar: 'Once per bar', every: 'Every time' };

/** pure: did price move from prev → cur trigger op against level v (lv0 = level at prev time) */
function hit(op, prev, cur, v, lv0) {
  if (!isN(cur) || !isN(v)) return false;
  const a = isN(lv0) ? lv0 : v;
  switch (op) {
    case 'gt': return cur > v;
    case 'lt': return cur < v;
    case 'up': return isN(prev) && prev < a && cur >= v;
    case 'down': return isN(prev) && prev > a && cur <= v;
    default: return isN(prev) && ((prev < a && cur >= v) || (prev > a && cur <= v));
  }
}
/** level of a drawing at time t (lines extend to the right) */
function drawingLevel(d, t, chart) {
  if (!d || !d.pts || !d.pts.length) return NaN;
  if (d.tool === 'hline' || d.tool === 'hray' || d.tool === 'pricelabel' || d.tool === 'pricenote') return d.pts[0].p;
  const [A, B] = d.pts; if (!B) return A.p;
  let x0, x1, x;
  if (chart && chart.bars && chart.bars.length) { x0 = chart.t2i(A.t); x1 = chart.t2i(B.t); x = chart.t2i(t); } else { x0 = A.t; x1 = B.t; x = t; }
  if (x1 === x0) return B.p;
  return A.p + (B.p - A.p) * (x - x0) / (x1 - x0);
}

const A = RC.alerts = new RC.Emitter();
A.hit = hit; A.drawingLevel = drawingLevel; A.OPS = OPS;
A.list = RC.store.get('alerts', []) || [];
A.log = RC.store.get('alertLog', []) || [];
A.state = {}; A.subs = {};
A._save = () => { RC.store.set('alerts', A.list); A.emit('change'); A.sync(); };
A.describe = a => (a.src === 'drawing' ? (RC.TOOLS[a.dtool] || {}).name || 'Drawing' : 'Price') + ' ' + (OPS[a.op] || a.op).toLowerCase() + (a.src === 'price' ? ' ' + a.v : '') + ' · ' + (TRIG[a.trig] || a.trig) + (a.exp ? ' · until ' + RC.fdate(a.exp, RC.tz.local, 'full') : '');
A.save = a => { const k = A.list.findIndex(x => x.id === a.id); a.fired = false; a.on = true; a.lastFire = 0; if (k >= 0) A.list[k] = a; else A.list.push(a); delete A.state[a.id]; A._save(); };
A.remove = id => { A.list = A.list.filter(a => a.id !== id); delete A.state[id]; A._save(); };
A.toggle = id => { const a = A.list.find(x => x.id === id); if (!a) return; a.on = !a.on; if (a.on) { a.fired = false; delete A.state[a.id]; } A._save(); };
A.clear = () => { A.list = []; A.state = {}; A._save(); };
A.clearLog = () => { A.log = []; RC.store.set('alertLog', A.log); A.emit('change'); };

/** keep one ticker subscription per symbol that has active alerts */
A.sync = function () {
  const need = new Set(A.list.filter(a => a.on && !(a.fired && a.trig === 'once')).map(a => a.sym));
  for (const k in A.subs) if (!need.has(k)) { A.subs[k](); delete A.subs[k]; }
  for (const k of need) {
    if (A.subs[k]) continue; A.subs[k] = () => { };
    RC.symbols.resolve(k).then(sym => { if (!A.subs[k]) return; A.subs[k] = RC.tickers.watch(sym, ev => A.tick(k, ev.last, Date.now())); }).catch(() => { });
  }
};
A.onBar = function (ch) { if (ch && ch.sym && ch.bars.length) A.tick(ch.sym.key, ch.bars[ch.bars.length - 1].c, Date.now()); };
A.tick = function (key, price, now) {
  if (!isN(price)) return;
  for (const a of A.list) {
    if (a.sym !== key || !a.on || (a.fired && a.trig === 'once')) continue;
    if (a.exp && now > a.exp) { a.on = false; A._log(a, 'Expired without triggering'); A._save(); continue; }
    const st = A.state[a.id] || (A.state[a.id] = { prev: NaN, lv: NaN });
    let v = a.v;
    if (a.src === 'drawing') {
      const ch = RC.app && RC.app.charts.find(c => c.sym && c.sym.key === key);
      const L = RC.drawStore.list(key), d = L.find(x => x.id === a.did);
      if (!d) { a.on = false; A._log(a, 'Stopped: the drawing was removed'); A._save(); continue; }
      v = drawingLevel(d, now, ch);
    }
    const fire = hit(a.op, st.prev, price, v, st.lv);
    st.prev = price; st.lv = v;
    if (!fire) continue;
    if (a.trig === 'bar') { const bs = RC.IV.start(now, a.iv || '1'); if (a.lastBar === bs) continue; a.lastBar = bs; }
    if (a.trig === 'every' && now - (a.lastFire || 0) < 60000) continue;
    if ((a.op === 'gt' || a.op === 'lt') && a.trig !== 'once' && now - (a.lastFire || 0) < 60000) continue;
    a.lastFire = now; if (a.trig === 'once') a.fired = true;
    A._fire(a, price, v);
  }
};
A._log = function (a, text) { A.log.unshift({ id: a.id, sym: a.sym, symS: a.symS, at: Date.now(), text }); A.log = A.log.slice(0, 300); RC.store.set('alertLog', A.log); A.emit('change'); };
A._fire = function (a, price, v) {
  const p = RC.fmt.price(price, RC.autoPrec(price)), text = (a.msg ? a.msg + ' — ' : '') + a.symS + ' ' + (OPS[a.op] || a.op).toLowerCase() + ' ' + RC.fmt.price(v, RC.autoPrec(v)) + ' (price ' + p + ')';
  A._log(a, text); RC.store.set('alerts', A.list); A.sync();
  if (a.sound !== false && S().sound !== false && RC.ui) RC.ui.beep('alert');
  if (RC.ui) RC.ui.toast(h('span', null, h('b', null, '🔔 Alert · '), text), 'alert', 0);
  if (a.notify !== false && S().notify !== false && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    const title = 'RACHEL CHART · ' + a.symS, opt = { body: text, tag: 'rc-' + a.id + '-' + Date.now(), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', renotify: true };
    const viaSW = navigator.serviceWorker && navigator.serviceWorker.controller ? navigator.serviceWorker.ready.then(r => r.showNotification(title, opt)) : Promise.reject(new Error('no sw'));
    viaSW.catch(() => { try { new Notification(title, opt); } catch (e) { /* not allowed */ } });
  }
  if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (e) { /* ignore */ }
};
A.init = function () { A.sync(); A.emit('change'); };
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
