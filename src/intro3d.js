/* RACHEL CHART — 3D logo intro, in the style of the MEHX DELTA CHART intro and with the same scene, chapters and timing.
   Six beveled glass-metal slabs and the chrome RACHEL letters fly in and lock into the logo; then the scene follows the
   scroll (wheel, swipe, arrow keys): the logo turns to show its depth, splits into layers and re-forms while
   WELCOME / TRADER / HERE WE'RE THE TOP 1% come in. It plays by itself when nobody scrolls (about 17 s).
   Live WebGL2, no libraries: extruded beveled geometry, studio reflections, mirror floor, particles, bloom, ACES, grain.
   Test hooks: RC.intro3d.hook.p (force progress 0..1) and .t (force time, s); live numbers in RC.intro3d.state. */
(function (RC) {
'use strict';
const X = RC.intro3d = { hook: { p: null, t: null }, state: null };

/* ---------- the logo: slabs traced from the artwork (logo height = 1, centre 0,0, y up, counter-clockwise) ---------- */
const STRIPES = [
  [[-0.3427, 0.3784], [-0.0144, 0.3784], [0.1391, 0.1505], [0.5509, 0.1505], [0.5919, 0.2705], [0.2302, 0.2705], [0.0783, 0.5], [-0.3017, 0.5]],
  [[0.2682, 0.4392], [0.3062, 0.3784], [0.6178, 0.3784], [0.6391, 0.4392]],
  [[-0.4202, 0.1505], [-0.1907, 0.1505], [-0.0372, -0.0805], [0.4734, -0.0805], [0.5144, 0.0395], [0.0555, 0.0395], [-0.0995, 0.2705], [-0.3777, 0.2705]],
  [[-0.4977, -0.0805], [-0.1968, -0.0805], [-0.2348, -0.0198], [-0.4764, -0.0198]],
  [[-0.6391, -0.5], [-0.2576, -0.5], [0.0676, -0.2553], [0.4141, -0.2553], [0.4339, -0.196], [-0.5357, -0.196], [-0.554, -0.2553], [-0.1178, -0.2553], [-0.2698, -0.3784], [-0.598, -0.3784]],
  [[-0.0859, -0.5], [0.3336, -0.5], [0.3731, -0.3784], [0.0722, -0.3784]]];

/* ---------- the name: straight-stroke italic capitals with the height, stroke, slant and bevel of the logo's lettering.
   Upright outlines in artwork pixels: w = width, o = outline (counter-clockwise), h = holes, gap = space to the next letter ---------- */
const WORD = 'RACHEL', SUBWORD = 'CHART';
const GLYPH = {
  R: { w: 53, gap: 8, o: [[0, 0], [11.5, 0], [11.5, 27], [25, 27], [39.5, 0], [53, 0], [38.5, 27], [49.5, 37], [49.5, 58], [39.5, 68], [0, 68]], h: [[[11.5, 36.5], [34.5, 36.5], [38, 40], [38, 55], [34.5, 58.5], [11.5, 58.5]]] },
  A: { w: 60, gap: 11, o: [[0, 0], [12.5, 0], [17.68, 15], [42.32, 15], [47.5, 0], [60, 0], [36.5, 68], [23.5, 68]], h: [[[20.97, 24.5], [39.03, 24.5], [30, 50.6]]] },
  C: { w: 50, gap: 16, o: [[10, 0], [40, 0], [50, 10], [50, 20], [38.5, 20], [38.5, 13.5], [34.5, 9.5], [15.5, 9.5], [11.5, 13.5], [11.5, 54.5], [15.5, 58.5], [34.5, 58.5], [38.5, 54.5], [38.5, 48], [50, 48], [50, 58], [40, 68], [10, 68], [0, 58], [0, 10]], h: [] },
  H: { w: 56, gap: 17.5, o: [[0, 0], [11.5, 0], [11.5, 29], [44.5, 29], [44.5, 0], [56, 0], [56, 68], [44.5, 68], [44.5, 38.5], [11.5, 38.5], [11.5, 68], [0, 68]], h: [] },
  E: { w: 49, gap: 17, o: [[0, 0], [49, 0], [49, 9.5], [12, 9.5], [12, 29], [45.5, 29], [45.5, 38.5], [12, 38.5], [12, 58.5], [49, 58.5], [49, 68], [0, 68]], h: [] },
  L: { w: 45, gap: 0, o: [[0, 0], [45, 0], [45, 9.5], [12, 9.5], [12, 68], [0, 68]], h: [] }
};
const SLANT = 0.338, PX = 658, BASE_Y = -0.19, WORD_X = -0.05;      // italic slant, artwork px per logo height, letter baseline, centre of the name (over the long bar)
const signed = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const LETTERS = (() => {                                              // → [[outline, hole…], …] in logo units, outline counter-clockwise, holes clockwise
  const G = [...WORD].map(c => GLYPH[c]), total = G.reduce((s, g, i) => s + g.w + (i < G.length - 1 ? g.gap : 0), 0);
  let u0 = -total / 2; const out = [];
  for (const g of G) {
    const at = P => P.map(([u, v]) => [WORD_X + (u0 + u + SLANT * (v - 34)) / PX, BASE_Y + v / PX]);
    out.push([at(g.o), ...g.h.map(at)].map((P, i) => ((signed(P) > 0) === (i === 0) ? P : P.reverse()))); u0 += g.w + g.gap;
  }
  return out;
})();
const SUB_BOX = [WORD_X - 0.2, -0.2492, WORD_X + 0.2, -0.2021];      // "CHART" sits on the long bar (slab 4)
const NS = STRIPES.length, NOBJ = NS + LETTERS.length;               // moving parts: slabs, then letters
const SH = 0.034, SB = 0.0075, LH = 0.022, LB = 0.0032, LZ = 0.012;  // half depth / bevel of slabs and letters; letters sit a little forward

/* ---------- scroll chapters: stops of the progress p, and what plays when nobody scrolls ---------- */
const STOPS = [0, 0.18, 0.36, 0.56, 0.76, 1];
const NAMES = ['FORGED', 'WELCOME', 'TRADER', 'TOP 1%', 'ENTER'];
const AUTO = [[1, 3.0, 1.0], [2, 1.8, 1.3], [3, 1.8, 1.3], [4, 1.8, 1.4], [5, 1.8, 2.0]];   // [stop, travel s, dwell s]

/* ---------- small math ---------- */
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), sat = x => clamp(x, 0, 1), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const M4 = {
  id() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  look(e, c, u) {
    let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; const zl = Math.hypot(...z); z = z.map(v => v / zl);
    let x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
  },
  tr(x, y, z) { const m = M4.id(); m[12] = x; m[13] = y; m[14] = z; return m; },
  sc(s) { const m = M4.id(); m[0] = m[5] = m[10] = s; return m; },
  rot(ax, ang) {
    const [x, y, z] = ax, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    return new Float32Array([t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]);
  },
  xf(m, p) { const x = p[0], y = p[1], z = p[2], w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w]; }
};

