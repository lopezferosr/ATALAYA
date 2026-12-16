/**
 * Copia de seguridad de Atalaya: todo lo guardado en localStorage (claves `atalaya:*`)
 * y, si se pide, las capturas del diario (IndexedDB «atalaya» / «shots»).
 */
import { queueCloudUpload } from '@/services/cloudSync';

export interface BackupFile {
  app: 'atalaya';
  version: 1;
  exportedAt: string;
  data: Record<string, string>;
  shots?: Record<string, string>;
}

const PREFIX = 'atalaya:';
const DB = 'atalaya';
const STORE = 'shots';

async function dbExists(): Promise<boolean> {
  try {
    if (!('databases' in indexedDB)) return true;
    return (await indexedDB.databases()).some((d) => d.name === DB);
  } catch {
    return false;
  }
}

function openDb(version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = version ? indexedDB.open(DB, version) : indexedDB.open(DB);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readShots(): Promise<Record<string, string>> {
  if (!(await dbExists())) return {};
  const db = await openDb();
  if (!db.objectStoreNames.contains(STORE)) return {};
  return new Promise((resolve, reject) => {
    const out: Record<string, string> = {};
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const cur = req.result;
      if (!cur) return resolve(out);
      if (typeof cur.value === 'string') out[String(cur.key)] = cur.value;
      cur.continue();
    };
    req.onerror = () => reject(req.error);
  });
}

async function writeShots(shots: Record<string, string>) {
  const db = await openDb(1);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const st = tx.objectStore(STORE);
    for (const [k, v] of Object.entries(shots)) if (typeof v === 'string' && v.startsWith('data:image/')) st.put(v, k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Claves y credenciales de proveedores: solo se exportan si el usuario lo pide */
const SECRET_SETTINGS = ['twelveDataApiKey', 'oandaToken', 'capitalKey', 'capitalLogin', 'capitalPassword'];

export async function createBackup(opts: { includeApiKey: boolean; includeShots: boolean }): Promise<BackupFile> {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(PREFIX) || k === 'atalaya:scriptState' || k === 'atalaya:spotBasis') continue;
    let v = localStorage.getItem(k) ?? '';
    if (k === 'atalaya:settings' && !opts.includeApiKey) {
      try {
        const s = JSON.parse(v) as Record<string, unknown>;
        for (const f of SECRET_SETTINGS) s[f] = '';
        v = JSON.stringify(s);
      } catch { /* se exporta tal cual */ }
    }
    data[k] = v;
  }
  const file: BackupFile = { app: 'atalaya', version: 1, exportedAt: new Date().toISOString(), data };
  if (opts.includeShots) {
    try {
      file.shots = await readShots();
    } catch { /* sin capturas */ }
  }
  return file;
}

export function downloadBackup(file: BackupFile) {
  const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `atalaya-copia-${file.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** Valida un archivo de copia y devuelve un resumen legible */
export function parseBackup(text: string): { file: BackupFile; summary: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const f = raw as Partial<BackupFile>;
  if (f?.app !== 'atalaya' || f.version !== 1 || typeof f.data !== 'object' || !f.data) throw new Error('No es una copia de seguridad de Atalaya.');
  const keys = Object.keys(f.data).filter((k) => k.startsWith(PREFIX) && typeof f.data![k] === 'string');
  if (keys.length === 0) throw new Error('La copia está vacía.');
  const count = (k: string) => {
    try {
      const v = JSON.parse(f.data![k] ?? 'null');
      return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.values(v).reduce((a: number, x) => a + (Array.isArray(x) ? x.length : 0), 0) : 0;
    } catch {
      return 0;
    }
  };
  const parts = [
    `${count('atalaya:scripts')} scripts`,
    `${count('atalaya:drawings')} dibujos`,
    `${count('atalaya:alerts')} alertas`,
    `${count('atalaya:journal')} entradas del diario`,
    `${count('atalaya:templates')} plantillas`,
  ];
  if (f.shots) parts.push(`${Object.keys(f.shots).length} capturas`);
  return { file: { ...(f as BackupFile), data: Object.fromEntries(keys.map((k) => [k, f.data![k]])) }, summary: parts.join(' · ') };
}

/** Sustituye los datos locales por los de la copia (luego hay que recargar la página) */
export async function restoreBackup(file: BackupFile) {
  const current = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
  // se conserva la API key local si la copia no trae una
  let local: Record<string, unknown> = {};
  try {
    local = JSON.parse(localStorage.getItem('atalaya:settings') ?? '{}') as Record<string, unknown>;
  } catch { /* */ }
  const localSecrets = SECRET_SETTINGS.filter((f) => typeof local[f] === 'string' && local[f]);
  for (const k of current) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(file.data)) {
    let val = v;
    if (k === 'atalaya:settings' && localSecrets.length) {
      try {
        const s = JSON.parse(v) as Record<string, unknown>;
        for (const f of localSecrets) if (!s[f]) s[f] = local[f];
        val = JSON.stringify(s);
      } catch { /* */ }
    }
    localStorage.setItem(k, val);
  }
  if (file.shots && Object.keys(file.shots).length) await writeShots(file.shots);
  // con sesión iniciada, lo restaurado se sube a la nube (también tras la recarga que sigue)
  queueCloudUpload(Object.keys(file.data));
}
