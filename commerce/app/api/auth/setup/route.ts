import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';
import { body, errorResponse, HttpError, json, assertSameOrigin } from '@/lib/server/api';
import { createSession, hasAnyUser } from '@/lib/server/auth';
import { hashPassword } from '@/lib/server/crypto';

const Input = z.object({ name: z.string().min(1).max(80), email: z.email(), password: z.string().min(10, 'Mínimo 10 caracteres') });

/** Crea la cuenta del propietario. Solo funciona mientras no exista ningún usuario. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    if (await hasAnyUser()) throw new HttpError(403, 'La plataforma ya tiene propietario. Inicia sesión.');
    if (process.env.SETUP_TOKEN && req.headers.get('x-setup-token') !== process.env.SETUP_TOKEN) {
      throw new HttpError(403, 'Código de instalación incorrecto');
    }
    const data = await body(req, Input);
    const db = await getDb();
    const id = newId('u_');
    await db.insert(schema.users).values({ id, name: data.name, email: data.email.toLowerCase(), passwordHash: await hashPassword(data.password) });
    await createSession(id);
    return json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
