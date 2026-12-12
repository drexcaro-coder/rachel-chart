/* RACHEL CHART — market data: network/proxy, exchange adapters, symbol lists & search, live streams, shared feeds */
(function (RC) {
'use strict';
const IV = RC.IV;
const LOCALH = typeof location !== 'undefined' && /^(localhost|127\.|\[::1\])/.test(location.hostname);

/* =================== network =================== */
const net = RC.net = {
  hostMode: {},
  bases() {
    const L = [];
    if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && !LOCALH) { try { L.push(new URL('api/proxy', location.href).href); } catch (e) { /* ignore */ } }
    for (const p of (RC.S && RC.S.proxies) || []) if (p && /^https:\/\//.test(p)) L.push(p.replace(/\/+$/, ''));
    return [...new Set(L)];
  },
  good: null,
  async fetchJSON(url, timeout) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), timeout || 15000);
    try {
      const r = await fetch(url, { signal: c.signal, credentials: 'omit' });
      const txt = await r.text(); let j;
      try { j = JSON.parse(txt); } catch (e) { const er = new Error('Bad response (' + r.status + ')'); er.status = r.status; er.notJson = true; throw er; }
      if (!r.ok) {
        const msg = (j && (j.msg || j.message || j.retMsg || j.error_message || (j.chart && j.chart.error && j.chart.error.description) || (typeof j.error === 'string' && j.error))) || 'HTTP ' + r.status;
        const er = new Error(msg); er.status = r.status; er.body = j; throw er;
      }
      return j;
    } finally { clearTimeout(t); }
  },
  async viaProxy(url, timeout) {
    const bases = net.bases(); if (!bases.length) throw new Error('No data proxy available');
    const order = net.good && bases.includes(net.good) ? [net.good, ...bases.filter(b => b !== net.good)] : bases;
    let last = null;
    for (const b of order) {
      try {
        const j = await net.fetchJSON(b + '?u=' + encodeURIComponent(url), timeout);
        net.good = b; return j;
      } catch (e) {
        last = e;
        if (e.notJson || e.name === 'AbortError' || e instanceof TypeError) continue;           // proxy missing/unreachable → next
        if (e.body && typeof e.body.error === 'string' && /host not allowed|missing u|bad/i.test(e.body.error)) continue;
        throw e;                                                                               // real upstream answer
      }
    }
    throw last || new Error('Data proxy unreachable');
  },
  /** mode: 'direct' | 'proxy' | 'auto' (direct, then proxy if the browser blocks it) */
  async get(url, mode, timeout) {
    const host = url.split('/')[2];
    if (mode === 'proxy' || net.hostMode[host] === 'proxy') return net.viaProxy(url, timeout);
    try { return await net.fetchJSON(url, timeout); }
    catch (e) {
      if (mode !== 'auto' || !(e instanceof TypeError)) throw e;
      try { const j = await net.viaProxy(url, timeout); net.hostMode[host] = 'proxy'; return j; }
      catch (e2) { const er = new Error((e2 && e2.message) || 'Network error'); er.cause = e; er.proxy = true; throw er; }
    }
  },
  /** same-origin API (only on a deployed RACHEL worker) */
  async api(path, timeout) {
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol) || LOCALH) throw new Error('no api');
    return net.fetchJSON(new URL('api/' + path, location.href).href, timeout);
  }
};

/* =================== names =================== */
const NAMES = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', XRP: 'XRP', BNB: 'BNB', DOGE: 'Dogecoin', ADA: 'Cardano', TRX: 'TRON', AVAX: 'Avalanche', LINK: 'Chainlink', DOT: 'Polkadot', TON: 'Toncoin', SHIB: 'Shiba Inu', LTC: 'Litecoin', BCH: 'Bitcoin Cash', XLM: 'Stellar', UNI: 'Uniswap', NEAR: 'NEAR Protocol', APT: 'Aptos', SUI: 'Sui', ARB: 'Arbitrum', OP: 'Optimism', PEPE: 'Pepe', ATOM: 'Cosmos', FIL: 'Filecoin', ETC: 'Ethereum Classic', HBAR: 'Hedera', ICP: 'Internet Computer', INJ: 'Injective', AAVE: 'Aave', MKR: 'Maker', RENDER: 'Render', FET: 'Fetch.ai', TAO: 'Bittensor', WIF: 'dogwifhat', BONK: 'Bonk', SEI: 'Sei', TIA: 'Celestia', JUP: 'Jupiter', ENA: 'Ethena', ONDO: 'Ondo', HYPE: 'Hyperliquid', PAXG: 'PAX Gold', XAUT: 'Tether Gold', USDC: 'USD Coin', USDT: 'Tether', XMR: 'Monero', ALGO: 'Algorand', VET: 'VeChain', STX: 'Stacks', IMX: 'Immutable', GRT: 'The Graph', SAND: 'The Sandbox', MANA: 'Decentraland', AXS: 'Axie Infinity', CRV: 'Curve', LDO: 'Lido DAO', RUNE: 'THORChain', KAS: 'Kaspa', TRUMP: 'Official Trump', WLD: 'Worldcoin', PENGU: 'Pudgy Penguins', POL: 'Polygon', FLOKI: 'Floki', JASMY: 'JasmyCoin', ORDI: 'ORDI', ZEC: 'Zcash' };
const TRADFI = { XAU: ['Gold', 'commodity'], XAG: ['Silver', 'commodity'], XPT: ['Platinum', 'commodity'], XPD: ['Palladium', 'commodity'], CL: ['Crude Oil WTI', 'commodity'], NAS100: ['Nasdaq 100', 'index'], SPX500: ['S&P 500', 'index'], US30: ['Dow Jones 30', 'index'], AAPL: ['Apple Inc.', 'stock'], NVDA: ['NVIDIA Corp.', 'stock'], TSLA: ['Tesla Inc.', 'stock'], MSFT: ['Microsoft Corp.', 'stock'], AMZN: ['Amazon.com Inc.', 'stock'], GOOGL: ['Alphabet Inc.', 'stock'], META: ['Meta Platforms', 'stock'], COIN: ['Coinbase Global', 'stock'], MSTR: ['MicroStrategy', 'stock'], HOOD: ['Robinhood', 'stock'], AMD: ['AMD', 'stock'], NFLX: ['Netflix', 'stock'] };
const QUOTES = ['USDT', 'USDC', 'FDUSD', 'BUSD', 'TUSD', 'USDE', 'DAI', 'USD', 'EUR', 'GBP', 'TRY', 'BRL', 'JPY', 'AUD', 'CAD', 'CHF', 'BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'MXN', 'PLN', 'ZAR', 'UAH', 'ARS', 'IDR', 'RUB', 'AED', 'SAR'];
function splitPair(s) { for (const q of QUOTES) if (s.length > q.length && s.endsWith(q)) return [s.slice(0, -q.length), q]; return [s, '']; }
function cryptoDesc(b, q, m) {
  const tf = TRADFI[b];
  const nb = tf ? tf[0] : NAMES[b] || b, nq = q === 'USDT' ? 'Tether USD' : q === 'USDC' ? 'USD Coin' : q === 'USD' ? 'US Dollar' : NAMES[q] || q;
  return nb + ' / ' + nq + (m === 'perp' ? ' Perpetual' : '');
}
function mkSym(ex, s, id, m, b, q, tick, extra) {
  const tf = TRADFI[b];
  const o = { key: ex + ':' + s, ex, s, id, m, b, q, tick: tick ? +tick : 0, cat: tf ? tf[1] : 'crypto', tz: 'UTC', desc: cryptoDesc(b, q, m), live: true };
  if (extra) Object.assign(o, extra);
  o.prec = RC.decimals(tick);
  return o;
}
RC.cryptoDesc = cryptoDesc;

/* =================== adapters =================== */
const EX = RC.EX = {};
const qs = o => Object.keys(o).filter(k => o[k] != null && o[k] !== '').map(k => k + '=' + encodeURIComponent(o[k])).join('&');
const num = v => +v;
function asc(bars) { bars.sort((a, b) => a.t - b.t); const r = []; for (const b of bars) { if (!(b.c > 0) && b.c !== 0) continue; if (r.length && r[r.length - 1].t === b.t) r[r.length - 1] = b; else r.push(b); } return r; }

/* ---- Binance (spot + USDⓈ-M perps) ---- */
EX.BINANCE = {
  id: 'BINANCE', name: 'Binance', order: 1, crypto: true, mode: 'auto',
  iv: { '1': '1m', '3': '3m', '5': '5m', '15': '15m', '30': '30m', '60': '1h', '120': '2h', '240': '4h', '360': '6h', '480': '8h', '720': '12h', '1D': '1d', '3D': '3d', '1W': '1w', '1M': '1M' },
  async list() {
    const out = [];
    const take = (arr, m) => { for (const x of arr || []) out.push(mkSym('BINANCE', x[0] + (m === 'perp' ? '.P' : ''), x[0], m, x[1], x[2], x[3])); };
    for (const m of ['spot', 'futures']) {
      let rows = null;
      try { rows = (await net.api('binance-symbols?m=' + m, 20000)).symbols; } catch (e) { /* worker not deployed */ }
      if (!rows) {
        try {
          const j = await net.get(m === 'spot' ? 'https://data-api.binance.vision/api/v3/exchangeInfo?permissions=SPOT&symbolStatus=TRADING' : 'https://fapi.binance.com/fapi/v1/exchangeInfo', 'direct', 25000);
          rows = (j.symbols || []).filter(s => s.status === 'TRADING' && (m === 'spot' || s.contractType === 'PERPETUAL'))
            .map(s => { const pf = (s.filters || []).find(f => f.filterType === 'PRICE_FILTER'); return [s.symbol, s.baseAsset, s.quoteAsset, pf ? pf.tickSize : '']; });
        } catch (e) { rows = []; }
      }
      take(rows, m === 'spot' ? 'spot' : 'perp');
    }
    return out;
  },
  async hist(s, iv, end, limit) {
    const perp = s.m === 'perp';
    const url = (perp ? 'https://fapi.binance.com/fapi/v1/klines?' : 'https://data-api.binance.vision/api/v3/klines?') + qs({ symbol: s.id, interval: this.iv[iv], endTime: end - 1, limit: Math.min(limit, perp ? 1500 : 1000) });
    const j = await net.get(url, 'auto');
    return asc(j.map(a => ({ t: a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5], tb: +a[9] })));
  },
  live: { k: s => [s.m === 'perp' ? 'BINANCE-f' : 'BINANCE-s', s.id.toLowerCase() + '@kline_1m'], t: s => [s.m === 'perp' ? 'BINANCE-f' : 'BINANCE-s', s.id.toLowerCase() + '@miniTicker'] }
};

