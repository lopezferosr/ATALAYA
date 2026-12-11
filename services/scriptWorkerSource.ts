/**
 * Código fuente del Web Worker que ejecuta los scripts del usuario.
 * Se escribe como string para crear el worker desde un Blob: no tiene acceso
 * al DOM, ni a localStorage, ni a cookies de la página. Además, el código del
 * usuario se compila con `new Function` sombreando las APIs de red y mensajería
 * del worker, y el hilo principal lo termina si tarda demasiado.
 */
export const SCRIPT_WORKER_SOURCE = String.raw`
'use strict';

function makeTa(n) {
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const out = () => new Array(n).fill(null);
  const ta = {
    sma(src, len) {
      const r = out(); let sum = 0; let cnt = 0;
      for (let i = 0; i < n; i++) {
        const v = src[i];
        if (isNum(v)) { sum += v; cnt++; }
        if (i >= len) { const o = src[i - len]; if (isNum(o)) { sum -= o; cnt--; } }
        if (i >= len - 1 && cnt === len) r[i] = sum / len;
      }
      return r;
    },
    ema(src, len) {
      const r = out(); const k = 2 / (len + 1); let prev = null; let seed = 0; let cnt = 0;
      for (let i = 0; i < n; i++) {
        const v = src[i];
        if (!isNum(v)) { r[i] = prev; continue; }
        if (prev === null) { seed += v; cnt++; if (cnt === len) { prev = seed / len; r[i] = prev; } continue; }
        prev = v * k + prev * (1 - k); r[i] = prev;
      }
      return r;
    },
    rma(src, len) {
      const r = out(); let prev = null; let seed = 0; let cnt = 0;
      for (let i = 0; i < n; i++) {
        const v = src[i];
        if (!isNum(v)) { r[i] = prev; continue; }
        if (prev === null) { seed += v; cnt++; if (cnt === len) { prev = seed / len; r[i] = prev; } continue; }
        prev = (prev * (len - 1) + v) / len; r[i] = prev;
      }
      return r;
    },
    wma(src, len) {
      const r = out(); const denom = (len * (len + 1)) / 2;
      for (let i = len - 1; i < n; i++) {
        let s = 0; let ok = true;
        for (let j = 0; j < len; j++) { const v = src[i - j]; if (!isNum(v)) { ok = false; break; } s += v * (len - j); }
        if (ok) r[i] = s / denom;
      }
      return r;
    },
    stdev(src, len) {
      const r = out(); const m = ta.sma(src, len);
      for (let i = len - 1; i < n; i++) {
        if (m[i] === null) continue; let s = 0;
        for (let j = 0; j < len; j++) { const d = src[i - j] - m[i]; s += d * d; }
        r[i] = Math.sqrt(s / len);
      }
      return r;
    },
    highest(src, len) {
      const r = out();
      for (let i = len - 1; i < n; i++) { let h = -Infinity; for (let j = 0; j < len; j++) if (src[i - j] > h) h = src[i - j]; r[i] = h; }
      return r;
    },
    lowest(src, len) {
      const r = out();
      for (let i = len - 1; i < n; i++) { let l = Infinity; for (let j = 0; j < len; j++) if (src[i - j] < l) l = src[i - j]; r[i] = l; }
      return r;
    },
    change(src, len = 1) {
      const r = out();
      for (let i = len; i < n; i++) if (isNum(src[i]) && isNum(src[i - len])) r[i] = src[i] - src[i - len];
      return r;
    },
    rsi(src, len = 14) {
      const up = out(); const dn = out();
      for (let i = 1; i < n; i++) { const d = src[i] - src[i - 1]; up[i] = Math.max(d, 0); dn[i] = Math.max(-d, 0); }
      const au = ta.rma(up, len); const ad = ta.rma(dn, len); const r = out();
      for (let i = 0; i < n; i++) {
        if (au[i] === null || ad[i] === null) continue;
        r[i] = ad[i] === 0 ? 100 : au[i] === 0 ? 0 : 100 - 100 / (1 + au[i] / ad[i]);
      }
      return r;
    },
    tr() {
      const r = out();
      for (let i = 0; i < n; i++) {
        const h = ctxData.high[i], l = ctxData.low[i];
        r[i] = i === 0 ? h - l : Math.max(h - l, Math.abs(h - ctxData.close[i - 1]), Math.abs(l - ctxData.close[i - 1]));
      }
      return r;
    },
    atr(len = 14) { return ta.rma(ta.tr(), len); },
    macd(src, fast = 12, slow = 26, signal = 9) {
      const f = ta.ema(src, fast); const s = ta.ema(src, slow); const m = out();
      for (let i = 0; i < n; i++) if (f[i] !== null && s[i] !== null) m[i] = f[i] - s[i];
      const sig = ta.ema(m, signal); const hist = out();
      for (let i = 0; i < n; i++) if (m[i] !== null && sig[i] !== null) hist[i] = m[i] - sig[i];
      return { macd: m, signal: sig, hist };
    },
    bb(src, len = 20, mult = 2) {
      const mid = ta.sma(src, len); const sd = ta.stdev(src, len); const upper = out(); const lower = out();
      for (let i = 0; i < n; i++) if (mid[i] !== null && sd[i] !== null) { upper[i] = mid[i] + mult * sd[i]; lower[i] = mid[i] - mult * sd[i]; }
      return { middle: mid, upper, lower };
    },
    vwap() {
      const r = out(); let pv = 0; let vv = 0; let day = -1;
      for (let i = 0; i < n; i++) {
        const d = Math.floor(ctxData.time[i] / 86400);
        if (d !== day) { day = d; pv = 0; vv = 0; }
        const tp = (ctxData.high[i] + ctxData.low[i] + ctxData.close[i]) / 3;
        pv += tp * ctxData.volume[i]; vv += ctxData.volume[i]; r[i] = vv ? pv / vv : tp;
      }
      return r;
    },
    crossover(a, b, i) {
      const av = Array.isArray(a), bv = Array.isArray(b);
      const a0 = av ? a[i] : a, a1 = av ? a[i - 1] : a, b0 = bv ? b[i] : b, b1 = bv ? b[i - 1] : b;
      return isNum(a0) && isNum(a1) && isNum(b0) && isNum(b1) && a0 > b0 && a1 <= b1;
    },
    crossunder(a, b, i) {
      const av = Array.isArray(a), bv = Array.isArray(b);
      const a0 = av ? a[i] : a, a1 = av ? a[i - 1] : a, b0 = bv ? b[i] : b, b1 = bv ? b[i - 1] : b;
      return isNum(a0) && isNum(a1) && isNum(b0) && isNum(b1) && a0 < b0 && a1 >= b1;
    },
  };
  return ta;
}

let ctxData = null;
const STYLES = ['solid', 'dotted', 'dashed'];
const str = (v, d) => (typeof v === 'string' && v.length < 200 ? v : d);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

self.onmessage = (ev) => {
  const { jobId, code, data, params } = ev.data;
  const t0 = Date.now();
  const n = data.time.length;
  ctxData = data;
  const result = { plots: [], markers: [], hlines: [], boxes: [], inputs: [], logs: [], error: null, durationMs: 0 };
  const PALETTE = ['#2962ff', '#ff9800', '#e91e63', '#00bcd4', '#8bc34a', '#9c27b0', '#ffeb3b'];
  const fmt = (a) => { try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch (e) { return String(a); } };
  const api = {
    candles: data.time.map((t, i) => ({ time: t, open: data.open[i], high: data.high[i], low: data.low[i], close: data.close[i], volume: data.volume[i] })),
    time: data.time, open: data.open, high: data.high, low: data.low, close: data.close, volume: data.volume,
    hl2: data.high.map((h, i) => (h + data.low[i]) / 2),
    hlc3: data.high.map((h, i) => (h + data.low[i] + data.close[i]) / 3),
    bar_count: n,
    ta: makeTa(n),
    na: (v) => v === null || v === undefined || Number.isNaN(v),
    nz: (v, d = 0) => (v === null || v === undefined || Number.isNaN(v) ? d : v),
    input(name, defaultValue) {
      name = String(name);
      const has = Object.prototype.hasOwnProperty.call(params, name) && typeof params[name] === typeof defaultValue;
      const value = has ? params[name] : defaultValue;
      if (!result.inputs.some((x) => x.name === name)) result.inputs.push({ name, defaultValue, value });
      return value;
    },
    plot(values, opts = {}) {
      if (!values || typeof values.length !== 'number') throw new Error('plot() espera un array de valores');
      const d = new Array(n);
      for (let i = 0; i < n; i++) { const v = values[i]; d[i] = typeof v === 'number' && isFinite(v) ? v : null; }
      const type = ['line', 'histogram', 'area'].includes(opts.type) ? opts.type : 'line';
      const p = {
        title: str(opts.title, 'Plot ' + (result.plots.length + 1)),
        type,
        color: str(opts.color, PALETTE[result.plots.length % PALETTE.length]),
        lineWidth: Math.min(4, Math.max(1, num(opts.lineWidth, 2))),
        pane: str(opts.pane, 'main'),
        style: STYLES.includes(opts.style) ? opts.style : 'solid',
        data: d,
      };
      if (Array.isArray(opts.colors)) p.colors = opts.colors.slice(0, n).map((c) => (typeof c === 'string' ? c : null));
      result.plots.push(p);
    },
    histogram(values, opts = {}) { api.plot(values, Object.assign({}, opts, { type: 'histogram' })); },
    hline(price, opts = {}) {
      if (!isFinite(price)) return;
      result.hlines.push({ price: +price, color: str(opts.color, '#787b86'), pane: str(opts.pane, 'main'), title: str(opts.title, ''), style: STYLES.includes(opts.style) ? opts.style : 'dashed' });
    },
    marker(index, opts = {}) {
      if (!(index >= 0 && index < n)) return;
      const pos = ['above', 'below', 'in'].includes(opts.position) ? opts.position : 'above';
      const shape = ['arrowUp', 'arrowDown', 'circle', 'square'].includes(opts.shape) ? opts.shape : (pos === 'below' ? 'arrowUp' : 'arrowDown');
      result.markers.push({ index: index | 0, position: pos, shape, color: str(opts.color, '#2962ff'), text: str(opts.text, '') });
    },
    buy(index, text = 'BUY', color = '#26a69a') { api.marker(index, { position: 'below', shape: 'arrowUp', color, text }); },
    sell(index, text = 'SELL', color = '#ef5350') { api.marker(index, { position: 'above', shape: 'arrowDown', color, text }); },
    box(o = {}) {
      const from = Math.max(0, Math.min(n - 1, num(o.from, 0) | 0));
      const to = Math.max(0, Math.min(n - 1, num(o.to, n - 1) | 0));
      if (!isFinite(o.top) || !isFinite(o.bottom)) return;
      result.boxes.push({ fromIndex: from, toIndex: to, top: +o.top, bottom: +o.bottom, color: str(o.color, '#2962ff'), fillColor: str(o.fill, 'rgba(41,98,255,0.1)'), label: str(o.label, ''), extend: !!o.extend });
    },
    log(...args) { if (result.logs.length < 200) result.logs.push(args.map(fmt).join(' ')); },
  };
  const fakeConsole = { log: api.log, info: api.log, warn: api.log, error: api.log };
  const names = Object.keys(api);
  // APIs del worker que se sombrean (quedan undefined dentro del script)
  const blocked = ['self', 'globalThis', 'postMessage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts',
    'indexedDB', 'caches', 'close', 'Worker', 'EventSource', 'BroadcastChannel', 'navigator', 'location', 'onmessage'];
  const shadow = blocked.filter((b) => !names.includes(b));
  try {
    const fn = new Function(...names, 'console', ...shadow, '"use strict";\n' + code);
    fn(...names.map((k) => api[k]), fakeConsole);
  } catch (e) {
    result.error = (e && e.message) ? e.name + ': ' + e.message : String(e);
  }
  if (result.plots.length > 30) result.plots.length = 30;
  if (result.markers.length > 3000) result.markers.length = 3000;
  if (result.boxes.length > 500) result.boxes = result.boxes.slice(-500);
  if (result.hlines.length > 50) result.hlines.length = 50;
  result.durationMs = Date.now() - t0;
  postMessage({ jobId, result });
};
`;
