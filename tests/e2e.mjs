// Browser end-to-end check of the built app (public/index.html) with mocked market data.
// Usage: node tests/e2e.mjs [desktop|phone|sw|all]
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rest, wsHandler } from './mock.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public'), shots = join(root, 'shots');
mkdirSync(shots, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = join(pub, p); if (!f.startsWith(pub) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(readFileSync(f));
}).listen(8899);
const BASE = 'http://127.0.0.1:8899/';
const mode = process.argv[2] || 'all';
const results = [], errors = [];
const step = async (name, fn) => { const t = Date.now(); try { await fn(); results.push(['ok', name, Date.now() - t]); console.log('  ✓', name); } catch (e) { results.push(['FAIL', name, String(e && e.message || e).slice(0, 300)]); console.log('  ✗', name, '—', String(e && e.message || e).slice(0, 300)); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function mkContext(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, opts));
  await ctx.route('**/*', async route => {
    const url = route.request().url(), u = new URL(url);
    if (u.hostname === '127.0.0.1') return route.continue();
    if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    let target = url;
    if (u.pathname.endsWith('/api/proxy')) target = u.searchParams.get('u');
    const body = target ? rest(target) : null;
    if (body == null) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"mock: not found"}' });
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
  });
  await ctx.routeWebSocket(/.*/, wsHandler);
  return ctx;
}
function watch(page, tag) {
  page.on('pageerror', e => errors.push([tag, 'pageerror', String(e && e.stack || e).slice(0, 600)]));
  page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && /\[RC\]/.test(m.text()))) errors.push([tag, m.type(), m.text().slice(0, 400)]); });
}
const chartReady = (page, min) => page.waitForFunction(n => window.RC && RC.app && RC.app.active && RC.app.active.bars.length > n, min || 50, { timeout: 15000 });