/* ---- Bybit ---- */
EX.BYBIT = {
  id: 'BYBIT', name: 'Bybit', order: 2, crypto: true, mode: 'auto',
  iv: { '1': '1', '3': '3', '5': '5', '15': '15', '30': '30', '60': '60', '120': '120', '240': '240', '360': '360', '720': '720', '1D': 'D', '1W': 'W', '1M': 'M' },
  async list() {
    const out = [];
    for (const cat of ['spot', 'linear']) {
      let cursor = '', guard = 0;
      do {
        const j = await net.get('https://api.bybit.com/v5/market/instruments-info?' + qs({ category: cat, limit: 1000, cursor }), 'auto', 25000);
        const r = j.result || {};
        for (const x of r.list || []) {
          if (x.status !== 'Trading') continue;
          if (cat === 'linear' && x.contractType !== 'LinearPerpetual') continue;
          const m = cat === 'spot' ? 'spot' : 'perp';
          out.push(mkSym('BYBIT', x.symbol + (m === 'perp' ? '.P' : ''), x.symbol, m, x.baseCoin, x.quoteCoin, x.priceFilter && x.priceFilter.tickSize));
        }
        cursor = r.nextPageCursor || '';
      } while (cursor && ++guard < 6);
    }
    return out;
  },
  async hist(s, iv, end, limit) {
    const j = await net.get('https://api.bybit.com/v5/market/kline?' + qs({ category: s.m === 'perp' ? 'linear' : 'spot', symbol: s.id, interval: this.iv[iv], end: end - 1, limit: Math.min(limit, 1000) }), 'auto');
    if (j.retCode) throw new Error(j.retMsg || 'Bybit error');
    return asc(((j.result && j.result.list) || []).map(a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] })));
  },
  live: { k: s => [s.m === 'perp' ? 'BYBIT-l' : 'BYBIT-s', 'kline.1.' + s.id], t: s => [s.m === 'perp' ? 'BYBIT-l' : 'BYBIT-s', 'tickers.' + s.id] }
};

/* ---- OKX ---- */
EX.OKX = {
  id: 'OKX', name: 'OKX', order: 3, crypto: true, mode: 'auto',
  iv: { '1': '1m', '3': '3m', '5': '5m', '15': '15m', '30': '30m', '60': '1H', '120': '2H', '240': '4H', '360': '6Hutc', '720': '12Hutc', '1D': '1Dutc', '2D': '2Dutc', '3D': '3Dutc', '1W': '1Wutc', '1M': '1Mutc', '3M': '3Mutc' },
  async list() {
    const out = [];
    const sp = await net.get('https://www.okx.com/api/v5/public/instruments?instType=SPOT', 'auto', 25000);
    for (const x of sp.data || []) if (x.state === 'live') out.push(mkSym('OKX', x.baseCcy + x.quoteCcy, x.instId, 'spot', x.baseCcy, x.quoteCcy, x.tickSz));
    const sw = await net.get('https://www.okx.com/api/v5/public/instruments?instType=SWAP', 'auto', 25000);
    for (const x of sw.data || []) {
      if (x.state !== 'live' || x.ctType !== 'linear') continue;
      const [b, q] = String(x.instFamily || x.uly || '').split('-');
      out.push(mkSym('OKX', b + q + '.P', x.instId, 'perp', b, q, x.tickSz, { ctVal: +x.ctVal || 0 }));
    }
    return out;
  },
  async hist(s, iv, end, limit) {
    const bar = this.iv[iv], map = a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: s.m === 'perp' ? +a[6] : +a[5] });
    let j = null;
    if (!s._okxH) {
      j = await net.get('https://www.okx.com/api/v5/market/candles?' + qs({ instId: s.id, bar, after: end, limit: Math.min(limit, 300) }), 'auto');
      if (j.code && j.code !== '0') throw new Error(j.msg || 'OKX error');
      if (j.data && j.data.length) return asc(j.data.map(map));
      s._okxH = true;
    }
    j = await net.get('https://www.okx.com/api/v5/market/history-candles?' + qs({ instId: s.id, bar, after: end, limit: 100 }), 'auto');
    if (j.code && j.code !== '0') throw new Error(j.msg || 'OKX error');
    return asc((j.data || []).map(map));
  },
  live: { k: s => ['OKX-b', 'candle1m|' + s.id], t: s => ['OKX-p', 'tickers|' + s.id] }
};

/* ---- Coinbase ---- */
EX.COINBASE = {
  id: 'COINBASE', name: 'Coinbase', order: 4, crypto: true, mode: 'auto',
  iv: { '1': 60, '5': 300, '15': 900, '60': 3600, '360': 21600, '1D': 86400 },
  async list() {
    const j = await net.get('https://api.exchange.coinbase.com/products', 'auto', 25000);
    return (j || []).filter(x => x.status === 'online' && !x.trading_disabled).map(x => mkSym('COINBASE', x.base_currency + x.quote_currency, x.id, 'spot', x.base_currency, x.quote_currency, x.quote_increment));
  },
  async hist(s, iv, end, limit) {
    const g = this.iv[iv], n = Math.min(limit, 299), e = Math.floor((end - 1) / 1000), st = e - n * g;
    const j = await net.get('https://api.exchange.coinbase.com/products/' + s.id + '/candles?' + qs({ granularity: g, start: new Date(st * 1000).toISOString(), end: new Date(e * 1000).toISOString() }), 'auto');
    if (!Array.isArray(j)) throw new Error((j && j.message) || 'Coinbase error');
    if (!j.length) { s._cbEmpty = (s._cbEmpty || 0) + 1; if (s._cbEmpty < 3) return [{ gap: st * 1000 }]; return []; }
    s._cbEmpty = 0;
    return asc(j.map(a => ({ t: a[0] * 1000, o: +a[3], h: +a[2], l: +a[1], c: +a[4], v: +a[5] }))).filter(b => b.t < end);
  },
  live: { k: s => ['COINBASE', 'matches|' + s.id], t: s => ['COINBASE', 'ticker|' + s.id] }
};

