import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/server/auth';
import { safeEqual } from '@/lib/server/crypto';
import { getSecret } from '@/lib/server/settings';
import { exchangeCode, SHOP_RE, verifyShopifyHmac } from '@/lib/server/shopify/auth';
import { refreshShopInfo } from '@/lib/server/shopify/admin';

/** Vuelta de OAuth: verifica firma HMAC y estado, y guarda el token cifrado. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = process.env.APP_URL || url.origin;
  const back = (msg: string, ok = false) => NextResponse.redirect(`${origin}/integraciones?${ok ? 'ok' : 'error'}=${encodeURIComponent(msg)}`);
  try {
    if (!(await getCurrentUser())) return NextResponse.redirect(`${origin}/login`);
    const params = url.searchParams;
    const shop = params.get('shop') ?? '';
    const code = params.get('code') ?? '';
    const state = params.get('state') ?? '';
    const jar = await cookies();
    const saved = jar.get('ac_shopify_state')?.value ?? '';
    jar.delete('ac_shopify_state');
    const [savedState, savedShop] = saved.split(':');
    const secret = await getSecret('shopifyClientSecret');
    if (!secret || !SHOP_RE.test(shop) || !code) return back('Respuesta de Shopify incompleta');
    if (!savedState || !safeEqual(savedState, state) || savedShop !== shop) return back('El estado de seguridad no coincide. Vuelve a intentarlo.');
    if (!verifyShopifyHmac(params, secret)) return back('Firma de Shopify no válida');
    const id = await exchangeCode(shop, code);
    await refreshShopInfo(id).catch(() => null);
    return back(`Tienda ${shop} conectada`, true);
  } catch (err) {
    return back(err instanceof Error ? err.message : 'Error al conectar con Shopify');
  }
}
