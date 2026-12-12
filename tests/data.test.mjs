// Data-layer tests against payloads captured from the live exchange APIs (Dec 2026).  Run: node tests/data.test.mjs
import { load } from './load.mjs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const F = {
  bybit: { retCode: 0, retMsg: 'OK', result: { symbol: 'BTCUSDT', category: 'linear', list: [['1797084000000', '47828.4', '47973.6', '47828.4', '47950.9', '475.678', '22791057.0491'], ['1797080400000', '47732.9', '47983', '47677.2', '47828.4', '2621.814', '125377656.5045'], ['1797076800000', '47646.7', '47795.5', '47530.2', '47732.9', '1361.829', '64891502.7851']] } },
  okx: { code: '0', data: [['1797084000000', '3729.8', '3729.9', '3729.8', '3729.9', '25040', '25.04', '93396.6201', '0'], ['1797080400000', '3730', '3730', '3729.8', '3729.8', '109338', '109.338', '407823.23', '1'], ['1797076800000', '3729.4', '3730', '3728.8', '3730', '186962', '186.962', '697266.8764', '1']], msg: '' },
  coinbase: [[1797084000, 1467.35, 1471.98, 1467.35, 1471.59, 328.61246707], [1797080400, 1464.41, 1472.29, 1465.4, 1467.45, 2777.14385898], [1797076800, 1459.57, 1467.01, 1463.2, 1465.3, 2222.11517085]],
  kraken: { error: [], result: { XXBTZUSD: [[1797076800, '47639.9', '47780.0', '47523.8', '47730.4', '47653.1', '117.99388159', 4103], [1797080400, '47730.4', '47981.4', '47676.7', '47831.7', '47792.4', '274.66323034', 6155], [1797084000, '47831.7', '47965.0', '47831.7', '47950.0', '47917.9', '18.93321776', 831]], last: 1797080400 } },
  bitgetS: { code: '00000', msg: 'success', data: [['1797076800000', '47668.17', '47809.99', '47558', '47749.27', '261.526788', '12469572.2', '12469572.2'], ['1797080400000', '47749.27', '47999', '47696.66', '47850.22', '278.075349', '13297185.0', '13297185.0'], ['1797084000000', '47850.22', '47989.99', '47850.22', '47969.12', '24.43389', '1170966.3', '1170966.3']] },
  bitgetF: { code: '00000', msg: 'success', data: [['1797076800000', '3728.99', '3730.06', '3728.59', '3730.05', '135.98', '507131.0829'], ['1797080400000', '3730.05', '3730.23', '3728.9', '3729.39', '35', '130544.7559'], ['1797084000000', '3729.39', '3729.71', '3729.38', '3729.71', '3.21', '11972.0081']] },
  gateS: [['1797076800', '15569986.91351010', '47749.7', '47807.1', '47560.2', '47671.5', '326.61290200', 'true'], ['1797080400', '26868067.16553980', '47849.8', '48000', '47696.2', '47749.7', '561.96566600', 'true'], ['1797084000', '3476766.32121330', '47967.4', '47988.5', '47849.7', '47849.8', '72.53895400', 'false']],
  gateF: [{ o: '3729.92', v: 1103091, t: 1797076800, c: '3730.74', l: '3729.44', h: '3731.1', sum: '411496.41785' }, { o: '3730.65', v: 1936828, t: 1797080400, c: '3730.21', l: '3729.79', h: '3730.9', sum: '722524.691384' }, { o: '3730.22', v: 431018, t: 1797084000, c: '3730.49', l: '3730.22', h: '3730.71', sum: '160791.707998' }],
  binance: [[1797076800000, '47646.7', '47795.5', '47530.2', '47732.9', '1361.829', 1797080399999, '64891502.7', 1000, '700.1', '3e7', '0'], [1797080400000, '47732.9', '47983', '47677.2', '47828.4', '2621.814', 1797083999999, '1.2e8', 2000, '1300.5', '6e7', '0']],
  yahoo: { chart: { result: [{ meta: { currency: 'USD', symbol: 'AAPL', exchangeName: 'NMS', fullExchangeName: 'NasdaqGS', instrumentType: 'EQUITY', regularMarketPrice: 251.2, chartPreviousClose: 249.1, priceHint: 2, exchangeTimezoneName: 'America/New_York', longName: 'Apple Inc.', regularMarketTime: 1797020000 }, timestamp: [1796740200, 1796826600, 1796913000], indicators: { quote: [{ open: [248, 249, null], high: [250, 251, null], low: [247, 248.5, null], close: [249.5, 250.8, null], volume: [5e7, 4.8e7, null] }] } }], error: null } }
};
let lastUrl = '';
const fetchMock = async (url) => {
  lastUrl = url; let j;
  const u = decodeURIComponent(url);
  if (u.includes('bybit.com/v5/market/kline')) j = F.bybit;
  else if (u.includes('okx.com/api/v5/market/candles')) j = F.okx;
  else if (u.includes('coinbase.com/products/')) j = F.coinbase;
  else if (u.includes('kraken.com/0/public/OHLC')) j = F.kraken;
  else if (u.includes('bitget.com/api/v2/spot/market/candles')) j = F.bitgetS;
  else if (u.includes('bitget.com/api/v2/mix/market/candles')) j = F.bitgetF;
  else if (u.includes('gateio.ws/api/v4/spot/candlesticks')) j = F.gateS;
  else if (u.includes('gateio.ws/api/v4/futures/usdt/candlesticks')) j = F.gateF;
  else if (u.includes('binance')) j = F.binance;
  else if (u.includes('finance.yahoo.com/v8/finance/chart')) j = F.yahoo;
  else return { ok: false, status: 404, text: async () => '<html>404</html>' };
  return { ok: true, status: 200, text: async () => JSON.stringify(j) };
};
const RC = load(['core.js', 'data.js'], { fetch: fetchMock, location: { protocol: 'https:', hostname: 'rachel.example', href: 'https://rachel.example/' } });
RC.S = { proxies: [] };
const END = 1797090000000;
const chk = (bars, name, first, vol) => { ok(Array.isArray(bars) && bars.length >= 2, name + ' bars'); ok(bars.every((b, k) => k === 0 || b.t > bars[k - 1].t), name + ' ascending'); ok(bars.every(b => b.h >= b.l && b.h >= Math.max(b.o, b.c) - 1e-9 && b.l <= Math.min(b.o, b.c) + 1e-9), name + ' ohlc sane'); if (first) ok(Math.abs(bars[0].o - first) < 1e-9, name + ' first open ' + bars[0].o); if (vol != null) ok(Math.abs(bars[0].v - vol) < 1e-6, name + ' first vol ' + bars[0].v); };
const S = (ex, s, id, m, extra) => Object.assign({ key: ex + ':' + s, ex, s, id, m, b: 'X', q: 'USDT', tick: 0.1 }, extra || {});
(async () => {
  chk(await RC.EX.BYBIT.hist(S('BYBIT', 'BTCUSDT.P', 'BTCUSDT', 'perp'), '60', END, 1000), 'bybit', 47646.7, 1361.829);
  ok(lastUrl.includes('category=linear') && lastUrl.includes('interval=60'), 'bybit url');
  chk(await RC.EX.OKX.hist(S('OKX', 'XAUUSDT.P', 'XAU-USDT-SWAP', 'perp'), '60', END, 300), 'okx swap', 3729.4, 186.962);
  ok(lastUrl.includes('bar=1H') && lastUrl.includes('after='), 'okx url');
  chk(await RC.EX.OKX.hist(S('OKX', 'XAUUSDT', 'XAU-USDT', 'spot'), '60', END, 300), 'okx spot', 3729.4, 186962);
  chk(await RC.EX.COINBASE.hist(S('COINBASE', 'ETHUSD', 'ETH-USD', 'spot'), '60', END, 300), 'coinbase', 1463.2, 2222.11517085);
  ok(lastUrl.includes('granularity=3600'), 'coinbase url');
  chk(await RC.EX.KRAKEN.hist(S('KRAKEN', 'BTCUSD', 'XBTUSD', 'spot'), '60', END), 'kraken', 47639.9, 117.99388159);
  chk(await RC.EX.BITGET.hist(S('BITGET', 'BTCUSDT', 'BTCUSDT', 'spot'), '60', END, 1000), 'bitget spot', 47668.17, 261.526788);
  ok(lastUrl.includes('granularity=1h'), 'bitget spot granularity');
  chk(await RC.EX.BITGET.hist(S('BITGET', 'XAUUSDT.P', 'XAUUSDT', 'perp'), '60', END, 1000), 'bitget perp', 3728.99, 135.98);
  ok(lastUrl.includes('granularity=1H') && lastUrl.includes('productType=USDT-FUTURES'), 'bitget perp url');
  const gs = await RC.EX.GATE.hist(S('GATE', 'BTCUSDT', 'BTC_USDT', 'spot'), '60', END, 1000);
  chk(gs, 'gate spot', 47671.5, 326.612902); ok(Math.abs(gs[0].c - 47749.7) < 1e-9 && Math.abs(gs[0].h - 47807.1) < 1e-9, 'gate spot column order');
  chk(await RC.EX.GATE.hist(S('GATE', 'XAUUSDT.P', 'XAU_USDT', 'perp', { mult: 0.0001 }), '60', END, 1000), 'gate perp', 3729.92, 110.3091);
  chk(await RC.EX.BINANCE.hist(S('BINANCE', 'BTCUSDT', 'BTCUSDT', 'spot'), '60', END, 1000), 'binance', 47646.7, 1361.829);
  const ys = RC.EX.YF.mkSym('AAPL', { quoteType: 'EQUITY', exchange: 'NMS', longname: 'Apple Inc.' });
  const yb = await RC.EX.YF.range(ys, '1D', END - 864e5 * 10, END);
  ok(yb.length === 2 && yb[1].c === 250.8, 'yahoo parse skips null bars');
  ok(ys.tz === 'America/New_York' && ys.prec === 2 && ys.desc === 'Apple Inc.' && ys.exch === 'NASDAQ', 'yahoo meta → symbol');
  ok(RC.yDisp('EURUSD=X') === 'EURUSD' && RC.yDisp('JPY=X') === 'USDJPY' && RC.yDisp('GC=F') === 'GC1!' && RC.yDisp('^GSPC') === 'SPX' && RC.yDisp('2222.SR') === '2222' && RC.yDisp('DX-Y.NYB') === 'DXY', 'yahoo display names');

  // --- stream parsers on real WS frames
  const P = (name, msg) => RC._scfg[name].parse(JSON.parse(msg), { cache: {} });
  let e = P('BINANCE-s', '{"stream":"btcusdt@kline_1m","data":{"e":"kline","E":1797084644039,"s":"BTCUSDT","k":{"t":1797084600000,"T":1797084659999,"s":"BTCUSDT","i":"1m","o":"47924.01","c":"47965.00","h":"47970.25","l":"47922.27","v":"6.57185","n":2298,"x":false,"q":"315154.9","V":"2.88813","Q":"138506.0","B":"0"}}}');
  ok(e[0][0] === 'btcusdt@kline_1m' && e[0][1].c === 47965 && e[0][1].tb === 2.88813, 'binance kline frame');
  e = P('BINANCE-s', '{"stream":"btcusdt@miniTicker","data":{"e":"24hrMiniTicker","E":1,"s":"BTCUSDT","c":"47965.0","o":"46408.4","h":"48000","l":"45649.23","v":"23037.3","q":"1081201446.8"}}');
  ok(Math.abs(e[0][1].chgPct - (47965 / 46408.4 - 1) * 100) < 1e-9, 'binance ticker change');
  const st = { cache: {} };
  e = RC._scfg['BYBIT-l'].parse(JSON.parse('{"topic":"tickers.XAUUSDT","type":"snapshot","data":{"symbol":"XAUUSDT","price24hPcnt":"0.003656","lastPrice":"3730.60","prevPrice24h":"3717.01","highPrice24h":"3737.31","lowPrice24h":"3687.01","turnover24h":"78174088.7489","volume24h":"21025.2510"}}'), st);
  e = RC._scfg['BYBIT-l'].parse(JSON.parse('{"topic":"tickers.XAUUSDT","type":"delta","data":{"symbol":"XAUUSDT","ask1Price":"3730.60","lastPrice":"3731.10"}}'), st);
  ok(e[0][1].last === 3731.1 && e[0][1].open === 3717.01, 'bybit delta merge');
  e = P('BYBIT-s', '{"topic":"kline.1.XAUUSDT","data":[{"start":1797084600000,"end":1797084659999,"interval":"1","open":"3730.59","close":"3730.6","high":"3730.6","low":"3730.59","volume":"1.645","turnover":"6136.8","confirm":false,"timestamp":1797084652027}],"ts":1797084652027,"type":"snapshot"}');
  ok(e[0][0] === 'kline.1.XAUUSDT' && e[0][1].v === 1.645, 'bybit kline');
  e = P('OKX-b', '{"arg":{"channel":"candle1m","instId":"XAU-USDT-SWAP"},"data":[["1797084180000","3729.9","3729.9","3729.9","3729.9","80","0.080","298.392000","0"]]}');
  ok(e[0][0] === 'candle1m|XAU-USDT-SWAP' && e[0][1].v === 0.08, 'okx swap candle uses base volume');
  e = P('COINBASE', '{"type":"match","trade_id":863095894,"side":"sell","size":"0.0001359","price":"1471.66","product_id":"ETH-USD","sequence":1,"time":"2026-12-12T14:10:59.244722Z"}');
  ok(e[0][0] === 'matches|ETH-USD' && e[0][1].type === 'tr' && e[0][1].p === 1471.66, 'coinbase match');
  e = P('KRAKEN', '{"channel":"ohlc","type":"snapshot","data":[{"symbol":"BTC/USD","open":47905.5,"high":47935.0,"low":47904.4,"close":47914.5,"trades":77,"volume":0.85231428,"vwap":47918.0,"interval_begin":"2026-12-12T14:01:00.000000000Z","interval":1}]}');
  ok(e[0][0] === 'ohlc|BTC/USD' && e[0][1].t === Date.UTC(2026, 11, 12, 14, 1), 'kraken ohlc');
  e = P('BITGET', '{"action":"snapshot","arg":{"instType":"SPOT","channel":"ticker","instId":"BTCUSDT"},"data":[{"instId":"BTCUSDT","lastPr":"47970.04","open24h":"46706.37","high24h":"47999","low24h":"45648.75","change24h":"0.03295","baseVolume":"6781.4","quoteVolume":"319613501.4"}]}');
  ok(e[0][0] === 'SPOT|ticker|BTCUSDT' && e[0][1].last === 47970.04, 'bitget ticker');
  e = P('GATE-s', '{"time":1797084665,"channel":"spot.candlesticks","event":"update","result":{"t":"1797084660","v":"16212.6512449","c":"47971.3","h":"47971.7","l":"47971.3","o":"47971.7","n":"1m_BTC_USDT","a":"0.337963","w":false}}');
  ok(e[0][0] === 'spot.candlesticks|1m|BTC_USDT' && e[0][1].v === 0.337963 && e[0][1].t === 1797084660000, 'gate spot candle');
  e = P('GATE-s', '{"time":1,"channel":"spot.tickers","event":"update","result":{"currency_pair":"BTC_USDT","last":"47971.3","change_percentage":"3.3947","base_volume":"13203.9","quote_volume":"620609661.1","high_24h":"48000","low_24h":"45651.9"}}');
  ok(Math.abs(e[0][1].chgPct - 3.3947) < 1e-6, 'gate ticker change');

  // --- live folding of 1m klines into 1h bars
  const sym = S('BYBIT', 'BTCUSDT', 'BTCUSDT', 'spot');
  const feed = new RC.Feed(sym, '60');
  const H0 = Date.UTC(2026, 11, 12, 13);
  feed.bars = [{ t: H0, o: 100, h: 105, l: 99, c: 104, v: 50 }];
  feed.onLive({ type: 'k', t: H0 + 30 * 60000, o: 104, h: 106, l: 103, c: 105, v: 5 });
  ok(feed.bars.length === 1 && feed.bars[0].h === 106 && feed.bars[0].c === 105 && feed.bars[0].v === 50, 'fold same minute (base estimated)');
  feed.onLive({ type: 'k', t: H0 + 30 * 60000, o: 104, h: 106, l: 103, c: 104.5, v: 7 });
  ok(feed.bars[0].v === 52, 'fold volume growth ' + feed.bars[0].v);
  feed.onLive({ type: 'k', t: H0 + 31 * 60000, o: 104.5, h: 104.6, l: 98, c: 99, v: 3 });
  ok(feed.bars[0].v === 55 && feed.bars[0].l === 98, 'fold next minute ' + feed.bars[0].v);
  feed.onLive({ type: 'k', t: H0 + 60 * 60000, o: 99, h: 100, l: 98.5, c: 99.5, v: 2 });
  ok(feed.bars.length === 2 && feed.bars[1].t === H0 + 3600e3 && feed.bars[1].v === 2, 'new bar at hour boundary');
  feed._trade({ p: 101, q: 1, t: H0 + 61 * 60000 });
  ok(feed.bars[1].h === 101 && feed.bars[1].v === 3, 'trade fold');

  // --- resample 1h → 4h
  const hb = Array.from({ length: 8 }, (_, i) => ({ t: Date.UTC(2026, 0, 1, i), o: i, h: i + 1, l: i - 1, c: i + 0.5, v: 1 }));
  const r4 = RC.resample(hb, '240');
  ok(r4.length === 2 && r4[0].o === 0 && r4[0].c === 3.5 && r4[0].h === 4 && r4[0].v === 4 && r4[1].t === Date.UTC(2026, 0, 1, 4), 'resample 4h');

  // --- aliases (TradingView style tickers)
  const A = s => RC.symbols.alias(s);
  ok(A('XAUUSD') === 'OKX:XAUUSDT.P' && A('OANDA:XAUUSD') === 'OKX:XAUUSDT.P', 'gold alias');
  ok(A('NASDAQ:AAPL') === 'YF:AAPL' && A('TADAWUL:2222') === 'YF:2222.SR' && A('FX:EURUSD') === 'YF:EURUSD=X' && A('USDJPY') === 'YF:JPY=X', 'stock/fx aliases');
  ok(A('TVC:DXY') === 'YF:DX-Y.NYB' && A('COMEX:GC1!') === 'YF:GC=F' && A('SP:SPX') === 'YF:^GSPC', 'index/futures aliases');
  ok(A('BINANCE:BTCUSDT') === 'BINANCE:BTCUSDT' && A('BYBIT:BTCUSDT.P') === 'BYBIT:BTCUSDT.P' && A('bybit:btcusdt perp') === 'BYBIT:BTCUSDT.P', 'crypto keys ' + A('bybit:btcusdt perp'));

  // --- proxy fallback: static host 404 html → next base
  RC.S.proxies = ['https://mehx.example/api/proxy'];
  const bases = RC.net.bases(); ok(bases.length === 2 && bases[0] === 'https://rachel.example/api/proxy', 'proxy bases ' + bases.join(','));

  console.log(`data tests: ${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
