import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { decrypt, encrypt, mask } from './crypto';
import type { BusinessInfo, CostInputs } from '@/lib/types';
import { DEFAULT_BUSINESS, DEFAULT_COSTS, DEFAULT_PREFERENCES, type Preferences } from '@/lib/defaults';

/** Secretos que se pueden guardar desde la interfaz (cifrados) o por variable de entorno. */
export const SECRET_KEYS = {
  anthropicApiKey: 'ANTHROPIC_API_KEY',
  pexelsApiKey: 'PEXELS_API_KEY',
  shopifyClientId: 'SHOPIFY_CLIENT_ID',
  shopifyClientSecret: 'SHOPIFY_CLIENT_SECRET',
} as const;
export type SecretKey = keyof typeof SECRET_KEYS;

async function readRaw(key: string) {
  const db = await getDb();
  return db.query.settings.findFirst({ where: eq(schema.settings.key, key) });
}

async function writeRaw(key: string, value: string, secret: boolean) {
  const db = await getDb();
  const updatedAt = new Date().toISOString();
  await db
    .insert(schema.settings)
    .values({ key, value, secret, updatedAt })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, secret, updatedAt } });
}

/** La variable de entorno tiene prioridad; si no existe, se usa el valor cifrado de la base de datos. */
export async function getSecret(key: SecretKey): Promise<string | null> {
  const env = process.env[SECRET_KEYS[key]];
  if (env) return env;
  const row = await readRaw(`secret:${key}`);
  if (!row) return null;
  try {
    return decrypt(row.value);
  } catch {
    return null;
  }
}

export async function setSecret(key: SecretKey, value: string | null) {
  if (!value) {
    const db = await getDb();
    await db.delete(schema.settings).where(eq(schema.settings.key, `secret:${key}`));
    return;
  }
  await writeRaw(`secret:${key}`, encrypt(value.trim()), true);
}

/** Estado de los secretos para la interfaz: nunca devuelve el valor, solo si existe y de dónde viene. */
export async function secretStatus() {
  const out: Record<string, { configured: boolean; source: 'env' | 'db' | null; hint: string | null }> = {};
  for (const key of Object.keys(SECRET_KEYS) as SecretKey[]) {
    const env = process.env[SECRET_KEYS[key]];
    if (env) {
      out[key] = { configured: true, source: 'env', hint: key === 'shopifyClientId' ? env : mask(env) };
      continue;
    }
    const value = await getSecret(key);
    out[key] = { configured: !!value, source: value ? 'db' : null, hint: key === 'shopifyClientId' ? value : mask(value) };
  }
  return out;
}

async function getJson<T>(key: string, fallback: T): Promise<T> {
  const row = await readRaw(key);
  if (!row) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(row.value) as T) };
  } catch {
    return fallback;
  }
}

export const getBusinessInfo = () => getJson<BusinessInfo>('business', DEFAULT_BUSINESS);
export const setBusinessInfo = (v: BusinessInfo) => writeRaw('business', JSON.stringify(v), false);
export const getCostDefaults = () => getJson<CostInputs>('cost_defaults', DEFAULT_COSTS);
export const setCostDefaults = (v: CostInputs) => writeRaw('cost_defaults', JSON.stringify(v), false);
export const getPreferences = () => getJson<Preferences>('preferences', DEFAULT_PREFERENCES);
export const setPreferences = (v: Preferences) => writeRaw('preferences', JSON.stringify(v), false);

/** Campos imprescindibles del negocio para redactar páginas legales sin inventar datos. */
export function missingBusinessFields(b: BusinessInfo): string[] {
  const missing: string[] = [];
  if (!b.legalName) missing.push('Nombre legal o comercial del negocio');
  if (!b.email) missing.push('Email de atención al cliente');
  if (!b.shippingDays) missing.push('Plazo de entrega');
  if (!b.returnDays) missing.push('Días para devoluciones');
  if (!b.returnShippingPaidBy) missing.push('Quién paga el envío de las devoluciones');
  return missing;
}
