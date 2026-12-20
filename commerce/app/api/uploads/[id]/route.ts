import fs from 'node:fs/promises';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { HttpError, route } from '@/lib/server/api';

export const GET = route<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const db = await getDb();
  const up = await db.query.uploads.findFirst({ where: eq(schema.uploads.id, (await params).id) });
  if (!up) throw new HttpError(404, 'Archivo no encontrado');
  const data = await fs.readFile(up.path);
  return new Response(new Uint8Array(data), { headers: { 'content-type': up.mimeType, 'cache-control': 'private, max-age=86400' } });
});
