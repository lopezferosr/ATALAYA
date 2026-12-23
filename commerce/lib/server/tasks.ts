import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';

export const TASK_LABEL: Record<string, string> = {
  extract: 'Análisis del producto',
  research: 'Investigación de mercado',
  brand: 'Marca e identidad visual',
  content: 'Contenido de la tienda',
  pricing: 'Precios y márgenes',
  marketing: 'Plan de marketing',
  publish: 'Subida a Shopify',
  activate: 'Publicación en Shopify',
  sync: 'Sincronización de pedidos',
  support: 'Respuesta a cliente',
  theme: 'Tema Shopify',
};

/** Ejecuta una función registrando la tarea en el historial (en curso → completada / error). */
export async function runTask<T>(
  type: string,
  storeId: string | null,
  message: string,
  fn: () => Promise<{ result: T; summary?: string; detail?: Record<string, unknown> }>,
): Promise<T> {
  const db = await getDb();
  const id = newId('t_');
  await db.insert(schema.tasks).values({ id, storeId, type, status: 'en_curso', message });
  try {
    const { result, summary, detail } = await fn();
    await db
      .update(schema.tasks)
      .set({ status: 'completada', message: summary ?? message, detail, finishedAt: new Date().toISOString() })
      .where(eq(schema.tasks.id, id));
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .update(schema.tasks)
      .set({ status: 'error', message: `${message}: ${msg}`, finishedAt: new Date().toISOString() })
      .where(eq(schema.tasks.id, id));
    throw err;
  }
}
