/**
 * Código fuente del Web Worker que ejecuta los scripts del usuario.
 * Se escribe como string para crear el worker desde un Blob: no tiene acceso
 * al DOM, ni a localStorage, ni a cookies de la página. Además, el código del
 * usuario se compila con `new Function` sombreando las APIs de red y mensajería
 * del worker, y el hilo principal lo termina si tarda demasiado.
 *
 * API (ver docs/scripts.md): series OHLCV como arrays, ta.*, input(), plot(),
 * hline(), marker()/buy()/sell(), box() y, al estilo Pine: request.security(),
 * label.new(), line.new(), box.new(), table.new(), bgcolor(), alert(),
 * alertcondition(), session(), color.*, fmt(), formatTime(), barstate, syminfo.
 *
 * Importante: no usar comillas invertidas ni "dólar-llave" aquí dentro (String.raw).
 */
export const SCRIPT_WORKER_SOURCE = String.raw`
'use strict';

const isNum = (v) => typeof v === 'number' && isFinite(v);

/** Indicadores técnicos sobre un conjunto de velas d (arrays) de longitud n */
function makeTa(n, d) {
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
        for (let j = 0; j < len; j++) { const dd = src[i - j] - m[i]; s += dd * dd; }
        r[i] = Math.sqrt(s / len);
      }
      return r;
    },
    highest(src, len) {
      if (typeof src === 'number') { len = src; src = d.high; }
      const r = out();
      for (let i = len - 1; i < n; i++) {
        let h = -Infinity;
        for (let j = 0; j < len; j++) { const v = src[i - j]; if (isNum(v) && v > h) h = v; }
        r[i] = h === -Infinity ? null : h;
      }
      return r;
    },
    lowest(src, len) {
      if (typeof src === 'number') { len = src; src = d.low; }
      const r = out();
      for (let i = len - 1; i < n; i++) {
        let l = Infinity;
        for (let j = 0; j < len; j++) { const v = src[i - j]; if (isNum(v) && v < l) l = v; }
        r[i] = l === Infinity ? null : l;
      }
      return r;
    },
    change(src, len = 1) {
      const r = out();
      for (let i = len; i < n; i++) if (isNum(src[i]) && isNum(src[i - len])) r[i] = src[i] - src[i - len];
      return r;
    },
    rsi(src, len = 14) {
      const up = out(); const dn = out();
      for (let i = 1; i < n; i++) {
        if (!isNum(src[i]) || !isNum(src[i - 1])) continue;
        const dd = src[i] - src[i - 1]; up[i] = Math.max(dd, 0); dn[i] = Math.max(-dd, 0);
      }
      const au = ta.rma(up, len); const ad = ta.rma(dn, len); const r = out();
      for (let i = 0; i < n; i++) {
        if (au[i] === null || ad[i] === null || !isNum(src[i])) continue;
        r[i] = ad[i] === 0 ? 100 : au[i] === 0 ? 0 : 100 - 100 / (1 + au[i] / ad[i]);
      }
      return r;
    },
    tr() {
      const r = out();
      for (let i = 0; i < n; i++) {
        const h = d.high[i], l = d.low[i];
        r[i] = i === 0 ? h - l : Math.max(h - l, Math.abs(h - d.close[i - 1]), Math.abs(l - d.close[i - 1]));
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
        const dd = Math.floor(d.time[i] / 86400);
        if (dd !== day) { day = dd; pv = 0; vv = 0; }
        const tp = (d.high[i] + d.low[i] + d.close[i]) / 3;
        const v = d.volume[i] || 0;
        pv += tp * v; vv += v; r[i] = vv ? pv / vv : tp;
      }
      return r;
    },
    /** DMI como en Pine: { plus, minus, adx } */
    dmi(diLen = 14, adxLen = 14) {
      const pdm = out(); const mdm = out();
      for (let i = 1; i < n; i++) {
        const up = d.high[i] - d.high[i - 1]; const dn = d.low[i - 1] - d.low[i];
        pdm[i] = up > dn && up > 0 ? up : 0; mdm[i] = dn > up && dn > 0 ? dn : 0;
      }
      const trur = ta.rma(ta.tr(), diLen); const ps = ta.rma(pdm, diLen); const ms = ta.rma(mdm, diLen);
      const plus = out(); const minus = out(); const dx = out();
      for (let i = 0; i < n; i++) {
        if (!isNum(trur[i]) || !isNum(ps[i]) || !isNum(ms[i]) || trur[i] === 0) continue;
        plus[i] = 100 * ps[i] / trur[i]; minus[i] = 100 * ms[i] / trur[i];
        const s = plus[i] + minus[i];
        dx[i] = Math.abs(plus[i] - minus[i]) / (s === 0 ? 1 : s);
      }
      const ax = ta.rma(dx, adxLen); const adx = ax.map((v) => (v === null ? null : 100 * v));
      return { plus, minus, adx };
    },
    /** Supertrend como en Pine: { value, direction } (direction -1 = alcista, 1 = bajista) */
    supertrend(factor = 3, atrLen = 10) {
      const atr = ta.atr(atrLen); const value = out(); const direction = out();
      let pUp = null, pLo = null, pSt = null;
      for (let i = 0; i < n; i++) {
        if (!isNum(atr[i])) continue;
        const src = (d.high[i] + d.low[i]) / 2;
        let up = src + factor * atr[i]; let lo = src - factor * atr[i];
        const pc = i > 0 ? d.close[i - 1] : d.close[i];
        if (pLo !== null) lo = lo > pLo || pc < pLo ? lo : pLo;
        if (pUp !== null) up = up < pUp || pc > pUp ? up : pUp;
        let dir;
        if (pSt === null) dir = 1;
        else if (pSt === pUp) dir = d.close[i] > up ? -1 : 1;
        else dir = d.close[i] < lo ? 1 : -1;
        const st = dir === -1 ? lo : up;
        value[i] = st; direction[i] = dir; pUp = up; pLo = lo; pSt = st;
      }
      return { value, direction };
    },
    /** Pivote alto confirmado: valor en la vela i = máximo de la vela i-right si es pivote */
    pivothigh(src, left, right) {
      if (typeof src === 'number') { right = left; left = src; src = d.high; }
      const r = out();
      for (let i = left + right; i < n; i++) {
        const c = i - right; const v = src[c]; if (!isNum(v)) continue; let ok = true;
        for (let j = 1; j <= left && ok; j++) if (!(v > src[c - j])) ok = false;
        for (let j = 1; j <= right && ok; j++) if (!(v >= src[c + j])) ok = false;
        if (ok) r[i] = v;
      }
      return r;
    },
    pivotlow(src, left, right) {
      if (typeof src === 'number') { right = left; left = src; src = d.low; }
      const r = out();
      for (let i = left + right; i < n; i++) {
        const c = i - right; const v = src[c]; if (!isNum(v)) continue; let ok = true;
        for (let j = 1; j <= left && ok; j++) if (!(v < src[c - j])) ok = false;
        for (let j = 1; j <= right && ok; j++) if (!(v <= src[c + j])) ok = false;
        if (ok) r[i] = v;
      }
      return r;
    },
    /** Velas desde la última vez que cond fue true (null si nunca) */
    barssince(cond) {
      const r = out(); let last = -1;
      for (let i = 0; i < n; i++) { if (cond[i]) last = i; r[i] = last < 0 ? null : i - last; }
      return r;
    },
    /** Valor de src la occ-ésima vez más reciente que cond fue true */
    valuewhen(cond, src, occ = 0) {
      const r = out(); const hits = [];
      for (let i = 0; i < n; i++) {
        if (cond[i]) hits.push(src[i]);
        r[i] = hits.length > occ ? hits[hits.length - 1 - occ] : null;
      }
      return r;
    },
    stoch(src, hi, lo, len) {
      const hh = ta.highest(hi, len); const ll = ta.lowest(lo, len); const r = out();
      for (let i = 0; i < n; i++) {
        if (!isNum(src[i]) || hh[i] === null || ll[i] === null) continue;
        const rg = hh[i] - ll[i]; r[i] = rg === 0 ? null : 100 * (src[i] - ll[i]) / rg;
      }
      return r;
    },
    percentile_linear_interpolation(src, len, pct) {
      const r = out();
      for (let i = len - 1; i < n; i++) {
        const w = []; for (let j = 0; j < len; j++) { const v = src[i - j]; if (isNum(v)) w.push(v); }
        if (w.length < len) continue;
        w.sort((a, b) => a - b);
        const pos = (pct / 100) * (len - 1); const lo = Math.floor(pos); const hi = Math.ceil(pos);
        r[i] = w[lo] + (w[hi] - w[lo]) * (pos - lo);
      }
      return r;
    },
    /** Con i: booleano en esa vela. Sin i: array de booleanos. */
    crossover(a, b, i) {
      if (i === undefined) { const r = new Array(n).fill(false); for (let k = 1; k < n; k++) r[k] = ta.crossover(a, b, k); return r; }
      const av = Array.isArray(a), bv = Array.isArray(b);
      const a0 = av ? a[i] : a, a1 = av ? a[i - 1] : a, b0 = bv ? b[i] : b, b1 = bv ? b[i - 1] : b;
      return isNum(a0) && isNum(a1) && isNum(b0) && isNum(b1) && a0 > b0 && a1 <= b1;
    },
    crossunder(a, b, i) {
      if (i === undefined) { const r = new Array(n).fill(false); for (let k = 1; k < n; k++) r[k] = ta.crossunder(a, b, k); return r; }
      const av = Array.isArray(a), bv = Array.isArray(b);
      const a0 = av ? a[i] : a, a1 = av ? a[i - 1] : a, b0 = bv ? b[i] : b, b1 = bv ? b[i - 1] : b;
      return isNum(a0) && isNum(a1) && isNum(b0) && isNum(b1) && a0 < b0 && a1 >= b1;
    },
  };
  return ta;
}

// ── Temporalidades ──
const UNIT_S = { m: 60, h: 3600, D: 86400, W: 604800, M: 2592000 };
/** Acepta formato Pine ("15", "60", "240", "D", "W") o de Atalaya ("15m", "4h", "1D") */
function normTf(tf) {
  tf = String(tf).trim();
  if (/^\d+$/.test(tf)) {
    const m = Number(tf);
    if (m % 1440 === 0) return (m / 1440) + 'D';
    if (m % 60 === 0) return (m / 60) + 'h';
    return m + 'm';
  }
  if (/^[DWM]$/.test(tf)) return '1' + tf;
  const p = /^(\d+)([DWM])$/.exec(tf); if (p) return tf;
  if (/^\d+S$/.test(tf)) return '1m';
  return tf;
}
function tfSecOf(tf) {
  const p = /^(\d+)(m|h|D|W|M)$/.exec(normTf(tf));
  return p ? Number(p[1]) * UNIT_S[p[2]] : 60;
}

// ── Sesiones y zonas horarias ──
const offCache = new Map();
/** Desfase (minutos) de la zona horaria tz respecto a UTC en el instante t (s) */
function tzOffset(t, tz) {
  if (!tz || tz === 'UTC' || tz === 'GMT') return 0;
  const m = /^(?:UTC|GMT)([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(tz);
  if (m) return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
  const key = tz + '|' + Math.floor(t / 3600);
  let v = offCache.get(key);
  if (v !== undefined) return v;
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const parts = {}; f.formatToParts(new Date(t * 1000)).forEach((p) => { parts[p.type] = p.value; });
    const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
    v = Math.round((asUtc - Math.floor(t / 60) * 60000) / 60000);
  } catch (e) { v = 0; }
  if (offCache.size > 20000) offCache.clear();
  offCache.set(key, v);
  return v;
}
/** true si el instante t (s) está dentro de la sesión "HHMM-HHMM" (admite cruzar medianoche) */
function inSessionAt(t, spec, tz) {
  const m = /^(\d{2})(\d{2})-(\d{2})(\d{2})/.exec(String(spec || ''));
  if (!m) return false;
  const a = Number(m[1]) * 60 + Number(m[2]); const b = Number(m[3]) * 60 + Number(m[4]);
  const local = Math.floor(t / 60) + tzOffset(t, tz);
  const mod = ((local % 1440) + 1440) % 1440;
  if (a === b) return true;
  return a < b ? mod >= a && mod < b : mod >= a || mod < b;
}
const pad2 = (x) => (x < 10 ? '0' : '') + x;
/** Formatea un instante (s) con dd, MM, yyyy, yy, HH, mm, ss en la zona tz */
function formatTime(t, fmt, tz) {
  if (!isNum(t)) return '';
  const dt = new Date((t + tzOffset(t, tz || 'UTC') * 60) * 1000);
  return String(fmt || 'dd/MM HH:mm')
    .replace('yyyy', String(dt.getUTCFullYear())).replace('yy', String(dt.getUTCFullYear()).slice(2))
    .replace('dd', pad2(dt.getUTCDate())).replace('MM', pad2(dt.getUTCMonth() + 1))
    .replace('HH', pad2(dt.getUTCHours())).replace('mm', pad2(dt.getUTCMinutes())).replace('ss', pad2(dt.getUTCSeconds()));
}
/** Formato numérico estilo Pine: "#" "#.0" "#.00" "#.##" */
function fmtNum(x, pattern) {
  if (!isNum(x)) return 'NaN';
  const p = String(pattern === undefined ? '#.##' : pattern);
  const dot = p.indexOf('.');
  const dec = dot < 0 ? '' : p.slice(dot + 1);
  const minD = (dec.match(/0/g) || []).length; const maxD = dec.length;
  let s = x.toFixed(maxD);
  if (maxD > minD && s.indexOf('.') >= 0) {
    s = s.replace(/0+$/, '');
    const cur = s.length - s.indexOf('.') - 1;
    if (cur < minD) s = s + '0'.repeat(minD - cur);
    if (s.endsWith('.')) s = s.slice(0, -1);
  }
  if (s === '-0') s = '0';
  return s;
}

// ── Colores (paleta de TradingView) ──
const NAMED = {
  aqua: '#00BCD4', black: '#363A45', blue: '#2962FF', fuchsia: '#E040FB', gray: '#787B86', green: '#4CAF50',
  lime: '#00E676', maroon: '#880E4F', navy: '#311B92', olive: '#808000', orange: '#FF9800', purple: '#9C27B0',
  red: '#F23645', silver: '#B2B5BE', teal: '#089981', white: '#FFFFFF', yellow: '#FDD835',
};
function parseColor(c) {
  if (typeof c !== 'string') return null;
  if (NAMED[c]) c = NAMED[c];
  let m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16), 1];
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), m[2] ? parseInt(m[2], 16) / 255 : 1];
  m = /^rgba?\(([^)]+)\)$/i.exec(c);
  if (m) { const p = m[1].split(',').map((x) => Number(x.trim())); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
  return null;
}
const colorApi = Object.assign({}, NAMED, {
  /** color.new(c, transparencia 0-100) como en Pine */
  new(c, transp = 0) {
    const p = parseColor(c); if (!p) return c;
    const a = Math.max(0, Math.min(1, p[3] * (1 - (Number(transp) || 0) / 100)));
    return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + Number(a.toFixed(3)) + ')';
  },
  rgb(r, g, b, transp = 0) { return 'rgba(' + r + ',' + g + ',' + b + ',' + Number((1 - transp / 100).toFixed(3)) + ')'; },
});
const cstr = (v, d) => (v === null ? null : typeof v === 'string' && v.length < 64 ? v : d);

const STYLES = ['solid', 'dotted', 'dashed'];
const str = (v, d) => (typeof v === 'string' && v.length < 200 ? v : d);
const text = (v) => (typeof v === 'string' ? v.slice(0, 2000) : v === null || v === undefined ? '' : String(v));
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const SIZES = ['tiny', 'small', 'normal', 'large', 'huge', 'auto'];

function seriesCtx(d) {
  const n = d.time.length;
  return {
    time: d.time, open: d.open, high: d.high, low: d.low, close: d.close, volume: d.volume,
    hl2: d.high.map((h, i) => (h + d.low[i]) / 2),
    hlc3: d.high.map((h, i) => (h + d.low[i] + d.close[i]) / 3),
    ohlc4: d.high.map((h, i) => (d.open[i] + h + d.low[i] + d.close[i]) / 4),
    bar_count: n,
    ta: makeTa(n, d),
  };
}

self.onmessage = (ev) => {
  const { jobId, code, data, params } = ev.data;
  const ctx = ev.data.ctx || {};
  const t0 = Date.now();
  const n = data.time.length;
  const tfSec = num(ctx.tfSec, n > 1 ? data.time[n - 1] - data.time[n - 2] : 60);
  const result = {
    plots: [], markers: [], hlines: [], boxes: [], inputs: [], logs: [], error: null, durationMs: 0,
    labels: [], lines: [], drawBoxes: [], tables: [], bgcolors: [], alerts: [], alertConditions: [], requests: [], strategy: [],
  };
  const PALETTE = ['#2962ff', '#ff9800', '#e91e63', '#00bcd4', '#8bc34a', '#9c27b0', '#ffeb3b'];
  const fmt = (a) => { try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch (e) { return String(a); } };
  const base = seriesCtx(data);
  const htf = ctx.htf || {};
  const requested = new Set();
  const lastClosed = !!ctx.lastClosed;
  // Memoria persistente entre ejecuciones (solo en el gráfico en vivo; null en replay y probador)
  let persist = null;
  try { persist = ctx.persist && typeof ctx.persist === 'object' ? JSON.parse(JSON.stringify(ctx.persist)) : null; } catch (e) { persist = null; }

  /** índice de vela (puede ser futuro o pasado) → tiempo */
  const idxToTime = (i) => {
    i = Math.round(Number(i));
    if (!isFinite(i) || n === 0) return null;
    if (i >= 0 && i < n) return data.time[i];
    if (i >= n) return data.time[n - 1] + (i - n + 1) * tfSec;
    return data.time[0] + i * tfSec;
  };
  const toTime = (x, xloc) => (xloc === 'time' || xloc === 'bar_time' ? (isNum(x) ? (x > 1e11 ? Math.round(x / 1000) : x) : null) : idxToTime(x));

  // ── Objetos de dibujo con actualización (estilo label/line/box de Pine) ──
  const objs = { label: [], line: [], box: [] };
  const handle = (kind, props) => {
    const o = Object.assign({ _deleted: false }, props);
    o.delete = () => { o._deleted = true; };
    o.set = (p) => { Object.assign(o, p); return o; };
    objs[kind].push(o);
    if (objs[kind].length > 5000) objs[kind] = objs[kind].filter((x) => !x._deleted);
    return o;
  };
  const del = (o) => { if (o && typeof o.delete === 'function') o.delete(); };

  const labelApi = {
    /** label.new({ x, y, text, style: 'up'|'down'|'left'|'right'|'center'|'none', color, textColor, size, align, xloc }) */
    new(o = {}) { return handle('label', o); },
    delete: del,
  };
  const lineApi = {
    /** line.new({ x1, y1, x2, y2, color, width, style, extend: 'none'|'right'|'left'|'both', xloc }) */
    new(o = {}) { return handle('line', o); },
    delete: del,
  };
  const tables = [];
  const tableApi = {
    /** table.new('top_right', { bgColor, borderColor, frameColor }) → t.cell(col, row, text, { color, bg, size, align }) */
    new(position = 'top_right', o = {}) {
      const t = { position: String(position), bgColor: o.bgColor, frameColor: o.frameColor, cells: {}, _deleted: false };
      t.cell = (col, row, txt, c = {}) => { t.cells[(row | 0) + ':' + (col | 0)] = { row: row | 0, col: col | 0, text: text(txt), c }; return t; };
      t.clear = () => { t.cells = {}; return t; };
      t.delete = () => { t._deleted = true; };
      tables.push(t);
      return t;
    },
    delete: del,
  };

  // ── Datos de otras temporalidades (sin repintado) ──
  const security = (tf, fn, opts = {}) => {
    const ntf = normTf(tf);
    const off = num(opts.offset, 1);
    let src;
    const same = tfSecOf(ntf) <= tfSec;
    if (same) src = data;
    else if (htf[ntf]) src = htf[ntf];
    else { requested.add(ntf); src = { time: [], open: [], high: [], low: [], close: [], volume: [] }; }
    const sctx = same ? base : seriesCtx(src);
    const raw = typeof fn === 'function' ? fn(sctx) : sctx[fn || 'close'];
    // vela HTF que contiene cada vela del gráfico
    const map = new Int32Array(n);
    const hn = src.time.length; let j = -1;
    for (let i = 0; i < n; i++) {
      if (same) { map[i] = i; continue; }
      while (j + 1 < hn && src.time[j + 1] <= data.time[i]) j++;
      map[i] = j;
    }
    const align = (arr) => {
      const r = new Array(n);
      for (let i = 0; i < n; i++) { const k = map[i] - off; const v = k >= 0 && map[i] >= 0 ? arr[k] : null; r[i] = v === undefined ? null : v; }
      return r;
    };
    if (Array.isArray(raw)) {
      if (raw.length > 0 && raw.every((x) => Array.isArray(x))) return raw.map(align);
      return align(raw);
    }
    if (raw && typeof raw === 'object') { const o = {}; for (const k of Object.keys(raw)) o[k] = Array.isArray(raw[k]) ? align(raw[k]) : raw[k]; return o; }
    return align([]);
  };

  const api = Object.assign({}, base, {
    candles: data.time.map((t, i) => ({ time: t, open: data.open[i], high: data.high[i], low: data.low[i], close: data.close[i], volume: data.volume[i] })),
    na: (v) => v === null || v === undefined || Number.isNaN(v),
    nz: (v, dflt = 0) => (v === null || v === undefined || Number.isNaN(v) ? dflt : v),
    /**
     * input(nombre, valorPorDefecto, { group, options, min, max, step, inline, tooltip, type: 'color'|'session'|'time'|'timeframe' })
     */
    input(name, defaultValue, o = {}) {
      name = String(name);
      const has = Object.prototype.hasOwnProperty.call(params, name) && typeof params[name] === typeof defaultValue;
      let value = has ? params[name] : defaultValue;
      if (Array.isArray(o.options) && !o.options.includes(value)) value = defaultValue;
      if (typeof value === 'number') {
        if (isNum(o.min) && value < o.min) value = o.min;
        if (isNum(o.max) && value > o.max) value = o.max;
      }
      if (!result.inputs.some((x) => x.name === name)) {
        const def = { name, defaultValue, value };
        if (typeof o.group === 'string') def.group = o.group.slice(0, 80);
        if (typeof o.inline === 'string') def.inline = o.inline.slice(0, 40);
        if (typeof o.tooltip === 'string') def.tooltip = o.tooltip.slice(0, 400);
        if (Array.isArray(o.options)) def.options = o.options.slice(0, 50).map(String);
        if (isNum(o.min)) def.min = o.min;
        if (isNum(o.max)) def.max = o.max;
        if (isNum(o.step)) def.step = o.step;
        if (['color', 'session', 'time', 'timeframe', 'int'].includes(o.type)) def.kind = o.type;
        result.inputs.push(def);
      }
      return value;
    },
    plot(values, opts = {}) {
      if (!values || typeof values.length !== 'number') throw new Error('plot() espera un array de valores');
      const dd = new Array(n);
      for (let i = 0; i < n; i++) { const v = values[i]; dd[i] = typeof v === 'number' && isFinite(v) ? v : null; }
      const type = ['line', 'histogram', 'area'].includes(opts.type) ? opts.type : 'line';
      const p = {
        title: str(opts.title, 'Plot ' + (result.plots.length + 1)),
        type,
        color: str(opts.color, PALETTE[result.plots.length % PALETTE.length]),
        lineWidth: Math.min(4, Math.max(1, num(opts.lineWidth, 2))),
        pane: str(opts.pane, 'main'),
        style: STYLES.includes(opts.style) ? opts.style : 'solid',
        data: dd,
      };
      if (opts.display === false || opts.display === 'none') p.hidden = true;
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
    /**
     * Operaciones para el probador de estrategias (como strategy.* de Pine):
     *   strategy.entry(i, 'long' | 'short', { price, sl, tp, nextOpen, comment })
     *   strategy.close(i, { price, fraction, comment })  fraction = parte del tamaño inicial (0-1); sin ella, cierra todo
     * Sin price, la entrada va al cierre de la vela i (o a la apertura de la siguiente con nextOpen).
     */
    strategy: {
      entry(index, side, o = {}) {
        index = index | 0;
        if (!(index >= 0 && index < n) || result.strategy.length >= 6000) return;
        const sd = side === 'long' || side === 1 || side === 'buy' ? 'long' : side === 'short' || side === -1 || side === 'sell' ? 'short' : null;
        if (!sd) return;
        const ev = { type: 'entry', index, side: sd, nextOpen: !!o.nextOpen, comment: str(o.comment, '') };
        if (isNum(o.price)) ev.price = +o.price;
        if (isNum(o.sl)) ev.sl = +o.sl;
        if (isNum(o.tp)) ev.tp = +o.tp;
        result.strategy.push(ev);
      },
      close(index, o = {}) {
        index = index | 0;
        if (!(index >= 0 && index < n) || result.strategy.length >= 6000) return;
        const ev = { type: 'close', index, comment: str(o.comment, '') };
        if (isNum(o.price)) ev.price = +o.price;
        if (isNum(o.fraction) && o.fraction > 0 && o.fraction < 1) ev.fraction = +o.fraction;
        result.strategy.push(ev);
      },
    },
    buy(index, txt = 'BUY', color = '#26a69a') { api.marker(index, { position: 'below', shape: 'arrowUp', color, text: txt }); },
    sell(index, txt = 'SELL', color = '#ef5350') { api.marker(index, { position: 'above', shape: 'arrowDown', color, text: txt }); },
    box: Object.assign(function box(o = {}) {
      const from = Math.max(0, Math.min(n - 1, num(o.from, 0) | 0));
      const to = Math.max(0, Math.min(n - 1, num(o.to, n - 1) | 0));
      if (!isFinite(o.top) || !isFinite(o.bottom)) return;
      result.boxes.push({ fromIndex: from, toIndex: to, top: +o.top, bottom: +o.bottom, color: str(o.color, '#2962ff'), fillColor: str(o.fill, 'rgba(41,98,255,0.1)'), label: str(o.label, ''), extend: !!o.extend });
    }, {
      /** box.new({ left, top, right, bottom, borderColor, borderWidth, borderStyle, bgColor, text, textColor, textSize, textHAlign, textVAlign, extend, xloc }) */
      new(o = {}) { return handle('box', o); },
      delete: del,
    }),
    label: labelApi,
    line: lineApi,
    table: tableApi,
    /** Color de fondo por vela: array de colores (null = sin color) */
    bgcolor(colors) {
      if (!colors || typeof colors.length !== 'number') return;
      let cur = null; let from = 0;
      const flush = (to) => { if (cur && result.bgcolors.length < 3000) result.bgcolors.push({ from: data.time[from], to: data.time[to], color: cur }); };
      for (let i = 0; i < n; i++) {
        const c = typeof colors[i] === 'string' ? colors[i] : null;
        if (c !== cur) { flush(i - 1); cur = c; from = i; }
      }
      flush(n - 1);
    },
    /** alert(mensaje, { index, freq: 'bar' (en cuanto ocurre) | 'close' (al cierre de la vela) }) */
    alert(message, o = {}) {
      const index = num(o.index, n - 1) | 0;
      if (index < n - 3 || index >= n) return;
      if (result.alerts.length < 50) result.alerts.push({ index, time: data.time[index], message: text(message).slice(0, 1500), freq: o.freq === 'close' ? 'close' : 'bar' });
    },
    /** alertcondition(título, arrayDeBooleanos, mensaje): aparece como condición en las alertas */
    alertcondition(title, cond, message = '') {
      if (!cond || typeof cond.length !== 'number') return;
      const hits = [];
      for (let i = Math.max(0, n - 3); i < n; i++) if (cond[i]) hits.push(data.time[i]);
      if (result.alertConditions.length < 30) result.alertConditions.push({ title: str(title, 'Condición'), message: text(message).slice(0, 500), hits });
    },
    request: { security },
    security,
    /** session(i, 'HHMM-HHMM', zona) → true si la vela i abre dentro de la sesión */
    session: (i, spec, tz = 'UTC') => inSessionAt(data.time[i], spec, tz),
    inSession: (t, spec, tz = 'UTC') => inSessionAt(t, spec, tz),
    formatTime,
    fmt: fmtNum,
    color: colorApi,
    barstate: {
      isconfirmed: (i) => i < n - 1 || lastClosed,
      islast: (i) => i === n - 1,
      last_bar_closed: lastClosed,
    },
    syminfo: { ticker: String(ctx.symbol || ''), mintick: num(ctx.mintick, 0.01), precision: num(ctx.precision, 2) },
    timeframe: { period: String(ctx.timeframe || ''), seconds: tfSec, isintraday: tfSec < 86400, in_seconds: tfSecOf },
    idxToTime,
    /** persist: objeto que se conserva entre ejecuciones del mismo indicador en el mismo gráfico
     *  (por símbolo, temporalidad y ajustes). null en el replay y en el probador. */
    persist,
    /** shift(arr, k): la serie desplazada k velas (arr[i - k]), como arr[k] en Pine */
    shift: (arr, k = 1) => arr.map((_, i) => (i - k >= 0 && i - k < arr.length ? arr[i - k] : null)),
    log(...args) { if (result.logs.length < 200) result.logs.push(args.map(fmt).join(' ')); },
  });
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

  // ── Serialización de los objetos de dibujo ──
  const last = (arr, max) => { const a = arr.filter((o) => !o._deleted); return a.length > max ? a.slice(-max) : a; };
  for (const o of last(objs.label, 500)) {
    const t = toTime(o.x, o.xloc); if (t === null || !isNum(o.y)) continue;
    result.labels.push({
      time: t, price: +o.y, text: text(o.text).slice(0, 600),
      style: ['up', 'down', 'left', 'right', 'center', 'none'].includes(o.style) ? o.style : 'down',
      color: cstr(o.color, '#2962ff'), textColor: cstr(o.textColor, '#ffffff'),
      size: SIZES.includes(o.size) ? o.size : 'small', align: ['left', 'center', 'right'].includes(o.align) ? o.align : 'center',
    });
  }
  for (const o of last(objs.line, 500)) {
    const t1 = toTime(o.x1, o.xloc); const t2 = toTime(o.x2, o.xloc);
    if (t1 === null || t2 === null || !isNum(o.y1) || !isNum(o.y2)) continue;
    result.lines.push({
      t1, t2, p1: +o.y1, p2: +o.y2, color: cstr(o.color, '#2962ff'), width: Math.min(6, Math.max(1, num(o.width, 1))),
      style: STYLES.includes(o.style) ? o.style : 'solid', extend: ['left', 'right', 'both'].includes(o.extend) ? o.extend : 'none',
    });
  }
  for (const o of last(objs.box, 500)) {
    const t1 = toTime(o.left, o.xloc); const t2 = toTime(o.right, o.xloc);
    if (t1 === null || t2 === null || !isNum(o.top) || !isNum(o.bottom)) continue;
    result.drawBoxes.push({
      t1, t2, top: Math.max(+o.top, +o.bottom), bottom: Math.min(+o.top, +o.bottom),
      borderColor: cstr(o.borderColor, '#2962ff'), borderWidth: Math.min(4, Math.max(0, num(o.borderWidth, 1))),
      borderStyle: STYLES.includes(o.borderStyle) ? o.borderStyle : 'solid', bgColor: cstr(o.bgColor, 'rgba(41,98,255,0.12)'),
      text: text(o.text).slice(0, 300), textColor: cstr(o.textColor, '#787b86'), textSize: SIZES.includes(o.textSize) ? o.textSize : 'small',
      textHAlign: ['left', 'center', 'right'].includes(o.textHAlign) ? o.textHAlign : 'center',
      textVAlign: ['top', 'center', 'bottom'].includes(o.textVAlign) ? o.textVAlign : 'center',
      extend: o.extend === 'right' || o.extend === true ? 'right' : 'none',
    });
  }
  for (const t of tables) {
    if (t._deleted) continue;
    const cells = Object.values(t.cells);
    if (cells.length === 0) continue;
    const rows = Math.min(60, Math.max(...cells.map((c) => c.row)) + 1);
    const cols = Math.min(12, Math.max(...cells.map((c) => c.col)) + 1);
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const cell = t.cells[r + ':' + c];
        row.push(cell ? {
          text: cell.text.slice(0, 300), color: cstr(cell.c.color, null), bg: cstr(cell.c.bg, null),
          size: SIZES.includes(cell.c.size) ? cell.c.size : null, align: ['left', 'center', 'right'].includes(cell.c.align) ? cell.c.align : null,
        } : null);
      }
      if (row.some((x) => x && x.text)) grid.push(row);
    }
    if (grid.length === 0) continue;
    result.tables.push({
      position: ['top_left', 'top_center', 'top_right', 'middle_left', 'middle_right', 'bottom_left', 'bottom_center', 'bottom_right'].includes(t.position) ? t.position : 'top_right',
      bgColor: cstr(t.bgColor, null), frameColor: cstr(t.frameColor, null), rows: grid,
    });
    if (result.tables.length >= 4) break;
  }
  result.requests = [...requested];
  if (persist) {
    try {
      const js = JSON.stringify(persist);
      if (js.length <= 200000) result.persist = JSON.parse(js);
      else result.logs.push('persist supera 200 KB: no se guarda');
    } catch (e) { result.logs.push('persist no es serializable: no se guarda'); }
  }

  if (result.plots.length > 30) result.plots.length = 30;
  if (result.markers.length > 3000) result.markers.length = 3000;
  if (result.boxes.length > 500) result.boxes = result.boxes.slice(-500);
  if (result.hlines.length > 50) result.hlines.length = 50;
  result.durationMs = Date.now() - t0;
  postMessage({ jobId, result });
};
`;
