import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { runTask } from '../tasks';
import { shopifyGraphql } from './admin';
import { normalizeChannel } from '@/lib/channels';

interface OrderNode {
  id: string;
  name: string;
  createdAt: string;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  currentTotalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
  currentSubtotalPriceSet: { shopMoney: { amount: string } };
  totalShippingPriceSet: { shopMoney: { amount: string } };
  currentTotalTaxSet: { shopMoney: { amount: string } };
  currentTotalDiscountsSet: { shopMoney: { amount: string } };
  totalRefundedSet: { shopMoney: { amount: string } };
  lineItems: { nodes: { title: string; quantity: number; sku: string | null; product: { id: string } | null }[] };
}

const ORDERS_QUERY = `query orders($cursor: String, $q: String) {
  orders(first: 100, after: $cursor, query: $q, sortKey: CREATED_AT, reverse: true) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id name createdAt displayFinancialStatus displayFulfillmentStatus
      currentTotalPriceSet { shopMoney { amount currencyCode } }
      currentSubtotalPriceSet { shopMoney { amount } }
      totalShippingPriceSet { shopMoney { amount } }
      currentTotalTaxSet { shopMoney { amount } }
      currentTotalDiscountsSet { shopMoney { amount } }
      totalRefundedSet { shopMoney { amount } }
      lineItems(first: 50) { nodes { title quantity sku product { id } } }
    }
  }
}`;

interface JourneyNode {
  id: string;
  customerJourneySummary: { ready: boolean; lastVisit: { source: string | null; referrerUrl: string | null; utmParameters: { source: string | null; campaign: string | null } | null } | null } | null;
}

const JOURNEY_QUERY = `query journeys($ids: [ID!]!) {
  nodes(ids: $ids) {
    ... on Order { id customerJourneySummary { ready lastVisit { source referrerUrl utmParameters { source campaign } } } }
  }
}`;

/**
 * Atribución por canal (última visita antes de la compra). Requiere que tu app tenga acceso a
 * «datos protegidos de clientes» en el Dev Dashboard; si no lo tiene, devolvemos null y seguimos sin atribución.
 */
async function fetchAttribution(connectionId: string, ids: string[]): Promise<Map<string, { channel: string; campaign: string | null }> | null> {
  try {
    const data = await shopifyGraphql<{ nodes: (JourneyNode | null)[] }>(connectionId, JOURNEY_QUERY, { ids });
    const out = new Map<string, { channel: string; campaign: string | null }>();
    for (const n of data.nodes) {
      const visit = n?.customerJourneySummary?.lastVisit;
      if (!n || !n.customerJourneySummary?.ready || !visit) continue;
      out.set(n.id, {
        channel: normalizeChannel({ utmSource: visit.utmParameters?.source, source: visit.source, referrerUrl: visit.referrerUrl }),
        campaign: visit.utmParameters?.campaign ?? null,
      });
    }
    return out;
  } catch {
    return null;
  }
}

/** Sincroniza los pedidos de los últimos N días (datos reales, sin datos personales del cliente). */
export async function syncOrders(connectionId: string, days = 90) {
  const db = await getDb();
  const storesForConn = await db.query.stores.findMany({ where: eq(schema.stores.connectionId, connectionId) });
  const productToStore = new Map(storesForConn.filter((s) => s.shopifyProductId).map((s) => [s.shopifyProductId!, s.id]));
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

  return runTask('sync', null, 'Sincronizando pedidos de Shopify', async () => {
    let cursor: string | null = null;
    let count = 0;
    let attributionOk = true;
    let attributed = 0;
    for (let page = 0; page < 20; page++) {
      const data: { orders: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: OrderNode[] } } = await shopifyGraphql(connectionId, ORDERS_QUERY, { cursor, q: `created_at:>=${since}` });
      const attribution = attributionOk && data.orders.nodes.length ? await fetchAttribution(connectionId, data.orders.nodes.map((o) => o.id)) : null;
      if (attributionOk && data.orders.nodes.length && !attribution) attributionOk = false;
      for (const o of data.orders.nodes) {
        const attr = attribution?.get(o.id);
        if (attr) attributed++;
        const lineItems = o.lineItems.nodes.map((l) => ({ title: l.title, quantity: l.quantity, sku: l.sku, productId: l.product?.id ?? null }));
        const storeId = lineItems.map((l) => (l.productId ? productToStore.get(l.productId) : undefined)).find(Boolean) ?? null;
        const row = {
          id: o.id,
          connectionId,
          storeId,
          name: o.name,
          createdAt: o.createdAt,
          currency: o.currentTotalPriceSet.shopMoney.currencyCode,
          total: Number(o.currentTotalPriceSet.shopMoney.amount),
          subtotal: Number(o.currentSubtotalPriceSet.shopMoney.amount),
          shipping: Number(o.totalShippingPriceSet.shopMoney.amount),
          taxes: Number(o.currentTotalTaxSet.shopMoney.amount),
          discounts: Number(o.currentTotalDiscountsSet.shopMoney.amount),
          refunded: Number(o.totalRefundedSet.shopMoney.amount),
          itemsCount: lineItems.reduce((a, l) => a + l.quantity, 0),
          financialStatus: o.displayFinancialStatus,
          fulfillmentStatus: o.displayFulfillmentStatus,
          lineItems,
          syncedAt: new Date().toISOString(),
        };
        // Si la atribución no está disponible, no sobrescribimos la que ya tuviéramos.
        const full = attr ? { ...row, channel: attr.channel, utmCampaign: attr.campaign } : row;
        await db.insert(schema.orders).values(full).onConflictDoUpdate({ target: schema.orders.id, set: full });
        count++;
      }
      if (!data.orders.pageInfo.hasNextPage) break;
      cursor = data.orders.pageInfo.endCursor;
    }
    const note = attributionOk ? ` · ${attributed} con canal atribuido` : ' · atribución por canal no disponible (revisa el acceso a datos protegidos de clientes)';
    return { result: count, summary: `${count} pedidos sincronizados (últimos ${days} días)${note}`, detail: { attributionOk, attributed } };
  });
}