/* ---- Kraken ---- */
const KR = { XBT: 'BTC', XDG: 'DOGE' };
EX.KRAKEN = {
  id: 'KRAKEN', name: 'Kraken', order: 5, crypto: true, mode: 'auto', shallow: true,
  iv: { '1': 1, '5': 5, '15': 15, '30': 30, '60': 60, '240': 240, '1D': 1440, '1W': 10080 },
  async list() {
    const j = await net.get('https://api.kraken.com/0/public/AssetPairs', 'auto', 25000);
    const out = [];
    for (const k in j.result || {}) {
      const x = j.result[k]; if (x.status && x.status !== 'online') continue; if (!x.wsname || /\.d$/.test(x.altname)) continue;
      let [b, q] = x.wsname.split('/'); b = KR[b] || b; q = KR[q] || q;
      out.push(mkSym('KRAKEN', b + q, x.altname, 'spot', b, q, x.tick_size || Math.pow(10, -(x.pair_decimals || 2)).toFixed(x.pair_decimals || 2), { ws: b + '/' + q }));
    }
    return out;
  },
  async hist(s, iv, end) {
    const iMin = this.iv[iv];
    const j = await net.get('https://api.kraken.com/0/public/OHLC?' + qs({ pair: s.id, interval: iMin }), 'auto');
    if (j.error && j.error.length) throw new Error(j.error[0]);
    const k = Object.keys(j.result || {}).find(x => x !== 'last');
    return asc((j.result[k] || []).map(a => ({ t: a[0] * 1000, o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[6] }))).filter(b => b.t < end);
  },
  live: { k: s => ['KRAKEN', 'ohlc|' + (s.ws || s.b + '/' + s.q)], t: s => ['KRAKEN', 'ticker|' + (s.ws || s.b + '/' + s.q)] }
};

/* ---- Bitget ---- */
EX.BITGET = {
  id: 'BITGET', name: 'Bitget', order: 6, crypto: true, mode: 'auto',
  ivS: { '1': '1min', '3': '3min', '5': '5min', '15': '15min', '30': '30min', '60': '1h', '240': '4h', '360': '6Hutc', '720': '12Hutc', '1D': '1Dutc', '3D': '3Dutc', '1W': '1Wutc', '1M': '1Mutc' },
  ivF: { '1': '1m', '3': '3m', '5': '5m', '15': '15m', '30': '30m', '60': '1H', '240': '4H', '360': '6Hutc', '720': '12Hutc', '1D': '1Dutc', '3D': '3Dutc', '1W': '1Wutc', '1M': '1Mutc' },
  get iv() { return this.ivS; },
  ivFor(s) { return s && s.m === 'perp' ? this.ivF : this.ivS; },
  async list() {
    const out = [];
    const sp = await net.get('https://api.bitget.com/api/v2/spot/public/symbols', 'auto', 25000);
    for (const x of sp.data || []) if (x.status === 'online') out.push(mkSym('BITGET', x.symbol, x.symbol, 'spot', x.baseCoin, x.quoteCoin, Math.pow(10, -(+x.pricePrecision || 0)).toFixed(+x.pricePrecision || 0)));
    const fu = await net.get('https://api.bitget.com/api/v2/mix/market/contracts?productType=USDT-FUTURES', 'auto', 25000);
    for (const x of fu.data || []) if (x.symbolStatus === 'normal') { const pp = +x.pricePlace || 0; out.push(mkSym('BITGET', x.symbol + '.P', x.symbol, 'perp', x.baseCoin, x.quoteCoin, ((+x.priceEndStep || 1) * Math.pow(10, -pp)).toFixed(pp))); }
    return out;
  },
  async hist(s, iv, end, limit) {
    const perp = s.m === 'perp', g = (perp ? this.ivF : this.ivS)[iv];
    const base = perp ? 'https://api.bitget.com/api/v2/mix/market/' : 'https://api.bitget.com/api/v2/spot/market/';
    const p = { symbol: s.id, granularity: g, endTime: end - 1 }; if (perp) p.productType = 'USDT-FUTURES';
    const map = a => ({ t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] });
    if (!s._bgH) {
      const j = await net.get(base + 'candles?' + qs(Object.assign({ limit: Math.min(limit, 1000) }, p)), 'auto');
      if (j.code && j.code !== '00000') throw new Error(j.msg || 'Bitget error');
      if (j.data && j.data.length) return asc(j.data.map(map)).filter(b => b.t < end);
      s._bgH = true;
    }
    const j = await net.get(base + 'history-candles?' + qs(Object.assign({ limit: 200 }, p)), 'auto');
    if (j.code && j.code !== '00000') throw new Error(j.msg || 'Bitget error');
    return asc((j.data || []).map(map)).filter(b => b.t < end);
  },
  live: { k: s => ['BITGET', (s.m === 'perp' ? 'USDT-FUTURES' : 'SPOT') + '|candle1m|' + s.id], t: s => ['BITGET', (s.m === 'perp' ? 'USDT-FUTURES' : 'SPOT') + '|ticker|' + s.id] }
};

/* ---- Gate ---- */
EX.GATE = {
  id: 'GATE', name: 'Gate', order: 7, crypto: true, mode: 'auto',
  iv: { '1': '1m', '5': '5m', '15': '15m', '30': '30m', '60': '1h', '240': '4h', '480': '8h', '1D': '1d' },
  async list() {
    const out = [];
    const sp = await net.get('https://api.gateio.ws/api/v4/spot/currency_pairs', 'auto', 30000);
    for (const x of sp || []) if (x.trade_status === 'tradable') { const p = +x.precision || 0; out.push(mkSym('GATE', x.base + x.quote, x.id, 'spot', x.base, x.quote, Math.pow(10, -p).toFixed(p))); }
    const fu = await net.get('https://api.gateio.ws/api/v4/futures/usdt/contracts', 'auto', 30000);
    for (const x of fu || []) if (!x.in_delisting && (!x.status || x.status === 'trading')) { const [b, q] = x.name.split('_'); out.push(mkSym('GATE', b + q + '.P', x.name, 'perp', b, q, x.order_price_round, { mult: +x.quanto_multiplier || 1 })); }
    return out;
  },
  async hist(s, iv, end, limit) {
    const sec = IV.ms(iv) / 1000, to = Math.floor((end - 1) / 1000), n = Math.min(limit, 999), from = to - n * sec;
    if (s.m === 'perp') {
      const j = await net.get('https://api.gateio.ws/api/v4/futures/usdt/candlesticks?' + qs({ contract: s.id, interval: this.iv[iv], from, to }), 'auto');
      if (!Array.isArray(j)) throw new Error((j && j.message) || 'Gate error');
      const m = s.mult || 1;
      return asc(j.map(a => ({ t: a.t * 1000, o: +a.o, h: +a.h, l: +a.l, c: +a.c, v: +a.v * m }))).filter(b => b.t < end);
    }
    const j = await net.get('https://api.gateio.ws/api/v4/spot/candlesticks?' + qs({ currency_pair: s.id, interval: this.iv[iv], from, to }), 'auto');
    if (!Array.isArray(j)) throw new Error((j && j.message) || 'Gate error');
    return asc(j.map(a => ({ t: +a[0] * 1000, o: +a[5], h: +a[3], l: +a[4], c: +a[2], v: +a[6] }))).filter(b => b.t < end);
  },
  live: { k: s => s.m === 'perp' ? ['GATE-f', 'futures.candlesticks|1m|' + s.id] : ['GATE-s', 'spot.candlesticks|1m|' + s.id], t: s => s.m === 'perp' ? ['GATE-f', 'futures.tickers|' + s.id] : ['GATE-s', 'spot.tickers|' + s.id] }
};

