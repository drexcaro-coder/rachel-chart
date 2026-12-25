// Pictures of the intro at its chapters, rendered with software WebGL.
// Usage: node tests/intro-shots.mjs [width] [height] [tag] [p,p,…] [settings JSON]   → shots/intro-<tag>-<p>.jpg
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public'); mkdirSync(join(root, 'shots'), { recursive: true });
const server = createServer((q, r) => { let p = new URL(q.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html'; const f = join(pub, p); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml' }[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(8898);
const [, , w = '1280', h = '720', tag = 'd', list = '0.1,0.18,0.36,0.56,0.76,1', settings = ''] = process.argv;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.route(/^(?!http:\/\/127\.0\.0\.1).*/, r => r.fulfill({ status: 404, body: '{}' }));
const page = await ctx.newPage(); page.on('pageerror', e => console.log('PAGE ERROR', e.message)); page.on('console', m => { if (/simple intro|shader|WebGL/i.test(m.text())) console.log(m.text().slice(0, 300)); });
await page.addInitScript(st => { if (st) localStorage.setItem('rc.settings', st); let v; Object.defineProperty(window, 'RC', { configurable: true, get: () => v, set: x => { if (v === x) return; v = x; let i3; Object.defineProperty(x, 'intro3d', { configurable: true, get: () => i3, set: y => { i3 = y; y.hook = { p: 0, t: 0 }; } }); } }); }, settings);   // freeze the clock before the first frame
await page.goto('http://127.0.0.1:8898/'); await page.waitForFunction(() => window.RC && RC.intro3d && RC.intro3d.state && RC.intro3d.state.frames > 1, null, { timeout: 60000 });
let t = 3;
for (const p of list.split(',')) {   // same steps as a run: p jumps to the chapter, then its flash has died down
  await page.evaluate(([p, t]) => { RC.intro3d.hook.p = +p; RC.intro3d.hook.t = t; }, [p, t]); const n = () => page.evaluate(() => RC.intro3d.state.frames);
  let f = await n(); await page.waitForFunction(k => RC.intro3d.state.frames > k + 2, f, { timeout: 60000 }); await page.waitForTimeout(300); await page.evaluate(t => { RC.intro3d.hook.t = t + 1.4; }, t);
  f = await n(); await page.waitForFunction(k => RC.intro3d.state.frames > k + 2, f, { timeout: 60000 }); await page.waitForTimeout(1500);
  await page.screenshot({ path: join(root, 'shots', 'intro-' + tag + '-' + p + '.jpg'), type: 'jpeg', quality: 90 }); t += 4;
}
console.log(tag, JSON.stringify(await page.evaluate(() => RC.intro3d.state)));
await b.close(); server.close();
