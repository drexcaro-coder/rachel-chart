/* RACHEL CHART — core utilities: DOM, storage, events, formatting, colors, time zones, intervals */
(function (RC) {
'use strict';
const D = typeof document !== 'undefined' ? document : null;

/* ---------- DOM ---------- */
RC.$ = (s, r) => (r || D).querySelector(s);
RC.$$ = (s, r) => Array.from((r || D).querySelectorAll(s));
RC.h = function (tag, a, ...kids) {
  const e = D.createElement(tag);
  if (a) for (const k in a) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'data') for (const d in v) e.dataset[d] = v[d];
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
};
RC.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
RC.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
RC.uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
RC.isNum = v => typeof v === 'number' && isFinite(v);
RC.clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
RC.merge = function merge(t, s) {
  if (!s || typeof s !== 'object') return t;
  for (const k in s) {
    const v = s[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (!t[k] || typeof t[k] !== 'object' || Array.isArray(t[k])) t[k] = {}; merge(t[k], v); }
    else t[k] = Array.isArray(v) ? RC.clone(v) : v;
  }
  return t;
};
RC.debounce = (f, ms) => { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => f.apply(this, a), ms); }; };
RC.throttle = (f, ms) => { let last = 0, t; return function (...a) { const n = Date.now(); clearTimeout(t); if (n - last >= ms) { last = n; f.apply(this, a); } else t = setTimeout(() => { last = Date.now(); f.apply(this, a); }, ms - (n - last)); }; };
RC.sleep = ms => new Promise(r => setTimeout(r, ms));
RC.lowerBound = function (arr, v, key) { // first index with arr[i][key] >= v
  let lo = 0, hi = arr.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m][key] < v) lo = m + 1; else hi = m; }
  return lo;
};

/* ---------- storage ---------- */
const mem = {};
RC.store = {
  get(k, d) {
    try { const v = localStorage.getItem('rc.' + k); if (v != null) return JSON.parse(v); } catch (e) { /* storage blocked */ }
    return k in mem ? RC.clone(mem[k]) : d;
  },
  set(k, v) { mem[k] = v; try { localStorage.setItem('rc.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { delete mem[k]; try { localStorage.removeItem('rc.' + k); } catch (e) { /* ignore */ } },
  all() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('rc.')) o[k.slice(3)] = JSON.parse(localStorage.getItem(k)); } } catch (e) { Object.assign(o, RC.clone(mem)); } return o; }
};
RC.idb = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise(res => {
    try { const r = indexedDB.open('rachel-chart', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); }
    catch (e) { res(null); }
  }));
  return {
    async get(k) {
      const db = await open(); if (!db) return mem['idb:' + k];
      return new Promise(res => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); } catch (e) { res(undefined); } });
    },
    async set(k, v) {
      const db = await open(); if (!db) { mem['idb:' + k] = v; return false; }
      return new Promise(res => { try { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch (e) { res(false); } });
    }
  };
})();

/* ---------- events ---------- */
class Emitter {
  on(ev, f) { if (!this._ev) this._ev = {}; (this._ev[ev] || (this._ev[ev] = new Set())).add(f); return () => this.off(ev, f); }
  off(ev, f) { if (this._ev && this._ev[ev]) this._ev[ev].delete(f); }
  emit(ev, ...a) { const s = this._ev && this._ev[ev]; if (!s) return; for (const f of Array.from(s)) { try { f(...a); } catch (e) { console.error('[RC]', ev, e); } } }
}
RC.Emitter = Emitter;
RC.bus = new Emitter();