/* ---- Yahoo Finance (stocks, ETFs, indices, forex, futures) — needs the proxy ---- */
const YEX = { NMS: 'NASDAQ', NGM: 'NASDAQ', NCM: 'NASDAQ', NAS: 'NASDAQ', NYQ: 'NYSE', ASE: 'AMEX', PCX: 'NYSE Arca', BTS: 'CBOE', CCY: 'FX', CMX: 'COMEX', NYM: 'NYMEX', CME: 'CME', CBT: 'CBOT', NYB: 'ICE', SNP: 'S&P', DJI: 'DJ', WCB: 'CBOE', SAU: 'TADAWUL', LSE: 'LSE', GER: 'XETRA', FRA: 'FWB', PAR: 'EURONEXT', AMS: 'EURONEXT', TYO: 'TSE', HKG: 'HKEX', SHH: 'SSE', SHZ: 'SZSE', NSI: 'NSE', BSE: 'BSE', ASX: 'ASX', TOR: 'TSX', CCC: 'CRYPTO', DFM: 'DFM', ADX: 'ADX' };
const YIDX = { '^GSPC': 'SPX', '^NDX': 'NDX', '^DJI': 'DJI', '^IXIC': 'IXIC', '^RUT': 'RUT', '^VIX': 'VIX', 'DX-Y.NYB': 'DXY', '^GDAXI': 'DAX', '^FTSE': 'UKX', '^N225': 'NI225', '^FCHI': 'CAC40', '^HSI': 'HSI', '^STOXX50E': 'SX5E', '^TNX': 'US10Y', '^TYX': 'US30Y', '^FVX': 'US05Y', '^TASI.SR': 'TASI', '^BSESN': 'SENSEX', '^NSEI': 'NIFTY', '^AXJO': 'XJO', '^KS11': 'KOSPI', '000001.SS': 'SHCOMP' };
const YCAT = { EQUITY: 'stock', ETF: 'fund', MUTUALFUND: 'fund', INDEX: 'index', CURRENCY: 'forex', FUTURE: 'futures', CRYPTOCURRENCY: 'crypto', BOND: 'bond' };
RC.yDisp = function (id) {
  if (YIDX[id]) return YIDX[id];
  if (/=X$/.test(id)) { const b = id.slice(0, -2); return b.length === 3 ? 'USD' + b : b; }
  if (/=F$/.test(id)) return id.slice(0, -2) + '1!';
  if (/-USD$/.test(id)) return id.replace('-', '');
  return id.replace(/^\^/, '').replace(/\.(SR|L|DE|PA|AS|T|HK|NS|BO|AX|TO|SS|SZ|F|MI|MC|SW|ST|OL|CO|HE|KS|TW|SA|MX|AE|AD)$/, '');
};
function yCatGuess(id) { if (/=X$/.test(id)) return 'forex'; if (/=F$/.test(id)) return 'futures'; if (/^\^/.test(id) || YIDX[id]) return 'index'; if (/-USD$/.test(id)) return 'crypto'; return 'stock'; }
const YIV = { '1': '1m', '2': '2m', '5': '5m', '15': '15m', '30': '30m', '60': '60m', '90': '90m', '1D': '1d', '1W': '1wk', '1M': '1mo', '3M': '3mo' };
EX.YF = {
  id: 'YF', name: 'Yahoo Finance', order: 20, crypto: false, mode: 'proxy', poll: true,
  iv: YIV,
  mkSym(id, q) {
    q = q || {};
    const cat = YCAT[q.quoteType] || yCatGuess(id);
    const exd = q.exchDisp || YEX[q.exchange] || q.exchange || (cat === 'forex' ? 'FX' : '');
    return { key: 'YF:' + id, ex: 'YF', s: RC.yDisp(id), id, m: cat, cat, desc: q.longname || q.shortname || id, exch: YEX[q.exchange] || exd, tz: q.tz || (cat === 'forex' || cat === 'crypto' ? 'UTC' : null), tick: 0, prec: null, live: false, delayed: true };
  },
  span(iv) { return { '1': 7, '2': 20, '5': 30, '15': 45, '30': 45, '90': 45, '60': 300, '1D': 3650, '1W': 36500, '1M': 36500, '3M': 36500 }[iv] * 864e5; },
  floor(iv) { const now = Date.now(); if (iv === '1') return now - 29.5 * 864e5; if (['2', '5', '15', '30', '90'].includes(iv)) return now - 59.5 * 864e5; if (iv === '60') return now - 729 * 864e5; return -2208988800000; },
  async range(s, iv, a, b) {
    const url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(s.id) + '?' + qs({ interval: YIV[iv], period1: Math.floor(a / 1000), period2: Math.floor(b / 1000), includePrePost: 'false', events: 'div|split' });
    const j = await net.get(url, 'proxy', 20000);
    const r = j && j.chart && j.chart.result && j.chart.result[0];
    if (!r) { const er = new Error((j && j.chart && j.chart.error && j.chart.error.description) || 'No data'); er.status = 404; throw er; }
    const m = r.meta || {};
    if (m.priceHint != null && s.prec == null) s.prec = m.priceHint;
    if (m.exchangeTimezoneName) s.tz = m.exchangeTimezoneName;
    if (m.longName || m.shortName) s.desc = m.longName || m.shortName;
    if (m.currency) s.cur = m.currency;
    if (m.fullExchangeName && !s.exch) s.exch = YEX[m.exchangeName] || m.fullExchangeName;
    if (m.instrumentType && YCAT[m.instrumentType]) s.cat = s.m = YCAT[m.instrumentType];
    s.meta = { price: m.regularMarketPrice, prev: m.chartPreviousClose != null ? m.chartPreviousClose : m.previousClose, time: (m.regularMarketTime || 0) * 1000, period: m.currentTradingPeriod };
    const T = r.timestamp || [], Q = (r.indicators && r.indicators.quote && r.indicators.quote[0]) || {}, out = [];
    for (let i = 0; i < T.length; i++) {
      const o = Q.open && Q.open[i], h = Q.high && Q.high[i], l = Q.low && Q.low[i], c = Q.close && Q.close[i];
      if (c == null || o == null || h == null || l == null) continue;
      out.push({ t: T[i] * 1000, o, h, l, c, v: (Q.volume && Q.volume[i]) || 0 });
    }
    return asc(out);
  },
  async hist(s, iv, end) {
    const fl = this.floor(iv); if (end <= fl) return [];
    const b = Math.min(end, Date.now() + IV.ms(iv)), a = Math.max(fl, b - this.span(iv));
    const bars = await this.range(s, iv, a, b);
    const r = bars.filter(x => x.t < end);
    if (!r.length && a > fl + 864e5 && iv !== '1D' && iv !== '1W' && iv !== '1M') return [{ gap: a }];
    return r;
  },
  async search(q) {
    const j = await net.get('https://query2.finance.yahoo.com/v1/finance/search?' + qs({ q, quotesCount: 25, newsCount: 0, listsCount: 0, enableFuzzyQuery: 'false' }), 'proxy', 12000);
    return (j.quotes || []).filter(x => x.symbol && YCAT[x.quoteType]).map(x => EX.YF.mkSym(x.symbol, x));
  },
  async quotes(ids) {
    const out = {};
    for (let i = 0; i < ids.length; i += 20) {
      const part = ids.slice(i, i + 20);
      const j = await net.get('https://query1.finance.yahoo.com/v7/finance/spark?' + qs({ symbols: part.join(','), range: '1d', interval: '5m' }), 'proxy', 15000);
      for (const r of (j.spark && j.spark.result) || []) {
        const m = r.response && r.response[0] && r.response[0].meta; if (!m) continue;
        const prev = m.chartPreviousClose != null ? m.chartPreviousClose : m.previousClose, last = m.regularMarketPrice;
        out[r.symbol] = { type: 'tk', last, open: prev, chg: last - prev, chgPct: prev ? (last / prev - 1) * 100 : 0, vol: m.regularMarketVolume || NaN, high: m.regularMarketDayHigh, low: m.regularMarketDayLow };
      }
    }
    return out;
  }
};
RC.CRYPTO_EX = ['BINANCE', 'BYBIT', 'OKX', 'COINBASE', 'KRAKEN', 'BITGET', 'GATE'];
const ivMap = (ad, s) => (ad.ivFor ? ad.ivFor(s) : ad.iv);

