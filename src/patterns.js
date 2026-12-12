/* RACHEL CHART — candlestick pattern recognition (ported from TradingView's published built-in pattern rules) */
(function (RC) {
'use strict';
const ta = RC.ta, reg = RC.regInd;
const BULL = '#089981', BEAR = '#F23645', NEU = '#787B86';

function ctx(d, trendMode) {
  const n = d.n, o = d.o, h = d.h, l = d.l, c = d.c;
  const bh = new Float64Array(n), bl = new Float64Array(n), body = new Float64Array(n), up = new Float64Array(n), dn = new Float64Array(n), rng = new Float64Array(n);
  for (let i = 0; i < n; i++) { bh[i] = Math.max(o[i], c[i]); bl[i] = Math.min(o[i], c[i]); body[i] = bh[i] - bl[i]; up[i] = h[i] - bh[i]; dn[i] = bl[i] - l[i]; rng[i] = h[i] - l[i]; }
  const avg = ta.ema(body, 14), s50 = ta.sma(c, 50), s200 = ta.sma(c, 200);
  const X = {
    o, h, l, c, bh, bl, body, up, dn, rng, avg,
    small: i => body[i] < avg[i], long: i => body[i] > avg[i],
    white: i => o[i] < c[i], black: i => o[i] > c[i],
    hasUp: i => up[i] > 0.05 * body[i], hasDn: i => dn[i] > 0.05 * body[i],
    mid: i => body[i] / 2 + bl[i],
    dojiBody: i => rng[i] > 0 && body[i] <= rng[i] * 0.05,
    shadowEq: i => up[i] === dn[i] || (Math.abs(up[i] - dn[i]) / dn[i] * 100 < 100 && Math.abs(dn[i] - up[i]) / up[i] * 100 < 100),
    upT: i => (trendMode === 'No detection' ? true : trendMode === 'SMA50, SMA200' ? c[i] > s50[i] && s50[i] > s200[i] : c[i] > s50[i]),
    dnT: i => (trendMode === 'No detection' ? true : trendMode === 'SMA50, SMA200' ? c[i] < s50[i] && s50[i] < s200[i] : c[i] < s50[i])
  };
  X.doji = i => X.dojiBody(i) && X.shadowEq(i);
  X.maruW = i => X.white(i) && X.long(i) && up[i] <= 0.05 * body[i] && dn[i] <= 0.05 * body[i];
  X.maruB = i => X.black(i) && X.long(i) && up[i] <= 0.05 * body[i] && dn[i] <= 0.05 * body[i];
  return X;
}
/* [id, name, abbr, kind, bars, test(X, i)] */
const P = [
  ['abandonedbull', 'Abandoned Baby Bullish', 'AB', 'bull', 3, (X, i) => X.dnT(i - 2) && X.black(i - 2) && X.dojiBody(i - 1) && X.l[i - 2] > X.h[i - 1] && X.white(i) && X.h[i - 1] < X.l[i]],
  ['abandonedbear', 'Abandoned Baby Bearish', 'AB', 'bear', 3, (X, i) => X.upT(i - 2) && X.white(i - 2) && X.dojiBody(i - 1) && X.h[i - 2] < X.l[i - 1] && X.black(i) && X.l[i - 1] > X.h[i]],
  ['darkcloud', 'Dark Cloud Cover Bearish', 'DC', 'bear', 2, (X, i) => X.upT(i - 1) && X.white(i - 1) && X.long(i - 1) && X.black(i) && X.o[i] >= X.h[i - 1] && X.c[i] < X.mid(i - 1) && X.c[i] > X.o[i - 1]],
  ['doji', 'Doji', 'D', 'neu', 1, (X, i) => X.doji(i) && !(X.dojiBody(i) && X.up[i] <= X.body[i]) && !(X.dojiBody(i) && X.dn[i] <= X.body[i])],
  ['dojistarbear', 'Doji Star Bearish', 'DS', 'bear', 2, (X, i) => X.upT(i) && X.white(i - 1) && X.long(i - 1) && X.dojiBody(i) && X.bl[i] > X.bh[i - 1]],
  ['dojistarbull', 'Doji Star Bullish', 'DS', 'bull', 2, (X, i) => X.dnT(i) && X.black(i - 1) && X.long(i - 1) && X.dojiBody(i) && X.bh[i] < X.bl[i - 1]],
  ['tasukidown', 'Downside Tasuki Gap Bearish', 'DTG', 'bear', 3, (X, i) => X.long(i - 2) && X.small(i - 1) && X.dnT(i) && X.black(i - 2) && X.bh[i - 1] < X.bl[i - 2] && X.black(i - 1) && X.white(i) && X.bh[i] <= X.bl[i - 2] && X.bh[i] >= X.bh[i - 1]],
  ['dragonfly', 'Dragonfly Doji Bullish', 'DD', 'bull', 1, (X, i) => X.dojiBody(i) && X.up[i] <= X.body[i]],
  ['engulfbear', 'Engulfing Bearish', 'BE', 'bear', 2, (X, i) => X.upT(i) && X.black(i) && X.long(i) && X.white(i - 1) && X.small(i - 1) && X.c[i] <= X.o[i - 1] && X.o[i] >= X.c[i - 1] && (X.c[i] < X.o[i - 1] || X.o[i] > X.c[i - 1])],
  ['engulfbull', 'Engulfing Bullish', 'BE', 'bull', 2, (X, i) => X.dnT(i) && X.white(i) && X.long(i) && X.black(i - 1) && X.small(i - 1) && X.c[i] >= X.o[i - 1] && X.o[i] <= X.c[i - 1] && (X.c[i] > X.o[i - 1] || X.o[i] < X.c[i - 1])],
  ['eveningdoji', 'Evening Doji Star Bearish', 'EDS', 'bear', 3, (X, i) => X.long(i - 2) && X.dojiBody(i - 1) && X.long(i) && X.upT(i) && X.white(i - 2) && X.bl[i - 1] > X.bh[i - 2] && X.black(i) && X.bl[i] <= X.mid(i - 2) && X.bl[i] > X.bl[i - 2] && X.bl[i - 1] > X.bh[i]],
  ['eveningstar', 'Evening Star Bearish', 'ES', 'bear', 3, (X, i) => X.long(i - 2) && X.small(i - 1) && X.long(i) && X.upT(i) && X.white(i - 2) && X.bl[i - 1] > X.bh[i - 2] && X.black(i) && X.bl[i] <= X.mid(i - 2) && X.bl[i] > X.bl[i - 2] && X.bl[i - 1] > X.bh[i]],
  ['fallingthree', 'Falling Three Methods Bearish', 'F3M', 'bear', 5, (X, i) => X.dnT(i - 4) && X.long(i - 4) && X.black(i - 4) && [3, 2, 1].every(k => X.small(i - k) && X.white(i - k) && X.o[i - k] > X.l[i - 4] && X.c[i - k] < X.h[i - 4]) && X.long(i) && X.black(i) && X.c[i] < X.c[i - 4]],
  ['fallingwindow', 'Falling Window Bearish', 'FW', 'bear', 2, (X, i) => X.dnT(i - 1) && X.rng[i] !== 0 && X.rng[i - 1] !== 0 && X.h[i] < X.l[i - 1]],
  ['gravestone', 'Gravestone Doji Bearish', 'GD', 'bear', 1, (X, i) => X.dojiBody(i) && X.dn[i] <= X.body[i]],
  ['hammer', 'Hammer Bullish', 'H', 'bull', 1, (X, i) => X.small(i) && X.body[i] > 0 && X.bl[i] > (X.h[i] + X.l[i]) / 2 && X.dn[i] >= 2 * X.body[i] && !X.hasUp(i) && X.dnT(i)],
  ['hangingman', 'Hanging Man Bearish', 'HM', 'bear', 1, (X, i) => X.small(i) && X.body[i] > 0 && X.bl[i] > (X.h[i] + X.l[i]) / 2 && X.dn[i] >= 2 * X.body[i] && !X.hasUp(i) && X.upT(i)],
  ['haramibear', 'Harami Bearish', 'BH', 'bear', 2, (X, i) => X.long(i - 1) && X.white(i - 1) && X.upT(i - 1) && X.black(i) && X.small(i) && X.h[i] <= X.bh[i - 1] && X.l[i] >= X.bl[i - 1]],
  ['haramibull', 'Harami Bullish', 'BH', 'bull', 2, (X, i) => X.long(i - 1) && X.black(i - 1) && X.dnT(i - 1) && X.white(i) && X.small(i) && X.h[i] <= X.bh[i - 1] && X.l[i] >= X.bl[i - 1]],
  ['haramicrossbear', 'Harami Cross Bearish', 'HC', 'bear', 2, (X, i) => X.long(i - 1) && X.white(i - 1) && X.upT(i - 1) && X.dojiBody(i) && X.h[i] <= X.bh[i - 1] && X.l[i] >= X.bl[i - 1]],
  ['haramicrossbull', 'Harami Cross Bullish', 'HC', 'bull', 2, (X, i) => X.long(i - 1) && X.black(i - 1) && X.dnT(i - 1) && X.dojiBody(i) && X.h[i] <= X.bh[i - 1] && X.l[i] >= X.bl[i - 1]],
  ['invhammer', 'Inverted Hammer Bullish', 'IH', 'bull', 1, (X, i) => X.small(i) && X.body[i] > 0 && X.bh[i] < (X.h[i] + X.l[i]) / 2 && X.up[i] >= 2 * X.body[i] && !X.hasDn(i) && X.dnT(i)],
  ['kickingbear', 'Kicking Bearish', 'K', 'bear', 2, (X, i) => X.maruW(i - 1) && X.maruB(i) && X.l[i - 1] > X.h[i]],
  ['kickingbull', 'Kicking Bullish', 'K', 'bull', 2, (X, i) => X.maruB(i - 1) && X.maruW(i) && X.h[i - 1] < X.l[i]],
  ['longlower', 'Long Lower Shadow Bullish', 'LS', 'bull', 1, (X, i) => X.dn[i] > X.rng[i] * 0.75],
  ['longupper', 'Long Upper Shadow Bearish', 'LS', 'bear', 1, (X, i) => X.up[i] > X.rng[i] * 0.75],
  ['marubozublack', 'Marubozu Black Bearish', 'MB', 'bear', 1, (X, i) => X.maruB(i)],
  ['marubozuwhite', 'Marubozu White Bullish', 'MW', 'bull', 1, (X, i) => X.maruW(i)],
  ['morningdoji', 'Morning Doji Star Bullish', 'MDS', 'bull', 3, (X, i) => X.long(i - 2) && X.dojiBody(i - 1) && X.long(i) && X.dnT(i) && X.black(i - 2) && X.bh[i - 1] < X.bl[i - 2] && X.white(i) && X.bh[i] >= X.mid(i - 2) && X.bh[i] < X.bh[i - 2] && X.bh[i - 1] < X.bl[i]],
  ['morningstar', 'Morning Star Bullish', 'MS', 'bull', 3, (X, i) => X.long(i - 2) && X.small(i - 1) && X.long(i) && X.dnT(i) && X.black(i - 2) && X.bh[i - 1] < X.bl[i - 2] && X.white(i) && X.bh[i] >= X.mid(i - 2) && X.bh[i] < X.bh[i - 2] && X.bh[i - 1] < X.bl[i]],
  ['onneck', 'On Neck Bearish', 'ON', 'bear', 2, (X, i) => X.dnT(i) && X.black(i - 1) && X.long(i - 1) && X.white(i) && X.o[i] < X.c[i - 1] && X.small(i) && X.rng[i] !== 0 && Math.abs(X.c[i] - X.l[i - 1]) <= X.avg[i] * 0.05],
  ['piercing', 'Piercing Bullish', 'P', 'bull', 2, (X, i) => X.dnT(i - 1) && X.black(i - 1) && X.long(i - 1) && X.white(i) && X.o[i] <= X.l[i - 1] && X.c[i] > X.mid(i - 1) && X.c[i] < X.o[i - 1]],
  ['risingthree', 'Rising Three Methods Bullish', 'R3M', 'bull', 5, (X, i) => X.upT(i - 4) && X.long(i - 4) && X.white(i - 4) && [3, 2, 1].every(k => X.small(i - k) && X.black(i - k) && X.o[i - k] < X.h[i - 4] && X.c[i - k] > X.l[i - 4]) && X.long(i) && X.white(i) && X.c[i] > X.c[i - 4]],
  ['risingwindow', 'Rising Window Bullish', 'RW', 'bull', 2, (X, i) => X.upT(i - 1) && X.rng[i] !== 0 && X.rng[i - 1] !== 0 && X.l[i] > X.h[i - 1]],
  ['shootingstar', 'Shooting Star Bearish', 'SS', 'bear', 1, (X, i) => X.small(i) && X.body[i] > 0 && X.bh[i] < (X.h[i] + X.l[i]) / 2 && X.up[i] >= 2 * X.body[i] && !X.hasDn(i) && X.upT(i)],
  ['spinblack', 'Spinning Top Black', 'STB', 'neu', 1, (X, i) => X.dn[i] >= X.rng[i] * 0.34 && X.up[i] >= X.rng[i] * 0.34 && !X.dojiBody(i) && X.black(i)],
  ['spinwhite', 'Spinning Top White', 'STW', 'neu', 1, (X, i) => X.dn[i] >= X.rng[i] * 0.34 && X.up[i] >= X.rng[i] * 0.34 && !X.dojiBody(i) && X.white(i)],
  ['3blackcrows', 'Three Black Crows Bearish', '3BC', 'bear', 3, (X, i) => [0, 1, 2].every(k => X.long(i - k) && X.black(i - k) && X.rng[i - k] * 0.05 > X.dn[i - k]) && X.c[i] < X.c[i - 1] && X.c[i - 1] < X.c[i - 2] && X.o[i] > X.c[i - 1] && X.o[i] < X.o[i - 1] && X.o[i - 1] > X.c[i - 2] && X.o[i - 1] < X.o[i - 2]],
  ['3whitesoldiers', 'Three White Soldiers Bullish', '3WS', 'bull', 3, (X, i) => [0, 1, 2].every(k => X.long(i - k) && X.white(i - k) && X.rng[i - k] * 0.05 > X.up[i - k]) && X.c[i] > X.c[i - 1] && X.c[i - 1] > X.c[i - 2] && X.o[i] < X.c[i - 1] && X.o[i] > X.o[i - 1] && X.o[i - 1] < X.c[i - 2] && X.o[i - 1] > X.o[i - 2]],
  ['tristarbear', 'Tri-Star Bearish', '3S', 'bear', 3, (X, i) => X.upT(i) && X.doji(i - 2) && X.doji(i - 1) && X.doji(i) && X.bh[i - 2] < X.bl[i - 1] && X.bl[i - 1] > X.bh[i]],
  ['tristarbull', 'Tri-Star Bullish', '3S', 'bull', 3, (X, i) => X.dnT(i) && X.doji(i - 2) && X.doji(i - 1) && X.doji(i) && X.bh[i - 1] < X.bl[i] && X.bl[i - 2] > X.bh[i - 1]],
  ['tweezerbottom', 'Tweezer Bottom Bullish', 'TB', 'bull', 2, (X, i) => X.dnT(i - 1) && (!X.dojiBody(i) || (X.hasUp(i) && X.hasDn(i))) && Math.abs(X.l[i] - X.l[i - 1]) <= X.avg[i] * 0.05 && X.black(i - 1) && X.white(i) && X.long(i - 1)],
  ['tweezertop', 'Tweezer Top Bearish', 'TT', 'bear', 2, (X, i) => X.upT(i - 1) && (!X.dojiBody(i) || (X.hasUp(i) && X.hasDn(i))) && Math.abs(X.h[i] - X.h[i - 1]) <= X.avg[i] * 0.05 && X.white(i - 1) && X.black(i) && X.long(i - 1)],
  ['tasukiup', 'Upside Tasuki Gap Bullish', 'UTG', 'bull', 3, (X, i) => X.long(i - 2) && X.small(i - 1) && X.upT(i) && X.white(i - 2) && X.bl[i - 1] > X.bh[i - 2] && X.white(i - 1) && X.black(i) && X.bl[i] >= X.bh[i - 2] && X.bl[i] <= X.bl[i - 1]]
];
RC.CPAT = P;
function detect(d, list, mode) {
  const X = ctx(d, mode), res = [];
  for (let i = 5; i < d.n; i++) for (const q of list) { let ok = false; try { ok = q[5](X, i); } catch (e) { ok = false; } if (ok) res.push([i, q]); }
  return res;
}
const inp = [['trend', 'Detect trend based on', 'sel', 'SMA50', ['SMA50', 'SMA50, SMA200', 'No detection']], ['bc', 'Bullish label color', 'c', BULL], ['rc', 'Bearish label color', 'c', BEAR], ['nc', 'Neutral label color', 'c', NEU], ['full', 'Show full names', 'b', false]];
const mkOut = (hits, p) => ({ $mk: hits.map(([i, q]) => { const k = q[3]; return { i, pos: k === 'bull' ? 'be' : 'ab', sh: k === 'bull' ? 'lu' : 'ld', c: k === 'bull' ? p.bc : k === 'bear' ? p.rc : p.nc, t: p.full ? q[1] : q[2], tc: '#ffffff', tip: q[1], sz: 's' }; }) });
reg({ id: 'cp_all', name: 'All Candlestick Patterns', short: 'Candle Patterns', cat: 'Candlestick patterns', ov: true, inp, pl: [], calc(d, p) { return mkOut(detect(d, P, p.trend), p); } });
for (const q of P) reg({ id: 'cp_' + q[0], name: q[1], short: q[1], cat: 'Candlestick patterns', ov: true, inp, pl: [], calc(d, p) { return mkOut(detect(d, [q], p.trend), p); } });
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
