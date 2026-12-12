// Deterministic market-data mocks for browser tests (exchange REST formats + WebSocket streams).
const BASE = { BTC: 101000, ETH: 3900, SOL: 230, XRP: 2.4, BNB: 700, DOGE: 0.38, XAU: 3730, XAUT: 3728, XAG: 46, ADA: 1.05 };
const YBASE = { '^GSPC': 6050, '^NDX': 21500, '^DJI': 44000, '^VIX': 15.2, 'EURUSD=X': 1.052, 'GBPUSD=X': 1.271, 'JPY=X': 152.3, 'DX-Y.NYB': 106.1, 'GC=F': 3736, 'CL=F': 68.4, AAPL: 245.1, NVDA: 180.3, TSLA: 421.5, '2222.SR': 26.1 };
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const noise = t => { const x = Math.sin(t * 12.9898e-6 + 78.233) * 43758.5453; return x - Math.floor(x); };
export function price(sym, t) {
  const b = BASE[sym] || YBASE[sym] || 1 + hash(sym) * 50, ph = hash(sym) * 6.28;
  return b * Math.exp(0.035 * Math.sin(t / 7.7e7 + ph) + 0.018 * Math.sin(t / 1.9e7 + ph * 2) + 0.006 * Math.sin(t / 3.1e6) + 0.003 * (noise(t) - 0.5));
}
export function bar(sym, t, ms) {
  const o = price(sym, t), c = price(sym, t + ms), r = noise(t + 7) * 0.0025, r2 = noise(t + 13) * 0.0025;
  return { t, o, h: Math.max(o, c) * (1 + r), l: Math.min(o, c) * (1 - r2), c, v: 50 + noise(t + 3) * 900 };
}
const MIN = 60000, DAY = 86400000;
const ivMs = v => { v = String(v); if (/^\d+$/.test(v)) return +v * MIN; const m = v.match(/^(\d+)(m|min|h|H|d|D|Dutc|Hutc|w|W|Wutc|wk|M|Mutc|mo)?/); const n = +(m && m[1]) || 1, u = (m && m[2]) || 'm'; return n * ({ m: MIN, min: MIN, h: 60 * MIN, H: 60 * MIN, Hutc: 60 * MIN, d: DAY, D: DAY, Dutc: DAY, w: 7 * DAY, W: 7 * DAY, Wutc: 7 * DAY, wk: 7 * DAY, M: 30 * DAY, Mutc: 30 * DAY, mo: 30 * DAY }[u] || MIN); };
const align = (t, ms) => (ms >= 7 * DAY ? Math.floor((t - 4 * DAY) / ms) * ms + 4 * DAY : Math.floor(t / ms) * ms);
function series(sym, ms, end, n) { const out = [], last = align(Math.min(end - 1, Date.now()), ms); for (let k = n - 1; k >= 0; k--) out.push(bar(sym, last - k * ms, ms)); return out; }
const bybitIv = v => (v === 'D' ? DAY : v === 'W' ? 7 * DAY : v === 'M' ? 30 * DAY : +v * MIN);
const baseOf = s => s.replace(/[-_]?(USDT|USDC|USD)(-SWAP)?$/, '').replace(/^XBT/, 'BTC');

