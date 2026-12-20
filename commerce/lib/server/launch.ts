import 'server-only';
import { and, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { launchChecklist, launchProgress } from '@/lib/launch';
import { viability } from '@/lib/viability';
import type { Pricing, ProductData, StoreContent, StoreStatus } from '@/lib/types';
import { getBusinessInfo, missingBusinessFields } from './settings';
import { getAdPerformance } from './performance';
import type { StoreRow } from './pipeline';

export async function launchState(store: StoreRow) {
  const db = await getDb();
  const [biz, adSpend, order, connection, perf] = await Promise.all([
    getBusinessInfo(),
    db.query.expenses.findFirst({ where: and(eq(schema.expenses.storeId, store.id), eq(schema.expenses.category, 'Publicidad')) }),
    db.query.orders.findFirst({ where: eq(schema.orders.storeId, store.id) }),
    store.connectionId ? db.query.shopifyConnections.findFirst({ where: eq(schema.shopifyConnections.id, store.connectionId) }) : db.query.shopifyConnections.findFirst(),
    getAdPerformance(30, store.id),
  ]);
  const v = store.pricing ? viability(store.pricing as Pricing) : null;
  const items = launchChecklist({
    status: store.status as StoreStatus,
    product: store.product as ProductData | null,
    content: store.content as StoreContent | null,
    businessMissing: missingBusinessFields(biz),
    hasConnection: !!connection,
    viabilityVerdict: v?.verdict ?? null,
    manual: (store.launch as Record<string, boolean> | null) ?? {},
    hasAdSpend: !!adSpend,
    hasOrders: !!order,
  });
  return { items, progress: launchProgress(items), viability: v, performance: perf[0] ?? null, shopDomain: connection?.shopDomain ?? null };
}