/* ---------- geometry: beveled extrusion of outlines, with holes ---------- */
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-12 && Math.abs(p[1] - q[1]) < 1e-12;
/** Ear clipping of one simple polygon → corner indices. An ear may not contain another corner, not even on its edges. */
function earcut(P) {
  const idx = P.map((_, i) => i), out = [];
  const inT = (p, a, b, c, strict) => { const e = strict ? 1e-12 : -1e-12; return cross(a, b, p) > e && cross(b, c, p) > e && cross(c, a, p) > e; };
  for (let guard = 0; idx.length > 3 && guard < 400; guard++) {
    let cut = false;
    for (const strict of [false, true]) {
      for (let i = 0; i < idx.length; i++) {
        const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length], a = P[i0], b = P[i1], c = P[i2];
        if (cross(a, b, c) <= 1e-12) continue;
        if (idx.some(j => j !== i0 && j !== i1 && j !== i2 && !same(P[j], a) && !same(P[j], b) && !same(P[j], c) && inT(P[j], a, b, c, strict))) continue;
        out.push(i0, i1, i2); idx.splice(i, 1); cut = true; break;
      }
      if (cut) break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  return out;
}
/** Joins each hole to the outline with a zero-width cut, so the ear clipper sees one simple polygon. */
function bridge(outline, holes) {
  let P = outline.slice();
  const hits = (a, b, Q) => Q.some((p, i) => { const q = Q[(i + 1) % Q.length]; if (same(p, a) || same(p, b) || same(q, a) || same(q, b)) return false; return cross(a, b, p) * cross(a, b, q) <= 0 && cross(p, q, a) * cross(p, q, b) <= 0; });
  for (const H of holes) {
    let best = null;
    P.forEach((p, i) => H.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if ((!best || d < best.d) && !hits(p, q, P) && !holes.some(Q => hits(p, q, Q))) best = { i, j, d }; }));
    if (best) P = [...P.slice(0, best.i + 1), ...H.slice(best.j), ...H.slice(0, best.j + 1), ...P.slice(best.i)];
  }
  return P;
}
/** Moves every edge d towards the material (left of the edge), for the bevel. */
function inset(P, d) {
  const n = P.length;
  return P.map((b, i) => {
    const a = P[(i + n - 1) % n], c = P[(i + 1) % n];
    let e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]]; const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
    e1 = [e1[0] / l1, e1[1] / l1]; e2 = [e2[0] / l2, e2[1] / l2];
    const p1 = [b[0] - e1[1] * d, b[1] + e1[0] * d], p2 = [b[0] - e2[1] * d, b[1] + e2[0] * d], den = e1[0] * e2[1] - e1[1] * e2[0];
    if (Math.abs(den) < 1e-6) return p1;
    const t = ((p2[0] - p1[0]) * e2[1] - (p2[1] - p1[1]) * e2[0]) / den, q = [p1[0] + e1[0] * t, p1[1] + e1[1] * t];
    return Math.hypot(q[0] - b[0], q[1] - b[1]) > d * 4 ? p1 : q;   // miter limit
  });
}
/** Appends the triangles of one part to V (9 floats per vertex: position 3, normal 3, logo x,y 2, part 1). shape = [outline, hole…] */
function prism(shape, h, bv, z0, obj, V) {
  const In = shape.map(P => inset(P, bv)), F = bridge(In[0], In.slice(1)), T = earcut(F);
  const put = (p, z, nx, ny, nz) => V.push(p[0], p[1], z0 + z, nx, ny, nz, p[0], p[1], obj), q = Math.SQRT1_2, z = h - bv;
  for (const s of [1, -1]) for (const k of T) put(F[k], s * h, 0, 0, s);
  shape.forEach((P, c) => P.forEach((a, i) => {
    const j = (i + 1) % P.length, b = P[j], ai = In[c][i], bi = In[c][j], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey), nx = ey / l, ny = -ex / l;
    for (const s of [1, -1]) { const w = (p, zz) => put(p, s * zz, nx * q, ny * q, s * q); w(a, z); w(b, z); w(bi, h); w(a, z); w(bi, h); w(ai, h); }
    const w = (p, zz) => put(p, zz, nx, ny, 0); w(a, -z); w(b, -z); w(b, z); w(a, -z); w(b, z); w(a, z);
  }));
}
/** How far part i has travelled to its place (0..1) when the assembly is at A (0..1). Every part must be home at A = 1. */
const delay = i => (i < NS ? i * 0.07 : 0.34 + (i - NS) * 0.16 / Math.max(1, NOBJ - NS - 1));
const travel = (i, A) => sat((A - delay(i)) / (1 - (i < NS ? 0.35 : 0.5)));

/* ---------- colors: the two logo colors (top, bottom). The defaults are the MEHX purple and cyan ---------- */
const COLORS = X.COLORS = ['#59287a', '#1dcdde'];
const LUM = [0.0505, 0.492];                                          // linear luminance of the defaults: other picks light the scene just as strongly
function palette(top, bottom) {
  const C = RC.color, srgb = c => { const o = C.parse(c); return [o.r / 255, o.g / 255, o.b / 255]; }, lin = v => v.map(x => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  const light = (c, L) => { const v = lin(srgb(c)), y = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; if (y < 1e-4) return [L, L, L]; const k = Math.min(L / y, 0.8 / Math.max(...v)); return v.map(x => x * k); };
  const own = C.hex(top) !== COLORS[0] || C.hex(bottom) !== COLORS[1], hex = C.hex, up = (c, l) => { let o = hex(c); for (let k = 1; k <= 20 && C.lum(o) < l; k++) o = hex(C.mix(c, '#ffffff', k / 20)); return o; };
  const p = own ? { a: up(top, 0.36), b: up(bottom, 0.4), bl: up(bottom, 0.75), btn: [C.mix(top, '#000000', 0.45), C.mix(C.mix(top, bottom, 0.5), '#000000', 0.6), C.mix(bottom, '#000000', 0.6)].map(hex) }
    : { a: '#7c4dff', b: '#1dcdde', bl: '#7fe6ff', btn: ['#3a1d63', '#12324a', '#0f4d5c'] };
  const dark = C.lum(C.mix(bottom, top, 0.27)) > 0.68, ink = dark ? '#160b26' : '#ffffff';   // "CHART": light letters with a dark shadow, the other way round on a very light bar
  return Object.assign(p, { own, sTop: srgb(top), sBottom: srgb(bottom), lTop: light(top, LUM[0]), lBottom: light(bottom, LUM[1]), sub: [0.08, 0.18, 0.36].map(k => hex(C.mix(ink, p.a, k))), subShadow: dark ? 'rgba(255,255,255,.7)' : 'rgba(8,3,32,.9)' });
}

/* ---------- shaders ---------- */
const HDR = `#version 300 es
precision highp float;
`;
const V_FULL = HDR + `void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const COLS = `uniform vec3 uPur,uCya;
#define PUR uPur
#define CYA uCya
`;   // the logo's two colors, linear
const F_BG = HDR + COLS + `uniform vec2 uR;uniform float uT,uHue,uGlow;uniform vec2 uC;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/uR,d=(uv-uC)*vec2(uR.x/uR.y,1.);float r=length(d),a=atan(d.y,d.x),q=r-.55;
 vec3 tint=mix(PUR,CYA,uHue);
 vec3 c=vec3(.0012,.0011,.0028)+vec3(.003,.002,.008)*(1.-uv.y);
 c+=tint*exp(-r*r*2.4)*.075*uGlow+mix(PUR,CYA,1.-uHue)*exp(-q*q*9.)*.012*uGlow;
 float ry=pow(max(0.,sin(a*7.+sin(a*3.+uT*.21)*1.6+uT*.04)),10.)+.6*pow(max(0.,sin(a*13.-uT*.05+1.3)),14.);
 c+=tint*ry*exp(-r*2.)*.022*uGlow;
 o=vec4(c,1.);}`;
const V_SLAB = HDR + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aL;layout(location=3)in float aO;
uniform mat4 uVP,uG,uObj[${NOBJ}];uniform float uMir,uFloor;out vec3 vW,vN;out vec2 vL;flat out int vO;
void main(){int k=int(aO+.5);mat4 M=uG*uObj[k];vec4 w=M*vec4(aP,1.);vec3 n=normalize(mat3(M)*aN);
 if(uMir>.5){w.y=2.*uFloor-w.y;n.y=-n.y;}
 vW=w.xyz;vN=n;vL=aL;vO=k;gl_Position=uVP*w;}`;
