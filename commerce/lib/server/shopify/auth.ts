import 'server-only';
import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';
import { decrypt, encrypt, safeEqual } from '../crypto';
import { getSecret } from '../settings';
import { HttpError } from '../api';

export const SHOPIFY_API_VERSION = '2026-10';

/** Permisos que pide la app. Cada uno tiene un motivo (ver docs/shopify.md). */
export const SHOPIFY_SCOPES = [
  'read_products',
  'write_products', // crear el producto, variantes e imágenes
  'read_inventory', // seguimiento de inventario
  'read_locations',
  'read_orders', // analítica real y pedidos
  'write_online_store_pages', // páginas de contacto, envíos, etc.
  'read_online_store_pages',
  'write_themes', // subir el tema generado (sin publicarlo)
  'read_themes',
  'write_legal_policies', // políticas de devolución, privacidad, envío
  'read_legal_policies',
  'read_publications',
  'write_publications', // poner el producto a la venta en la tienda online (solo con tu aprobación)
  'write_discounts', // descuentos automáticos reales para los packs
  'read_discounts',
  'read_reports', // sesiones y conversión (ShopifyQL), si tu plan lo permite
].join(',');

export const SHOP_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;

export function normalizeShop(input: string): string {
  let s = input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!s.includes('.')) s = `${s}.myshopify.com`;
  if (!SHOP_RE.test(s)) throw new HttpError(400, 'Dominio no válido. Usa el dominio «tu-tienda.myshopify.com».');
  return s;
}

interface TokenBundle {
  accessToken: string;
  refreshToken?: string;
  refreshExpiresAt?: string;
}

async function appCredentials() {
  const clientId = await getSecret('shopifyClientId');
  const clientSecret = await getSecret('shopifyClientSecret');
  if (!clientId || !clientSecret) throw new HttpError(400, 'Configura primero el Client ID y el Client secret de tu app de Shopify en Integraciones.');
  return { clientId, clientSecret };
}

/** Verifica la firma HMAC que Shopify añade a la redirección de OAuth. */
export function verifyShopifyHmac(params: URLSearchParams, secret: string): boolean {
  const hmac = params.get('hmac');
  if (!hmac) return false;
  const message = [...params.entries()]
    .filter(([k]) => k !== 'hmac' && k !== 'signature')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  const digest = createHmac('sha256', secret).update(message).digest('hex');
  return safeEqual(digest, hmac);
}

export async function buildInstallUrl(shop: string, redirectUri: string, state: string) {
  const { clientId } = await appCredentials();
  const url = new URL(`https://${shop}/admin/oauth/authorize`);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('scope', SHOPIFY_SCOPES);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  return url.toString();
}

async function tokenRequest(shop: string, params: Record<string, string>) {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text);
  } catch {
    // respuesta no JSON
  }
  if (!res.ok || typeof data.access_token !== 'string') {
    const detail = (data.error_description as string) || (data.error as string) || text.slice(0, 200);
    throw new HttpError(502, `Shopify rechazó la solicitud de acceso: ${detail}`);
  }
  return data as { access_token: string; scope?: string; expires_in?: number; refresh_token?: string; refresh_token_expires_in?: number };
}

async function saveConnection(shop: string, authType: 'oauth' | 'client_credentials', data: Awaited<ReturnType<typeof tokenRequest>>) {
  const db = await getDb();
  const bundle: TokenBundle = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    refreshExpiresAt: data.refresh_token_expires_in ? new Date(Date.now() + data.refresh_token_expires_in * 1000).toISOString() : undefined,
  };
  const values = {
    shopDomain: shop,
    authType,
    accessTokenEnc: encrypt(JSON.stringify(bundle)),
    tokenExpiresAt: data.expires_in ? new Date(Date.now() + (data.expires_in - 120) * 1000).toISOString() : null,
    scopes: data.scope ?? null,
    updatedAt: new Date().toISOString(),
  };
  const existing = await db.query.shopifyConnections.findFirst({ where: eq(schema.shopifyConnections.shopDomain, shop) });
  if (existing) {
    await db.update(schema.shopifyConnections).set(values).where(eq(schema.shopifyConnections.id, existing.id));
    return existing.id;
  }
  const id = newId('c_');
  await db.insert(schema.shopifyConnections).values({ id, ...values });
  return id;
}

/** OAuth (authorization code grant) con tokens offline que caducan y se renuevan (obligatorio para apps nuevas desde dic. 2026). */
export async function exchangeCode(shop: string, code: string) {
  const { clientId, clientSecret } = await appCredentials();
  const data = await tokenRequest(shop, { client_id: clientId, client_secret: clientSecret, code, expiring: '1' });
  return saveConnection(shop, 'oauth', data);
}

/** Client credentials grant: para tiendas de tu misma organización en el Dev Dashboard. Sin redirecciones. */
export async function connectClientCredentials(shop: string) {
  const { clientId, clientSecret } = await appCredentials();
  const data = await tokenRequest(shop, { grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret });
  return saveConnection(shop, 'client_credentials', data);
}

/** Devuelve un token válido, renovándolo si ha caducado. */
export async function getAccessToken(connectionId: string): Promise<{ shop: string; token: string }> {
  const db = await getDb();
  const conn = await db.query.shopifyConnections.findFirst({ where: eq(schema.shopifyConnections.id, connectionId) });
  if (!conn || !conn.accessTokenEnc) throw new HttpError(404, 'Conexión de Shopify no encontrada');
  const bundle = JSON.parse(decrypt(conn.accessTokenEnc)) as TokenBundle;
  const expired = conn.tokenExpiresAt && conn.tokenExpiresAt < new Date().toISOString();
  if (!expired) return { shop: conn.shopDomain, token: bundle.accessToken };

  const { clientId, clientSecret } = await appCredentials();
  if (conn.authType === 'client_credentials') {
    await saveConnection(conn.shopDomain, 'client_credentials', await tokenRequest(conn.shopDomain, { grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }));
  } else {
    if (!bundle.refreshToken) throw new HttpError(401, 'El acceso a Shopify ha caducado. Vuelve a conectar la tienda en Integraciones.');
    await saveConnection(
      conn.shopDomain,
      'oauth',
      await tokenRequest(conn.shopDomain, { grant_type: 'refresh_token', client_id: clientId, client_secret: clientSecret, refresh_token: bundle.refreshToken }),
    );
  }
  return getAccessToken(connectionId);
}
