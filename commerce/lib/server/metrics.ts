import 'server-only';
import { desc, gte } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { marginLevel, round2, unitEconomics, type MarginLevel } from '@/lib/finance';
import type { Pricing } from '@/lib/types';
import { getPreferences } from './settings';

export interface DayPoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface Metrics {
  currency: string;
  periodDays: number;
  real: { revenue: number; orders: number; aov: number; refunded: number; expenses: number; units: number; hasOrders: boolean };
  estimated: { cogs: number; shippingCost: number; fees: number; profit: number };
  byDay: DayPoint[];
  byStore: { storeId: string | null; name: string; revenue: number; orders: number }[];
  alerts: { storeId: string; name: string; level: MarginLevel; contributionPct: number; profitPerOrder: number }[];
  storesByStatus: Record<string, number>;
  lastSync: string | null;
}

export async function getMetrics(periodDays = 30): Promise<Metrics> {
  const db = await getDb();
  const prefs = await getPreferences();
  const since = new Date(Date.now() - periodDays * 864e5);
  const sinceIso = since.toISOString();
  const [orders, expenses, stores] = await Promise.all([
    db.select().from(schema.orders).where(gte(schema.orders.createdAt, sinceIso)).orderBy(desc(schema.orders.createdAt)),
    db.select().from(schema.expenses).where(gte(schema.expenses.date, sinceIso.slice(0, 10))),
    db.select().from(schema.stores),
  ]);
  const storeMap = new Map(stores.map((s) => [s.id, s]));

  const revenue = orders.reduce((a, o) => a + o.total - o.refunded, 0);
  const refunded = orders.reduce((a, o) => a + o.refunded, 0);
  const units = orders.reduce((a, o) => a + o.itemsCount, 0);
  const expenseTotal = expenses.reduce((a, e) => a + e.amount, 0);

  // Estimaciones: costes por pedido según los supuestos de cada tienda.
  let cogs = 0;
  let shippingCost = 0;
  let fees = 0;
  let taxes = 0;
  for (const o of orders) {
    const costs = o.storeId ? (storeMap.get(o.storeId)?.pricing as Pricing | undefined)?.costs : undefined;
    taxes += o.taxes;
    if (!costs) continue;
    const productUnits = o.lineItems?.filter((l) => l.productId && storeMap.get(o.storeId!)?.shopifyProductId === l.productId).reduce((a, l) => a + l.quantity, 0) ?? o.itemsCount;
    cogs += productUnits * costs.unitCost;
    shippingCost += costs.shippingCost;
    fees += o.total * (costs.paymentFeePct / 100) + costs.paymentFeeFixed;
  }
  const profit = revenue - taxes - cogs - shippingCost - fees - expenseTotal;

  const byDayMap = new Map<string, DayPoint>();
  for (let i = periodDays - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    byDayMap.set(d, { date: d, revenue: 0, orders: 0 });
  }
  for (const o of orders) {
    const p = byDayMap.get(o.createdAt.slice(0, 10));
    if (p) {
      p.revenue = round2(p.revenue + o.total - o.refunded);
      p.orders += 1;
    }
  }

  const byStoreMap = new Map<string, { storeId: string | null; name: string; revenue: number; orders: number }>();
  for (const o of orders) {
    const key = o.storeId ?? 'otros';
    const cur = byStoreMap.get(key) ?? { storeId: o.storeId, name: o.storeId ? storeMap.get(o.storeId)?.name ?? 'Tienda' : 'Otros productos', revenue: 0, orders: 0 };
    cur.revenue = round2(cur.revenue + o.total - o.refunded);
    cur.orders += 1;
    byStoreMap.set(key, cur);
  }

  const alerts: Metrics['alerts'] = [];
  for (const s of stores) {
    const p = s.pricing as Pricing | null;
    if (!p?.price || !p.costs.unitCost) continue;
    const ue = unitEconomics(p.price, p.costs);
    const level = marginLevel(ue, prefs.lowMarginPct);
    if (level !== 'ok') alerts.push({ storeId: s.id, name: s.name, level, contributionPct: ue.contributionPct, profitPerOrder: ue.profitPerOrder });
  }

  const storesByStatus: Record<string, number> = {};
  for (const s of stores) storesByStatus[s.status] = (storesByStatus[s.status] ?? 0) + 1;

  return {
    currency: orders[0]?.currency ?? prefs.currency,
    periodDays,
    real: { revenue: round2(revenue), orders: orders.length, aov: orders.length ? round2(revenue / orders.length) : 0, refunded: round2(refunded), expenses: round2(expenseTotal), units, hasOrders: orders.length > 0 },
    estimated: { cogs: round2(cogs), shippingCost: round2(shippingCost), fees: round2(fees), profit: round2(profit) },
    byDay: [...byDayMap.values()],
    byStore: [...byStoreMap.values()].sort((a, b) => b.revenue - a.revenue),
    alerts,
    storesByStatus,
    lastSync: orders.length ? orders.reduce((a, o) => (o.syncedAt > a ? o.syncedAt : a), '') : null,
  };
}
