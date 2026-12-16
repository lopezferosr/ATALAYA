/**
 * Velas cerradas guardadas en el dispositivo (IndexedDB) para oro, plata, divisas e índices.
 *
 * Sin proveedor de pago, el historial gratuito del oro (futuros de Yahoo + corrección a spot) y las
 * velas formadas en vivo con el precio spot no coinciden del todo, y cada recarga puede traer
 * valores algo distintos para las mismas velas. Eso hacía que las operaciones de los indicadores
 * se movieran. Aquí cada vela cerrada se guarda la primera vez que se ve y, desde entonces, se usa
 * siempre esa: lo que ya has visto en el gráfico no vuelve a cambiar.
 *
 * Solo se guardan velas reales (nunca las de ejemplo) y solo en este dispositivo.
 */
import type { Candle, Timeframe } from '@/types';
import { tfEnd } from '@/utils/timeframes';

const DB = 'atalaya-candles';
const STORE = 'closed';
const MAX_PER_KEY = 25_000;
/** el historial de Yahoo puede llegar con unos minutos de retraso: las últimas velas aún pueden cambiar */
const HISTORY_SETTLE_SEC = 20 * 60;

const mem = new Map<string, Map<number, Candle>>();
const loading = new Map<string, Promise<Map<number, Candle>>>();
let dbp: Promise<IDBDatabase | null> | null = null;

function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbp) {
    dbp = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbp;
}

async function load(key: string): Promise<Map<number, Candle>> {
  const hit = mem.get(key);
  if (hit) return hit;
  let p = loading.get(key);
  if (!p) {
    p = (async () => {
      const d = await db();
      let list: Candle[] = [];
      if (d) {
        list = await new Promise<Candle[]>((resolve) => {
          try {
            const req = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
            req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as Candle[]) : []);
            req.onerror = () => resolve([]);
          } catch {
            resolve([]);
          }
        });
      }
      const m = new Map<number, Candle>(list.map((c) => [c.time, c]));
      mem.set(key, m);
      return m;
    })().finally(() => loading.delete(key));
    loading.set(key, p);
  }
  return p;
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** guarda con un pequeño retraso para agrupar escrituras */
function save(key: string) {
  if (timers.has(key)) return;
  timers.set(key, setTimeout(async () => {
    timers.delete(key);
    const m = mem.get(key);
    const d = await db();
    if (!m || !d) return;
    let list = [...m.values()].sort((a, b) => a.time - b.time);
    if (list.length > MAX_PER_KEY) {
      list = list.slice(-MAX_PER_KEY);
      mem.set(key, new Map(list.map((c) => [c.time, c])));
    }
    try { d.transaction(STORE, 'readwrite').objectStore(STORE).put(list, key); } catch { /* sin espacio: se sigue sin guardar */ }
  }, 1500));
}

export const vaultKey = (symbol: string, tf: Timeframe) => `${symbol}|${tf}`;

/**
 * Junta el historial recién descargado con las velas guardadas: las que ya estaban guardadas
 * mandan (no cambian) y las cerradas nuevas se guardan. Devuelve la serie ordenada.
 */
export async function mergeWithVault(symbol: string, tf: Timeframe, candles: Candle[]): Promise<Candle[]> {
  if (candles.length === 0) return candles;
  const key = vaultKey(symbol, tf);
  let m: Map<number, Candle>;
  try { m = await load(key); } catch { return candles; }
  const settled = Date.now() / 1000 - HISTORY_SETTLE_SEC;
  const first = candles[0].time;
  const last = candles[candles.length - 1].time;
  let added = false;
  const out = new Map<number, Candle>();
  for (const c of candles) {
    const kept = m.get(c.time);
    if (kept) out.set(c.time, kept);
    else {
      out.set(c.time, c);
      if (tfEnd(c.time, tf) <= settled && Number.isFinite(c.close)) { m.set(c.time, c); added = true; }
    }
  }
  // velas guardadas dentro del tramo que el proveedor ya no trae (huecos): también se usan
  for (const [t, c] of m) if (t >= first && t <= last && !out.has(t)) out.set(t, c);
  if (added) save(key);
  return [...out.values()].sort((a, b) => a.time - b.time);
}

/** Vela que acaba de cerrar en vivo: se guarda tal como se vio (si no estaba ya) */
export function keepClosed(symbol: string, tf: Timeframe, c: Candle) {
  const key = vaultKey(symbol, tf);
  load(key).then((m) => {
    if (m.has(c.time) || !Number.isFinite(c.close)) return;
    m.set(c.time, { ...c });
    save(key);
  }).catch(() => { /* sin IndexedDB */ });
}

/** Borra todas las velas guardadas (Ajustes → Proveedores de datos) */
export async function clearVault(): Promise<void> {
  mem.clear();
  const d = await db();
  if (!d) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = d.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
