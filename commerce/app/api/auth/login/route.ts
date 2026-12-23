import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { body, errorResponse, HttpError, json, assertSameOrigin } from '@/lib/server/api';
import { createSession } from '@/lib/server/auth';
import { verifyPassword } from '@/lib/server/crypto';

const Input = z.object({ email: z.string(), password: z.string() });
const attempts = new Map<string, { n: number; until: number }>();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    const a = attempts.get(ip);
    if (a && a.until > Date.now()) throw new HttpError(429, 'Demasiados intentos. Espera unos minutos.');
    const data = await body(req, Input);
    const db = await getDb();
    const user = await db.query.users.findFirst({ where: eq(schema.users.email, data.email.toLowerCase().trim()) });
    const ok = user ? await verifyPassword(data.password, user.passwordHash) : false;
    if (!user || !ok) {
      const n = (a?.n ?? 0) + 1;
      attempts.set(ip, { n, until: n >= 5 ? Date.now() + 10 * 60_000 : 0 });
      throw new HttpError(401, 'Email o contraseña incorrectos');
    }
    attempts.delete(ip);
    await createSession(user.id);
    return json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
