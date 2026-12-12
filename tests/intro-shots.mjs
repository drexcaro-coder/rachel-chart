import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public');
const server = createServer((q, r) => { let p = new URL(q.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html'; const f = join(pub, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml' }[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(8898);
const [w, h, tag] = [+(process.argv[2] || 1440), +(process.argv[3] || 900), process.argv[4] || 'd'];
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: tag === 'p' ? 2 : 1, serviceWorkers: 'block' });
await ctx.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.fulfill({ status: 404, body: '{}' }));
const page = await ctx.newPage(); page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('http://127.0.0.1:8898/'); const t0 = Date.now();
for (const t of [700, 1500, 2200, 2800, 3500, 4100]) { await page.waitForTimeout(Math.max(0, t - (Date.now() - t0))); await page.screenshot({ path: join(root, 'shots', 'intro-' + tag + '-' + t + '.png') }); }
await b.close(); server.close();