async function desktop(browser) {
  console.log('desktop');
  const ctx = await mkContext(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); watch(page, 'desktop');
  await step('load + intro plays', async () => { await page.goto(BASE); await page.waitForSelector('#intro canvas', { timeout: 5000 }); await sleep(2300); await page.screenshot({ path: join(shots, 'd01-intro-a.png') }); await sleep(1100); await page.screenshot({ path: join(shots, 'd02-intro-b.png') }); });
  await step('intro ends by itself', async () => { await page.waitForSelector('#intro', { state: 'detached', timeout: 7000 }); });
  await step('welcome dialog', async () => { await page.waitForSelector('.modal', { timeout: 4000 }); await page.screenshot({ path: join(shots, 'd03-welcome.png') }); await page.click('.modal .btn.p'); });
  await step('chart loads (Bybit BTCUSDT 1h)', async () => { await chartReady(page, 100); await sleep(1500); await page.screenshot({ path: join(shots, 'd04-main.png') }); });
  await step('live updates move last bar', async () => { const a = await page.evaluate(() => RC.app.active.bars.at(-1).c); await sleep(2200); const b = await page.evaluate(() => RC.app.active.bars.at(-1).c); if (a === b) throw new Error('last close did not change: ' + a); });
  await step('type to search → XAUUSD → OKX gold perp', async () => {
    await page.click('.cell.shown .ov', { position: { x: 300, y: 300 } }); await page.keyboard.type('x'); await page.waitForSelector('.ssearch input'); await page.keyboard.type('auusd'); await sleep(900);
    await page.screenshot({ path: join(shots, 'd05-search.png') }); await page.keyboard.press('Enter');
    await page.waitForFunction(() => RC.app.active.sym && RC.app.active.sym.key === 'OKX:XAUUSDT.P' && RC.app.active.bars.length > 50, null, { timeout: 10000 });
  });
  await step('interval buttons', async () => { const btn = page.locator('.tb.iv', { hasText: /^15m$/ }); if (await btn.count()) await btn.first().click(); else await page.evaluate(() => RC.app.active.setInterval('15')); await page.waitForFunction(() => RC.app.active.cfg.iv === '15' && RC.app.active.bars.length > 50, null, { timeout: 10000 }); });
  await step('indicators dialog adds RSI', async () => {
    await page.click('.cell.shown .ov', { position: { x: 300, y: 300 } }); await page.keyboard.press('/'); await page.waitForSelector('.idlg'); await page.fill('.idlg input.inp', 'relative strength'); await sleep(200);
    await page.screenshot({ path: join(shots, 'd06-indicators.png') }); await page.locator('.irow').first().click(); await page.keyboard.press('Escape');
    const n = await page.evaluate(() => RC.app.active.inds.filter(i => i.def.id === 'rsi').length); if (n < 1) throw new Error('RSI not added');
  });
  await step('more indicators render', async () => { await page.evaluate(() => { const c = RC.app.active; ['macd', 'bb', 'ichimoku', 'supertrend', 'vwap'].forEach(id => RC.IND[id] && c.addIndicator(id)); }); await sleep(900); await page.screenshot({ path: join(shots, 'd07-with-indicators.png') }); });
  await step('draw trend line with Alt+T + clicks', async () => {
    const box = await page.locator('.cell.shown .ov').boundingBox();
    await page.keyboard.press('Alt+t'); await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.45); await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.25);
    await page.keyboard.press('Alt+f'); await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.5); await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.2);
    await page.evaluate(() => RC.app.setTool('longpos')); await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.35);
    await sleep(400); const n = await page.evaluate(() => RC.app.active.dm.list.length); if (n < 3) throw new Error('drawings: ' + n);
    await page.screenshot({ path: join(shots, 'd08-drawings.png') });
  });
  await step('undo / redo', async () => { const a = await page.evaluate(() => RC.app.active.dm.list.length); await page.keyboard.press('Control+z'); const b = await page.evaluate(() => RC.app.active.dm.list.length); await page.keyboard.press('Control+y'); const c = await page.evaluate(() => RC.app.active.dm.list.length); if (!(b === a - 1 && c === a)) throw new Error([a, b, c].join(',')); });
  await step('every drawing tool renders', async () => {
    const r = await page.evaluate(() => {
      const c = RC.app.active, bad = [], n = c.bars.length, ow = console.warn; c.dm.removeAll();
      console.warn = (...a) => { if (/^\[RC\] draw/.test(String(a[0]))) bad.push(a.map(String).join(' ').slice(0, 160)); ow.apply(console, a); };
      for (const id of RC.TOOL_ORDER) {
        const T = RC.TOOLS[id], k = Math.min(+T.n || 2, 8), pts = []; for (let j = 0; j < Math.max(1, k); j++) { const i = n - 60 + j * 8, b = c.bars[Math.max(0, i)]; pts.push({ t: c.i2t(i), p: j % 2 ? b.h * 1.002 : b.l * 0.998 }); }
        try { const d = c.dm.make(id, pts, 'main'); if (T.text) d.text = 'Note'; if (T.n === 1 && T.place) T.place(d, c); c.dm.add(d); c.draw(); } catch (e) { bad.push(id + ': ' + e.message); }
      }
      console.warn = ow; return { bad, count: c.dm.list.length };
    });
    if (r.bad.length) throw new Error(r.bad.join(' | ')); await page.screenshot({ path: join(shots, 'd09-all-tools.png') }); await page.evaluate(() => RC.app.active.dm.removeAll());
  });
  await step('every indicator computes + renders', async () => {
    const r = await page.evaluate(async () => {
      const c = RC.app.active, bad = [];
      for (const i of c.inds.slice()) c.removeIndicator(i.uid);
      const ids = RC.INDLIST.map(d => d.id);
      for (let k = 0; k < ids.length; k += 12) {
        const batch = ids.slice(k, k + 12), uids = [];
        for (const id of batch) { const ind = c.addIndicator(id); if (ind) uids.push(ind.uid); }
        c.recalc(true); await new Promise(r => setTimeout(r, 30));
        try { c.layoutDirty = true; c.draw(); } catch (e) { bad.push('draw ' + batch.join(',') + ': ' + e.message); }
        for (const ind of c.inds) if (ind.err) bad.push(ind.def.id + ': ' + ind.err);
        for (const u of uids) c.removeIndicator(u);
      }
      return { bad, n: ids.length };
    });
    if (r.bad.length) throw new Error(r.n + ' tried; ' + r.bad.slice(0, 12).join(' | '));
  });
  await step('every chart type renders', async () => {
    const bad = await page.evaluate(() => { const c = RC.app.active, bad = []; for (const t of RC.CHART_TYPES) { try { c.setType(t.id); c.draw(); if (!c.bars.length) bad.push(t.id + ': no bars'); } catch (e) { bad.push(t.id + ': ' + e.message); } } return bad; });
    if (bad.length) throw new Error(bad.join(' | '));
    for (const t of ['heikin', 'renko', 'pnf', 'kagi', 'baseline', 'hlcarea']) { await page.evaluate(id => RC.app.active.setType(id), t); await sleep(250); await page.screenshot({ path: join(shots, 'd10-type-' + t + '.png') }); }
    await page.evaluate(() => RC.app.active.setType('candles'));
  });
  await step('Yahoo stock via proxy (AAPL 1D)', async () => { await page.evaluate(() => { RC.app.active.setSymbol('YF:AAPL'); RC.app.active.setInterval('1D'); }); await page.waitForFunction(() => RC.app.active.sym && RC.app.active.sym.key === 'YF:AAPL' && RC.app.active.bars.length > 100, null, { timeout: 12000 }); await page.evaluate(() => RC.app.active.addIndicator('ema', { inp: { len: 50 } })); await sleep(600); await page.screenshot({ path: join(shots, 'd11-aapl.png') }); });
  await step('settings + appearance + light theme', async () => {
    await page.click('#settingsBtn'); await page.waitForSelector('.setdlg'); await page.screenshot({ path: join(shots, 'd12-settings.png') });
    await page.locator('.setdlg .tabsbar button', { hasText: 'Appearance' }).click(); await sleep(200); await page.screenshot({ path: join(shots, 'd13-appearance.png') });
    await page.locator('.thm', { hasText: 'Classic Light' }).click(); await sleep(300); await page.keyboard.press('Escape'); await sleep(400); await page.screenshot({ path: join(shots, 'd14-light.png') });
    await page.evaluate(() => { RC.S.theme = 'rachel-noir'; RC.S.ui = {}; RC.app.applySettings(); });
  });
  await step('candle colors change', async () => { await page.evaluate(() => { RC.S.chart.candles = Object.assign({}, RC.S.chart.candles, { upBody: '#00e5ff', upWick: '#00e5ff', upBorder: '#00e5ff' }); RC.app.applySettings(); }); const c = await page.evaluate(() => RC.app.style().candles.upBody); if (c !== '#00e5ff') throw new Error(c); await page.evaluate(() => { delete RC.S.chart.candles; RC.app.applySettings(); }); });
  await step('layout 4 charts + sync', async () => { await page.evaluate(() => RC.app.setLayout('4')); await page.waitForFunction(() => RC.app.charts.length === 4 && RC.app.charts.every(c => c.bars.length > 20), null, { timeout: 15000 }); await sleep(800); await page.screenshot({ path: join(shots, 'd15-layout4.png') }); await page.evaluate(() => RC.app.setLayout('1')); });
  await step('tabs: add / switch / persist', async () => { await page.click('#addTab'); await sleep(300); const n = await page.evaluate(() => RC.app.ws.tabs.length); if (n < 4) throw new Error('tabs ' + n); await page.locator('.tab').first().click(); await sleep(300); });
  await step('panels: watchlist, hotlist, calendar, tree, data window', async () => {
    for (const p of ['watchlist', 'hot', 'calendar', 'tree', 'dataw', 'alerts']) { await page.click('#rail .rb[data-p="' + p + '"]'); await sleep(p === 'watchlist' ? 1600 : 700); await page.screenshot({ path: join(shots, 'd16-panel-' + p + '.png') }); }
    const rows = await page.evaluate(() => RC.$$('#rpanel .alist .ar').length); void rows;
    await page.click('#rail .rb[data-p="watchlist"]');
  });
  await step('alerts: create + trigger', async () => {
    const r = await page.evaluate(async () => { const c = RC.app.active; await c.setSymbol('BYBIT:BTCUSDT'); await new Promise(r => setTimeout(r, 1500)); const last = c.bars.at(-1).c; RC.alerts.save({ id: 'a1', sym: c.sym.key, symS: c.sym.s, src: 'price', op: 'cross', v: last, trig: 'once', iv: '1', msg: 'test', sound: false, notify: false, on: true }); RC.alerts.tick(c.sym.key, last * 0.99, Date.now()); RC.alerts.tick(c.sym.key, last * 1.01, Date.now()); return { fired: RC.alerts.list[0].fired, log: RC.alerts.log.length }; });
    if (!r.fired || !r.log) throw new Error(JSON.stringify(r)); await sleep(300); await page.screenshot({ path: join(shots, 'd17-alert.png') });
  });
  await step('bar replay', async () => { await page.locator('.tb', { hasText: 'Replay' }).click(); const box = await page.locator('.cell.shown .ov').boundingBox(); await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5); await sleep(300); const on = await page.evaluate(() => !!RC.app.active.replay); if (!on) throw new Error('replay not started'); await page.screenshot({ path: join(shots, 'd18-replay.png') }); await page.evaluate(() => { RC.app.active.stopReplay(); RC.app.active.selectingReplay = false; }); });
  await step('indicator settings dialog changes length', async () => {
    await page.evaluate(() => { const c = RC.app.active; for (const i of c.inds.slice()) c.removeIndicator(i.uid); c.addIndicator('rsi'); });
    await page.evaluate(() => { const c = RC.app.active; RC.dlg.indSettings(c, c.inds.find(i => i.def.id === 'rsi')); });
    await page.waitForSelector('.isdlg'); await page.screenshot({ path: join(shots, 'd19-ind-settings.png') });
    const inp = page.locator('.isdlg input[type=number]').first(); await inp.fill('21'); await inp.dispatchEvent('input');
    await page.locator('.isdlg .tabsbar button', { hasText: 'Style' }).click(); await sleep(150); await page.screenshot({ path: join(shots, 'd20-ind-style.png') });
    await page.locator('.isdlg .btn.p').click();
    const len = await page.evaluate(() => RC.app.active.inds.find(i => i.def.id === 'rsi').ic.inp.len); if (+len !== 21) throw new Error('len ' + len);
  });
  await step('drawing settings dialog', async () => {
    await page.evaluate(() => { const c = RC.app.active, n = c.bars.length, d = c.dm.make('fib', [{ t: c.bars[n - 40].t, p: c.bars[n - 40].l }, { t: c.bars[n - 10].t, p: c.bars[n - 10].h }], 'main'); c.dm.add(d); c.dm.select(d.id); RC.dlg.drawSettings(c, d); });
    await page.waitForSelector('.modal'); await sleep(150); await page.screenshot({ path: join(shots, 'd21-draw-settings.png') }); await page.locator('.modal .btn.p').click();
  });
  await step('alert dialog from UI', async () => { await page.keyboard.press('Alt+a'); await page.waitForSelector('.modal'); await page.screenshot({ path: join(shots, 'd22-alert-dialog.png') }); const n0 = await page.evaluate(() => RC.alerts.list.length); await page.locator('.modal .btn.p').click(); const n1 = await page.evaluate(() => RC.alerts.list.length); if (n1 !== n0 + 1) throw new Error(n0 + '→' + n1); });
  await step('snapshot downloads a PNG', async () => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.keyboard.press('Alt+s')]); const name = dl.suggestedFilename(); if (!/\.png$/.test(name)) throw new Error(name); });
  await step('go to date + range buttons', async () => { await page.locator('#bottombar .bb', { hasText: /^5D$/ }).click(); await page.waitForFunction(() => RC.app.active.cfg.iv === '5', null, { timeout: 8000 }); await sleep(800); await page.screenshot({ path: join(shots, 'd23-range-5d.png') }); });
  await step('layouts save + open', async () => { await page.evaluate(() => { RC.store.set('layouts', [{ id: 'x', name: 'Saved', at: Date.now(), tab: RC.clone(RC.app.tab()) }]); RC.dlg.layouts(); }); await page.waitForSelector('.modal .lrow'); await page.locator('.modal .lrow .btn.p').first().click(); await sleep(400); const n = await page.evaluate(() => RC.app.ws.tabs.length); if (n < 5) throw new Error('tabs ' + n); });
  await step('chart context menu', async () => { const box = await page.locator('.cell.shown .ov').boundingBox(); await page.mouse.click(box.x + 300, box.y + 200, { button: 'right' }); await page.waitForSelector('.menu'); await page.screenshot({ path: join(shots, 'd24-context.png') }); await page.keyboard.press('Escape'); });
  await step('color picker opens above the settings dialog and keeps it open', async () => {
    await page.evaluate(() => { const c = RC.app.active; const ind = c.inds.find(i => i.def.id === 'rsi') || c.addIndicator('rsi'); RC.dlg.indSettings(c, ind); });
    await page.waitForSelector('.isdlg'); await page.locator('.isdlg .tabsbar button', { hasText: 'Style' }).click();
    await page.locator('.isdlg .cbtn').first().click();
    const pick = page.locator('.cpk'); await pick.waitFor({ state: 'visible', timeout: 3000 });
    const top = await page.evaluate(() => { const r = document.querySelector('.cpk').getBoundingClientRect(), el = document.elementFromPoint(r.left + r.width / 2, r.top + 12); return !!(el && el.closest('.cpk')); });
    if (!top) throw new Error('color picker is covered by the dialog');
    const stray = await page.evaluate(() => /null/.test(document.querySelector('.cpk').textContent)); if (stray) throw new Error('picker shows stray "null" text');
    await sleep(300); await page.screenshot({ path: join(shots, 'd25-color-picker.png') });
    await page.locator('.cpk .sw').nth(15).click();
    const col = await page.evaluate(() => { const c = RC.app.active, ind = c.inds.find(i => i.def.id === 'rsi'); return ((ind.ic.st.pl || {}).rsi || {}).c; });
    if (!col || col.toLowerCase() !== '#00bcd4') throw new Error('expected RSI color #00bcd4, got ' + col);
    const box = await page.locator('.isdlg').boundingBox(); await page.mouse.click(box.x + 20, box.y + box.height - 20);
    if (await page.locator('.cpk').count()) throw new Error('picker stayed open after clicking elsewhere');
    if (!(await page.locator('.isdlg').count())) throw new Error('dialog closed while picking a color');
    await page.locator('.cbtn').first().click(); await page.locator('.cpk').waitFor({ state: 'visible' });
    await page.mouse.click(5, 450);
    if (!(await page.locator('.isdlg').count())) throw new Error('clicking outside an open picker closed the whole dialog');
    await page.locator('.isdlg .btn.p').click();
  });
  await step('volume profile: Profile button, VPVR, session and fixed range', async () => {
    await page.evaluate(async () => { const c = RC.app.active; for (const i of c.inds.slice()) c.removeIndicator(i.uid); c.dm.removeAll(); await c.setSymbol('BYBIT:BTCUSDT'); c.setInterval('60'); });
    await chartReady(page, 100);
    await page.locator('.tb', { hasText: 'Profile' }).click(); await page.locator('.menu .mi', { hasText: 'Visible range' }).click();
    await page.waitForFunction(() => { const i = RC.app.active.inds.find(x => x.def.id === 'vrvp'); return i && i.res && i.res.$vp && i.res.$vp[0].ltf === '5'; }, null, { timeout: 15000 });
    const r = await page.evaluate(() => { const c = RC.app.active, P = c.inds.find(x => x.def.id === 'vrvp').res.$vp[0]; c.render(true); c.draw(); return { rows: P.n, poc: P.pocP, lo: P.lo, hi: P.lo + P.n * P.step, axis: c._vpAxis.length, on: document.querySelector('.tb.on .ic') !== null }; });
    if (r.rows !== 24 || !(r.poc > r.lo && r.poc < r.hi) || r.axis !== 3) throw new Error('VPVR ' + JSON.stringify(r));
    await sleep(400); await page.screenshot({ path: join(shots, 'd26-vpvr.png') });
    await page.locator('.tb', { hasText: 'Profile' }).click(); await page.locator('.menu .mi', { hasText: 'Session' }).click();
    await page.waitForFunction(() => { const i = RC.app.active.inds.find(x => x.def.id === 'svp'); return i && i.res && i.res.$vp && i.res.$vp.length >= 10; }, null, { timeout: 10000 });
    const box = await page.locator('.cell.shown .ov').boundingBox();
    await page.locator('.tb', { hasText: 'Profile' }).click(); await page.locator('.menu .mi', { hasText: 'Fixed range' }).click();
    await page.mouse.click(box.x + box.width * 0.30, box.y + box.height * 0.4); await page.mouse.click(box.x + box.width * 0.55, box.y + box.height * 0.6);
    const n = await page.evaluate(() => RC.app.active.dm.list.filter(d => d.tool === 'fixedvp').length); if (n !== 1) throw new Error('fixed range profiles: ' + n);
    await sleep(500); await page.screenshot({ path: join(shots, 'd27-vp-session-fixed.png') });
    await page.evaluate(() => { const c = RC.app.active; c.dm.removeAll(); for (const i of c.inds.slice()) if (i.def.id === 'svp') c.removeIndicator(i.uid); });
  });
  await step('persistence across reload', async () => { await page.evaluate(() => { RC.app.active.dm.add(RC.app.active.dm.make('hline', [{ t: RC.app.active.bars.at(-1).t, p: RC.app.active.bars.at(-1).c }], 'main')); RC.S.intro = 'never'; RC.app.saveSettings(); }); await sleep(800); await page.reload(); await chartReady(page, 50); const r = await page.evaluate(() => ({ tabs: RC.app.ws.tabs.length, draw: RC.app.active.dm.list.length, sym: RC.app.active.sym.key })); if (r.tabs < 5 || r.draw < 1) throw new Error(JSON.stringify(r)); });
  await step('auto-fit button appears on a manual price scale and restores auto', async () => {
    await page.evaluate(() => { const c = RC.app.active; c.main.auto = false; c.main.lo = -1e5; c.main.hi = 1e6; c._savePanes(); c.render(true); c.draw(); });
    const btn = page.locator('.cell.shown .autobtn'); if (!(await btn.isVisible())) throw new Error('auto button hidden on a manual scale');
    await btn.click();
    const r = await page.evaluate(() => { const c = RC.app.active; c.draw(); return { auto: c.main.auto, saved: JSON.stringify(c.cfg.panes), shown: document.querySelector('.cell.shown .autobtn').classList.contains('on') }; });
    if (r.auto !== true || /"auto":false/.test(r.saved) || r.shown) throw new Error('expected auto restored and saved, got ' + JSON.stringify(r));
    await page.evaluate(() => { const c = RC.app.active; c.main.auto = false; c._savePanes(); c.resetView(); });
    const saved = await page.evaluate(() => JSON.stringify(RC.app.active.cfg.panes)); if (/"auto":false/.test(saved)) throw new Error('reset view did not save auto scale: ' + saved);
  });
  await step('manual price scale resets to auto on symbol and interval change', async () => {
    const r = await page.evaluate(async () => {
      const c = RC.app.active, wait = ms => new Promise(res => setTimeout(res, ms));
      c.main.auto = false; c.main.lo = -100; c.main.hi = 1e6; c._savePanes();
      await c.setSymbol('YF:AAPL'); await wait(300); const afterSym = c.main.auto;
      c.main.auto = false; c._savePanes(); c.setInterval(c.cfg.iv === '60' ? '15' : '60'); const afterIv = c.main.auto;
      return { afterSym, afterIv, saved: JSON.stringify(c.cfg.panes) };
    });
    if (r.afterSym !== true || r.afterIv !== true || /"auto":false/.test(r.saved)) throw new Error('expected auto after change, got ' + JSON.stringify(r));
  });
  await step('calendar falls back to the embeddable widget when Forex Factory refuses', async () => {
    await page.route(/faireconomy/, r => r.fulfill({ status: 429, contentType: 'text/html', body: '<html>Rate Limited</html>' }));
    await page.reload(); await chartReady(page, 20);
    const m = page.locator('.modal .btn.p'); if (await m.count()) await m.first().click();
    await page.click('#rail .rb[data-p="calendar"]');
    await page.waitForSelector('.tvcal .tradingview-widget-container script[src*="embed-widget-events"]', { state: 'attached', timeout: 15000 });
    const cfg = await page.evaluate(() => JSON.parse(document.querySelector('.tvcal script').textContent));
    if (cfg.colorTheme !== 'dark' || !/us/.test(cfg.countryFilter)) throw new Error('widget config ' + JSON.stringify(cfg));
    await page.unroute(/faireconomy/);
  });
  await ctx.close();
}

