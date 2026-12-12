/* RACHEL CHART — data API for Cloudflare (Workers or Pages Functions).
   /api/health                 → status
   /api/proxy?u=<https url>    → GET-only market-data proxy, allow-listed hosts only (adds CORS)
   /api/binance-symbols?m=spot|futures → compact Binance symbol list, cached 6 h */
const ALLOW = [
  /^query[12]\.finance\.yahoo\.com$/, /^nfs\.faireconomy\.media$/, /^cdn\.cboe\.com$/,
  /^api\.binance\.com$/, /^data-api\.binance\.vision$/, /^fapi\.binance\.com$/,
  /^api\.bybit\.com$/, /^www\.okx\.com$/, /^api\.exchange\.coinbase\.com$/, /^api\.kraken\.com$/,
  /^api\.bitget\.com$/, /^api\.gateio\.ws$/, /^api\.kucoin\.com$/, /^api-futures\.kucoin\.com$/, /^api\.mexc\.com$/
];
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Max-Age': '86400' };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 RACHEL-CHART';
const json = (o, status, extra) => new Response(JSON.stringify(o), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, CORS, extra || {}) });

/** how long the edge may reuse a response (seconds) */
export function ttlFor(u) {
  const h = u.hostname, p = u.pathname;
  if (h === 'nfs.faireconomy.media') return 600;
  if (/exchangeInfo|instruments|symbols|contracts|currency_pairs|AssetPairs|products$/i.test(p)) return 3600;
  if (/\/v1\/finance\/search/.test(p)) return 300;
  if (/\/v7\/finance\/spark/.test(p)) return 8;
  if (/\/v8\/finance\/chart/.test(p)) { const iv = u.searchParams.get('interval') || ''; return /m$/.test(iv) && !/mo$/.test(iv) ? 2 : 30; }
  return 2;
}
export function allowed(target) {
  let u; try { u = new URL(target); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return null;
  return ALLOW.some(r => r.test(u.hostname)) ? u : null;
}
async function upstream(u, ttl) {
  const headers = { 'User-Agent': UA, Accept: 'application/json,text/plain,*/*', 'Accept-Language': 'en-US,en;q=0.9' };
  const cf = { cacheEverything: true, cacheTtlByStatus: { '200-299': ttl, '404': 2, '429': 0, '500-599': 0 } };
  let r = await fetch(u.toString(), { headers, cf });
  if (/^query[12]\.finance\.yahoo\.com$/.test(u.hostname) && (r.status === 401 || r.status === 403 || r.status === 429 || r.status >= 500)) {
    const alt = new URL(u.toString()); alt.hostname = u.hostname.startsWith('query1') ? 'query2.finance.yahoo.com' : 'query1.finance.yahoo.com';
    const r2 = await fetch(alt.toString(), { headers, cf }); if (r2.ok) r = r2;
  }
  return r;
}
async function proxy(url) {
  const target = url.searchParams.get('u');
  if (!target) return json({ error: 'missing u' }, 400);
  const u = allowed(target); if (!u) return json({ error: 'host not allowed' }, 403);
  const ttl = ttlFor(u);
  try {
    const r = await upstream(u, ttl);
    const h = new Headers(CORS); h.set('Content-Type', r.headers.get('Content-Type') || 'application/json'); h.set('Cache-Control', 'public, max-age=' + ttl);
    return new Response(r.body, { status: r.status, headers: h });
  } catch (e) { return json({ error: 'upstream failed', detail: String(e && e.message || e) }, 502); }
}
async function binanceSymbols(url, ctx) {
  const m = url.searchParams.get('m') === 'futures' ? 'futures' : 'spot';
  const cache = caches.default, key = new Request('https://rachel-chart.cache/binance-symbols-' + m);
  const hit = await cache.match(key); if (hit) return hit;
  const src = m === 'spot' ? ['https://data-api.binance.vision/api/v3/exchangeInfo?permissions=SPOT&symbolStatus=TRADING', 'https://api.binance.com/api/v3/exchangeInfo?permissions=SPOT'] : ['https://fapi.binance.com/fapi/v1/exchangeInfo'];
  let j = null, err = '';
  for (const s of src) { try { const r = await fetch(s, { headers: { 'User-Agent': UA } }); if (r.ok) { j = await r.json(); break; } err = 'HTTP ' + r.status; } catch (e) { err = String(e); } }
  if (!j) return json({ error: 'binance unavailable', detail: err }, 502);
  const symbols = (j.symbols || []).filter(s => s.status === 'TRADING' && (m === 'spot' || s.contractType === 'PERPETUAL')).map(s => { const pf = (s.filters || []).find(f => f.filterType === 'PRICE_FILTER'); return [s.symbol, s.baseAsset, s.quoteAsset, pf ? pf.tickSize : '']; });
  const res = json({ m, n: symbols.length, symbols }, 200, { 'Cache-Control': 'public, max-age=21600' });
  if (ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone())); else await cache.put(key, res.clone());
  return res;
}
export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method not allowed' }, 405);
  const path = url.pathname.replace(/^.*\/api\//, '').replace(/\/+$/, '');
  if (path === 'health') return json({ ok: true, app: 'RACHEL CHART', time: Date.now() });
  if (path === 'proxy') return proxy(url);
  if (path === 'binance-symbols') return binanceSymbols(url, ctx);
  return json({ error: 'not found' }, 404);
}