/* ---------- numbers ---------- */
RC.decimals = function (tick) {
  if (tick == null || tick === '') return null;
  const n = typeof tick === 'string' ? parseFloat(tick) : tick;
  if (!(n > 0)) return null;
  if (n >= 1) return 0;
  const s = typeof tick === 'string' && !/e/i.test(tick) ? tick : n.toFixed(12);
  const m = s.replace(/0+$/, '').split('.');
  return m[1] ? Math.min(10, m[1].length) : 0;
};
RC.autoPrec = function (p) {
  const a = Math.abs(p);
  if (!(a > 0)) return 2;
  if (a >= 1000) return 2; if (a >= 10) return 3; if (a >= 1) return 4; if (a >= 0.1) return 5; if (a >= 0.01) return 6; if (a >= 0.0001) return 7;
  return 8;
};
function groupInt(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
RC.fmt = {
  sep: false,
  price(v, prec) {
    if (v == null || !isFinite(v)) return '—';
    if (prec == null) prec = RC.autoPrec(v);
    let s = Math.abs(v).toFixed(prec);
    if (RC.fmt.sep) { const i = s.indexOf('.'); s = i < 0 ? groupInt(s) : groupInt(s.slice(0, i)) + s.slice(i); }
    return (v < 0 && +s !== 0 ? '−' : '') + s;
  },
  num(v, d) { if (v == null || !isFinite(v)) return '—'; return (v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 2 : d); },
  vol(v) {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v), sg = v < 0 ? '−' : '';
    const f = (x, u) => sg + (x >= 100 ? x.toFixed(1) : x >= 10 ? x.toFixed(2) : x.toFixed(3)).replace(/\.?0+$/, '') + u;
    if (a >= 1e12) return f(a / 1e12, 'T'); if (a >= 1e9) return f(a / 1e9, 'B'); if (a >= 1e6) return f(a / 1e6, 'M'); if (a >= 1e3) return f(a / 1e3, 'K');
    return sg + (a >= 100 ? a.toFixed(0) : a >= 1 ? a.toFixed(2) : a.toPrecision(3)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  },
  pct(v, d) { if (v == null || !isFinite(v)) return '—'; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 2 : d) + '%'; },
  signed(v, prec) { if (v == null || !isFinite(v)) return '—'; return (v > 0 ? '+' : v < 0 ? '−' : '') + RC.fmt.price(Math.abs(v), prec); },
  dur(ms) {
    const a = Math.abs(ms), s = Math.floor(a / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
    if (d >= 1) return d + 'd' + (h % 24 ? ' ' + (h % 24) + 'h' : '');
    if (h >= 1) return h + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
    if (m >= 1) return m + 'm' + (s % 60 ? ' ' + (s % 60) + 's' : '');
    return s + 's';
  },
  countdown(ms) {
    if (ms < 0) ms = 0; const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = n => String(n).padStart(2, '0');
    if (h >= 24) return Math.floor(h / 24) + 'd ' + p(h % 24) + 'h';
    return (h ? p(h) + ':' : '') + p(m) + ':' + p(x);
  }
};

/* ---------- colors ---------- */
const NAMED = { white: '#ffffff', black: '#000000', red: '#ff0000', green: '#008000', blue: '#0000ff', transparent: 'rgba(0,0,0,0)' };
RC.color = {
  parse(c) {
    if (!c) return { r: 0, g: 0, b: 0, a: 0 };
    c = String(c).trim(); if (NAMED[c]) c = NAMED[c];
    let m;
    if (c[0] === '#') {
      let h = c.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map(x => x + x).join('');
      const n = parseInt(h.slice(0, 6), 16);
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
    }
    if ((m = c.match(/rgba?\(([^)]+)\)/i))) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return { r: p[0] | 0, g: p[1] | 0, b: p[2] | 0, a: p.length > 3 ? p[3] : 1 }; }
    return { r: 0, g: 0, b: 0, a: 1 };
  },
  rgba(o) { return 'rgba(' + o.r + ',' + o.g + ',' + o.b + ',' + (+o.a.toFixed(3)) + ')'; },
  hex(c) { const o = RC.color.parse(c), x = n => n.toString(16).padStart(2, '0'); return '#' + x(o.r) + x(o.g) + x(o.b); },
  alpha(c) { return RC.color.parse(c).a; },
  withAlpha(c, a) { const o = RC.color.parse(c); o.a = a; return RC.color.rgba(o); },
  mulAlpha(c, k) { const o = RC.color.parse(c); o.a = RC.clamp(o.a * k, 0, 1); return RC.color.rgba(o); },
  mix(a, b, t) { const x = RC.color.parse(a), y = RC.color.parse(b); return RC.color.rgba({ r: Math.round(x.r + (y.r - x.r) * t), g: Math.round(x.g + (y.g - x.g) * t), b: Math.round(x.b + (y.b - x.b) * t), a: x.a + (y.a - x.a) * t }); },
  lum(c) { const o = RC.color.parse(c); return (0.2126 * o.r + 0.7152 * o.g + 0.0722 * o.b) / 255; },
  ink(c) { return RC.color.lum(c) > 0.6 ? '#111111' : '#ffffff'; }
};

