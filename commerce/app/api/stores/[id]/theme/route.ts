import { HttpError, route } from '@/lib/server/api';
import { getStore } from '@/lib/server/pipeline';
import { getBusinessInfo } from '@/lib/server/settings';
import { buildThemeZip } from '@/lib/theme/build';
import { detectNiche } from '@/lib/generator/niches';
import type { Brand, ProductData, StoreContent } from '@/lib/types';

export const GET = route<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const store = await getStore((await params).id);
  if (!store.brand || !store.content) throw new HttpError(409, 'Genera primero la marca y el contenido');
  const biz = await getBusinessInfo();
  const zip = await buildThemeZip({
    brand: store.brand as Brand,
    content: store.content as StoreContent,
    email: biz.email,
    niche: detectNiche(store.product as ProductData).id,
    bundleDiscountsActive: Object.keys(store.shopifyPageIds ?? {}).some((k) => k.startsWith('discount_')),
    freeShippingThreshold: biz.freeShippingThreshold,
  });
  const name = (store.brand as Brand).name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return new Response(new Uint8Array(zip), {
    headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${name}-tema-shopify.zip"` },
  });
});