const F_SLAB = HDR + COLS + `in vec3 vW,vN;in vec2 vL;flat in int vO;uniform vec3 uCam,uKey,uTop,uBot;uniform float uSw,uSwI,uMir,uFloor,uDim,uFog,uGlowE,uDecal;
uniform vec4 uDBox;uniform sampler2D uTex;out vec4 o;
float box(vec3 d,vec3 c,vec2 hs,float s){float k=dot(d,c);if(k<=0.)return 0.;vec3 rt=normalize(cross(vec3(0.,1.,0.),c)),up=cross(c,rt);vec2 q=vec2(dot(d,rt),dot(d,up))/k;vec2 e=abs(q)-hs;return(1.-smoothstep(-s,s,e.x))*(1.-smoothstep(-s,s,e.y));}
vec3 env(vec3 d,float r){float s=.02+r*.7;
 vec3 c=vec3(.0025,.0022,.006)+vec3(.012,.008,.024)*smoothstep(-.3,.8,d.y);
 float hz=smoothstep(-.38-s,-.06+s,d.y)*(1.-smoothstep(.16,.62+s,d.y));c+=hz*vec3(1.05,1.1,1.3)*smoothstep(-.2,.75,d.z);
 c+=vec3(.16,.17,.21)*smoothstep(.15,1.,d.z)*(.6+.4*smoothstep(-.6,.5,d.y));
 c+=box(d,normalize(vec3(-.55,.62,.75)),vec2(.42,.2),s)*vec3(1.,.985,.96)*3.4;
 c+=box(d,normalize(vec3(.85,.25,.45)),vec2(.07,.9),s)*CYA*7.;
 c+=box(d,normalize(vec3(-.95,.05,.3)),vec2(.07,.9),s)*PUR*9.;
 c+=box(d,normalize(vec3(.1,-.85,.5)),vec2(.9,.12),s)*vec3(.5,.55,.7)*.5;
 c+=box(d,normalize(vec3(sin(uSw),.08,cos(uSw))),vec2(.045,1.4),s*.7)*vec3(1.,1.,1.)*9.*uSwI;
 return c;}
void main(){
 vec3 N=normalize(vN);vec3 V=normalize(uCam-vW);if(dot(N,V)<0.)N=-N;
 bool isL=vO>=${NS};float t=clamp(vL.y+.5,0.,1.);
 vec3 base=isL?vec3(.62,.64,.68):pow(mix(uBot,uTop,t),vec3(2.2));
 float metal=isL?1.:.62,rough=isL?.1:.2;
 float bev=1.-smoothstep(.3,.95,abs(N.z));            // bevels and sides catch more light
 if(!isL)rough=mix(rough,.12,bev);
 vec3 F0=mix(vec3(.04),base,metal);float NV=clamp(dot(N,V),1e-3,1.);vec3 R=reflect(-V,N);
 vec3 F=F0+(1.-F0)*pow(1.-NV,5.);
 vec3 col=env(R,rough)*F;
 vec3 L=normalize(uKey-vW),H=normalize(L+V);float NL=max(dot(N,L),0.),NH=max(dot(N,H),0.),a2=rough*rough*rough*rough;
 float k=min(NH*NH,1.)*(a2-1.)+1.,D=a2/(3.1416*k*k);col+=D*F*NL*.25*vec3(1.,.97,.93)*3.;
 col+=base*(1.-metal)*(.05+.6*NL);
 col+=base*(isL?.17*(1.-bev)*step(uMir,.5):.10+.55*bev)*uGlowE;   // neon edge glow in the logo's own color; a little fill light keeps the name readable when it turns away
 if(uDecal>.5){vec2 uv=(vL-uDBox.xy)/(uDBox.zw-uDBox.xy);vec4 tx=texture(uTex,vec2(uv.x,1.-uv.y));o=vec4(pow(tx.rgb/max(tx.a,1e-3),vec3(2.2))*tx.a*1.2*uDim,tx.a);return;}
 col*=uDim;
 float dist=length(vW-uCam);col=mix(col,vec3(.0012,.0011,.0028),1.-exp(-max(0.,dist-uFog)*.22));
 if(uMir>.5){col*=.5*exp(-(uFloor-vW.y)*2.4);}
 o=vec4(col,1.);}`;
const V_FLOOR = HDR + `layout(location=0)in vec2 aP;uniform mat4 uVP;uniform float uFloor;out vec3 vW;void main(){vW=vec3(aP.x,uFloor,aP.y);gl_Position=uVP*vec4(vW,1.);}`;
const F_FLOOR = HDR + COLS + `in vec3 vW;uniform vec3 uLo;uniform float uHue;out vec4 o;
void main(){float d=length(vW.xz-uLo.xz);float refl=.66*exp(-d*.3),far=exp(-max(0.,d-1.6)*.42);
 vec2 g=abs(fract(vW.xz*1.25)-.5)/fwidth(vW.xz*1.25);float ln=1.-min(min(g.x,g.y),1.);
 vec3 c=vec3(.0008,.0008,.0016)+mix(PUR,CYA,uHue)*ln*.03*far;
 o=vec4(c,(1.-refl)*far*.9);}`;
const V_PART = HDR + `layout(location=0)in vec4 aP;uniform mat4 uVP;uniform float uT,uW,uPx;out float vS;out float vA;
void main(){vec3 p=aP.xyz;p.x+=sin(uT*.13+aP.w*40.)*.18;p.y+=cos(uT*.11+aP.w*31.)*.14;p.z=mod(p.z+uT*.06+uW+6.,10.)-6.;
 vec4 c=uVP*vec4(p,1.);gl_Position=c;float sz=(.004+.014*fract(aP.w*7.31))*uPx/max(c.w,.3);gl_PointSize=clamp(sz,1.,36.);
 vS=aP.w;vA=smoothstep(-6.,-4.5,p.z)*(1.-smoothstep(2.6,4.,p.z))*(.45+.55*sin(uT*(.8+aP.w*2.)+aP.w*50.));}`;
const F_PART = HDR + COLS + `in float vS;in float vA;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;
 float k=exp(-r*r*14.)+.25*smoothstep(.5,.35,r)*smoothstep(.2,.42,r);vec3 c=fract(vS*13.7)<.45?PUR*3.:fract(vS*13.7)<.85?CYA*2.2:vec3(1.3);o=vec4(c*k*max(vA,0.)*.55,1.);}`;
const F_PRE = HDR + `uniform sampler2D uS;uniform vec2 uTx;uniform float uTh;out vec4 o;void main(){vec2 uv=gl_FragCoord.xy*uTx;
 vec3 c=(texture(uS,uv+uTx*vec2(-.5,-.5)).rgb+texture(uS,uv+uTx*vec2(.5,-.5)).rgb+texture(uS,uv+uTx*vec2(-.5,.5)).rgb+texture(uS,uv+uTx*vec2(.5,.5)).rgb)*.25;
 if(any(isnan(c))||any(isinf(c)))c=vec3(0.);          // one bad pixel would spread into a black patch
 float b=max(c.r,max(c.g,c.b)),k=uTh*.6,s=clamp(b-uTh+k,0.,2.*k);s=s*s/(4.*k+1e-4);o=vec4(c*max(s,b-uTh)/max(b,1e-4),1.);}`;
