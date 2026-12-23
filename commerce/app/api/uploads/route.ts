import fs from 'node:fs/promises';
import path from 'node:path';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';
import { HttpError, json, route } from '@/lib/server/api';

const ALLOWED: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const MAX = 15 * 1024 * 1024;

/** Sube imágenes propias (con derechos de uso). Se guardan en UPLOAD_DIR (por defecto ./data/uploads). */
export const POST = route(async (req) => {
  const form = await req.formData();
  const file = form.get('file');
  const storeId = (form.get('storeId') as string | null) || null;
  if (!(file instanceof File)) throw new HttpError(400, 'No se recibió ningún archivo');
  const ext = ALLOWED[file.type];
  if (!ext) throw new HttpError(400, 'Formato no permitido (usa JPG, PNG, WebP o GIF)');
  if (file.size > MAX) throw new HttpError(400, 'La imagen supera los 15 MB');
  const dir = path.resolve(process.env.UPLOAD_DIR || './data/uploads');
  await fs.mkdir(dir, { recursive: true });
  const id = newId('f_');
  const filePath = path.join(dir, `${id}.${ext}`);
  await fs.writeFile(filePath, Buffer.from(await file.arrayBuffer()));
  const db = await getDb();
  const safeName = file.name.replace(/[^\w.-]+/g, '_').slice(0, 100) || `imagen.${ext}`;
  await db.insert(schema.uploads).values({ id, storeId, filename: safeName, mimeType: file.type, size: file.size, path: filePath });
  return json({ id, url: `/api/uploads/${id}` }, { status: 201 });
});
