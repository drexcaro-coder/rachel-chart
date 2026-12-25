/* RACHEL CHART — intro: decides when it plays, and which one. The 3D logo intro is in intro3d.js; the canvas one below
   (perspective floor, rising 3D candles, particle wordmark) plays where the browser has no WebGL2 or asks for less motion. */
(function (RC) {
'use strict';
const I = RC.intro = {};
const ease = { out: t => 1 - Math.pow(1 - t, 3), inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), back: t => { const c = 1.4, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a), 0, 1);
const today = () => new Date().toISOString().slice(0, 10);

I.should = function (S) {
  try { if (/[?&]nointro\b/.test(location.search)) return false; } catch (e) { /* no location */ }
  const m = (S && S.intro) || 'always';
  if (m === 'never') return false;
  if (m === 'daily') return RC.store.get('introDay', '') !== today();
  return true;
};

/** Plays the intro; force = asked for in Settings. While `covers` is true nothing behind it is visible, so the charts rest.
 *  Emits 'intro-out' on RC.bus when the fade to the chart starts and 'intro-done' when the intro is gone. */
I.play = function (force) {
  if (I.running) return null;
  I.running = I.covers = true; RC.store.set('introDay', today());
  const S = RC.S || {}, reduce = !force && !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ov = document.createElement('div'); ov.id = 'intro'; ov.setAttribute('aria-label', 'RACHEL CHART intro'); document.body.append(ov);
  const onOut = () => { I.covers = false; RC.bus.emit('intro-out'); }, onEnd = () => { I.running = false; RC.bus.emit('intro-done'); };
  let finish = null;
  if (!reduce && RC.intro3d) { try { finish = RC.intro3d.start(ov, { colors: S.introColors, onOut, onEnd }); } catch (e) { console.info('RACHEL CHART plays the simple intro here:', e.message); ov.removeAttribute('class'); ov.removeAttribute('style'); ov.replaceChildren(); } }
  I.kind = finish ? '3d' : 'simple';
  if (!finish) finish = simple(ov, reduce, onOut, onEnd);
  if (document.hidden && I.kind === 'simple') finish();             // opened in the background: the 3D one waits for the page to be seen (no frames until then), the simple one runs on the clock
  return { finish };
};

function simple(ov, reduce, onOut, onEnd) {
  const S = RC.S || {}, U = RC.uiColors ? RC.uiColors(S) : { accent: '#e8a58b', up: '#089981', down: '#F23645', text: '#eee' }, A = RC.color;
  const cv = document.createElement('canvas'), skip = document.createElement('button');
  skip.className = 'iskip'; skip.textContent = 'Skip';
  ov.append(cv, skip);
  const x = cv.getContext('2d');
  const phone = Math.min(innerWidth, innerHeight) < 600, dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 2);
  let W = 0, H = 0;
  const size = () => { W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size(); addEventListener('resize', size);

  const DUR = reduce ? 1500 : 4800, t0 = performance.now(); let done = false, raf = 0, endAt = 0;
  const finish = () => {
    if (done) return; done = true; endAt = performance.now();
    ov.classList.add('out'); onOut(); setTimeout(() => { cancelAnimationFrame(raf); ov.remove(); removeEventListener('resize', size); removeEventListener('keydown', onKey, true); onEnd(); }, 460);
  };
  const onKey = () => finish();
  ov.addEventListener('pointerdown', finish); skip.addEventListener('click', finish); addEventListener('keydown', onKey, true);

  /* ---------- candles: an uptrend with real pullbacks ---------- */
  const N = phone ? 20 : 28, cand = [];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let p = 0.6;
  for (let i = 0; i < N; i++) {
    const swing = Math.sin(i * 0.55) * 0.35, mv = 0.2 + swing + (rnd() - 0.45) * 0.55;
    const o = p, c = Math.max(0.25, o + mv), hi = Math.max(o, c) + 0.08 + rnd() * 0.3, lo = Math.max(0.05, Math.min(o, c) - 0.08 - rnd() * 0.3);
    cand.push({ x: (i - (N - 1) / 2) * 0.56, z: Math.sin(i * 0.3) * 0.5, o, c, hi, lo, d: i * 0.042 }); p = c;
  }
  const maxY = Math.max(...cand.map(k => k.hi)), yS = 4.2 / maxY;
  for (const k of cand) { k.o *= yS; k.c *= yS; k.hi *= yS; k.lo *= yS; }

  /* ---------- wordmark sampled into particles (same metrics as the crisp text) ---------- */
  const font = '"Inter","Segoe UI",system-ui,-apple-system,sans-serif';
  const TW = 1000, TH = 300, FS1 = 160, FS2 = 70, Y1 = 112, Y2 = 238, TS = 9.6 / TW, TY = 6.3;
  const tc = document.createElement('canvas'), tx = tc.getContext('2d'); tc.width = TW; tc.height = TH;
  tx.fillStyle = '#fff'; tx.textAlign = 'center'; tx.textBaseline = 'middle';
  tx.font = '900 ' + FS1 + 'px ' + font; tx.fillText('RACHEL', TW / 2, Y1);
  tx.font = '700 ' + FS2 + 'px ' + font; tx.fillText('C H A R T', TW / 2, Y2);
  const id = tx.getImageData(0, 0, TW, TH).data, step = phone ? 6 : 4, parts = [];
  for (let yy = 0; yy < TH; yy += step) for (let xx = 0; xx < TW; xx += step) if (id[(yy * TW + xx) * 4 + 3] > 150) {
    const src = cand[Math.floor(rnd() * N)];
    parts.push({ tx: (xx - TW / 2) * TS, ty: TY - (yy - TH / 2) * TS, sx: src.x + (rnd() - 0.5) * 0.4, sy: src.hi, sz: src.z + (rnd() - 0.5) * 0.4, d: rnd() * 0.55, s: 0.7 + rnd() * 1.2, w: rnd() });
  }
  const sprite = col => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 32; const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, col); r.addColorStop(0.35, A.withAlpha(col, 0.55)); r.addColorStop(1, A.withAlpha(col, 0)); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; };
  const gold = A.mix(U.accent, '#ffe9d6', 0.4), spG = sprite(gold), spW = sprite('#ffffff');

  /* ---------- camera ---------- */
  const cam = { yaw: 0, pitch: 0.2, dist: 13, y: 2.6, f: 1, cy: 0.56 };
  const proj = (X, Y, Z) => {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), xr = X * cy - Z * sy, zr = X * sy + Z * cy;
    const yy = Y - cam.y, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), y2 = yy * cp - zr * sp, z2 = yy * sp + zr * cp + cam.dist;
    if (z2 < 0.3) return null; const k = cam.f / z2;
    return { x: W / 2 + xr * k, y: H * cam.cy - y2 * k, z: z2, k };
  };
  const rgba = (c, a) => A.withAlpha(c, a);

  function bg(fade) {
    x.fillStyle = '#050507'; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W / 2, H * 0.36, 0, W / 2, H * 0.36, Math.max(W, H) * 0.75);
    g.addColorStop(0, rgba(U.accent, 0.16 * fade)); g.addColorStop(0.45, rgba(U.accent, 0.04 * fade)); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  function floor(ms, fade) {
    x.save(); x.lineWidth = 1; const scroll = (ms * 0.0009) % 1, R = 16;
    for (let i = -R; i <= R; i++) { const a = proj(i, 0, -R), b = proj(i, 0, R); if (!a || !b) continue; x.strokeStyle = rgba(U.accent, 0.22 * fade * (1 - Math.abs(i) / (R + 1))); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
    for (let j = -R; j <= R; j++) { const zz = j + scroll, a = proj(-R, 0, zz), b = proj(R, 0, zz); if (!a || !b) continue; x.strokeStyle = rgba(U.accent, 0.24 * fade * cl(1 - (zz + R) / (2 * R + 2), 0, 1)); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
    const hz = proj(0, 0, -R); if (hz) { const g = x.createLinearGradient(0, hz.y - 80, 0, hz.y + 30); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, rgba(U.accent, 0.18 * fade)); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, hz.y - 80, W, 110); }
    const fog = x.createLinearGradient(0, H * 0.55, 0, H); fog.addColorStop(0, 'rgba(5,5,7,0)'); fog.addColorStop(1, 'rgba(5,5,7,0.55)'); x.fillStyle = fog; x.fillRect(0, H * 0.55, W, H * 0.45);
    x.restore();
  }
  const FACES = [[4, 5, 6, 7, 1.3], [0, 1, 5, 4, 1.0], [1, 2, 6, 5, 0.72], [2, 3, 7, 6, 0.5], [3, 0, 4, 7, 0.72], [0, 3, 2, 1, 0.4]];
  function box(cx0, cz, y0, y1, w, col, alpha) {
    const hw = w / 2, X0 = cx0 - hw, X1 = cx0 + hw, Z0 = cz - hw, Z1 = cz + hw;
    const P = [[X0, y0, Z0], [X1, y0, Z0], [X1, y0, Z1], [X0, y0, Z1], [X0, y1, Z0], [X1, y1, Z0], [X1, y1, Z1], [X0, y1, Z1]].map(q => proj(q[0], q[1], q[2]));
    if (P.some(q => !q)) return;
    for (const f of FACES) {
      const a = P[f[0]], b = P[f[1]], c = P[f[2]]; if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0) continue;
      x.fillStyle = f[4] > 1 ? A.mix(col, '#ffffff', 0.3) : A.mix(col, '#000000', (1 - f[4]) * 0.85); x.globalAlpha = alpha;
      x.beginPath(); x.moveTo(a.x, a.y); for (let k = 1; k < 4; k++) x.lineTo(P[f[k]].x, P[f[k]].y); x.closePath(); x.fill();
      x.strokeStyle = rgba('#ffffff', 0.07 * alpha); x.lineWidth = 0.7; x.stroke();
    }
    x.globalAlpha = 1;
  }
  function candles(t) {
    const L = cand.map(k => ({ k, z: (proj(k.x, 1.5, k.z) || { z: 0 }).z })).sort((a, b) => b.z - a.z);
    for (const { k } of L) {
      const g = ease.back(seg(t, 0.3 + k.d, 1.0 + k.d)); if (g <= 0) continue;
      const up = k.c >= k.o, col = up ? U.up : U.down, mid = (k.o + k.c) / 2, y0 = mid + (Math.min(k.o, k.c) - mid) * g, y1 = Math.max(mid + (Math.max(k.o, k.c) - mid) * g, y0 + 0.03);
      const lift = (1 - Math.min(1, g)) * -1.2;
      const wa = proj(k.x, mid + (k.lo - mid) * g + lift, k.z), wb = proj(k.x, mid + (k.hi - mid) * g + lift, k.z);
      if (wa && wb) { x.strokeStyle = rgba(col, 0.95); x.lineWidth = Math.max(1, 0.04 * wa.k); x.beginPath(); x.moveTo(wa.x, wa.y); x.lineTo(wb.x, wb.y); x.stroke(); }
      box(k.x, k.z, y0 + lift, y1 + lift, 0.34, col, cl(g * 1.4, 0, 1));
      const r0 = proj(k.x, 0, k.z); if (r0) { x.fillStyle = rgba(col, 0.1 * cl(g, 0, 1)); x.beginPath(); x.ellipse(r0.x, r0.y, 0.32 * r0.k, 0.07 * r0.k, 0, 0, 6.283); x.fill(); }
    }
    const line = []; for (const k of cand) { const g = seg(t, 0.3 + k.d, 1.0 + k.d); if (g <= 0) break; const q = proj(k.x, k.c + 0.05, k.z); if (q) line.push(q); }
    if (line.length > 1) { x.save(); x.shadowColor = U.accent; x.shadowBlur = 16; x.strokeStyle = rgba(U.accent, 0.9); x.lineWidth = 2.2; x.lineJoin = 'round'; x.beginPath(); line.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y))); x.stroke(); x.restore(); }
  }
  function particles(t, a) {
    if (a <= 0.01) return; x.save(); x.globalCompositeOperation = 'lighter';
    for (const q of parts) {
      const k = ease.inOut(seg(t, 1.45 + q.d, 2.75 + q.d)); if (k <= 0) continue;
      const arc = Math.sin(k * Math.PI), X = q.sx + (q.tx - q.sx) * k + Math.sin(q.w * 20) * arc * 0.8, Y = q.sy + (q.ty - q.sy) * k + arc * (1.2 + q.w), Z = q.sz * (1 - k) + Math.cos(q.w * 17) * arc * 1.2;
      const s = proj(X, Y, Z); if (!s) continue; const r = Math.max(1.6, q.s * s.k * 0.06);
      x.globalAlpha = a * (0.45 + 0.55 * k); x.drawImage(q.w > 0.82 ? spW : spG, s.x - r, s.y - r, r * 2, r * 2);
    }
    x.restore();
  }
  function wordmark(t, a) {
    if (a <= 0.01) return;
    const c = proj(0, TY, 0), s = proj(0, TY + 1, 0); if (!c || !s) return; const k = c.y - s.y, u = TS * k;
    x.save(); x.translate(c.x, c.y); x.textAlign = 'center'; x.textBaseline = 'middle';
    const y1 = (Y1 - TH / 2) * u, y2 = (Y2 - TH / 2) * u, f1 = '900 ' + FS1 * u + 'px ' + font, f2 = '700 ' + FS2 * u + 'px ' + font;
    const g = x.createLinearGradient(-TW / 2 * u, 0, TW / 2 * u, 0); g.addColorStop(0, A.mix(U.accent, '#ffffff', 0.25)); g.addColorStop(0.5, '#fff3e8'); g.addColorStop(1, U.accent);
    x.globalAlpha = a; x.shadowColor = rgba(U.accent, 0.7); x.shadowBlur = 30 * a; x.fillStyle = g;
    x.font = f1; x.fillText('RACHEL', 0, y1); x.font = f2; x.fillText('C H A R T', 0, y2);
    const sw = seg(t, 3.15, 3.95);
    if (sw > 0 && sw < 1) { // light sweep painted only on the glyphs
      const sx = (-TW / 2 + TW * ease.inOut(sw)) * u, band = x.createLinearGradient(sx - 90 * u, 0, sx + 90 * u, 0);
      band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.5, 'rgba(255,255,255,0.95)'); band.addColorStop(1, 'rgba(255,255,255,0)');
      x.shadowBlur = 0; x.fillStyle = band; x.font = f1; x.fillText('RACHEL', 0, y1); x.font = f2; x.fillText('C H A R T', 0, y2);
    }
    x.restore();
    const ta = seg(t, 3.25, 3.85) * a;
    if (ta > 0) { x.save(); x.globalAlpha = ta; x.fillStyle = 'rgba(236,230,225,0.78)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '500 ' + Math.max(12, 30 * u) + 'px ' + font; x.fillText('Every market  ·  every indicator  ·  no limits', c.x, c.y + (TH / 2 + 40) * u); x.restore(); }
  }
  function frame(now) {
    const ms = now - t0, t = ms / 1000;
    const fit = Math.min(W * (W < H ? 1.35 : 1.05), H * 1.75);
    if (reduce) {
      bg(1); cam.f = fit; cam.yaw = 0; cam.pitch = 0.08; cam.dist = 12; cam.y = 4.6; cam.cy = 0.5;
      wordmark(3.9, seg(t, 0, 0.5)); if (ms > DUR) finish();
      if (!done || performance.now() - endAt < 460) raf = requestAnimationFrame(frame); return;
    }
    const zoom = done ? ease.inOut(seg(now - endAt, 0, 430)) : seg(t, 4.2, 4.8);
    cam.f = fit * (0.86 + 0.12 * ease.out(seg(t, 0, 3.4)) + zoom * 1.5);
    cam.yaw = -0.7 + 0.7 * ease.inOut(seg(t, 0, 3.2)); cam.pitch = 0.2 - 0.12 * ease.inOut(seg(t, 0.4, 3.3)); cam.dist = 13.5 - 2 * ease.inOut(seg(t, 0, 3.4));
    cam.y = 2.3 + 2.4 * ease.inOut(seg(t, 1.3, 3.2)); cam.cy = 0.58 - 0.08 * ease.inOut(seg(t, 1.3, 3.2));
    const fade = seg(t, 0, 0.7), out = 1 - zoom;
    bg(fade); x.globalAlpha = out; floor(ms, fade * out); x.globalAlpha = out; candles(t); x.globalAlpha = 1;
    const wm = ease.inOut(seg(t, 2.5, 3.1)); particles(t, (1 - wm) * out); wordmark(t, wm * out);
    if (ms > DUR) finish();
    if (!done || performance.now() - endAt < 460) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return finish;
}
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