const F_DOWN = HDR + `uniform sampler2D uS;uniform vec2 uTx;out vec4 o;void main(){vec2 uv=gl_FragCoord.xy*uTx;vec2 h=uTx*.5;
 vec3 c=texture(uS,uv).rgb*4.+texture(uS,uv-h).rgb+texture(uS,uv+h).rgb+texture(uS,uv+vec2(h.x,-h.y)).rgb+texture(uS,uv-vec2(h.x,-h.y)).rgb;o=vec4(c/8.,1.);}`;
const F_UP = HDR + `uniform sampler2D uS;uniform vec2 uTx,uSt;out vec4 o;void main(){vec2 uv=gl_FragCoord.xy*uTx;vec2 h=uSt;
 vec3 c=texture(uS,uv+vec2(-h.x*2.,0.)).rgb+texture(uS,uv+vec2(-h.x,h.y)).rgb*2.+texture(uS,uv+vec2(0.,h.y*2.)).rgb+texture(uS,uv+vec2(h.x,h.y)).rgb*2.
 +texture(uS,uv+vec2(h.x*2.,0.)).rgb+texture(uS,uv+vec2(h.x,-h.y)).rgb*2.+texture(uS,uv+vec2(0.,-h.y*2.)).rgb+texture(uS,uv+vec2(-h.x,-h.y)).rgb*2.;o=vec4(c/12.,1.);}`;
const F_COMP = HDR + COLS + `uniform sampler2D uS,uB;uniform vec2 uR,uC;uniform float uT,uExp,uBl,uFl,uRing,uRr,uLdr;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=gl_FragCoord.xy/uR,dc=uv-.5;float ca=.0022*dot(dc,dc)*4.;
 vec3 s=vec3(texture(uS,uv+dc*ca).r,texture(uS,uv).g,texture(uS,uv-dc*ca).b);vec3 b=texture(uB,uv).rgb;
 if(any(isnan(s))||any(isinf(s)))s=vec3(0.);
 vec3 c=s*uExp+b*uBl;
 float rr=length((uv-uC)*vec2(uR.x/uR.y,1.)),r1=(rr-uRr)/.014,r2=(rr-uRr*.82)/.03;
 c+=mix(CYA,vec3(1.),.35)*exp(-r1*r1)*uRing*1.6+PUR*exp(-r2*r2)*uRing*.9;
 c+=vec3(.75,.85,1.)*uFl;
 c=uLdr>.5?c:aces(c);
 c*=1.-.62*smoothstep(.28,1.05,length(dc*vec2(uR.x/uR.y*.85,1.)));
 c=pow(c,vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(uT*7.)*91.)-.5)*.022;
 o=vec4(c,1.);}`;

X._geo = { STRIPES, LETTERS, GLYPH, WORD, SUBWORD, SUB_BOX, NS, NOBJ, SH, SB, LH, LB, LZ, earcut, bridge, inset, prism, travel, signed, palette };   // for tests/intro.test.mjs

/* ---------- scene keyframes at the chapter stops ---------- */
const KF = {   //     p:   0      .18     .36     .56     .76     1
  yaw:   [0.35, 0, -0.5, 0.62, 0.04, -0.16],
  pitch: [0.1, 0.02, 0.14, -0.2, 0.06, 0.1],
  roll:  [0, 0, -0.04, 0.05, 0, 0],
  sc:    [1, 1, 0.9, 1.02, 0.74, 0.92],
  ex:    [0, 0, 0, 1, 0, 0],
  dim:   [1, 1, 1, 0.55, 1, 1],
  hue:   [0.3, 0.35, 0.15, 0.85, 0.5, 0.45],
  glow:  [0.4, 1, 0.9, 1.25, 1.05, 1.1],
  camd:  [1, 1, 0.97, 0.9, 1.04, 1],
  caz:   [0, 0, 0.1, -0.28, 0, 0.06],
  z:     [0, 0, 0, -0.35, 0, 0]
};
const key = (A, q) => { if (q <= 0) return A[0]; if (q >= 1) return A[5]; let i = 0; while (i < 4 && q > STOPS[i + 1]) i++; return mix(A[i], A[i + 1], ease(sat((q - STOPS[i]) / (STOPS[i + 1] - STOPS[i])))); };
const EXZ = [-0.95, -0.55, -0.15, 0.25, 0.65, 1.05], EXX = [-0.1, 0.18, -0.05, -0.22, 0.04, 0.2];   // exploded view: depth and side offset of each slab; the letters stay together in front

/**
 * Starts the intro inside `ov` (an element already covering the screen). Throws before touching the page when the browser
 * has no WebGL2 or refuses a shader, so the caller can play something else.
 * o = { colors: [top, bottom], onOut() when the fade to the chart begins, onEnd() when it is gone }. Returns finish().
 */
