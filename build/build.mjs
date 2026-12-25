// RACHEL CHART build: concatenates src/*.js + styles.css into one self-contained public/index.html (+ sw.js, version.json)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), src = f => join(root, 'src', f);
const ORDER = ['core', 'theme', 'ta', 'data', 'transforms', 'indicators', 'indicators2', 'patterns', 'engine', 'render', 'drawings', 'vprofile', 'ui', 'alerts', 'panels', 'dialogs', 'intro3d', 'intro', 'app'];
let js = ORDER.map(n => '/* ==== ' + n + '.js ==== */\n' + readFileSync(src(n + '.js'), 'utf8')).join('\n');
const css = readFileSync(src('styles.css'), 'utf8').replace('__INTRO_FONT__', () => readFileSync(join(root, 'assets', 'fonts', 'rajdhani-intro-700.woff2')).toString('base64'));
const ver = (readFileSync(src('app.js'), 'utf8').match(/APPV = RC\.APPV = '([^']+)'/) || [])[1] || String(Date.now());
if (/<\/script/i.test(js)) throw new Error('</script inside JS would break the inline bundle');
let minified = false;
if (process.argv.includes('--min')) {
  try { const esb = await import('esbuild'); js = (await esb.transform(js, { minify: true, target: 'es2020', legalComments: 'none' })).code; minified = true; } catch (e) { console.warn('esbuild not available, shipping unminified:', e.message); }
}
const html = readFileSync(src('index.template.html'), 'utf8').replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
mkdirSync(join(root, 'public'), { recursive: true });
writeFileSync(join(root, 'public', 'index.html'), html);
writeFileSync(join(root, 'public', 'sw.js'), readFileSync(src('sw.js'), 'utf8').replace('__VERSION__', ver));
writeFileSync(join(root, 'public', 'version.json'), JSON.stringify({ v: ver, built: new Date().toISOString() }) + '\n');
console.log('built public/index.html', (html.length / 1024).toFixed(0) + ' KB', minified ? '(minified)' : '', 'version', ver);