/* =================== live streams =================== */
const tk = (last, open, high, low, vol, qvol) => ({ type: 'tk', last, open, high, low, vol, qvol, chg: last - open, chgPct: open ? (last / open - 1) * 100 : 0 });
const chunk = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
let mid = 1;
const nowS = () => Math.floor(Date.now() / 1000);
const SCFG = {
  'BINANCE-s': { url: 'wss://data-stream.binance.vision/stream', alt: 'wss://stream.binance.com:9443/stream', sub: t => chunk(t, 100).map(p => ({ method: 'SUBSCRIBE', params: p, id: mid++ })), unsub: t => chunk(t, 100).map(p => ({ method: 'UNSUBSCRIBE', params: p, id: mid++ })), parse: binParse },
  'BINANCE-f': { url: 'wss://fstream.binance.com/stream', sub: t => chunk(t, 100).map(p => ({ method: 'SUBSCRIBE', params: p, id: mid++ })), unsub: t => chunk(t, 100).map(p => ({ method: 'UNSUBSCRIBE', params: p, id: mid++ })), parse: binParse },
  'BYBIT-s': { stale: 60000, url: 'wss://stream.bybit.com/v5/public/spot', sub: t => chunk(t, 10).map(a => ({ op: 'subscribe', args: a })), unsub: t => chunk(t, 10).map(a => ({ op: 'unsubscribe', args: a })), ping: [20000, () => ({ op: 'ping' })], parse: bybParse },
  'BYBIT-l': { stale: 60000, url: 'wss://stream.bybit.com/v5/public/linear', sub: t => chunk(t, 10).map(a => ({ op: 'subscribe', args: a })), unsub: t => chunk(t, 10).map(a => ({ op: 'unsubscribe', args: a })), ping: [20000, () => ({ op: 'ping' })], parse: bybParse },
  'OKX-b': { stale: 60000, url: 'wss://ws.okx.com/ws/v5/business', sub: t => chunk(t, 20).map(a => ({ op: 'subscribe', args: a.map(okxArg) })), unsub: t => chunk(t, 20).map(a => ({ op: 'unsubscribe', args: a.map(okxArg) })), ping: [25000, () => 'ping'], pong: d => d === 'pong', parse: okxParse },
  'OKX-p': { stale: 60000, url: 'wss://ws.okx.com/ws/v5/public', sub: t => chunk(t, 20).map(a => ({ op: 'subscribe', args: a.map(okxArg) })), unsub: t => chunk(t, 20).map(a => ({ op: 'unsubscribe', args: a.map(okxArg) })), ping: [25000, () => 'ping'], pong: d => d === 'pong', parse: okxParse },
  COINBASE: { url: 'wss://ws-feed.exchange.coinbase.com', sub: t => t.map(x => { const [ch, id] = x.split('|'); return { type: 'subscribe', product_ids: [id], channels: [ch] }; }), unsub: t => t.map(x => { const [ch, id] = x.split('|'); return { type: 'unsubscribe', product_ids: [id], channels: [ch] }; }), parse: cbParse },
  KRAKEN: { url: 'wss://ws.kraken.com/v2', sub: t => t.map(x => krMsg('subscribe', x)), unsub: t => t.map(x => krMsg('unsubscribe', x)), ping: [30000, () => ({ method: 'ping' })], parse: krParse },
  BITGET: { stale: 60000, url: 'wss://ws.bitget.com/v2/ws/public', sub: t => chunk(t, 20).map(a => ({ op: 'subscribe', args: a.map(bgArg) })), unsub: t => chunk(t, 20).map(a => ({ op: 'unsubscribe', args: a.map(bgArg) })), ping: [25000, () => 'ping'], pong: d => d === 'pong', parse: bgParse },
  'GATE-s': { stale: 60000, url: 'wss://api.gateio.ws/ws/v4/', sub: t => t.map(x => gtMsg('subscribe', x)), unsub: t => t.map(x => gtMsg('unsubscribe', x)), ping: [20000, () => ({ time: nowS(), channel: 'spot.ping' })], parse: gtParse },
  'GATE-f': { stale: 60000, url: 'wss://fx-ws.gateio.ws/v4/ws/usdt', sub: t => t.map(x => gtMsg('subscribe', x)), unsub: t => t.map(x => gtMsg('unsubscribe', x)), ping: [20000, () => ({ time: nowS(), channel: 'futures.ping' })], parse: gtParse }
};
function binParse(j) {
  const d = j && j.data; if (!d) return null;
  if (d.e === 'kline') { const k = d.k; return [[d.s.toLowerCase() + '@kline_1m', { type: 'k', t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v, x: k.x, tb: +k.V }]]; }
  if (d.e === '24hrMiniTicker') return [[d.s.toLowerCase() + '@miniTicker', tk(+d.c, +d.o, +d.h, +d.l, +d.v, +d.q)]];
  return null;
}
function bybParse(j, st) {
  if (!j || !j.topic || !j.data) return null;
  if (j.topic.startsWith('kline.')) return j.data.map(k => [j.topic, { type: 'k', t: +k.start, o: +k.open, h: +k.high, l: +k.low, c: +k.close, v: +k.volume, x: !!k.confirm }]);
  if (j.topic.startsWith('tickers.')) {
    const c = st.cache[j.topic] = j.type === 'delta' ? Object.assign(st.cache[j.topic] || {}, j.data) : Object.assign({}, j.data);
    if (c.lastPrice == null) return null;
    return [[j.topic, tk(+c.lastPrice, +c.prevPrice24h, +c.highPrice24h, +c.lowPrice24h, +c.volume24h, +c.turnover24h)]];
  }
  return null;
}
function okxArg(x) { const [channel, instId] = x.split('|'); return { channel, instId }; }
function okxParse(j) {
  if (!j || !j.arg || !j.data) return null;
  const t = j.arg.channel + '|' + j.arg.instId, swap = /-SWAP$/.test(j.arg.instId);
  if (j.arg.channel.startsWith('candle')) return j.data.map(a => [t, { type: 'k', t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: swap ? +a[6] : +a[5], x: a[8] === '1' }]);
  if (j.arg.channel === 'tickers') return j.data.map(d => [t, tk(+d.last, +d.open24h, +d.high24h, +d.low24h, swap ? +d.volCcy24h : +d.vol24h, swap ? NaN : +d.volCcy24h)]);
  return null;
}
function cbParse(j) {
  if (!j || !j.type) return null;
  if (j.type === 'match' || j.type === 'last_match') return [['matches|' + j.product_id, { type: 'tr', p: +j.price, q: +j.size, t: Date.parse(j.time), side: j.side }]];
  if (j.type === 'ticker') return [['ticker|' + j.product_id, tk(+j.price, +j.open_24h, +j.high_24h, +j.low_24h, +j.volume_24h, NaN)]];
  return null;
}
function krMsg(method, x) { const [ch, s] = x.split('|'); return ch === 'ohlc' ? { method, params: { channel: 'ohlc', symbol: [s], interval: 1, snapshot: false } } : { method, params: { channel: 'ticker', symbol: [s] } }; }
function krParse(j) {
  if (!j || !j.data || !j.channel) return null;
  if (j.channel === 'ohlc') return j.data.map(d => ['ohlc|' + d.symbol, { type: 'k', t: Date.parse(d.interval_begin), o: +d.open, h: +d.high, l: +d.low, c: +d.close, v: +d.volume }]);
  if (j.channel === 'ticker') return j.data.map(d => ['ticker|' + d.symbol, tk(+d.last, +d.last - +d.change, +d.high, +d.low, +d.volume, NaN)]);
  return null;
}
function bgArg(x) { const [instType, channel, instId] = x.split('|'); return { instType, channel, instId }; }
function bgParse(j) {
  if (!j || !j.arg || !j.data) return null;
  const t = j.arg.instType + '|' + j.arg.channel + '|' + j.arg.instId;
  if (j.arg.channel === 'candle1m') return j.data.map(a => [t, { type: 'k', t: +a[0], o: +a[1], h: +a[2], l: +a[3], c: +a[4], v: +a[5] }]);
  if (j.arg.channel === 'ticker') return j.data.map(d => [t, tk(+d.lastPr, +d.open24h, +d.high24h, +d.low24h, +d.baseVolume, +d.quoteVolume)]);
  return null;
}
function gtMsg(event, x) { const [channel, ...payload] = x.split('|'); return { time: nowS(), channel, event, payload }; }
function gtParse(j) {
  if (!j || j.event !== 'update' || !j.result) return null;
  const ch = j.channel, R = Array.isArray(j.result) ? j.result : [j.result], out = [];
  for (const r of R) {
    if (ch === 'spot.candlesticks' || ch === 'futures.candlesticks') {
      const n = String(r.n || ''), us = n.indexOf('_'), id = n.slice(us + 1);
      const ev = { type: 'k', t: +r.t * 1000, o: +r.o, h: +r.h, l: +r.l, c: +r.c, x: r.w === true };
      if (ch === 'spot.candlesticks') ev.v = +r.a; else if (r.a != null) ev.v = +r.a; else ev.vc = +r.v;
      out.push([ch + '|' + n.slice(0, us) + '|' + id, ev]);
    } else if (ch === 'spot.tickers' || ch === 'futures.tickers') {
      const id = r.currency_pair || r.contract, last = +r.last, cp = +r.change_percentage;
      out.push([ch + '|' + id, tk(last, last / (1 + cp / 100), +r.high_24h, +r.low_24h, +(r.base_volume || r.volume_24h_base), +(r.quote_volume || r.volume_24h_quote))]);
    }
  }
  return out;
}

