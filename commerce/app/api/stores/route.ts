import { z } from 'zod';
import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { body, json, route } from '@/lib/server/api';
import { createFromUrl } from '@/lib/server/pipeline';

export const maxDuration = 60;

export const GET = route(async () => {
  const db = await getDb();
  const rows = await db.select().from(schema.stores).orderBy(desc(schema.stores.updatedAt));
  return json(rows.map((s) => ({ id: s.id, name: s.name, status: s.status, sourceUrl: s.sourceUrl, price: s.pricing?.price ?? null, currency: s.pricing?.currency ?? 'EUR', updatedAt: s.updatedAt })));
});

const Input = z.object({ url: z.url('Pega un enlace válido (https://…)'), unitCost: z.number().positive().optional() });

export const POST = route(async (req) => {
  const data = await body(req, Input);
  const store = await createFromUrl(data.url, data.unitCost);
  return json(store, { status: 201 });
});