export function rest(urlStr) {
  const u = new URL(urlStr), p = u.searchParams, host = u.hostname, path = u.pathname;
  // Bybit
  if (host === 'api.bybit.com') {
    if (path.endsWith('/instruments-info')) {
      const lin = p.get('category') === 'linear', syms = lin ? ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XAUUSDT', 'XAGUSDT'] : ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'ADAUSDT', 'XAUTUSDT'];
      return { retCode: 0, result: { list: syms.map(s => ({ symbol: s, baseCoin: s.replace('USDT', ''), quoteCoin: 'USDT', status: 'Trading', contractType: 'LinearPerpetual', priceFilter: { tickSize: s.startsWith('BTC') ? '0.1' : s.startsWith('X') ? '0.01' : '0.0001' } })), nextPageCursor: '' } };
    }
    if (path.endsWith('/kline')) { const ms = bybitIv(p.get('interval')), n = Math.min(+p.get('limit') || 200, 1000); return { retCode: 0, result: { list: series(baseOf(p.get('symbol')), ms, +p.get('end') + 1, n).reverse().map(b => [String(b.t), b.o, b.h, b.l, b.c, b.v, b.v * b.c].map(String)) } }; }
    if (path.endsWith('/tickers')) { const syms = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'ADAUSDT', 'PEPEUSDT', 'WIFUSDT', 'SUIUSDT']; return { retCode: 0, result: { list: syms.map((s, i) => ({ symbol: s, lastPrice: String(price(baseOf(s), Date.now())), price24hPcnt: String((hash(s) - 0.45) * 0.2), turnover24h: String(1e6 * (i + 1) * 7), volume24h: '1000' })) } }; }
  }
  // OKX
  if (host === 'www.okx.com') {
    if (path.endsWith('/instruments')) {
      if (p.get('instType') === 'SPOT') return { code: '0', data: ['BTC-USDT', 'ETH-USDT', 'SOL-USDT'].map(id => ({ instId: id, baseCcy: id.split('-')[0], quoteCcy: 'USDT', tickSz: '0.01', state: 'live' })) };
      return { code: '0', data: ['BTC-USDT-SWAP', 'ETH-USDT-SWAP', 'XAU-USDT-SWAP', 'XAG-USDT-SWAP'].map(id => ({ instId: id, instFamily: id.replace('-SWAP', ''), ctType: 'linear', tickSz: '0.01', ctVal: '0.001', state: 'live' })) };
    }
    if (/candles$/.test(path)) { const ms = ivMs(p.get('bar')), n = Math.min(+p.get('limit') || 100, 300), end = +p.get('after') || Date.now() + ms; return { code: '0', data: series(baseOf(p.get('instId')), ms, end, n).reverse().map(b => [b.t, b.o, b.h, b.l, b.c, b.v, b.v, b.v * b.c, '1'].map(String)) }; }
  }
  // Bitget
  if (host === 'api.bitget.com') {
    if (path.endsWith('/spot/public/symbols')) return { code: '00000', data: ['BTCUSDT', 'ETHUSDT'].map(s => ({ symbol: s, baseCoin: s.replace('USDT', ''), quoteCoin: 'USDT', status: 'online', pricePrecision: '2' })) };
    if (path.endsWith('/contracts')) return { code: '00000', data: ['BTCUSDT', 'XAUUSDT', 'XAGUSDT'].map(s => ({ symbol: s, baseCoin: s.replace('USDT', ''), quoteCoin: 'USDT', symbolStatus: 'normal', pricePlace: '2', priceEndStep: '1' })) };
    if (/candles$/.test(path)) { const ms = ivMs(p.get('granularity')), n = Math.min(+p.get('limit') || 100, 1000); return { code: '00000', data: series(baseOf(p.get('symbol')), ms, +p.get('endTime') + 1, n).map(b => [b.t, b.o, b.h, b.l, b.c, b.v, b.v * b.c].map(String)) }; }
  }
  if (host === 'api.exchange.coinbase.com') {
    if (path === '/products') return ['BTC-USD', 'ETH-USD', 'SOL-USD'].map(id => ({ id, base_currency: id.split('-')[0], quote_currency: 'USD', status: 'online', trading_disabled: false, quote_increment: '0.01' }));
    if (path.endsWith('/candles')) { const g = +p.get('granularity') * 1000, end = Date.parse(p.get('end')) + 1; return series(baseOf(path.split('/')[2]), g, end, 299).reverse().map(b => [b.t / 1000, b.l, b.h, b.o, b.c, b.v]); }
  }
  if (host === 'api.kraken.com') {
    if (path.endsWith('/AssetPairs')) return { error: [], result: { XXBTZUSD: { altname: 'XBTUSD', wsname: 'XBT/USD', status: 'online', pair_decimals: 1, tick_size: '0.1' }, XETHZUSD: { altname: 'ETHUSD', wsname: 'ETH/USD', status: 'online', pair_decimals: 2, tick_size: '0.01' } } };
    if (path.endsWith('/OHLC')) { const ms = +p.get('interval') * MIN; return { error: [], result: { [p.get('pair')]: series(baseOf(p.get('pair')), ms, Date.now() + ms, 720).map(b => [b.t / 1000, b.o, b.h, b.l, b.c, b.c, b.v, 10]), last: 0 } }; }
  }
  if (host === 'api.gateio.ws') {
    if (path.endsWith('/currency_pairs')) return [{ id: 'BTC_USDT', base: 'BTC', quote: 'USDT', trade_status: 'tradable', precision: 1 }, { id: 'ETH_USDT', base: 'ETH', quote: 'USDT', trade_status: 'tradable', precision: 2 }];
    if (path.endsWith('/contracts')) return [{ name: 'BTC_USDT', order_price_round: '0.1', quanto_multiplier: '0.0001', status: 'trading' }, { name: 'XAU_USDT', order_price_round: '0.01', quanto_multiplier: '0.0001', status: 'trading' }];
    if (path.endsWith('/candlesticks')) { const ms = ivMs(p.get('interval')), to = +p.get('to') * 1000, from = +p.get('from') * 1000, n = Math.max(1, Math.round((to - from) / ms)); const sym = baseOf(p.get('currency_pair') || p.get('contract')), s = series(sym, ms, to + 1, Math.min(n, 999)); return p.get('contract') ? s.map(b => ({ t: b.t / 1000, o: String(b.o), h: String(b.h), l: String(b.l), c: String(b.c), v: Math.round(b.v * 1000) })) : s.map(b => [String(b.t / 1000), String(b.v * b.c), String(b.c), String(b.h), String(b.l), String(b.o), String(b.v), 'true']); }
  }
  if (host === 'data-api.binance.vision' || host === 'fapi.binance.com' || host === 'api.binance.com') {
    if (path.endsWith('/exchangeInfo')) return { symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'PAXGUSDT'].map(s => ({ symbol: s, status: 'TRADING', contractType: 'PERPETUAL', baseAsset: s.replace('USDT', ''), quoteAsset: 'USDT', filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.01' }] })) };
    if (path.endsWith('/klines')) { const ms = ivMs(p.get('interval')), n = Math.min(+p.get('limit') || 500, 1000); return series(baseOf(p.get('symbol')), ms, +p.get('endTime') + 1, n).map(b => [b.t, String(b.o), String(b.h), String(b.l), String(b.c), String(b.v), b.t + ms - 1, '0', 10, String(b.v / 2), '0', '0']); }
  }
  if (/^query[12]\.finance\.yahoo\.com$/.test(host)) {
    if (path.startsWith('/v8/finance/chart/')) {
      const id = decodeURIComponent(path.split('/').pop()), iv = p.get('interval'), ms = ivMs(iv), a = +p.get('period1') * 1000, b2 = Math.min(+p.get('period2') * 1000, Date.now());
      const n = Math.min(Math.floor((b2 - a) / ms), 2500), bars = series(id, ms, b2, Math.max(n, 1)), last = bars[bars.length - 1], prev = price(id, Date.now() - DAY);
      return { chart: { result: [{ meta: { currency: 'USD', symbol: id, exchangeName: id.includes('=X') ? 'CCY' : 'NMS', fullExchangeName: 'NasdaqGS', instrumentType: id.includes('=X') ? 'CURRENCY' : id.startsWith('^') ? 'INDEX' : id.includes('=F') ? 'FUTURE' : 'EQUITY', regularMarketPrice: last.c, chartPreviousClose: prev, priceHint: id.includes('=X') ? 4 : 2, exchangeTimezoneName: id.includes('=X') ? 'Europe/London' : 'America/New_York', longName: id + ' Mock Inc.', regularMarketTime: Math.floor(Date.now() / 1000) }, timestamp: bars.map(x => x.t / 1000), indicators: { quote: [{ open: bars.map(x => x.o), high: bars.map(x => x.h), low: bars.map(x => x.l), close: bars.map(x => x.c), volume: bars.map(x => Math.round(x.v * 1000)) }] } }], error: null } };
    }
    if (path.startsWith('/v7/finance/spark')) { const ids = (p.get('symbols') || '').split(','); return { spark: { result: ids.map(id => { const c = price(id, Date.now()), pc = price(id, Date.now() - DAY); return { symbol: id, response: [{ meta: { regularMarketPrice: c, chartPreviousClose: pc, regularMarketDayHigh: c * 1.01, regularMarketDayLow: c * 0.99, regularMarketVolume: 1234567 } }] }; }) } }; }
    if (path.startsWith('/v1/finance/search')) { const q = (p.get('q') || '').toUpperCase(); return { quotes: [{ symbol: q, shortname: q + ' Corp', longname: q + ' Corporation', quoteType: 'EQUITY', exchange: 'NMS', exchDisp: 'NASDAQ' }, { symbol: q + '.L', shortname: q + ' plc', quoteType: 'EQUITY', exchange: 'LSE', exchDisp: 'London' }] }; }
  }
  if (host === 'nfs.faireconomy.media') {
    const d0 = Date.now() - 2 * DAY; return [['USD', 'Non-Farm Employment Change', 'High'], ['EUR', 'ECB Press Conference', 'High'], ['GBP', 'CPI y/y', 'Medium'], ['USD', 'Unemployment Claims', 'Medium'], ['JPY', 'BOJ Policy Rate', 'High'], ['CAD', 'Retail Sales m/m', 'Low']].map((e, i) => ({ title: e[1], country: e[0], impact: e[2], date: new Date(d0 + i * 0.8 * DAY).toISOString(), forecast: '0.3%', previous: '0.2%' }));
  }
  return null;
}

/** WebSocket simulation: answers subscribe requests and streams 1m klines + tickers */
export function wsHandler(ws) {
  const url = ws.url(), topics = new Set(); let timer = null;
  const send = o => { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) { /* closed */ } };
  ws.onMessage(m => {
    let j; try { j = JSON.parse(m); } catch (e) { if (m === 'ping') send('pong'); return; }
    if (j.op === 'ping') { send({ op: 'pong' }); return; }
    if (j.op === 'subscribe') { for (const a of j.args || []) topics.add(typeof a === 'string' ? a : a.channel + '|' + a.instId); send({ success: true, op: 'subscribe', event: 'subscribe' }); }
    if (j.method === 'SUBSCRIBE') { for (const t of j.params || []) topics.add(t); send({ result: null, id: j.id }); }
  });
  timer = setInterval(() => {
    const now = Date.now(), t = Math.floor(now / MIN) * MIN;
    for (const tp of topics) {
      if (/stream\.bybit\.com/.test(url)) {
        const [kind, ...rest] = tp.split('.'), sym = rest[rest.length - 1], b = baseOf(sym);
        if (kind === 'kline') { const k = bar(b, t, MIN), c = price(b, now); send({ topic: tp, type: 'snapshot', data: [{ start: t, open: String(k.o), high: String(Math.max(k.h, c)), low: String(Math.min(k.l, c)), close: String(c), volume: String(k.v * ((now - t) / MIN)), confirm: false }] }); }
        if (kind === 'tickers') { const c = price(b, now), pc = price(b, now - DAY); send({ topic: tp, type: 'snapshot', data: { symbol: sym, lastPrice: String(c), prevPrice24h: String(pc), highPrice24h: String(c * 1.02), lowPrice24h: String(c * 0.98), volume24h: '12345', turnover24h: String(12345 * c) } }); }
      } else if (/okx\.com/.test(url)) {
        const [ch, inst] = tp.split('|'), b = baseOf(inst), c = price(b, now);
        if (ch === 'candle1m') { const k = bar(b, t, MIN); send({ arg: { channel: ch, instId: inst }, data: [[String(t), String(k.o), String(Math.max(k.h, c)), String(Math.min(k.l, c)), String(c), String(k.v), String(k.v), String(k.v * c), '0']] }); }
        if (ch === 'tickers') { const o = price(b, now - DAY); send({ arg: { channel: ch, instId: inst }, data: [{ instId: inst, last: String(c), open24h: String(o), high24h: String(c * 1.02), low24h: String(c * 0.98), vol24h: '1000', volCcy24h: String(1000 * c) }] }); }
      }
    }
  }, 700);
  ws.onClose(() => clearInterval(timer));
}