/* ---------- time zones ---------- */
const tzCache = new Map(), dtf = new Map();
function getDTF(tz) {
  let f = dtf.get(tz);
  if (!f) { try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch (e) { f = null; } dtf.set(tz, f); }
  return f;
}
RC.tz = {
  local: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } })(),
  list: ['UTC', 'Etc/GMT+10', 'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'America/Toronto', 'America/Mexico_City', 'America/Bogota', 'America/Sao_Paulo', 'America/Argentina/Buenos_Aires', 'Atlantic/Reykjavik', 'Europe/London', 'Europe/Lisbon', 'Europe/Madrid', 'Europe/Paris', 'Europe/Berlin', 'Europe/Zurich', 'Europe/Rome', 'Europe/Warsaw', 'Europe/Athens', 'Europe/Istanbul', 'Europe/Moscow', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Lagos', 'Asia/Jerusalem', 'Asia/Riyadh', 'Asia/Bahrain', 'Asia/Qatar', 'Asia/Kuwait', 'Asia/Dubai', 'Asia/Tehran', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Manila', 'Asia/Hong_Kong', 'Asia/Shanghai', 'Asia/Taipei', 'Asia/Seoul', 'Asia/Tokyo', 'Australia/Perth', 'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Auckland', 'Pacific/Chatham'],
  resolve(tz, sym) { if (!tz || tz === 'local') return RC.tz.local; if (tz === 'exchange') return (sym && sym.tz) || 'UTC'; return tz; },
  /** offset in ms (local - UTC) for zone tz at time t */
  offset(t, tz) {
    if (!tz || tz === 'UTC') return 0;
    const key = tz + '|' + Math.floor(t / 900000);
    let v = tzCache.get(key);
    if (v === undefined) {
      const f = getDTF(tz);
      if (!f) v = 0;
      else {
        const p = {}; for (const x of f.formatToParts(new Date(t))) p[x.type] = x.value;
        const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
        v = asUTC - Math.floor(t / 1000) * 1000;
      }
      if (tzCache.size > 20000) tzCache.clear();
      tzCache.set(key, v);
    }
    return v;
  },
  label(tz) {
    const z = tz === 'local' ? RC.tz.local : tz;
    if (z === 'UTC') return 'UTC';
    const o = RC.tz.offset(Date.now(), z) / 60000, s = o >= 0 ? '+' : '-', a = Math.abs(o);
    return '(UTC' + s + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : '') + ') ' + z.replace(/_/g, ' ').split('/').pop();
  }
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
RC.MON = MON; RC.WD = WD;
/** calendar parts of t in zone tz */
RC.tparts = function (t, tz) {
  const d = new Date(t + RC.tz.offset(t, tz));
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), wd: d.getUTCDay() };
};
const p2 = n => String(n).padStart(2, '0');
RC.fdate = function (t, tz, kind) {
  const p = RC.tparts(t, tz);
  switch (kind) {
    case 'time': return p2(p.h) + ':' + p2(p.mi);
    case 'times': return p2(p.h) + ':' + p2(p.mi) + ':' + p2(p.s);
    case 'day': return String(p.d);
    case 'dm': return p.d + ' ' + MON[p.mo];
    case 'mon': return MON[p.mo];
    case 'year': return String(p.y);
    case 'monyr': return MON[p.mo] + " '" + String(p.y).slice(2);
    case 'date': return p.d + ' ' + MON[p.mo] + ' ' + p.y;
    case 'iso': return p.y + '-' + p2(p.mo + 1) + '-' + p2(p.d);
    case 'isot': return p.y + '-' + p2(p.mo + 1) + '-' + p2(p.d) + 'T' + p2(p.h) + ':' + p2(p.mi);
    case 'full': return WD[p.wd] + ' ' + p.d + ' ' + MON[p.mo] + " '" + String(p.y).slice(2) + '  ' + p2(p.h) + ':' + p2(p.mi);
    case 'fulld': return WD[p.wd] + ' ' + p.d + ' ' + MON[p.mo] + " '" + String(p.y).slice(2);
    default: return p.d + ' ' + MON[p.mo] + ' ' + p.y + ' ' + p2(p.h) + ':' + p2(p.mi);
  }
};