class Stream extends RC.Emitter {
  constructor(name) { super(); this.name = name; this.cfg = SCFG[name]; this.subs = new Map(); this.ws = null; this.retry = 0; this.cache = {}; this.last = 0; this.useAlt = false; this.status = 'idle'; }
  sub(topic, cb) {
    let s = this.subs.get(topic);
    if (!s) { s = new Set(); this.subs.set(topic, s); if (this.ws && this.ws.readyState === 1) this._send(this.cfg.sub([topic])); }
    s.add(cb); this._ensure(); clearTimeout(this._closeT);
    return () => this.unsub(topic, cb);
  }
  unsub(topic, cb) {
    const s = this.subs.get(topic); if (!s) return; s.delete(cb);
    if (!s.size) {
      this.subs.delete(topic);
      if (this.ws && this.ws.readyState === 1) this._send(this.cfg.unsub([topic]));
      if (!this.subs.size) { clearTimeout(this._closeT); this._closeT = setTimeout(() => { if (!this.subs.size) this.close(); }, 15000); }
    }
  }
  _send(msgs) { if (!this.ws || this.ws.readyState !== 1 || !msgs) return; for (const m of [].concat(msgs)) { try { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) { /* closed */ } } }
  _ensure() {
    if (this.ws || !this.subs.size || this._wait) return;
    const url = this.useAlt && this.cfg.alt ? this.cfg.alt : this.cfg.url;
    let ws; try { ws = new WebSocket(url); } catch (e) { this._reconnect(); return; }
    this.ws = ws; this.status = 'connecting';
    ws.onopen = () => {
      this.retry = 0; this.status = 'open'; this.last = Date.now();
      this._send(this.cfg.sub([...this.subs.keys()]));
      clearInterval(this._ping);
      this._ping = setInterval(() => {
        if (this.cfg.ping) this._send(this.cfg.ping[1]());
        if (this.cfg.stale && Date.now() - this.last > this.cfg.stale) { try { ws.close(); } catch (e) { /* ignore */ } }
      }, this.cfg.ping ? this.cfg.ping[0] : 20000);
      this.emit('open');
    };
    ws.onmessage = e => {
      this.last = Date.now(); const d = e.data;
      if (this.cfg.pong && this.cfg.pong(d)) return;
      let j; try { j = JSON.parse(d); } catch (er) { return; }
      let evs = null; try { evs = this.cfg.parse(j, this); } catch (er) { evs = null; }
      if (!evs) return;
      for (const [topic, ev] of evs) { const s = this.subs.get(topic); if (s) for (const f of s) { try { f(ev); } catch (er) { console.error(er); } } }
    };
    ws.onerror = () => { };
    ws.onclose = () => {
      clearInterval(this._ping); if (this.ws === ws) this.ws = null; this.status = 'closed'; this.emit('close');
      if (this.subs.size) this._reconnect();
    };
  }
  _reconnect() {
    if (this._wait) return; this.retry++;
    if (this.cfg.alt && this.retry % 2 === 0) this.useAlt = !this.useAlt;
    const ms = Math.min(30000, 800 * Math.pow(1.7, Math.min(this.retry, 10)));
    this._wait = setTimeout(() => { this._wait = null; this._ensure(); }, ms);
  }
  close() { clearInterval(this._ping); clearTimeout(this._wait); this._wait = null; if (this.ws) { const w = this.ws; this.ws = null; try { w.close(); } catch (e) { /* ignore */ } } this.status = 'idle'; }
  kick() { if (this.ws && Date.now() - this.last > 20000) { try { this.ws.close(); } catch (e) { /* ignore */ } } else if (!this.ws && this.subs.size) { clearTimeout(this._wait); this._wait = null; this._ensure(); } }
}
RC._scfg = SCFG;
const streams = {};
RC.stream = name => streams[name] || (streams[name] = new Stream(name));
RC.streams = streams;

/* =================== symbols =================== */
const SY = RC.symbols = {
  lists: {}, loading: {}, index: new Map(), recent: [],
  async list(ex) {
    if (this.lists[ex]) return this.lists[ex];
    if (this.loading[ex]) return this.loading[ex];
    const p = (async () => {
      const ck = 'syms2:' + ex;
      const c = await RC.idb.get(ck);
      if (c && c.v && c.v.length && Date.now() - c.t < 12 * 3600e3) return this._set(ex, c.v);
      try {
        const arr = await EX[ex].list();
        if (arr.length) RC.idb.set(ck, { t: Date.now(), v: arr });
        return this._set(ex, arr);
      } catch (e) {
        console.warn('[RC] symbol list', ex, e);
        if (c && c.v) return this._set(ex, c.v);
        return this._set(ex, []);
      }
    })();
    this.loading[ex] = p;
    try { return await p; } finally { delete this.loading[ex]; }
  },
  _set(ex, arr) { this.lists[ex] = arr; for (const s of arr) if (!this.index.has(s.key)) this.index.set(s.key, s); return arr; },
  loadAll(onPart) { return Promise.all(RC.CRYPTO_EX.map(ex => this.list(ex).then(a => { if (onPart) onPart(ex, a); return a; }))); },
  /** TradingView-style aliases → our keys */
  alias(raw) {
    let s = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!s) return null;
    let pre = '';
    const ci = s.indexOf(':'); if (ci > 0) { pre = s.slice(0, ci); s = s.slice(ci + 1); }
    if (pre === 'YF' || pre === 'YAHOO') return 'YF:' + raw.split(':').slice(1).join(':').trim();
    if (EX[pre] && EX[pre].crypto) { if (/PERP$/.test(s)) s = s.replace(/[-_]?PERP$/, '') + '.P'; return pre + ':' + s.replace(/[/\-_]/g, ''); }
    const c = s.replace(/[/\-_]/g, '');
    const A = {
      XAUUSD: 'OKX:XAUUSDT.P', GOLD: 'OKX:XAUUSDT.P', XAU: 'OKX:XAUUSDT.P', XAUUSDT: 'OKX:XAUUSDT.P', XAGUSD: 'OKX:XAGUSDT.P', SILVER: 'OKX:XAGUSDT.P', XAG: 'OKX:XAGUSDT.P',
      USOIL: 'YF:CL=F', WTI: 'YF:CL=F', CRUDE: 'YF:CL=F', UKOIL: 'YF:BZ=F', BRENT: 'YF:BZ=F', NATGAS: 'YF:NG=F', XPTUSD: 'YF:PL=F', XPDUSD: 'YF:PA=F', COPPER: 'YF:HG=F',
      SPX: 'YF:^GSPC', SP500: 'YF:^GSPC', US500: 'YF:^GSPC', SPX500: 'YF:^GSPC', NDX: 'YF:^NDX', NAS100: 'YF:^NDX', US100: 'YF:^NDX', USTEC: 'YF:^NDX', NASDAQ: 'YF:^IXIC', IXIC: 'YF:^IXIC',
      DJI: 'YF:^DJI', US30: 'YF:^DJI', DOW: 'YF:^DJI', RUT: 'YF:^RUT', US2000: 'YF:^RUT', VIX: 'YF:^VIX', DXY: 'YF:DX-Y.NYB', USDX: 'YF:DX-Y.NYB', GER40: 'YF:^GDAXI', DAX: 'YF:^GDAXI', DE40: 'YF:^GDAXI',
      UK100: 'YF:^FTSE', FTSE: 'YF:^FTSE', UKX: 'YF:^FTSE', JP225: 'YF:^N225', NI225: 'YF:^N225', NIKKEI: 'YF:^N225', FRA40: 'YF:^FCHI', HK50: 'YF:^HSI', HSI: 'YF:^HSI', EU50: 'YF:^STOXX50E',
      US10Y: 'YF:^TNX', US30Y: 'YF:^TYX', US05Y: 'YF:^FVX', TASI: 'YF:^TASI.SR', NIFTY: 'YF:^NSEI', SENSEX: 'YF:^BSESN',
      ES1: 'YF:ES=F', NQ1: 'YF:NQ=F', YM1: 'YF:YM=F', RTY1: 'YF:RTY=F', GC1: 'YF:GC=F', SI1: 'YF:SI=F', CL1: 'YF:CL=F', NG1: 'YF:NG=F', HG1: 'YF:HG=F', ZB1: 'YF:ZB=F', ZN1: 'YF:ZN=F', BTC1: 'YF:BTC=F', '6E1': 'YF:6E=F'
    };
    const c2 = c.replace(/!$/, '');
    if (A[c2] && (!pre || ['OANDA', 'FX', 'FX_IDC', 'TVC', 'PEPPERSTONE', 'FOREXCOM', 'CAPITALCOM', 'ICMARKETS', 'FXCM', 'SAXO', 'EIGHTCAP', 'BLACKBULL', 'XM', 'COMEX', 'NYMEX', 'CME', 'CME_MINI', 'CBOT', 'SP', 'DJ', 'NASDAQ', 'CBOE', 'XETR', 'TADAWUL', 'ICEUS', 'ICEEUR', 'INDEX'].includes(pre))) return A[c2];
    const CCY = /^(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF|CNH|CNY|SEK|NOK|DKK|SGD|HKD|MXN|ZAR|TRY|PLN|CZK|HUF|ILS|THB|INR|KRW|BRL|SAR|AED|KWD|QAR)$/;
    if (/^[A-Z]{6}$/.test(c) && CCY.test(c.slice(0, 3)) && CCY.test(c.slice(3)) && (!pre || /^(FX|OANDA|FX_IDC|FOREXCOM|PEPPERSTONE|SAXO|FXCM|ICMARKETS|CAPITALCOM)$/.test(pre))) return 'YF:' + (c.startsWith('USD') ? c.slice(3) + '=X' : c + '=X');
    const SUF = { TADAWUL: '.SR', LSE: '.L', XETR: '.DE', FWB: '.F', EURONEXT: '.PA', TSE: '.T', HKEX: '.HK', NSE: '.NS', BSE: '.BO', ASX: '.AX', TSX: '.TO', SSE: '.SS', SZSE: '.SZ', MIL: '.MI', BME: '.MC', SIX: '.SW', KRX: '.KS', TWSE: '.TW', BMFBOVESPA: '.SA', BMV: '.MX', DFM: '.AE', ADX: '.AD' };
    if (pre && SUF[pre]) return 'YF:' + (pre === 'HKEX' ? c.padStart(4, '0') : s) + SUF[pre];
    if (pre && /^(NASDAQ|NYSE|AMEX|ARCA|NYSEARCA|BATS|OTC|CBOE)$/.test(pre)) return 'YF:' + s.replace('.', '-');
    if (pre === 'CRYPTO' || pre === 'CRYPTOCAP') return 'BYBIT:' + c;
    return null;
  },
  /** symbol object for key (loads lists as needed) */
  async resolve(key) {
    key = String(key || '');
    if (this.index.has(key)) return this.index.get(key);
    const ci = key.indexOf(':'); const ex = key.slice(0, ci), s = key.slice(ci + 1);
    if (ex === 'YF') { const o = EX.YF.mkSym(s); this.index.set(key, o); return o; }
    if (!EX[ex]) throw new Error('Unknown exchange ' + ex);
    const L = await this.list(ex);
    const f = L.find(x => x.s === s); if (f) return f;
    // fallback guess when the list is unavailable
    const perp = /\.P$/.test(s), base = s.replace(/\.P$/, ''), [b, q] = splitPair(base);
    const id = { OKX: b + '-' + q + (perp ? '-SWAP' : ''), COINBASE: b + '-' + q, GATE: b + '_' + q, KRAKEN: (b === 'BTC' ? 'XBT' : b) + q }[ex] || base;
    const o = mkSym(ex, s, id, perp ? 'perp' : 'spot', b, q, '', { guessed: true, ws: b + '/' + q });
    this.index.set(key, o); return o;
  },
  score(sym, q, qb) {
    const s = sym.s.replace(/\.P$/, ''); let sc = 0;
    if (s === q || sym.s === q) sc = 100; else if (sym.b === q) sc = 88; else if (s.startsWith(q)) sc = 70; else if (sym.b.startsWith(q)) sc = 55; else if (s.includes(q)) sc = 30;
    else if (qb && sym.b === qb[0] && sym.q === qb[1]) sc = 95;
    else if (sym.desc && sym.desc.toUpperCase().includes(q)) sc = 20;
    else return 0;
    const qp = { USDT: 9, USD: 8, USDC: 6, FDUSD: 3, EUR: 3, BTC: 2 }[sym.q] || 0;
    return sc + qp + (8 - (EX[sym.ex].order || 8)) * 0.4 + (sym.m === 'spot' ? 0.3 : 0);
  },
  search(raw, opt) {
    opt = opt || {};
    const q = String(raw || '').toUpperCase().replace(/^[A-Z_]+:/, '').replace(/[\s/\-_]/g, '').replace(/\.P$/, '');
    const qb = raw && /[\s/\-_]/.test(raw) ? String(raw).toUpperCase().split(/[\s/\-_]+/) : null;
    const res = [];
    for (const ex of RC.CRYPTO_EX) {
      if (opt.ex && opt.ex !== ex) continue;
      for (const sym of this.lists[ex] || []) {
        if (opt.cat === 'perp' && sym.m !== 'perp') continue;
        if (opt.cat === 'spot' && sym.m !== 'spot') continue;
        if (opt.cat && !['crypto', 'perp', 'spot'].includes(opt.cat) && sym.cat !== opt.cat) continue;
        if (opt.cat === 'crypto' && sym.cat !== 'crypto') continue;
        const sc = q ? this.score(sym, q, qb) : 1; if (sc > 0) res.push([sc, sym]);
      }
    }
    res.sort((a, b) => b[0] - a[0]);
    return res.slice(0, opt.limit || 80).map(x => x[1]);
  },
  popular: ['BYBIT:BTCUSDT', 'BYBIT:ETHUSDT', 'OKX:XAUUSDT.P', 'BITGET:XAUUSDT.P', 'YF:EURUSD=X', 'YF:^GSPC', 'YF:^NDX', 'YF:DX-Y.NYB', 'YF:GC=F', 'YF:CL=F', 'YF:AAPL', 'YF:NVDA', 'YF:TSLA', 'YF:2222.SR', 'BYBIT:SOLUSDT', 'COINBASE:BTCUSD', 'BINANCE:BTCUSDT', 'YF:GBPUSD=X', 'YF:JPY=X', 'YF:^TNX']
};