async function phone(browser) {
  console.log('phone');
  const ctx = await mkContext(browser, { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  const page = await ctx.newPage(); watch(page, 'phone');
  await step('phone: intro', async () => { await page.goto(BASE); await sleep(2500); await page.screenshot({ path: join(shots, 'p01-intro.png') }); await page.waitForSelector('#intro', { state: 'detached', timeout: 7000 }); });
  await step('phone: chart', async () => { const m = page.locator('.modal .btn.p'); await m.waitFor({ timeout: 4000 }).catch(() => null); if (await m.count()) { await page.screenshot({ path: join(shots, 'p02-welcome.png') }); await m.click(); } await chartReady(page, 50); await sleep(1200); await page.screenshot({ path: join(shots, 'p03-main.png') }); });
  await step('phone: watchlist sheet', async () => { await page.locator('#mnav button', { hasText: 'Watchlist' }).tap(); await sleep(1500); await page.screenshot({ path: join(shots, 'p04-watchlist.png') }); await page.locator('#mnav button', { hasText: 'Chart' }).tap(); await sleep(300); });
  await step('phone: symbol search', async () => { await page.locator('#toolbar .tb.sym').tap(); await page.waitForSelector('.ssearch'); await page.fill('.ssearch input', 'gold'); await sleep(600); await page.screenshot({ path: join(shots, 'p05-search.png') }); await page.locator('.ssearch .ib[title=Close]').tap(); });
  await step('phone: drawing sheet', async () => { await page.locator('#drawfab').tap(); await sleep(300); await page.screenshot({ path: join(shots, 'p06-draw-sheet.png') }); await page.locator('.menu .mi', { hasText: 'Trend Line' }).first().tap(); const box = await page.locator('.cell.shown .ov').boundingBox(); await page.touchscreen.tap(box.x + 100, box.y + 300); await page.touchscreen.tap(box.x + 250, box.y + 200); await sleep(300); const n = await page.evaluate(() => RC.app.active.dm.list.length); if (n < 1) throw new Error('no drawing from taps'); await page.screenshot({ path: join(shots, 'p07-drawn.png') }); });
  await step('phone: indicators', async () => { await page.locator('#mnav button', { hasText: 'Indicators' }).tap(); await page.waitForSelector('.idlg'); await sleep(200); await page.screenshot({ path: join(shots, 'p08-indicators.png') }); await page.locator('.irow', { hasText: 'MACD' }).first().tap(); await page.locator('.idlg .ib[title=Close]').tap(); await sleep(500); await page.screenshot({ path: join(shots, 'p09-macd.png') }); });
  const autoTap = async label => {
    await page.evaluate(() => { const c = RC.app.active; c.main.auto = false; c.main.lo = 0; c.main.hi = 1e6; c._savePanes(); c.render(true); c.draw(); });
    const r = await page.evaluate(() => { const b = document.querySelector('.cell.shown .autobtn'), q = b.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, hit = document.elementFromPoint(x, y); return { x, y, w: q.width, top: !!hit && hit.closest('.autobtn') === b, cover: hit ? (hit.closest('button') || hit).id || hit.tagName : null }; });
    if (r.w !== 26 || !r.top) throw new Error(label + ': auto-fit button not tappable, covered by ' + r.cover);
    await page.touchscreen.tap(r.x, r.y);
    const auto = await page.evaluate(() => RC.app.active.main.auto); if (auto !== true) throw new Error(label + ': tap did not restore auto scale');
  };
  await step('phone: auto-fit button is tappable (not under the drawing button)', () => autoTap('portrait'));
  await step('phone: landscape', async () => { await page.setViewportSize({ width: 915, height: 412 }); await sleep(700); await page.screenshot({ path: join(shots, 'p10-landscape.png') }); await autoTap('landscape'); });
  await ctx.close();
}

async function sw(browser) {
  console.log('service worker / install');
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage(); watch(page, 'sw');
  await step('service worker activates + manifest valid', async () => {
    await page.goto(BASE + '?nointro'); const r = await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json(); return { active: !!reg.active, scope: reg.scope, name: m.name, icons: m.icons.length, display: m.display }; });
    if (!r.active || r.name !== 'RACHEL CHART' || r.display !== 'standalone' || r.icons < 4) throw new Error(JSON.stringify(r));
  });
  await step('offline reload serves cached app', async () => { await sleep(500); await page.reload(); await ctx.setOffline(true); await page.reload(); const t = await page.title(); await ctx.setOffline(false); if (t !== 'RACHEL CHART') throw new Error('title ' + t); });
  await ctx.close();
}

