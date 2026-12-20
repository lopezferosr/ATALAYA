import 'server-only';
import { and, eq, gte } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { round2, unitEconomics } from '@/lib/finance';
import { CHANNELS, type ChannelId } from '@/lib/channels';
import type { Pricing } from '@/lib/types';

/**
 * Rentabilidad REAL de la publicidad: gasto que registras en Finanzas (categoría Publicidad)
 * frente a pedidos reales sincronizados de Shopify. Se compara con el CPA y el ROAS de equilibrio
 * calculados con tus costes (estimación).
 */

export type AdVerdict = 'sin_gasto' | 'aprendiendo' | 'escalar' | 'mantener' | 'optimizar' | 'pausar';


export interface ChannelPerf {
  channel: ChannelId | 'sin_canal';
  spend: number;
  orders: number;
  revenue: number;
  cpa: number | null;
  roas: number | null;
}

export interface StorePerf {
  storeId: string | null;
  name: string;
  currency: string;
  spend: number;
  orders: number;
  revenue: number;
  cpa: number | null;
  roas: number | null;
  maxCpa: number | null;
  breakEvenRoas: number | null;
  verdict: AdVerdict;
  attributedPct: number | null;
  channels: ChannelPerf[];
}

function verdictFor(spend: number, orders: number, roas: number | null, maxCpa: number | null, beRoas: number | null): AdVerdict {
  if (spend <= 0) return 'sin_gasto';
  const enough = maxCpa ? spend >= maxCpa * 2 : spend >= 100;
  if (orders === 0) return enough ? 'pausar' : 'aprendiendo';
  if (roas == null || beRoas == null || !Number.isFinite(beRoas)) return 'aprendiendo';
  if (roas >= beRoas * 1.3 && orders >= 5) return 'escalar';
  if (roas >= beRoas) return 'mantener';
  if (!enough) return 'aprendiendo';
  return roas >= beRoas * 0.7 ? 'optimizar' : 'pausar';
}

export async function getAdPerformance(periodDays = 30, onlyStoreId?: string): Promise<StorePerf[]> {
  const db = await getDb();
  const since = new Date(Date.now() - periodDays * 864e5).toISOString();
  const [stores, orders, expenses] = await Promise.all([
    onlyStoreId ? db.select().from(schema.stores).where(eq(schema.stores.id, onlyStoreId)) : db.select().from(schema.stores),
    db.select().from(schema.orders).where(onlyStoreId ? and(gte(schema.orders.createdAt, since), eq(schema.orders.storeId, onlyStoreId)) : gte(schema.orders.createdAt, since)),
    db.select().from(schema.expenses).where(and(gte(schema.expenses.date, since.slice(0, 10)), eq(schema.expenses.category, 'Publicidad'))),
  ]);

  const out: StorePerf[] = [];
  for (const s of stores) {
    const p = s.pricing as Pricing | null;
    const ue = p?.price && p.costs.unitCost ? unitEconomics(p.price, p.costs) : null;
    const so = orders.filter((o) => o.storeId === s.id);
    const se = expenses.filter((e) => e.storeId === s.id);
    const spend = round2(se.reduce((a, e) => a + e.amount, 0));
    const revenue = round2(so.reduce((a, o) => a + o.total - o.refunded, 0));
    if (!spend && !so.length && onlyStoreId !== s.id) continue;

    const channelIds = new Set<string>([...se.map((e) => e.channel ?? 'sin_canal'), ...so.filter((o) => o.channel).map((o) => o.channel!)]);
    const channels: ChannelPerf[] = [...channelIds].map((ch) => {
      const cs = round2(se.filter((e) => (e.channel ?? 'sin_canal') === ch).reduce((a, e) => a + e.amount, 0));
      const co = so.filter((o) => o.channel === ch);
      const cr = round2(co.reduce((a, o) => a + o.total - o.refunded, 0));
      return { channel: ch as ChannelPerf['channel'], spend: cs, orders: co.length, revenue: cr, cpa: cs && co.length ? round2(cs / co.length) : null, roas: cs ? round2(cr / cs) : null };
    });
    channels.sort((a, b) => b.spend - a.spend || b.revenue - a.revenue);

    const roas = spend ? round2(revenue / spend) : null;
    const maxCpa = ue ? ue.breakEvenCpa : null;
    const beRoas = ue && Number.isFinite(ue.breakEvenRoas) ? ue.breakEvenRoas : null;
    out.push({
      storeId: s.id,
      name: s.name,
      currency: p?.currency ?? so[0]?.currency ?? 'EUR',
      spend,
      orders: so.length,
      revenue,
      cpa: spend && so.length ? round2(spend / so.length) : null,
      roas,
      maxCpa,
      breakEvenRoas: beRoas,
      verdict: verdictFor(spend, so.length, roas, maxCpa, beRoas),
      attributedPct: so.length ? Math.round((so.filter((o) => o.channel).length / so.length) * 100) : null,
      channels,
    });
  }
  // Gasto en publicidad que no está asignado a ninguna tienda.
  const loose = expenses.filter((e) => !e.storeId);
  if (!onlyStoreId && loose.length) {
    const spend = round2(loose.reduce((a, e) => a + e.amount, 0));
    out.push({ storeId: null, name: 'Sin tienda asignada', currency: 'EUR', spend, orders: 0, revenue: 0, cpa: null, roas: null, maxCpa: null, breakEvenRoas: null, verdict: 'aprendiendo', attributedPct: null, channels: [] });
  }
  return out.sort((a, b) => b.spend - a.spend || b.revenue - a.revenue);
}

export const channelOrder = (id: string) => CHANNELS.findIndex((c) => c.id === id);