/* =================== feeds (shared bars per symbol+interval) =================== */
function pickBase(ad, s, iv) {
  const t = IV.parse(iv), map = ivMap(ad, s), nat = Object.keys(map);
  let best = null, bms = 0;
  for (const c of nat) {
    const v = IV.parse(c);
    let ok;
    if (t.u === 'M') ok = v.u === 'D' && v.n === 1 || (v.u === 'M' && t.n % v.n === 0);
    else if (t.u === 'W') ok = (v.u === 'D' && v.n === 1) || (v.u === 'W' && t.n % v.n === 0);
    else ok = v.u !== 'M' && v.u !== 'W' && t.ms % v.ms === 0 && v.ms <= t.ms;
    if (ok && v.ms > bms) { best = c; bms = v.ms; }
  }
  return best || nat[0];
}
RC.resample = function (bars, iv, anchorTz) {
  const out = []; let cur = null, ck = null;
  const intraday = IV.parse(iv).intraday;
  let dayKey = null, dayStart = 0;
  for (const b of bars) {
    let k;
    if (anchorTz && intraday) {
      const dk = RC.tparts(b.t, anchorTz); const dkey = dk.y * 400 + dk.mo * 32 + dk.d;
      if (dkey !== dayKey) { dayKey = dkey; dayStart = b.t; }
      k = dayStart + Math.floor((b.t - dayStart) / IV.ms(iv)) * IV.ms(iv);
    } else k = IV.start(b.t, iv);
    if (k !== ck) { cur = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0 }; if (b.tb != null) cur.tb = b.tb; out.push(cur); ck = k; }
    else { if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c; cur.v += b.v || 0; if (b.tb != null) cur.tb = (cur.tb || 0) + b.tb; }
  }
  return out;
};