X.start = function (ov, o) {
  o = o || {};
  const began = performance.now(), hook = X.hook, C = palette((o.colors && o.colors[0]) || COLORS[0], (o.colors && o.colors[1]) || COLORS[1]);
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('no WebGL2');
  let seed = 20261207; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const hdr = !!gl.getExtension('EXT_color_buffer_float'), IF = hdr ? gl.RGBA16F : gl.RGBA8, TY = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const made = [], sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = (vs, fs) => {
    const p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs), U = {}; gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    p.u = n => (U[n] !== undefined ? U[n] : (U[n] = gl.getUniformLocation(p, n))); made.push([p, v, f]); return p;
  };
  const P_BG = prog(V_FULL, F_BG), P_SLAB = prog(V_SLAB, F_SLAB), P_FLOOR = prog(V_FLOOR, F_FLOOR), P_PART = prog(V_PART, F_PART), P_PRE = prog(V_FULL, F_PRE), P_DOWN = prog(V_FULL, F_DOWN), P_UP = prog(V_FULL, F_UP), P_COMP = prog(V_FULL, F_COMP);
  for (const [p, v, f] of made) {                                   // asked only now, so the driver could compile them side by side
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + (gl.getShaderInfoLog(v) || gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p)));
    gl.useProgram(p); if (p.u('uPur')) gl.uniform3fv(p.u('uPur'), C.lTop); if (p.u('uCya')) gl.uniform3fv(p.u('uCya'), C.lBottom);
  }
  gl.useProgram(P_SLAB); gl.uniform3fv(P_SLAB.u('uTop'), C.sTop); gl.uniform3fv(P_SLAB.u('uBot'), C.sBottom);

  /* ---- geometry ---- */
  const VV = [];
  STRIPES.forEach((P, i) => prism([P], SH, SB, 0, i, VV));
  LETTERS.forEach((S, i) => prism(S, LH, LB, LZ, NS + i, VV));
  const nSlab = VV.length / 9;
  { const [x0, y0, x1, y1] = SUB_BOX, z = SH + 0.0012; for (const p of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) VV.push(p[0], p[1], z, 0, 0, 1, p[0], p[1], 4); }
  const vao = (data, attrs, stride) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (const [l, n, off] of attrs) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, off); } return v; };
  const vaoS = vao(new Float32Array(VV), [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32]], 36);
  const vaoF = vao(new Float32Array([-14, -16, 14, -16, 14, 7, -14, -16, 14, 7, -14, 7]), [[0, 2, 0]], 0);
  const phone = Math.min(innerWidth, innerHeight) < 600 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const NP = phone ? 650 : 1600, PA = new Float32Array(NP * 4); for (let i = 0; i < NP; i++) { PA[i * 4] = (rnd() - 0.5) * 9; PA[i * 4 + 1] = (rnd() - 0.5) * 5.2; PA[i * 4 + 2] = rnd() * 10 - 6; PA[i * 4 + 3] = rnd(); }
  const vaoP = vao(PA, [[0, 4, 0]], 0), vaoE = gl.createVertexArray(); gl.bindVertexArray(null);

  /* ---- "CHART" on the long bar (drawn at runtime: crisp at any size, same slant as the letters) ---- */
  const tex = gl.createTexture();
  {
    const H = 160, W = Math.round(H * (SUB_BOX[2] - SUB_BOX[0]) / (SUB_BOX[3] - SUB_BOX[1])), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, -52, 0, 52); g.addColorStop(0, C.sub[0]); g.addColorStop(0.55, C.sub[1]); g.addColorStop(1, C.sub[2]);
    x.fillStyle = g; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 146px Arial, Helvetica, "Liberation Sans", Roboto, sans-serif'; x.shadowColor = C.subShadow; x.shadowBlur = 16;   // the soft shadow lifts it off the bar
    [...SUBWORD].forEach((ch, i) => { x.setTransform(1, 0, -SLANT, 1, (i + 0.5) / SUBWORD.length * W + SLANT * H / 2, H / 2 + 8); x.fillText(ch, 0, 0); });
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* ---- render targets: multisampled HDR scene → resolved texture → bloom chain ---- */
  let W = 2, H = 2, msF = null, msC = null, msD = null, rsF = null, rsT = null, BL = [], useMS = !phone, scale = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.6);
  const mkTex = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, IF, w, h, 0, gl.RGBA, TY, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const mkFbo = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
  function targets() {
    if (msF && msF !== rsF) gl.deleteFramebuffer(msF); if (rsF) gl.deleteFramebuffer(rsF); [msC, msD].forEach(r => r && gl.deleteRenderbuffer(r)); if (rsT) gl.deleteTexture(rsT); BL.forEach(b => { gl.deleteFramebuffer(b.f); gl.deleteTexture(b.t); }); BL = [];
    const k = Math.min(1, Math.sqrt(3840 * 2160 / (innerWidth * scale * innerHeight * scale)));
    W = Math.max(2, Math.round(innerWidth * scale * k)); H = Math.max(2, Math.round(innerHeight * scale * k)); cv.width = W; cv.height = H;
    rsT = mkTex(W, H); rsF = mkFbo(rsT); msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msD);
    if (useMS) {
      const ns = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
      msF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msF); msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ns, IF, W, H);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msC); gl.bindRenderbuffer(gl.RENDERBUFFER, msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ns, gl.DEPTH_COMPONENT24, W, H);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msD);
      if (ns < 2 || gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { useMS = false; targets(); return; }
    } else {
      msF = rsF; msC = null; gl.bindFramebuffer(gl.FRAMEBUFFER, rsF); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msD);
    }
    let bw = W >> 1, bh = H >> 1; for (let i = 0; i < (phone ? 5 : 6) && bw > 3 && bh > 3; i++) { const t = mkTex(bw, bh); BL.push({ t, f: mkFbo(t), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  targets();

  /* ---- page layer: titles, chapter rail, hint, enter button (styles in styles.css under "#intro.i3") ---- */
  ov.classList.add('i3'); ov.replaceChildren(); [['--ia', C.a], ['--ib', C.b], ['--ibl', C.bl], ['--ig1', C.btn[0]], ['--ig2', C.btn[1]], ['--ig3', C.btn[2]]].forEach(([k, v]) => ov.style.setProperty(k, v));
  const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; return d; };
  cv.className = 'i3C'; const lc = document.createElement('canvas'); lc.className = 'i3Lt'; const lx = lc.getContext('2d');
  const letters = s => s.split('').map(ch => (ch === ' ' ? '<span class="sp"> </span>' : '<span class="l">' + ch + '</span>')).join('');
  const lay = el('i3L', '<div class="i3Tag">' + letters(WORD + ' ' + SUBWORD) + '</div><div class="i3T i3W">' + letters('WELCOME') + '</div><div class="i3T i3R">' + letters('TRADER') + '</div>'
    + '<div class="i3T i3P"><span class="ln">' + letters('HERE WE’RE') + '</span> <span class="ln">' + letters('THE TOP 1%') + '</span></div>'
    + '<div class="i3End"><div class="i3Sub">MARKETS · INDICATORS · DRAWINGS</div><button class="i3Go" type="button">ENTER <b>→</b></button></div>'
    + '<div class="i3Rail"><i></i>' + NAMES.map((n, k) => '<u data-k="' + k + '" style="top:' + (STOPS[k + 1] * 100).toFixed(1) + '%"><em>' + n + '</em></u>').join('') + '</div>'
    + '<div class="i3Cap"><i>01 / 05</i><b>' + NAMES[0] + '</b></div><div class="i3Hint"><span>' + (phone ? 'SWIPE UP' : 'SCROLL') + '</span><i></i></div>');
  const skip = document.createElement('button'); skip.className = 'iskip'; skip.type = 'button'; skip.textContent = 'SKIP ▸';
  ov.append(cv, lc, lay, skip);
  const $ = s => lay.querySelector(s), tag = $('.i3Tag'), TT = [$('.i3W'), $('.i3R'), $('.i3P')].map(e => ({ e, L: [...e.querySelectorAll('.l')] }));
  const endEl = $('.i3End'), rail = $('.i3Rail>i'), dots = [...lay.querySelectorAll('.i3Rail u')], cap = $('.i3Cap'), hint = $('.i3Hint');
  const WIN = [[0.27, 0.33, 0.43, 0.48], [0.47, 0.53, 0.63, 0.68], [0.67, 0.73, 0.85, 0.9]];   // each title: in from / fully in / out from / gone

  /* ---- scroll / swipe / keys drive p; autoplay when idle ---- */
  let p = 0, pt = 0, lastUser = -1e9, seg = null, dwellTo = 0, touchY = null, interacted = false, done = false;
  const now0 = performance.now();
  const userNow = () => { lastUser = performance.now(); seg = null; interacted = true; };
  const toStop = k => { pt = STOPS[clamp(k, 0, 5)]; userNow(); };
  const curStop = () => { let k = 0; for (let i = 0; i < STOPS.length; i++) if (p >= STOPS[i] - 0.03) k = i; return k; };
  const drag = d => { pt = clamp(pt + d, 0, 1.08); userNow(); if (pt > 1.05) finish(); };
  ov.addEventListener('wheel', e => { e.preventDefault(); drag((e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1) * (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * 0.00072); }, { passive: false });
  ov.addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
  ov.addEventListener('touchmove', e => { if (touchY == null) return; const y = e.touches[0].clientY; drag((touchY - y) / innerHeight * 0.95); touchY = y; e.preventDefault(); }, { passive: false });
  ov.addEventListener('touchend', () => { touchY = null; }, { passive: true });
  const onKey = e => {   // while the intro is up, plain keys belong to it and not to the chart underneath
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || /^F\d+$/.test(e.key)) return; e.stopPropagation();
    if (/^(ArrowDown|ArrowRight|PageDown)$/.test(e.key)) { e.preventDefault(); toStop(curStop() + 1); } else if (/^(ArrowUp|ArrowLeft|PageUp)$/.test(e.key)) { e.preventDefault(); toStop(curStop() - 1); } else if (/^(Enter|Escape| )$/.test(e.key)) { e.preventDefault(); finish(); }
  };
  addEventListener('keydown', onKey, true);
  dots.forEach(u => { u.onclick = () => toStop(+u.dataset.k + 1); });
  $('.i3Go').onclick = () => finish(); skip.onclick = () => finish();
  let mx = 0, my = 0, smx = 0, smy = 0; const onMove = e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }; addEventListener('pointermove', onMove);
  const onSize = () => { targets(); lsz(); }; addEventListener('resize', onSize);
  cv.addEventListener('webglcontextlost', () => finish());           // the graphics driver took the scene away: go to the chart

  /* ---- lightning (2D, screen blend): a strike on the logo when TRADER lands, a small one when the logo locks ---- */
  let lsc = 1, lOn = false;
  function lsz() { lsc = Math.min(devicePixelRatio || 1, 1.25); lc.width = Math.max(2, Math.round(innerWidth * lsc)); lc.height = Math.max(2, Math.round(innerHeight * lsc)); lOn = true; }
  const lpath = (ax, ay, bx, by, disp, lev) => { let P = [[ax, ay], [bx, by]]; for (let l = 0; l < lev; l++) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, k = (rnd() - 0.5) * disp; Q.push([(a[0] + b[0]) / 2 - dy / L * k, (a[1] + b[1]) / 2 + dx / L * k], b); } P = Q; disp *= 0.56; } return P; };
  const bolts = [];
  const strike = (at, st) => {
    const tx = at[0] * lsc, ty = at[1] * lsc, W2 = lc.width, H2 = lc.height, sx = clamp(tx + (rnd() - 0.5) * Math.min(W2 * 0.5, H2 * 0.6), W2 * 0.05, W2 * 0.95), sy = H2 * 0.01, len = Math.hypot(tx - sx, ty - sy), main = lpath(sx, sy, tx, ty, len * 0.27, 7), br = [];
    for (let b = 0; b < 3 + Math.floor(st * 2); b++) { const i = Math.floor(main.length * (0.15 + rnd() * 0.55)), a = main[i], a2 = main[Math.min(main.length - 1, i + 6)], an = Math.atan2(a2[1] - a[1], a2[0] - a[0]) + (rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.6), bl = len * (0.12 + rnd() * 0.24); br.push(lpath(a[0], a[1], a[0] + Math.cos(an) * bl, a[1] + Math.sin(an) * bl, bl * 0.35, 5)); }
    bolts.push({ t0: tnow, st, main, br, sx, sy, tx, ty });
  };
  const pulse = (a, s0, d) => (a >= s0 ? Math.exp(-(a - s0) / d) : 0), GL1 = C.a, GL2 = C.own ? C.bl : '#5fd9ff';
  function zap() {
    const W2 = lc.width, H2 = lc.height; for (let i = bolts.length - 1; i >= 0; i--) if (tnow - bolts[i].t0 > 0.8) bolts.splice(i, 1);
    if (!bolts.length) { if (lOn) { lx.clearRect(0, 0, W2, H2); lOn = false; } return; }
    lOn = true; lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1; lx.clearRect(0, 0, W2, H2); lx.globalCompositeOperation = 'lighter'; lx.lineCap = 'round'; lx.lineJoin = 'round';
    const sc = lsc * clamp(H2 / lsc / 900, 0.6, 1.4), line = (P, w, al, c) => { lx.lineWidth = w; lx.globalAlpha = Math.min(1, al); lx.strokeStyle = c; lx.beginPath(); lx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) lx.lineTo(P[i][0], P[i][1]); lx.stroke(); };
    for (const B of bolts) {
      const a = tnow - B.t0, I = Math.min(1, pulse(a, 0, 0.06) + 0.7 * pulse(a, 0.09, 0.05) + 0.45 * pulse(a, 0.2, 0.08)) * B.st, F = pulse(a, 0, 0.14) * B.st;
      lx.globalAlpha = 1; const g = lx.createRadialGradient(B.sx, B.sy, 0, B.sx, B.sy, H2); g.addColorStop(0, 'rgba(190,170,255,' + (0.12 * F).toFixed(3) + ')'); g.addColorStop(1, 'rgba(190,170,255,0)'); lx.fillStyle = g; lx.fillRect(0, 0, W2, H2);
      const r = H2 * 0.18, g2 = lx.createRadialGradient(B.tx, B.ty, 0, B.tx, B.ty, r); g2.addColorStop(0, 'rgba(200,245,255,' + (0.5 * I).toFixed(3) + ')'); g2.addColorStop(1, 'rgba(200,245,255,0)'); lx.fillStyle = g2; lx.fillRect(B.tx - r, B.ty - r, 2 * r, 2 * r);
      [[26, 0.12, GL1], [11, 0.3, GL2], [4.2, 0.7, '#e4f8ff'], [1.8, 1, '#ffffff']].forEach(([w, al, c]) => { line(B.main, w * sc, al * I, c); B.br.forEach(P => line(P, w * sc * 0.55, al * I * 0.7, c)); });
    }
    lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over';
  }

  /* ---- scene state ---- */
  const place = q => { const wide = innerWidth / innerHeight > 1; return [key([0, 0, wide ? 0.5 : 0, 0, 0, 0], q), key([0, 0, wide ? 0 : 0.42, 0, wide ? 0.22 : 0.46, wide ? 0.1 : 0.3], q), key(KF.z, q)]; };   // right of WELCOME on wide screens, above the text on tall ones
  const SCAT = []; for (let i = 0; i < NOBJ; i++) { const th = rnd() * Math.PI * 2, rr = 2.6 + rnd() * 3.2, ax = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], al = Math.hypot(...ax) || 1; SCAT.push({ x: Math.cos(th) * rr * 1.25, y: Math.sin(th) * rr * 0.7, z: -7 - rnd() * 9, ax: ax.map(v => v / al), an: (2 + rnd() * 3) * (rnd() < 0.5 ? -1 : 1) }); }
  const OBJ = new Float32Array(16 * NOBJ);
  let VP = M4.id(), GRP = M4.id();
  const scr = w => { const q = M4.xf(VP, M4.xf(GRP, w)); return [(q[0] * 0.5 + 0.5) * innerWidth, (1 - (q[1] * 0.5 + 0.5)) * innerHeight]; };

  /* ---- effects when a chapter is passed going forward ---- */
  let pPrev = 0, ring = -9, flash = { t0: -9, s: 0 }, sweep = 1.2, shake = -9, warp = 0, pVel = 0;
  const fx = () => {
    const passed = v => pPrev < v && p >= v;
    if (passed(0.172)) { ring = tnow; flash = { t0: tnow, s: 0.14 }; sweep = tnow; strike(scr([0, 0.5, 0]), 0.45); }
    if (passed(0.5)) { flash = { t0: tnow, s: 0.24 }; shake = tnow; strike(scr([0, 0.48, 0]), 1); setTimeout(() => { if (!done) strike(scr([0.2, 0.4, 0]), 0.55); }, 230); }
    if (passed(0.7) || passed(0.92)) sweep = tnow;
    pPrev = p;
  };

  /* ---- quality: measured GPU time per frame where the browser reports it, else the frame time. A throttled or hidden tab,
     a 30 fps power-saving cap or a busy page are not GPU load, so they never lower the resolution ---- */
  let tnow = 0, last = 0, frames = 0, capI = -1;
  lsz();
  const TQ = gl.getExtension('EXT_disjoint_timer_query_webgl2'); let tqs = [], gpu = 0, gpuL = 0, gpuN = 0;
  const qa = { slow: 0, ema: 0, test: null, lock: false, ok: false };
  const S = X.state = { p: 0, ch: 0, hdr, msaa: useMS, scale, frames: 0, ready: false, gpu: 0, tq: !!TQ, lock: false, done: false, setup: Math.round(performance.now() - began) };   // setup: ms to prepare the scene
  function gpuPoll() {
    if (!TQ) return; const dis = gl.getParameter(TQ.GPU_DISJOINT_EXT);
    while (tqs.length && gl.getQueryParameter(tqs[0], gl.QUERY_RESULT_AVAILABLE)) { const q = tqs.shift(); if (!dis) { gpuL = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gpu = gpuN++ ? gpu + (gpuL - gpu) * 0.15 : gpuL; } gl.deleteQuery(q); }
    if (dis) { tqs.forEach(q => gl.deleteQuery(q)); tqs = []; }
  }
  const PX1 = new Uint8Array(4), gapF = raw => !(raw > 0 && raw < 0.2);   // a long gap between frames: throttled tab, or a very slow GPU
  function adapt(raw, work) {
    if (qa.lock || hook.t != null || frames < 16 || document.hidden) return;
    const g = TQ && gpuN > 5, v = g ? gpuL / 1000 : gapF(raw) ? work : raw;   // GPU time; else the frame time; after a long gap, this frame's measured work
    if (!(v > 0)) return;
    qa.ema = qa.ema ? qa.ema + (v - qa.ema) * 0.15 : v;
    if (qa.test) {                                                    // first step down: did it help? (it would not for a frame cap or a busy page)
      if (++qa.test.n < 16) return;
      if (qa.ema > qa.test.v * 0.88) { scale = qa.test.scale; useMS = qa.test.ms; qa.lock = true; targets(); } else qa.ok = true;   // no: put it back
      qa.test = null; qa.slow = 0; return;
    }
    qa.slow = v > (g ? 0.0125 : 0.024) ? qa.slow + 1 : Math.max(0, qa.slow - 1);
    if (qa.slow > 10 && scale > 0.6) { if (!qa.ok) qa.test = { v: qa.ema, scale, ms: useMS, n: 0 }; qa.slow = 0; scale *= 0.82; if (scale < 1.05) useMS = false; targets(); }
  }

  /* ---- frame ---- */
  function frame(nowMs) {
    if (done || !ov.isConnected) return;
    const fs = performance.now(), raw = (nowMs - (last || nowMs)) / 1000, dt = Math.min(0.05, Math.max(0, raw)); last = nowMs; frames++;
    tnow = hook.t != null ? hook.t : (nowMs - now0) / 1000;
    // progress: user scroll (smooth follow) or autoplay
    const idle = (nowMs - lastUser) / 1000;
    if (hook.p != null) p = pt = hook.p;
    else if (idle < 4.5) p += (pt - p) * (1 - Math.exp(-dt * 7));
    else {
      if (!seg && tnow >= dwellTo) {
        let k = 0; while (k < AUTO.length && STOPS[AUTO[k][0]] <= p + 0.015) k++;
        if (k < AUTO.length) seg = { a: p, b: STOPS[AUTO[k][0]], t0: tnow, d: AUTO[k][1] * (interacted ? 0.8 : 1), dw: AUTO[k][2] };
        else if (p >= 0.995) { finish(); return; }
      }
      if (seg) { const u = sat((tnow - seg.t0) / seg.d); p = mix(seg.a, seg.b, ease(u)); if (u >= 1) { dwellTo = tnow + seg.dw; seg = null; } }
      pt = p;
    }
    pVel = mix(pVel, Math.abs(p - pPrev) / Math.max(dt, 1e-3), 0.15); warp += pVel * dt * 3.2;
    fx();
    const pp = clamp(p, 0, 1);
    // scene parameters
    const A = sat(pp / 0.17), ex = key(KF.ex, pp), [lx0, ly0, lz0] = place(pp);
    const sway = Math.sin(tnow * 0.33) * 0.05 * A, bob = Math.sin(tnow * 0.61) * 0.012 * A;
    const yaw = key(KF.yaw, pp) + sway + (1 - A) * 0.5, pitch = key(KF.pitch, pp) + Math.sin(tnow * 0.27) * 0.02, roll = key(KF.roll, pp);
    const sk = Math.max(0, 1 - (tnow - shake) / 0.45), shx = sk * (rnd() - 0.5) * 0.05, shy = sk * (rnd() - 0.5) * 0.05;
    GRP = M4.mul(M4.tr(lx0 + shx, ly0 + bob + shy, lz0), M4.mul(M4.rot([0, 1, 0], yaw), M4.mul(M4.rot([1, 0, 0], pitch), M4.mul(M4.rot([0, 0, 1], roll), M4.sc(key(KF.sc, pp))))));
    for (let i = 0; i < NOBJ; i++) {
      const s = SCAT[i], slab = i < NS, q = Math.pow(1 - travel(i, A), 4);   // q: what is left of the way home
      OBJ.set(M4.mul(M4.tr(s.x * q + (slab ? EXX[i] : 0) * ex, s.y * q + (slab ? 0 : 0.02) * ex, s.z * q + (slab ? EXZ[i] : 1.45) * ex * 0.62), M4.mul(M4.rot(s.ax, s.an * q + (slab ? (i % 2 ? 0.12 : -0.12) * ex : 0)), M4.sc(1 - q * 0.25))), i * 16);
    }
    // camera
    smx += (mx - smx) * (1 - Math.exp(-dt * 3)); smy += (my - smy) * (1 - Math.exp(-dt * 3));
    const asp = innerWidth / innerHeight, fov = 28 * Math.PI / 180, vk = 2 * Math.tan(fov / 2), D = Math.max(1 / (0.6 * vk), 1.34 / (0.86 * vk * asp)) * key(KF.camd, pp);
    const az = key(KF.caz, pp) + smx * 0.16, elv = 0.09 - smy * 0.09, eye = [Math.sin(az) * Math.cos(elv) * D, Math.sin(elv) * D + 0.05, Math.cos(az) * Math.cos(elv) * D];
    VP = M4.mul(M4.persp(fov, asp, 0.1, 80), M4.look(eye, [0, 0.02, 0], [0, 1, 0]));
    const ctr = scr([0, 0, 0]);
    // draw: scene (background, mirror, floor, slabs, name on the bar, particles) into the HDR multisample target
    gpuPoll(); let tq = null; if (TQ && tqs.length < 4) { tq = gl.createQuery(); gl.beginQuery(TQ.TIME_ELAPSED_EXT, tq); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, msF); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const hue = key(KF.hue, pp), glow = key(KF.glow, pp) * (0.35 + 0.65 * A);
    gl.useProgram(P_BG); gl.bindVertexArray(vaoE); gl.uniform2f(P_BG.u('uR'), W, H); gl.uniform1f(P_BG.u('uT'), tnow); gl.uniform1f(P_BG.u('uHue'), hue); gl.uniform1f(P_BG.u('uGlow'), glow); gl.uniform2f(P_BG.u('uC'), ctr[0] / innerWidth, 1 - ctr[1] / innerHeight); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const swA = tnow - sweep, swI = sat(1 - Math.abs(swA - 0.9) / 0.9) + 0.5 * sat(1 - Math.abs((tnow % 6.5) - 1.1) / 1.1), swAng = swA < 1.8 ? mix(-0.75, 0.75, swA / 1.8) : mix(-0.75, 0.75, (tnow % 6.5) / 2.2), floorY = -0.72;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.useProgram(P_SLAB); gl.bindVertexArray(vaoS);
    gl.uniformMatrix4fv(P_SLAB.u('uVP'), false, VP); gl.uniformMatrix4fv(P_SLAB.u('uG'), false, GRP); gl.uniformMatrix4fv(P_SLAB.u('uObj'), false, OBJ);
    gl.uniform3f(P_SLAB.u('uCam'), eye[0], eye[1], eye[2]); gl.uniform3f(P_SLAB.u('uKey'), -2.6, 3.2, 4.2); gl.uniform1f(P_SLAB.u('uSw'), swAng); gl.uniform1f(P_SLAB.u('uSwI'), swI);
    gl.uniform1f(P_SLAB.u('uFloor'), floorY); gl.uniform1f(P_SLAB.u('uDim'), key(KF.dim, pp)); gl.uniform1f(P_SLAB.u('uFog'), D + 1.5); gl.uniform1f(P_SLAB.u('uGlowE'), glow * 0.8); gl.uniform4f(P_SLAB.u('uDBox'), ...SUB_BOX);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P_SLAB.u('uTex'), 0);
    gl.uniform1f(P_SLAB.u('uMir'), 1); gl.uniform1f(P_SLAB.u('uDecal'), 0); gl.drawArrays(gl.TRIANGLES, 0, nSlab);   // mirror image on the glossy floor
    gl.useProgram(P_FLOOR); gl.bindVertexArray(vaoF); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(P_FLOOR.u('uVP'), false, VP); gl.uniform1f(P_FLOOR.u('uFloor'), floorY); gl.uniform3f(P_FLOOR.u('uLo'), GRP[12], GRP[13], GRP[14]); gl.uniform1f(P_FLOOR.u('uHue'), hue); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P_SLAB); gl.bindVertexArray(vaoS); gl.uniform1f(P_SLAB.u('uMir'), 0); gl.drawArrays(gl.TRIANGLES, 0, nSlab);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(P_SLAB.u('uDecal'), 1); gl.drawArrays(gl.TRIANGLES, nSlab, 6);
    gl.useProgram(P_PART); gl.bindVertexArray(vaoP); gl.blendFunc(gl.ONE, gl.ONE); gl.uniformMatrix4fv(P_PART.u('uVP'), false, VP); gl.uniform1f(P_PART.u('uT'), tnow); gl.uniform1f(P_PART.u('uW'), warp); gl.uniform1f(P_PART.u('uPx'), H / vk); gl.drawArrays(gl.POINTS, 0, NP);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    if (useMS) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rsF); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    // bloom
    const into = (P, b, src) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(P.u('uS'), 0); gl.uniform2f(P.u('uTx'), 1 / b.w, 1 / b.h); };
    gl.bindVertexArray(vaoE); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(P_PRE); into(P_PRE, BL[0], rsT); gl.uniform1f(P_PRE.u('uTh'), hdr ? 0.85 : 0.62); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(P_DOWN); for (let i = 1; i < BL.length; i++) { into(P_DOWN, BL[i], BL[i - 1].t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.useProgram(P_UP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = BL.length - 2; i >= 0; i--) { into(P_UP, BL[i], BL[i + 1].t); gl.uniform2f(P_UP.u('uSt'), 0.5 / BL[i + 1].w, 0.5 / BL[i + 1].h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND);
    // composite to the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(P_COMP);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rsT); gl.uniform1i(P_COMP.u('uS'), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, BL[0].t); gl.uniform1i(P_COMP.u('uB'), 1);
    const ra = tnow - ring, fa = tnow - flash.t0;
    gl.uniform2f(P_COMP.u('uR'), W, H); gl.uniform2f(P_COMP.u('uC'), ctr[0] / innerWidth, 1 - ctr[1] / innerHeight); gl.uniform1f(P_COMP.u('uT'), tnow); gl.uniform1f(P_COMP.u('uExp'), hdr ? 1.05 : 1); gl.uniform1f(P_COMP.u('uBl'), hdr ? 0.55 : 0.7);
    gl.uniform1f(P_COMP.u('uFl'), fa >= 0 ? flash.s * Math.exp(-fa / 0.11) : 0); gl.uniform1f(P_COMP.u('uRing'), ra >= 0 && ra < 1.4 ? Math.pow(1 - ra / 1.4, 2) : 0); gl.uniform1f(P_COMP.u('uRr'), ra * 0.55); gl.uniform1f(P_COMP.u('uLdr'), hdr ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    if (tq) { gl.endQuery(TQ.TIME_ELAPSED_EXT); tqs.push(tq); }
    let work = 0; if (frames > 15 && !(TQ && gpuN > 5) && gapF(raw)) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PX1); work = (performance.now() - fs) / 1000; }   // wait for the GPU once
    zap();
    // page layer
    tag.classList.toggle('on', A > 0.6);
    TT.forEach((T, k) => {
      const [a0, a1, b0, b1] = WIN[k], u = sat((pp - a0) / (a1 - a0)), v = sat((pp - b0) / (b1 - b0)), n = T.L.length, vis = u > 0 && v < 1;
      T.e.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) return;
      T.L.forEach((e, i) => {
        const li = sat(u * 1.7 - i / n * 0.7), lo = sat(v * 1.7 - (n - 1 - i) / n * 0.7), ei = ease(li), eo = ease(lo);
        e.style.opacity = (ei * (1 - eo)).toFixed(3);
        e.style.transform = 'translate3d(' + ((1 - ei) * (k === 1 ? 0 : -0.25) + eo * 0.25).toFixed(3) + 'em,' + ((1 - ei) * 0.55 - eo * 0.35).toFixed(3) + 'em,0) rotateX(' + ((1 - ei) * 78 - eo * 55).toFixed(1) + 'deg) scale(' + (1 + (1 - ei) * (k === 1 ? 0.6 : 0.18)).toFixed(3) + ')';
      });
    });
    endEl.classList.toggle('on', pp > 0.9); ov.classList.toggle('atend', pp > 0.9);
    rail.style.height = (pp * 100).toFixed(1) + '%'; const cc = clamp(curStop() - 1, 0, 4);
    dots.forEach((u, k) => u.classList.toggle('on', k === cc));
    if (cc !== capI) { capI = cc; cap.classList.add('sw'); setTimeout(() => { cap.querySelector('i').textContent = '0' + (cc + 1) + ' / 05'; cap.querySelector('b').textContent = NAMES[cc]; cap.classList.remove('sw'); }, 300); }
    cap.classList.toggle('on', A > 0.8); hint.classList.toggle('on', A > 0.9 && pp < 0.3 && !interacted);
    adapt(raw, work);                                                 // keep it smooth on a weak GPU
    Object.assign(S, { p, ch: cc, frames, scale, msaa: useMS, ready: frames > 2, gpu: +gpu.toFixed(2), lock: qa.lock });
    requestAnimationFrame(frame);
  }
  function finish() {
    if (done) return; done = S.done = true;
    removeEventListener('keydown', onKey, true); removeEventListener('pointermove', onMove); removeEventListener('resize', onSize);
    ov.classList.add('out'); if (o.onOut) o.onOut();
    setTimeout(() => { try { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (_) { /* already gone */ } ov.remove(); if (o.onEnd) o.onEnd(); }, 1300);
  }
  requestAnimationFrame(frame);
  return finish;
};
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
