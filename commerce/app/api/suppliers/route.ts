import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';
import { body, json, route } from '@/lib/server/api';
import { SupplierSchema } from '@/lib/validation';

export const GET = route(async () => {
  const db = await getDb();
  return json(await db.select().from(schema.suppliers).orderBy(asc(schema.suppliers.name)));
});

export const POST = route(async (req) => {
  const data = await body(req, SupplierSchema);
  const db = await getDb();
  const id = newId('p_');
  await db.insert(schema.suppliers).values({ id, ...data });
  return json({ id }, { status: 201 });
});
