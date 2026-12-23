import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { HttpError } from '../api';
import { getAccessToken, SHOPIFY_API_VERSION } from './auth';

export interface GqlError {
  message: string;
}

/** Cliente mínimo de la Admin GraphQL API con reintento ante limitación de velocidad. */
export async function shopifyGraphql<T = Record<string, unknown>>(connectionId: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  const { shop, token } = await getAccessToken(connectionId);
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-shopify-access-token': token },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      continue;
    }
    const data = (await res.json().catch(() => ({}))) as { data?: T; errors?: GqlError[] | string };
    if (res.status === 401 || res.status === 403) {
      const msg = typeof data.errors === 'string' ? data.errors : data.errors?.[0]?.message ?? '';
      throw new HttpError(res.status, `Shopify denegó el acceso (${res.status}). ${msg} Revisa los permisos de la app y vuelve a conectar la tienda.`);
    }
    if (Array.isArray(data.errors) && data.errors.length) {
      if (data.errors.some((e) => /throttled/i.test(e.message))) {
        await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt));
        continue;
      }
      throw new HttpError(502, `Error de Shopify: ${data.errors.map((e) => e.message).join('; ')}`);
    }
    if (!data.data) throw new HttpError(502, `Respuesta inesperada de Shopify (${res.status})`);
    return data.data;
  }
  throw new HttpError(503, 'Shopify está limitando las peticiones. Inténtalo de nuevo en un minuto.');
}

export function assertNoUserErrors(payload: { userErrors?: { field?: string[] | null; message: string }[] } | null | undefined, what: string) {
  const errs = payload?.userErrors ?? [];
  if (errs.length) throw new HttpError(422, `${what}: ${errs.map((e) => `${e.field?.join('.') ?? ''} ${e.message}`.trim()).join('; ')}`);
}

/** Lee nombre y moneda de la tienda para mostrarlos en la plataforma. */
export async function refreshShopInfo(connectionId: string) {
  const data = await shopifyGraphql<{ shop: { name: string; currencyCode: string } }>(connectionId, `{ shop { name currencyCode } }`);
  const db = await getDb();
  await db
    .update(schema.shopifyConnections)
    .set({ shopName: data.shop.name, currency: data.shop.currencyCode, updatedAt: new Date().toISOString() })
    .where(eq(schema.shopifyConnections.id, connectionId));
  return data.shop;
}