export interface InventoryRow {
  productId: string;
  product: string;
  variant: string;
  sku: string | null;
  available: number | null;
  unitCost: number | null;
  price: number;
}

/** Inventario en vivo de los productos creados por la plataforma. */
export async function fetchInventory(connectionId: string): Promise<InventoryRow[]> {
  const data = await shopifyGraphql<{
    products: { nodes: { id: string; title: string; variants: { nodes: { title: string; sku: string | null; price: string; inventoryQuantity: number | null; inventoryItem: { unitCost: { amount: string } | null } }[] } }[] };
  }>(
    connectionId,
    `{ products(first: 50, query: "tag:atalaya-commerce") { nodes { id title variants(first: 100) { nodes { title sku price inventoryQuantity inventoryItem { unitCost { amount } } } } } } }`,
  );
  return data.products.nodes.flatMap((p) =>
    p.variants.nodes.map((v) => ({
      productId: p.id,
      product: p.title,
      variant: v.title,
      sku: v.sku,
      available: v.inventoryQuantity,
      unitCost: v.inventoryItem.unitCost ? Number(v.inventoryItem.unitCost.amount) : null,
      price: Number(v.price),
    })),
  );
}

/** Sesiones y conversión con ShopifyQL (requiere read_reports y un plan que lo permita). */
export async function fetchConversion(connectionId: string, days = 30): Promise<{ sessions: number; conversionRate: number } | null> {
  try {
    const data = await shopifyGraphql<{ shopifyqlQuery: { tableData: { columns: { name: string }[]; rows: unknown[] } | null; parseErrors: string[] } }>(
      connectionId,
      `query q($query: String!) { shopifyqlQuery(query: $query) { tableData { columns { name } rows } parseErrors } }`,
      { query: `FROM sessions SHOW sessions, conversion_rate SINCE -${days}d` },
    );
    const table = data.shopifyqlQuery.tableData;
    if (!table || data.shopifyqlQuery.parseErrors?.length || !table.rows.length) return null;
    const row = table.rows[0] as Record<string, unknown> | unknown[];
    const get = (name: string) => {
      if (Array.isArray(row)) return Number(row[table.columns.findIndex((c) => c.name === name)]);
      return Number((row as Record<string, unknown>)[name]);
    };
    const sessions = get('sessions');
    const rate = get('conversion_rate');
    if (!Number.isFinite(sessions)) return null;
    return { sessions, conversionRate: Number.isFinite(rate) ? (rate > 1 ? rate : rate * 100) : 0 };
  } catch {
    return null;
  }
}

/** Sincroniza todas las tiendas conectadas (para la sincronización automática). Devuelve un resumen por tienda. */
export async function syncAllConnections(days = 7) {
  const db = await getDb();
  const connections = await db.select().from(schema.shopifyConnections);
  const results: { shop: string; synced?: number; error?: string }[] = [];
  for (const c of connections) {
    try {
      results.push({ shop: c.shopDomain, synced: await syncOrders(c.id, days) });
    } catch (err) {
      results.push({ shop: c.shopDomain, error: (err as Error).message });
    }
  }
  return results;
}
