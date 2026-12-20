import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { HttpError, route } from '@/lib/server/api';
import { randomToken } from '@/lib/server/crypto';
import { buildInstallUrl, normalizeShop } from '@/lib/server/shopify/auth';

/** Inicia OAuth: redirige a la pantalla de permisos de Shopify. */
export const GET = route(async (req) => {
  const shopParam = new URL(req.url).searchParams.get('shop');
  if (!shopParam) throw new HttpError(400, 'Indica el dominio de la tienda');
  const shop = normalizeShop(shopParam);
  const state = randomToken(16);
  const jar = await cookies();
  jar.set('ac_shopify_state', `${state}:${shop}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 600 });
  const origin = process.env.APP_URL || new URL(req.url).origin;
  return NextResponse.redirect(await buildInstallUrl(shop, `${origin}/api/shopify/callback`, state));
});