class Feed extends RC.Emitter {
  constructor(sym, iv) {
    super(); this.sym = sym; this.iv = IV.norm(iv); this.bars = []; this.done = false; this.loading = false; this.err = null; this.refs = 0;
    const ad = EX[sym.ex], map = ivMap(ad, sym);
    this.native = !!map[this.iv];
    this.fiv = this.native ? this.iv : pickBase(ad, sym, this.iv);
    this.ratio = Math.max(1, Math.round(IV.ms(this.iv) / IV.ms(this.fiv)));
    this.raw = this.native ? null : [];
    this.anchorTz = sym.ex === 'YF' && sym.cat !== 'forex' && sym.cat !== 'crypto' ? true : null;
    this.ver = 0;
  }
  get ad() { return EX[this.sym.ex]; }
  async _page(end, want) {
    const ad = this.ad; let got = [], calls = 0, e = end, exhausted = false;
    const max = ad.shallow ? 1 : Math.ceil(want / 100) + 4;
    while (got.length < want && calls < Math.min(max, 40)) {
      calls++;
      let chunk = await ad.hist(this.sym, this.fiv, e, Math.min(1000, want - got.length + 5));
      if (chunk.length === 1 && chunk[0].gap) { e = chunk[0].gap; continue; }
      chunk = chunk.filter(b => b.t < e);
      if (!chunk.length) { exhausted = true; break; }
      got = chunk.concat(got); e = chunk[0].t;
      if (ad.shallow) { exhausted = true; break; }
    }
    return { bars: got, exhausted };
  }
  _rebuild() {
    if (this.native) return;
    const old = this.bars, tz = this.anchorTz ? (this.sym.tz || 'UTC') : null;
    const nb = RC.resample(this.raw, this.iv, tz);
    if (old.length && nb.length) {
      const lastT = nb[nb.length - 1].t; let k = old.length - 1;
      while (k > 0 && old[k - 1].t >= lastT) k--;
      for (; k < old.length; k++) {
        const ob = old[k];
        if (ob.t > lastT) nb.push(ob);
        else if (ob.t === lastT && ob._live) { const x = nb[nb.length - 1]; x.h = Math.max(x.h, ob.h); x.l = Math.min(x.l, ob.l); x.c = ob.c; x.v = Math.max(x.v, ob.v); x._live = true; }
      }
    }
    this.bars = nb;
  }
  async load() {
    if (this.loading) return this._lp;
    this.loading = true; this.err = null; this.emit('state');
    this._lp = (async () => {
      try {
        const ms = IV.ms(this.iv), end = Date.now() + ms * 2;
        const want = this.native ? (this.ad.poll ? 1500 : 1200) : Math.min(5000, this.ratio * 500);
        const r = await this._page(end, want);
        if (this.native) this.bars = r.bars; else { this.raw = r.bars; this._rebuild(); }
        this.done = r.exhausted; this.ver++;
        this.emit('data', { kind: 'reset' });
      } catch (e) { this.err = e; this.emit('data', { kind: 'error', err: e }); }
      finally { this.loading = false; this.emit('state'); }
    })();
    return this._lp;
  }
  async more() {
    if (this.loading || this.done || !this.bars.length) return 0;
    this.loading = true; this.emit('state');
    try {
      const first = this.native ? this.bars[0].t : this.raw[0].t;
      const want = this.native ? 1000 : Math.min(4000, this.ratio * 400);
      const r = await this._page(first, want);
      if (!r.bars.length) { this.done = true; return 0; }
      const before = this.bars.length;
      if (this.native) this.bars = r.bars.concat(this.bars);
      else { this.raw = r.bars.concat(this.raw); this._rebuild(); }
      if (r.exhausted) this.done = true;
      const added = this.bars.length - before; this.ver++;
      this.emit('data', { kind: 'prepend', n: added });
      return added;
    } catch (e) { this.emit('data', { kind: 'moreerr', err: e }); return 0; }
    finally { this.loading = false; this.emit('state'); }
  }
  retain() { this.refs++; clearTimeout(this._dropT); this.startLive(); }
  release() { this.refs = Math.max(0, this.refs - 1); if (!this.refs) { this.stopLive(); this._dropT = setTimeout(() => { if (!this.refs) delete feeds[this.key]; }, 120000); } }
  startLive() {
    if (this._liveOn) return; this._liveOn = true;
    const ad = this.ad;
    if (ad.poll) { const tick = () => { this._pollT = setTimeout(async () => { await this.poll(); if (this._liveOn) tick(); }, (typeof document !== 'undefined' && document.hidden ? 30 : Math.max(2, (RC.S && RC.S.yahooPoll) || 4)) * 1000); }; tick(); return; }
    const [sn, topic] = ad.live.k(this.sym), st = RC.stream(sn);
    this._unsub = st.sub(topic, ev => this.onLive(ev));
    this._unOpen = st.on('open', () => { if (this._opened) this.refreshTail(); this._opened = true; });
  }
  stopLive() { this._liveOn = false; clearTimeout(this._pollT); if (this._unsub) this._unsub(); if (this._unOpen) this._unOpen(); this._unsub = this._unOpen = null; this._opened = false; }
  async refreshTail() {
    if (!this.bars.length || this.loading) return;
    try {
      const last = this.native ? this.bars[this.bars.length - 1].t : this.raw[this.raw.length - 1].t;
      const r = await this.ad.hist(this.sym, this.fiv, Date.now() + IV.ms(this.fiv) * 2, 300);
      const fresh = r.filter(b => !b.gap && b.t >= last - IV.ms(this.fiv) * 3);
      if (!fresh.length) return;
      this._merge(fresh); this.mT = null; this.emit('data', { kind: 'update' });
    } catch (e) { /* ignore transient */ }
  }
  _merge(fresh) {
    const arr = this.native ? this.bars : this.raw;
    for (const b of fresh) {
      const i = arr.length ? RC.lowerBound(arr, b.t, 't') : 0;
      if (i < arr.length && arr[i].t === b.t) arr[i] = b; else if (i >= arr.length) arr.push(b); else arr.splice(i, 0, b);
    }
    if (!this.native) this._rebuild();
  }
  async poll() {
    if (!this.bars.length || this.loading) return;
    try {
      const arr = this.native ? this.bars : this.raw, last = arr[arr.length - 1].t, ms = IV.ms(this.fiv);
      const a = last - Math.max(ms * 2, 3 * 60000), b = Date.now() + ms;
      const fresh = await this.ad.range(this.sym, this.fiv, Math.max(this.ad.floor(this.fiv), a), b);
      if (fresh.length) {
        const m = this.sym.meta; const lb = fresh[fresh.length - 1];
        if (m && m.price != null && m.time >= lb.t && IV.parse(this.fiv).intraday && m.time < lb.t + ms * 2) { lb.c = m.price; if (m.price > lb.h) lb.h = m.price; if (m.price < lb.l) lb.l = m.price; }
        this._merge(fresh); this.emit('data', { kind: 'update' }); this.emit('tick', { last: this.bars[this.bars.length - 1].c });
      }
    } catch (e) { /* keep polling */ }
  }
  onLive(ev) {
    const bars = this.bars; if (!bars.length) return;
    if (ev.type === 'tr') return this._trade(ev);
    if (ev.type !== 'k' || !(ev.c > 0)) return;
    if (ev.v == null && ev.vc != null) ev.v = ev.vc * (this.sym.mult || 1);
    const st = IV.start(ev.t, this.iv);
    let last = bars[bars.length - 1];
    if (st > last.t) {
      bars.push({ t: st, o: ev.o, h: ev.h, l: ev.l, c: ev.c, v: ev.v || 0, _live: true });
      this.mT = ev.t; this.mBase = 0; this.mV = ev.v || 0;
      this.ver++; this.emit('data', { kind: 'append' });
    } else if (st === last.t) {
      if (this.mT !== ev.t) { if (this.mT == null) this.mBase = Math.max(0, last.v - (ev.v || 0)); else if (ev.t > this.mT) this.mBase += this.mV; else return; this.mT = ev.t; }
      this.mV = ev.v || 0;
      if (ev.h > last.h) last.h = ev.h; if (ev.l < last.l) last.l = ev.l; last.c = ev.c; last.v = this.mBase + (ev.v || 0); last._live = true;
      this.emit('data', { kind: 'tick' });
    }
    this.emit('tick', { last: ev.c });
  }
  _trade(tr) {
    const bars = this.bars, st = IV.start(tr.t, this.iv), last = bars[bars.length - 1];
    if (st > last.t) { bars.push({ t: st, o: tr.p, h: tr.p, l: tr.p, c: tr.p, v: tr.q, _live: true }); this.ver++; this.emit('data', { kind: 'append' }); }
    else if (st === last.t) { if (tr.p > last.h) last.h = tr.p; if (tr.p < last.l) last.l = tr.p; last.c = tr.p; last.v += tr.q; last._live = true; this.emit('data', { kind: 'tick' }); }
    this.emit('tick', { last: tr.p });
  }
}
const feeds = {};
RC.feed = function (sym, iv) {
  const key = sym.key + '|' + IV.norm(iv);
  let f = feeds[key]; if (!f) { f = feeds[key] = new Feed(sym, iv); f.key = key; }
  return f;
};
RC.feeds = feeds;
RC.Feed = Feed;

/* =================== tickers (watchlist quotes) =================== */
const TK = RC.tickers = {
  last: {}, subs: {}, un: {},
  watch(sym, cb) {
    const key = sym.key;
    if (!this.subs[key]) {
      this.subs[key] = new Set();
      if (sym.ex === 'YF') this._yf();
      else { const ad = EX[sym.ex]; if (ad && ad.live) { const [sn, topic] = ad.live.t(sym); this.un[key] = RC.stream(sn).sub(topic, ev => { this.last[key] = ev; const s = this.subs[key]; if (s) for (const f of s) f(ev); }); } }
    }
    this.subs[key].add(cb);
    if (this.last[key]) cb(this.last[key]);
    return () => { const s = this.subs[key]; if (!s) return; s.delete(cb); if (!s.size) { delete this.subs[key]; if (this.un[key]) { this.un[key](); delete this.un[key]; } } };
  },
  _yf() {
    if (this._yt) return;
    const run = async () => {
      const ids = Object.keys(this.subs).filter(k => k.startsWith('YF:')).map(k => k.slice(3));
      if (!ids.length) { this._yt = null; return; }
      try {
        const q = await EX.YF.quotes(ids);
        for (const id in q) { const key = 'YF:' + id; this.last[key] = q[id]; const s = this.subs[key]; if (s) for (const f of s) f(q[id]); }
      } catch (e) { /* proxy down */ }
      this._yt = setTimeout(run, typeof document !== 'undefined' && document.hidden ? 60000 : 15000);
    };
    this._yt = setTimeout(run, 50);
  }
};

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { for (const k in streams) streams[k].kick(); for (const k in feeds) if (feeds[k].refs) feeds[k].refreshTail(); } });
  window.addEventListener('online', () => { for (const k in streams) streams[k].kick(); for (const k in feeds) if (feeds[k].refs) feeds[k].refreshTail(); });
}
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
