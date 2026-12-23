import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq, lt } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { randomToken, sha256 } from './crypto';

export const SESSION_COOKIE = 'ac_session';
const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export async function createSession(userId: string) {
  const db = await getDb();
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.insert(schema.sessions).values({ id: sha256(token), userId, expiresAt: expires.toISOString() });
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date().toISOString()));
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const session = await db.query.sessions.findFirst({ where: eq(schema.sessions.id, sha256(token)) });
  if (!session || session.expiresAt < new Date().toISOString()) return null;
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, session.userId) });
  return user ? { id: user.id, email: user.email, name: user.name } : null;
}

/** Para páginas: redirige a /login si no hay sesión. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

export async function hasAnyUser(): Promise<boolean> {
  const db = await getDb();
  const row = await db.query.users.findFirst({ columns: { id: true } });
  return !!row;
}
