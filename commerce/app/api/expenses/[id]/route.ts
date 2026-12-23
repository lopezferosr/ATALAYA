import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { json, route } from '@/lib/server/api';

export const DELETE = route<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const db = await getDb();
  await db.delete(schema.expenses).where(eq(schema.expenses.id, (await params).id));
  return json({ ok: true });
});
