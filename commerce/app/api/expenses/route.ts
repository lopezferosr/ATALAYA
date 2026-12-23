import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';
import { body, json, route } from '@/lib/server/api';
import { ExpenseSchema } from '@/lib/validation';

export const GET = route(async () => {
  const db = await getDb();
  return json(await db.select().from(schema.expenses).orderBy(desc(schema.expenses.date)));
});

export const POST = route(async (req) => {
  const data = await body(req, ExpenseSchema);
  const db = await getDb();
  const id = newId('e_');
  await db.insert(schema.expenses).values({ id, ...data, storeId: data.storeId ?? null, description: data.description ?? null, channel: data.category === 'Publicidad' ? data.channel ?? null : null });
  return json({ id }, { status: 201 });
});
