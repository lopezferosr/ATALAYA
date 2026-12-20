import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { json, route } from '@/lib/server/api';

/** Elimina la conexión y su token cifrado de la plataforma (no desinstala la app en Shopify). */
export const DELETE = route<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const db = await getDb();
  await db.delete(schema.shopifyConnections).where(eq(schema.shopifyConnections.id, (await params).id));
  return json({ ok: true });
});