/* ---------- intervals ---------- */
const UMS = { S: 1000, m: 60000, D: 86400000, W: 604800000, M: 2629746000 };
const DAY = 86400000, WEEK = 604800000, MONDAY0 = 4 * DAY; // 1970-01-05 is a Monday
const ivCache = new Map();
RC.IV = {
  parse(code) {
    code = String(code == null ? '' : code).trim();
    let r = ivCache.get(code); if (r) return r;
    let m = code.match(/^(\d+)?\s*([smhdwMSDW]|min|mo)?$/);
    if (!m) return RC.IV.parse('60');
    let n = m[1] ? parseInt(m[1], 10) : 1, u = m[2] || 'm';
    if (u === 's' || u === 'S') u = 'S';
    else if (u === 'min') u = 'm';
    else if (u === 'h') { n *= 60; u = 'm'; }
    else if (u === 'd' || u === 'D') u = 'D';
    else if (u === 'w' || u === 'W') u = 'W';
    else if (u === 'M' || u === 'mo') u = 'M';
    if (!(n > 0)) n = 1;
    const c = u === 'm' ? String(n) : n + u;
    r = { code: c, n, u, ms: n * UMS[u], intraday: u === 'S' || u === 'm' };
    ivCache.set(code, r); ivCache.set(c, r);
    return r;
  },
  norm(code) { return RC.IV.parse(code).code; },
  ms(code) { return RC.IV.parse(code).ms; },
  label(code) {
    const v = RC.IV.parse(code);
    if (v.u === 'S') return v.n + 's';
    if (v.u === 'm') return v.n % 60 === 0 ? v.n / 60 + 'h' : v.n + 'm';
    return v.n + v.u;
  },
  long(code) {
    const v = RC.IV.parse(code), pl = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
    if (v.u === 'S') return pl(v.n, 'second');
    if (v.u === 'm') return v.n % 60 === 0 ? pl(v.n / 60, 'hour') : pl(v.n, 'minute');
    return pl(v.n, { D: 'day', W: 'week', M: 'month' }[v.u]);
  },
  start(t, code) {
    const v = RC.IV.parse(code);
    if (v.u === 'M') {
      const d = new Date(t); let idx = d.getUTCFullYear() * 12 + d.getUTCMonth(); idx = Math.floor(idx / v.n) * v.n;
      return Date.UTC(Math.floor(idx / 12), idx % 12, 1);
    }
    if (v.u === 'W') return Math.floor((t - MONDAY0) / (v.n * WEEK)) * v.n * WEEK + MONDAY0;
    return Math.floor(t / v.ms) * v.ms;
  },
  next(t, code) {
    const v = RC.IV.parse(code), s = RC.IV.start(t, code);
    if (v.u === 'M') { const d = new Date(s); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + v.n, 1); }
    return s + v.ms;
  },
  cmp(a, b) { return RC.IV.ms(a) - RC.IV.ms(b); },
  /** every interval TradingView offers, grouped */
  groups: [
    ['Minutes', ['1', '2', '3', '5', '10', '15', '30', '45']],
    ['Hours', ['60', '120', '180', '240', '360', '480', '720']],
    ['Days', ['1D', '2D', '3D', '1W', '2W', '1M', '3M', '6M', '12M']]
  ]
};
RC.DAY = DAY; RC.WEEK = WEEK;

/* ---------- misc ---------- */
RC.download = function (name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
  const u = URL.createObjectURL(blob), a = RC.h('a', { href: u, download: name });
  D.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 1500);
};
RC.copyText = async function (s) {
  try { await navigator.clipboard.writeText(s); return true; } catch (e) {
    try { const ta = RC.h('textarea', { style: { position: 'fixed', opacity: 0 } }); ta.value = s; D.body.append(ta); ta.select(); const ok = D.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; }
  }
};
RC.isTouch = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
RC.isPhone = () => typeof innerWidth !== 'undefined' && innerWidth < 760;
RC.dpr = () => Math.min(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio || 1 : 1, 2.5);

})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
