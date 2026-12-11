/**
 * Capturas del diario en IndexedDB (localStorage se quedaría corto: ~5 MB).
 * Clave = id de la entrada; valor = data URL JPEG.
 */
const DB = 'atalaya';
const STORE = 'shots';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const putShot = (id: string, dataUrl: string) => tx('readwrite', (s) => s.put(dataUrl, id)).then(() => undefined);
export const getShot = (id: string) => tx<string | undefined>('readonly', (s) => s.get(id) as IDBRequest<string | undefined>).catch(() => undefined);
export const deleteShot = (id: string) => tx('readwrite', (s) => s.delete(id)).then(() => undefined).catch(() => undefined);
