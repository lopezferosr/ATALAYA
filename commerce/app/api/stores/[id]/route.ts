import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { buildLogoSvg, FONT_OPTIONS, SYMBOL_NAMES } from '@/lib/brandkit';
import { ensureAccessible, isHex, readableOn } from '@/lib/color';
import { sanitizeHtml } from '@/lib/sanitize';
import { body, HttpError, json, route } from '@/lib/server/api';
import { getStore, updateStore } from '@/lib/server/pipeline';
import type { Brand, Marketing, ProductData, StoreContent } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => json(await getStore((await params).id)));

const obj = z.record(z.string(), z.unknown());
const Patch = z.object({
  name: z.string().min(1).max(120).optional(),
  brand: obj.optional(),
  content: obj.optional(),
  product: obj.optional(),
  marketing: obj.optional(),
  supplierId: z.string().nullable().optional(),
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const store = await getStore(id);
  const data = await body(req, Patch);
  const patch: Parameters<typeof updateStore>[1] = {};
  if (data.name) patch.name = data.name;
  if (data.supplierId !== undefined) patch.supplierId = data.supplierId;
  if (data.brand) {
    const b = { ...(store.brand as Brand), ...(data.brand as Partial<Brand>) } as Brand;
    if (!b.name?.trim()) throw new HttpError(400, 'La marca necesita un nombre');
    const pal = { ...b.palette };
    for (const [k, v] of Object.entries(pal)) if (!isHex(v)) throw new HttpError(400, `Color no válido en ${k}`);
    if (!FONT_OPTIONS.includes(b.fonts?.heading) || !FONT_OPTIONS.includes(b.fonts?.body)) throw new HttpError(400, 'Tipografía no disponible');
    if (!['monograma', 'wordmark', 'simbolo'].includes(b.logo?.style) || !SYMBOL_NAMES.includes(b.logo?.symbol)) throw new HttpError(400, 'Logotipo no válido');
    b.radius = Math.max(0, Math.min(24, Math.round(Number(b.radius) || 0)));
    pal.primaryText = readableOn(pal.primary);
    b.palette = ensureAccessible(pal);
    b.logo = { ...b.logo, svg: buildLogoSvg({ name: b.name, style: b.logo.style, symbol: b.logo.symbol, palette: b.palette, font: b.fonts.heading }) };
    b.origin = b.origin === 'usuario' ? 'usuario' : b.origin;
    patch.brand = b;
    patch.name = b.name;
  }
  if (data.content) {
    const c = { ...(store.content as StoreContent), ...(data.content as Partial<StoreContent>) } as StoreContent;
    c.product = { ...c.product, descriptionHtml: sanitizeHtml(c.product.descriptionHtml) };
    c.pages = Object.fromEntries(Object.entries(c.pages).map(([k, v]) => [k, { ...v, body: sanitizeHtml(v.body) }])) as StoreContent['pages'];
    patch.content = c;
  }
  if (data.product) patch.product = { ...(store.product as ProductData), ...(data.product as Partial<ProductData>) };
  if (data.marketing) patch.marketing = { ...(store.marketing as Marketing), ...(data.marketing as Partial<Marketing>) };
  await updateStore(id, patch);
  return json(await getStore(id));
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  await getStore(id);
  const db = await getDb();
  await db.delete(schema.stores).where(eq(schema.stores.id, id));
  return json({ ok: true });
});
