// Loads RACHEL CHART source modules into a sandbox for Node tests.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
export function load(files, extra = {}) {
  const sb = { console, Intl, Math, Date, JSON, Promise, setTimeout, clearTimeout, setInterval, clearInterval, Float64Array, Int32Array, Uint8Array, Array, Object, Number, String, Boolean, Map, Set, RegExp, Error, TypeError, isFinite, isNaN, parseFloat, parseInt, encodeURIComponent, decodeURIComponent, AbortController, URL, URLSearchParams, ...extra };
  sb.globalThis = sb; sb.window = sb; vm.createContext(sb);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sb, { filename: f });
  return sb.RC;
}
