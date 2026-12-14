/**
 * Memoria de los scripts entre ejecuciones (API `persist` del worker).
 * Se guarda por instancia de indicador, símbolo, temporalidad y ajustes, solo en este
 * dispositivo (atalaya:scriptState no se sube a la nube: son datos que se pueden recalcular).
 */
const KEY = 'atalaya:scriptState';
const MAX_ENTRIES = 40;

type Entry = { at: number; data: Record<string, unknown> };
let cache: Record<string, Entry> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function load(): Record<string, Entry> {
  if (cache) return cache;
  cache = {};
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') cache = parsed as Record<string, Entry>;
    }
  } catch {
    cache = {};
  }
  return cache;
}

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function scriptMemoryKey(instanceId: string, symbol: string, timeframe: string, params: unknown): string {
  return `${instanceId}|${symbol}|${timeframe}|${hash(JSON.stringify(params ?? {}))}`;
}

export function getScriptMemory(key: string): Record<string, unknown> {
  return load()[key]?.data ?? {};
}

export function setScriptMemory(key: string, data: Record<string, unknown>) {
  const all = load();
  all[key] = { at: Date.now(), data };
  const keys = Object.keys(all);
  if (keys.length > MAX_ENTRIES) {
    keys.sort((a, b) => all[a].at - all[b].at).slice(0, keys.length - MAX_ENTRIES).forEach((k) => delete all[k]);
  }
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      localStorage.setItem(KEY, JSON.stringify(load()));
    } catch {
      /* almacenamiento lleno: la memoria sigue viva mientras la página esté abierta */
    }
  }, 2000);
}
