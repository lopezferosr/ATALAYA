import { z } from 'zod';
import { body, json, route } from '@/lib/server/api';
import { connectClientCredentials, normalizeShop } from '@/lib/server/shopify/auth';
import { refreshShopInfo } from '@/lib/server/shopify/admin';

const Input = z.object({ shop: z.string().min(3) });

/** Conexión directa con client credentials (tiendas de tu organización del Dev Dashboard). */
export const POST = route(async (req) => {
  const { shop } = await body(req, Input);
  const id = await connectClientCredentials(normalizeShop(shop));
  const info = await refreshShopInfo(id);
  return json({ id, ...info });
});
