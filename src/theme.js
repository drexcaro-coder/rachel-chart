/* RACHEL CHART — themes, fonts, default chart style and settings */
(function (RC) {
'use strict';

const UP = '#089981', DN = '#F23645';
function T(id, name, dark, ui, chart) { return { id, name, dark, ui, chart: chart || {} }; }
RC.THEMES = [
  T('rachel-noir', 'Rachel Noir', true,
    { bg: '#09090b', panel: '#0f0f12', panel2: '#16161b', hover: '#1e1e24', border: '#25252c', text: '#ece6e1', muted: '#8f8a85', accent: '#e8a58b', accentInk: '#1a0e09', up: UP, down: DN, warn: '#f5b041' },
    { bg: { type: 'solid', c1: '#09090b', c2: '#141016' }, gridV: { color: 'rgba(255,255,255,0.045)' }, gridH: { color: 'rgba(255,255,255,0.045)' }, text: { color: '#9e9892' }, scaleLine: '#25252c', crosshair: { color: 'rgba(232,165,139,0.75)' }, watermark: { color: 'rgba(232,165,139,0.06)' } }),
  T('tv-dark', 'Classic Dark', true,
    { bg: '#131722', panel: '#131722', panel2: '#1e222d', hover: '#2a2e39', border: '#2a2e39', text: '#d1d4dc', muted: '#787b86', accent: '#2962ff', accentInk: '#ffffff', up: UP, down: DN, warn: '#ff9800' },
    { bg: { type: 'solid', c1: '#131722', c2: '#1e222d' }, gridV: { color: 'rgba(42,46,57,0.6)' }, gridH: { color: 'rgba(42,46,57,0.6)' }, text: { color: '#b2b5be' }, scaleLine: '#2a2e39', crosshair: { color: '#9598a1' }, watermark: { color: 'rgba(178,181,190,0.07)' } }),
  T('tv-light', 'Classic Light', false,
    { bg: '#ffffff', panel: '#ffffff', panel2: '#f0f3fa', hover: '#e8ebf2', border: '#e0e3eb', text: '#131722', muted: '#787b86', accent: '#2962ff', accentInk: '#ffffff', up: UP, down: DN, warn: '#ef6c00' },
    { bg: { type: 'solid', c1: '#ffffff', c2: '#f0f3fa' }, gridV: { color: 'rgba(42,46,57,0.06)' }, gridH: { color: 'rgba(42,46,57,0.06)' }, text: { color: '#131722' }, scaleLine: '#e0e3eb', crosshair: { color: '#9598a1' }, watermark: { color: 'rgba(19,23,34,0.06)' } }),
  T('midnight', 'Midnight Blue', true,
    { bg: '#070b16', panel: '#0b1120', panel2: '#121a2e', hover: '#1a2440', border: '#1c2643', text: '#dfe7f7', muted: '#7d8aa8', accent: '#38bdf8', accentInk: '#04121c', up: '#22c3a6', down: '#ff5c7a', warn: '#fbbf24' },
    { bg: { type: 'gradient', c1: '#070b16', c2: '#0d1730' }, gridV: { color: 'rgba(56,189,248,0.05)' }, gridH: { color: 'rgba(56,189,248,0.05)' }, text: { color: '#8b98b7' }, scaleLine: '#1c2643', crosshair: { color: 'rgba(56,189,248,0.6)' }, watermark: { color: 'rgba(56,189,248,0.06)' }, candles: { upBody: '#22c3a6', upBorder: '#22c3a6', upWick: '#22c3a6', downBody: '#ff5c7a', downBorder: '#ff5c7a', downWick: '#ff5c7a' } }),
  T('oled', 'OLED Black', true,
    { bg: '#000000', panel: '#000000', panel2: '#0d0d0d', hover: '#1a1a1a', border: '#1f1f1f', text: '#f2f2f2', muted: '#8a8a8a', accent: '#ffffff', accentInk: '#000000', up: '#00c853', down: '#ff1744', warn: '#ffd600' },
    { bg: { type: 'solid', c1: '#000000', c2: '#000000' }, gridV: { color: 'rgba(255,255,255,0.05)' }, gridH: { color: 'rgba(255,255,255,0.05)' }, text: { color: '#a0a0a0' }, scaleLine: '#1f1f1f', crosshair: { color: '#888888' }, watermark: { color: 'rgba(255,255,255,0.05)' }, candles: { upBody: '#00c853', upBorder: '#00c853', upWick: '#00c853', downBody: '#ff1744', downBorder: '#ff1744', downWick: '#ff1744' } }),
  T('emerald', 'Emerald', true,
    { bg: '#06110d', panel: '#0a1813', panel2: '#10231b', hover: '#163024', border: '#183327', text: '#e2f2ea', muted: '#7fa392', accent: '#34d399', accentInk: '#03140c', up: '#34d399', down: '#fb7185', warn: '#facc15' },
    { bg: { type: 'gradient', c1: '#06110d', c2: '#0b2219' }, gridV: { color: 'rgba(52,211,153,0.05)' }, gridH: { color: 'rgba(52,211,153,0.05)' }, text: { color: '#86ab99' }, scaleLine: '#183327', crosshair: { color: 'rgba(52,211,153,0.6)' }, watermark: { color: 'rgba(52,211,153,0.06)' }, candles: { upBody: '#34d399', upBorder: '#34d399', upWick: '#34d399', downBody: '#fb7185', downBorder: '#fb7185', downWick: '#fb7185' } }),
  T('graphite', 'Graphite', true,
    { bg: '#17181b', panel: '#1c1d21', panel2: '#232429', hover: '#2c2d33', border: '#2e3036', text: '#e6e6e9', muted: '#8d8f97', accent: '#ff8a3d', accentInk: '#1d0e03', up: '#4caf50', down: '#ef5350', warn: '#ffca28' },
    { bg: { type: 'solid', c1: '#17181b', c2: '#1f2024' }, gridV: { color: 'rgba(255,255,255,0.04)' }, gridH: { color: 'rgba(255,255,255,0.04)' }, text: { color: '#9a9ca3' }, scaleLine: '#2e3036', crosshair: { color: 'rgba(255,138,61,0.65)' }, watermark: { color: 'rgba(255,255,255,0.05)' }, candles: { upBody: '#4caf50', upBorder: '#4caf50', upWick: '#4caf50', downBody: '#ef5350', downBorder: '#ef5350', downWick: '#ef5350' } }),
  T('royal', 'Royal Violet', true,
    { bg: '#0d0a14', panel: '#120e1b', panel2: '#1a1427', hover: '#231b34', border: '#271e3a', text: '#ebe4f7', muted: '#9286a8', accent: '#b794f6', accentInk: '#140a24', up: '#2dd4bf', down: '#f472b6', warn: '#fcd34d' },
    { bg: { type: 'gradient', c1: '#0d0a14', c2: '#1a1030' }, gridV: { color: 'rgba(183,148,246,0.05)' }, gridH: { color: 'rgba(183,148,246,0.05)' }, text: { color: '#9a8fb3' }, scaleLine: '#271e3a', crosshair: { color: 'rgba(183,148,246,0.6)' }, watermark: { color: 'rgba(183,148,246,0.06)' }, candles: { upBody: '#2dd4bf', upBorder: '#2dd4bf', upWick: '#2dd4bf', downBody: '#f472b6', downBorder: '#f472b6', downWick: '#f472b6' } }),
  T('matrix', 'Terminal Green', true,
    { bg: '#020603', panel: '#040b06', panel2: '#08140b', hover: '#0e1f12', border: '#123017', text: '#b8f5c4', muted: '#4f8a5c', accent: '#39ff6a', accentInk: '#001a07', up: '#39ff6a', down: '#ff4d4d', warn: '#e6ff4d' },
    { bg: { type: 'solid', c1: '#020603', c2: '#04100a' }, gridV: { color: 'rgba(57,255,106,0.06)' }, gridH: { color: 'rgba(57,255,106,0.06)' }, text: { color: '#5fbf74' }, scaleLine: '#123017', crosshair: { color: 'rgba(57,255,106,0.6)' }, watermark: { color: 'rgba(57,255,106,0.07)' }, candles: { upBody: '#39ff6a', upBorder: '#39ff6a', upWick: '#39ff6a', downBody: '#ff4d4d', downBorder: '#ff4d4d', downWick: '#ff4d4d' } }),
  T('solarized', 'Solarized', true,
    { bg: '#002b36', panel: '#06313d', panel2: '#0b3b48', hover: '#124653', border: '#164a57', text: '#eee8d5', muted: '#93a1a1', accent: '#b58900', accentInk: '#1d1600', up: '#859900', down: '#dc322f', warn: '#cb4b16' },
    { bg: { type: 'solid', c1: '#002b36', c2: '#073642' }, gridV: { color: 'rgba(147,161,161,0.08)' }, gridH: { color: 'rgba(147,161,161,0.08)' }, text: { color: '#93a1a1' }, scaleLine: '#164a57', crosshair: { color: '#93a1a1' }, watermark: { color: 'rgba(238,232,213,0.05)' }, candles: { upBody: '#859900', upBorder: '#859900', upWick: '#859900', downBody: '#dc322f', downBorder: '#dc322f', downWick: '#dc322f' } }),
  T('sakura', 'Sakura Light', false,
    { bg: '#fff7f9', panel: '#fffafb', panel2: '#fdeef2', hover: '#fae3ea', border: '#f3d5de', text: '#3a1f29', muted: '#9b7884', accent: '#e0567c', accentInk: '#ffffff', up: '#13a47c', down: '#e0567c', warn: '#d97706' },
    { bg: { type: 'solid', c1: '#fffafb', c2: '#fdeef2' }, gridV: { color: 'rgba(224,86,124,0.07)' }, gridH: { color: 'rgba(224,86,124,0.07)' }, text: { color: '#6d4a56' }, scaleLine: '#f3d5de', crosshair: { color: 'rgba(224,86,124,0.55)' }, watermark: { color: 'rgba(224,86,124,0.07)' }, candles: { upBody: '#13a47c', upBorder: '#13a47c', upWick: '#13a47c', downBody: '#e0567c', downBorder: '#e0567c', downWick: '#e0567c' } }),
  T('sand', 'Sand Light', false,
    { bg: '#f7f3ec', panel: '#fbf8f3', panel2: '#efe8dc', hover: '#e7decf', border: '#e1d6c4', text: '#2c2418', muted: '#8a7d68', accent: '#b0602c', accentInk: '#ffffff', up: '#2e7d5b', down: '#c2410c', warn: '#b45309' },
    { bg: { type: 'solid', c1: '#fbf8f3', c2: '#efe8dc' }, gridV: { color: 'rgba(44,36,24,0.06)' }, gridH: { color: 'rgba(44,36,24,0.06)' }, text: { color: '#5c513f' }, scaleLine: '#e1d6c4', crosshair: { color: '#8a7d68' }, watermark: { color: 'rgba(44,36,24,0.05)' }, candles: { upBody: '#2e7d5b', upBorder: '#2e7d5b', upWick: '#2e7d5b', downBody: '#c2410c', downBorder: '#c2410c', downWick: '#c2410c' } }),
  T('arctic', 'Arctic Light', false,
    { bg: '#f4f8fc', panel: '#f9fbfe', panel2: '#e8eff8', hover: '#dce6f3', border: '#d6e0ee', text: '#0f1b2d', muted: '#6c7a90', accent: '#0e7cd8', accentInk: '#ffffff', up: '#0f9d7a', down: '#e5484d', warn: '#d97706' },
    { bg: { type: 'gradient', c1: '#f9fbfe', c2: '#e8eff8' }, gridV: { color: 'rgba(14,124,216,0.06)' }, gridH: { color: 'rgba(14,124,216,0.06)' }, text: { color: '#42526b' }, scaleLine: '#d6e0ee', crosshair: { color: 'rgba(14,124,216,0.5)' }, watermark: { color: 'rgba(14,124,216,0.06)' }, candles: { upBody: '#0f9d7a', upBorder: '#0f9d7a', upWick: '#0f9d7a', downBody: '#e5484d', downBorder: '#e5484d', downWick: '#e5484d' } })
];
RC.themeById = id => RC.THEMES.find(t => t.id === id) || RC.THEMES[0];

RC.FONTS = [
  ['System', 'system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, Helvetica, Arial, sans-serif', 0],
  ['Inter', '"Inter", system-ui, sans-serif', 1], ['Manrope', '"Manrope", system-ui, sans-serif', 1], ['DM Sans', '"DM Sans", system-ui, sans-serif', 1],
  ['Outfit', '"Outfit", system-ui, sans-serif', 1], ['Sora', '"Sora", system-ui, sans-serif', 1], ['Poppins', '"Poppins", system-ui, sans-serif', 1],
  ['Montserrat', '"Montserrat", system-ui, sans-serif', 1], ['Roboto', '"Roboto", system-ui, sans-serif', 1], ['IBM Plex Sans', '"IBM Plex Sans", system-ui, sans-serif', 1],
  ['Source Sans 3', '"Source Sans 3", system-ui, sans-serif', 1], ['Lato', '"Lato", system-ui, sans-serif', 1], ['Nunito', '"Nunito", system-ui, sans-serif', 1],
  ['Raleway', '"Raleway", system-ui, sans-serif', 1], ['Space Grotesk', '"Space Grotesk", system-ui, sans-serif', 1], ['Ubuntu', '"Ubuntu", system-ui, sans-serif', 1],
  ['Exo 2', '"Exo 2", system-ui, sans-serif', 1], ['Rajdhani', '"Rajdhani", system-ui, sans-serif', 1], ['Michroma', '"Michroma", system-ui, sans-serif', 1],
  ['Playfair Display', '"Playfair Display", Georgia, serif', 1], ['Cormorant Garamond', '"Cormorant Garamond", Georgia, serif', 1], ['Cinzel', '"Cinzel", Georgia, serif', 1],
  ['JetBrains Mono', '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace', 1], ['Fira Code', '"Fira Code", ui-monospace, Menlo, monospace', 1],
  ['IBM Plex Mono', '"IBM Plex Mono", ui-monospace, Menlo, monospace', 1], ['Roboto Mono', '"Roboto Mono", ui-monospace, Menlo, monospace', 1], ['Space Mono', '"Space Mono", ui-monospace, monospace', 1],
  ['Trebuchet MS', '"Trebuchet MS", Roboto, Ubuntu, sans-serif', 0], ['Arial', 'Arial, Helvetica, sans-serif', 0], ['Verdana', 'Verdana, Geneva, sans-serif', 0],
  ['Tahoma', 'Tahoma, Geneva, sans-serif', 0], ['Georgia', 'Georgia, "Times New Roman", serif', 0], ['Times New Roman', '"Times New Roman", Times, serif', 0],
  ['Courier New', '"Courier New", Courier, monospace', 0], ['Consolas', 'Consolas, "Courier New", monospace', 0]
];
RC.fontStack = name => { const f = RC.FONTS.find(x => x[0] === name); return f ? f[1] : '"' + String(name).replace(/["\\]/g, '') + '", system-ui, sans-serif'; };
const loaded = new Set();
RC.loadFont = function (name) {
  const f = RC.FONTS.find(x => x[0] === name);
  if (!f || !f[2] || loaded.has(name) || typeof document === 'undefined') return Promise.resolve(false);
  loaded.add(name);
  const fam = name.replace(/ /g, '+');
  const href = 'https://fonts.googleapis.com/css2?family=' + fam + ':wght@400;500;600;700&display=swap';
  return new Promise(res => {
    const l = RC.h('link', { rel: 'stylesheet', href }); l.onload = () => {
      const p = document.fonts && document.fonts.load ? document.fonts.load('600 14px "' + name + '"') : Promise.resolve();
      Promise.race([p, RC.sleep(2500)]).then(() => res(true), () => res(false));
    }; l.onerror = () => res(false);
    document.head.append(l);
  });
};

/* ---------- default chart style ---------- */
RC.chartDefaults = function () {
  return {
    bg: { type: 'solid', c1: '#09090b', c2: '#141016' },
    gridV: { show: true, color: 'rgba(255,255,255,0.045)', style: 'solid' },
    gridH: { show: true, color: 'rgba(255,255,255,0.045)', style: 'solid' },
    sessionBreaks: { show: false, color: 'rgba(120,123,134,0.35)', style: 'dashed' },
    crosshair: { color: 'rgba(232,165,139,0.75)', width: 1, style: 'dashed' },
    text: { color: '#9e9892', size: 12, font: 'Inter' },
    scaleLine: '#25252c',
    watermark: { show: true, color: 'rgba(232,165,139,0.06)', mode: 'symbol', text: 'RACHEL CHART' },
    candles: { body: true, border: true, wick: true, upBody: UP, downBody: DN, upBorder: UP, downBorder: DN, upWick: UP, downWick: DN, prevClose: false },
    bars: { up: UP, down: DN, thin: false, hlc: false, prevClose: false },
    line: { color: '#e8a58b', width: 2, style: 'solid', src: 'close' },
    area: { line: '#2962ff', width: 2, top: 'rgba(41,98,255,0.28)', bottom: 'rgba(41,98,255,0.02)', src: 'close' },
    hlcArea: { high: UP, low: DN, close: '#9e9892', upFill: 'rgba(8,153,129,0.18)', downFill: 'rgba(242,54,69,0.18)' },
    baseline: { level: 50, width: 2, topLine: UP, topFill1: 'rgba(8,153,129,0.28)', topFill2: 'rgba(8,153,129,0.03)', botLine: DN, botFill1: 'rgba(242,54,69,0.03)', botFill2: 'rgba(242,54,69,0.28)', src: 'close' },
    columns: { up: 'rgba(8,153,129,0.6)', down: 'rgba(242,54,69,0.6)', src: 'close' },
    hilo: { body: '#2962ff', border: '#2962ff', labels: true, labelColor: '#2962ff' },
    kagi: { up: UP, down: DN },
    pnf: { up: UP, down: DN },
    renko: { wicks: true },
    lastLine: { show: true, style: 'dotted', width: 1 },
    prevCloseLine: { show: false, color: '#787b86', style: 'dashed' },
    hiLoLines: { show: false, color: '#787b86' },
    countdown: true,
    labels: { last: true, indLast: true, prevClose: false, hiLo: true },
    status: { title: 'ticker', ohlc: true, change: true, volume: true, indTitles: true, indInputs: true, indValues: true, bg: false },
    margins: { top: 10, bottom: 8, right: 8 },
    navButtons: 'hover', paneButtons: 'hover',
    precision: 'auto'
  };
};
RC.settingsDefaults = function () {
  return {
    theme: 'rachel-noir',
    ui: {},             // user overrides of CSS colors
    chart: {},          // user overrides of chart style
    uiFont: 'Inter', uiSize: 13,
    tz: 'local',
    intro: 'always',    // always | daily | never
    introColors: ['#59287a', '#1dcdde'],   // the intro logo's top and bottom color
    sound: true, notify: true,
    proxies: ['https://mehx-pro-chart.drex-caro.workers.dev/api/proxy'],
    yahooPoll: 4,       // seconds between Yahoo refreshes for the visible chart
    magnet: 'off',      // off | weak | strong
    stayDrawing: false,
    favIntervals: ['1', '5', '15', '60', '240', '1D'],
    favTypes: ['candles', 'line', 'heikin'],
    favIndicators: ['vol', 'ema', 'rsi', 'macd', 'bb', 'vwap'],
    favTools: ['trendline', 'hline', 'fib', 'rect', 'longpos', 'text'],
    rightPanel: 'watchlist', rightOpen: true, drawbarOpen: true,
    sepThousands: false,
    autoSave: true
  };
};
/** effective chart style = defaults ← theme.chart ← user overrides */
RC.chartStyle = function (S) {
  const st = RC.chartDefaults(), th = RC.themeById(S.theme);
  RC.merge(st, th.chart);
  if (th.ui && !th.chart.line) st.line.color = th.ui.accent;
  RC.merge(st, S.chart || {});
  return st;
};
RC.uiColors = function (S) { return Object.assign({}, RC.themeById(S.theme).ui, S.ui || {}); };
RC.applyTheme = function (S) {
  if (typeof document === 'undefined') return;
  const u = RC.uiColors(S), r = document.documentElement, th = RC.themeById(S.theme);
  const dark = S.ui && S.ui.bg ? RC.color.lum(S.ui.bg) < 0.5 : th.dark;
  for (const k in u) r.style.setProperty('--' + k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), u[k]);
  r.style.setProperty('--font', RC.fontStack(S.uiFont));
  r.style.setProperty('--fs', (S.uiSize || 13) + 'px');
  r.style.setProperty('--shadow', dark ? '0 12px 40px rgba(0,0,0,0.55)' : '0 12px 40px rgba(20,30,50,0.18)');
  r.style.setProperty('--sel', RC.color.withAlpha(u.accent, dark ? 0.16 : 0.12));
  r.style.colorScheme = dark ? 'dark' : 'light';
  r.dataset.dark = dark ? '1' : '0';
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', u.panel || u.bg);
  RC.loadFont(S.uiFont);
  const cs = RC.chartStyle(S); if (cs.text && cs.text.font) RC.loadFont(cs.text.font).then(ok => { if (ok) RC.bus.emit('fonts'); });
};

RC.PALETTE = [
  '#ffffff', '#d1d4dc', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#131722', '#000000',
  '#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63',
  '#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0',
  '#faa1a4', '#ffcc80', '#fff59d', '#a5d6a7', '#70ccbd', '#80deea', '#90bff9', '#b39ddb', '#ce93d8', '#f48fb1',
  '#f7525f', '#ffb74d', '#fff176', '#81c784', '#42bda8', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292',
  '#b22833', '#f57c00', '#fbc02d', '#388e3c', '#056656', '#0097a7', '#1848cc', '#512da8', '#7b1fa2', '#c2185b',
  '#801922', '#e65100', '#f57f17', '#1b5e20', '#00332a', '#006064', '#0c3299', '#311b92', '#4a148c', '#880e4f',
  '#e8a58b', '#f6cdbb', '#d98e73', '#b86f59', '#c9a227', '#ffd700', '#cd7f32', '#9e9892', '#ece6e1', '#25252c'
];
})(typeof window !== 'undefined' ? (window.RC = window.RC || {}) : (globalThis.RC = globalThis.RC || {}));
