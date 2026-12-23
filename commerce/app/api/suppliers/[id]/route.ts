import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { body, json, route } from '@/lib/server/api';
import { SupplierSchema } from '@/lib/validation';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req, { params }) => {
  const data = await body(req, SupplierSchema);
  const db = await getDb();
  await db.update(schema.suppliers).set(data).where(eq(schema.suppliers.id, (await params).id));
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const db = await getDb();
  await db.delete(schema.suppliers).where(eq(schema.suppliers.id, (await params).id));
  return json({ ok: true });
});
