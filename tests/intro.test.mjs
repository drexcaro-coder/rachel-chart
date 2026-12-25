// 3D intro: the RACHEL letters and their place on the logo, closed beveled solids, the fly-in, the two logo colors.
// Run: node tests/intro.test.mjs
import { load } from './load.mjs';
const RC = load(['core.js', 'intro3d.js']), G = RC.intro3d._geo;
let pass = 0, fail = 0;
const eq = (got, want, msg) => { if (got === want) pass++; else { fail++; console.log('FAIL', msg, '— expected', want, 'got', got); } };
const near = (got, want, msg, e) => { if (Math.abs(got - want) <= (e || 1e-9)) pass++; else { fail++; console.log('FAIL', msg, '— expected', want, 'got', got); } };
const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; } return r; };

// --- the name
eq(G.WORD + ' ' + G.SUBWORD, 'RACHEL CHART', 'name on the logo');
eq(G.LETTERS.length, 6, 'one solid per letter'); eq(G.NS, 6, 'slabs'); eq(G.NOBJ, 12, 'moving parts');
eq(G.LETTERS.map(S => S.length - 1).join(), '1,1,0,0,0,0', 'open centres in R and A only');

// --- every outline triangulates completely and becomes a closed solid
const SHAPES = [...G.STRIPES.map((P, i) => ['slab ' + i, [P], G.SH, G.SB]), ...G.LETTERS.map((S, i) => ['letter ' + G.WORD[i], S, G.LH, G.LB])];
for (const [name, S, h, bv] of SHAPES) {
  eq(S.map((P, i) => (i ? area(P) < 0 : area(P) > 0)).join(), S.map(() => 'true').join(), name + ': outline counter-clockwise, holes clockwise');
  const In = S.map(P => G.inset(P, bv)), F = G.bridge(In[0], In.slice(1)), T = G.earcut(F), want = In.reduce((s, P) => s + area(P), 0);
  eq(In[0].every(([x, y]) => inside(S[0], x, y)), true, name + ': bevel stays inside the outline');
  let sum = 0, flipped = 0; for (let k = 0; k < T.length; k += 3) { const a = area([F[T[k]], F[T[k + 1]], F[T[k + 2]]]); if (a <= 0) flipped++; sum += a; }
  eq(flipped, 0, name + ': triangles all face the same way'); near(sum, want, name + ': triangles cover the face exactly', 1e-9);
  // sampled: material is covered once, holes and outside not at all
  const xs = F.map(p => p[0]), ys = F.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); let wrong = 0;
  for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) {
    const x = x0 + (x1 - x0) * (i + 0.4137) / 60, y = y0 + (y1 - y0) * (j + 0.3719) / 60, solid = inside(In[0], x, y) && !In.slice(1).some(H => inside(H, x, y)); let n = 0;
    for (let k = 0; k < T.length; k += 3) if (inside([F[T[k]], F[T[k + 1]], F[T[k + 2]]], x, y)) n++;
    if (n !== (solid ? 1 : 0)) wrong++;
  }
  eq(wrong, 0, name + ': no gaps, overlaps or filled holes');
  const V = []; G.prism(S, h, bv, 0, 0, V); const id = o => [V[o], V[o + 1], V[o + 2]].map(v => Math.round(v * 1e7)).join(), edges = new Map(); let badN = 0;
  for (let t = 0; t < V.length; t += 27) { const c = [id(t), id(t + 9), id(t + 18)]; for (let k = 0; k < 3; k++) { const e = [c[k], c[(k + 1) % 3]].sort().join('|'); edges.set(e, (edges.get(e) || 0) + 1); } }
  for (let o = 0; o < V.length; o += 9) if (Math.abs(Math.hypot(V[o + 3], V[o + 4], V[o + 5]) - 1) > 1e-6) badN++;
  eq([...edges.values()].filter(n => n !== 2).length, 0, name + ': closed solid (every edge joins two triangles)'); eq(badN, 0, name + ': unit normals');
}

// --- the letters sit between the slabs, on the long bar, without touching each other
{ const all = G.LETTERS.flat(2), ys = all.map(p => p[1]), xs = all.map(p => p[0]), bar = G.STRIPES[4];
  near(Math.min(...ys), -0.19, 'baseline just above the long bar', 1e-9); eq(Math.max(...ys) < Math.min(...G.STRIPES[2].map(p => p[1])), true, 'letters stay below the slabs above');
  eq(Math.min(...ys) > Math.max(...bar.map(p => p[1])), true, 'letters stay above the bar');
  eq(Math.min(...xs) > -0.5357 && Math.max(...xs) < 0.4339, true, 'the name is not wider than the bar');
  near((Math.min(...xs) + Math.max(...xs)) / 2, -0.05, 'the name is centred over the bar', 0.02);
  const span = (S, y) => { const X = []; S[0].forEach((p, i) => { const q = S[0][(i + 1) % S[0].length]; if ((p[1] <= y) !== (q[1] <= y)) X.push(p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1])); }); return [Math.min(...X), Math.max(...X)]; };
  for (let i = 0; i < 5; i++) { let gap = Infinity; for (let y = -0.1899; y < -0.0867; y += 0.0011) gap = Math.min(gap, span(G.LETTERS[i + 1], y)[0] - span(G.LETTERS[i], y)[1]); eq(gap > 0.008 && gap < 0.05, true, 'gap ' + G.WORD[i] + '–' + G.WORD[i + 1] + ' (' + gap.toFixed(4) + ')'); }
  eq(G.SUB_BOX[0] > -0.5357 && G.SUB_BOX[2] < 0.4141, true, '"CHART" fits on the bar'); }

// --- the fly-in: nothing has started at 0, every part is home at 1
eq(Array.from({ length: G.NOBJ }, (_, i) => G.travel(i, 0)).join(), Array(12).fill(0).join(), 'all parts away at the start');
for (let i = 0; i < G.NOBJ; i++) near(G.travel(i, 1), 1, 'part ' + i + ' is home at the end', 1e-12);

// --- colors: the defaults are exactly the MEHX purple and cyan; other picks light the scene as strongly
{ const lum = v => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2], P = G.palette(...RC.intro3d.COLORS);
  eq(P.own, false, 'defaults are not a custom pick'); [0.0999, 0.0212, 0.1946].forEach((v, i) => near(P.lTop[i], v, 'top light ' + i, 0.002)); [0.0123, 0.6105, 0.7305].forEach((v, i) => near(P.lBottom[i], v, 'bottom light ' + i, 0.002));
  eq([P.a, P.b, P.bl].join(), '#7c4dff,#1dcdde,#7fe6ff', 'page colors');
  const Q = G.palette('#8a3f4d', '#b0d08f'); eq(Q.own, true, 'custom pick'); near(lum(Q.lTop), 0.0505, 'custom top is as bright', 1e-6); near(lum(Q.lBottom), 0.492, 'custom bottom is as bright', 1e-6); near(Q.sTop[0], 0x8a / 255, 'slabs take the picked color', 1e-9);
  const K = G.palette('#000000', '#0000ff'); near(K.lTop[0], 0.0505, 'black still gives a neutral light', 1e-9); near(Math.max(...K.lBottom), 0.8, 'pure blue is capped, not blown out', 1e-9);
  eq(RC.color.lum(P.sub[0]) > 0.85, true, 'light "CHART" on the default bar'); eq(RC.color.lum(G.palette('#ffffff', '#ffffff').sub[0]) < 0.2, true, 'dark "CHART" on a white bar'); }

console.log('intro tests: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
