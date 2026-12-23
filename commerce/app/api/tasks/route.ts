import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { json, route } from '@/lib/server/api';

export const GET = route(async () => {
  const db = await getDb();
  return json(await db.select().from(schema.tasks).orderBy(desc(schema.tasks.startedAt)).limit(200));
});
