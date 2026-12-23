import 'server-only';
import { NextResponse } from 'next/server';
import { z, ZodError, type ZodType } from 'zod';
import { getCurrentUser, type SessionUser } from './auth';

// Los avisos de validación llegan a la pantalla, así que van en español.
z.config(z.locales.es());

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export function json<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

type Handler<C> = (req: Request, ctx: C & { user: SessionUser }) => Promise<Response>;

/** Envuelve un handler de API: exige sesión, comprueba el origen en escrituras y traduce errores. */
export function route<C = { params: Promise<Record<string, string>> }>(handler: Handler<C>) {
  return async (req: Request, ctx: C) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') assertSameOrigin(req);
      const user = await getCurrentUser();
      if (!user) throw new HttpError(401, 'Sesión no iniciada');
      return await handler(req, { ...ctx, user });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown) {
  if (err instanceof HttpError) return json({ error: err.message, ...err.extra }, { status: err.status });
  if (err instanceof ZodError) {
    return json({ error: 'Datos no válidos', issues: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }, { status: 400 });
  }
  console.error(err);
  const message = err instanceof Error ? err.message : 'Error inesperado';
  return json({ error: message }, { status: 500 });
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, 'El cuerpo de la petición no es JSON válido');
  }
  return schema.parse(raw);
}

/** Protección CSRF básica: las escrituras deben venir de nuestro propio origen. */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin) return; // peticiones del mismo origen sin cabecera (algunos navegadores) o herramientas locales
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try {
    if (new URL(origin).host !== host) throw new HttpError(403, 'Origen no permitido');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(403, 'Origen no permitido');
  }
}
