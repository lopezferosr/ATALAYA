import { safeEqual } from '@/lib/server/crypto';
import { syncAllConnections } from '@/lib/server/shopify/sync';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/**
 * Sincronización automática de pedidos. La llama un cron (Vercel Cron, cron del servidor, cron-job.org…)
 * con la cabecera «Authorization: Bearer <CRON_SECRET>». Sin CRON_SECRET configurado, está desactivada.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return Response.json({ error: 'Define CRON_SECRET (mínimo 16 caracteres) para activar la sincronización automática' }, { status: 503 });
  const auth = req.headers.get('authorization') ?? '';
  if (!safeEqual(auth, `Bearer ${secret}`)) return Response.json({ error: 'No autorizado' }, { status: 401 });
  const days = Math.min(30, Math.max(1, Number(new URL(req.url).searchParams.get('dias')) || 7));
  return Response.json({ ok: true, results: await syncAllConnections(days) });
}