async function legacy(browser) {   // a workspace saved by an older version with a stretched manual price scale
  const ctx = await mkContext(browser, { viewport: { width: 1200, height: 800 } });
  const page = await ctx.newPage(); watch(page, 'legacy');
  await step('saved manual price scale from older versions is reset to auto once', async () => {
    await page.goto(BASE + '?nointro'); await page.waitForFunction(() => window.RC && RC.app && RC.app.active && RC.app.active.bars.length > 50, null, { timeout: 20000 });
    await page.evaluate(() => { const c = RC.app.active; c.main.auto = false; c.main.lo = -12489; c.main.hi = 109372; c._savePanes(); c.saveView(); localStorage.removeItem('rc.mig.auto1'); });
    await page.reload(); await page.waitForFunction(() => window.RC && RC.app && RC.app.active && RC.app.active.bars.length > 50, null, { timeout: 20000 });
    const r = await page.evaluate(() => ({ auto: RC.app.active.main.auto, saved: localStorage.getItem('rc.ws'), mig: localStorage.getItem('rc.mig.auto1') }));
    if (r.auto !== true || /"auto":false/.test(r.saved) || r.mig !== 'true') throw new Error('expected auto scale after upgrade, got ' + JSON.stringify({ auto: r.auto, mig: r.mig, manualSaved: /"auto":false/.test(r.saved) }));
    await page.evaluate(() => { const c = RC.app.active; c.main.auto = false; c.main.lo = 1; c.main.hi = 2; c._savePanes(); c.saveView(); });
    await page.reload(); await page.waitForFunction(() => window.RC && RC.app && RC.app.active && RC.app.active.bars.length > 50, null, { timeout: 20000 });
    if (await page.evaluate(() => RC.app.active.main.auto) !== false) throw new Error('a manual scale set after the upgrade must be kept');
  });
  await ctx.close();
}

const browser = await chromium.launch({ executablePath: undefined });
try {
  if (mode === 'desktop' || mode === 'all') { await desktop(browser); await legacy(browser); }
  if (mode === 'legacy') await legacy(browser);
  if (mode === 'phone' || mode === 'all') await phone(browser);
  if (mode === 'sw' || mode === 'all') await sw(browser);
} finally { await browser.close(); server.close(); }
const fails = results.filter(r => r[0] === 'FAIL');
console.log('\n' + (results.length - fails.length) + '/' + results.length + ' steps passed');
const uniq = [...new Map(errors.map(e => [e.join('|').slice(0, 200), e])).values()];
if (uniq.length) { console.log('console/page errors (' + uniq.length + '):'); for (const e of uniq.slice(0, 40)) console.log('  ', e.join(' | ')); }
process.exit(fails.length || uniq.some(e => e[1] === 'pageerror') ? 1 : 0);
