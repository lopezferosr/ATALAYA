import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { runTask } from '../tasks';
import { shopifyGraphql } from './admin';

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

/** Sincroniza los pedidos de los últimos N días (datos reales, sin datos personales del cliente). */
export async function syncOrders(connectionId: string, days = 90) {
  const db = await getDb();
  const storesForConn = await db.query.stores.findMany({ where: eq(schema.stores.connectionId, connectionId) });
  const productToStore = new Map(storesForConn.filter((s) => s.shopifyProductId).map((s) => [s.shopifyProductId!, s.id]));
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

  return runTask('sync', null, 'Sincronizando pedidos de Shopify', async () => {
    let cursor: string | null = null;
    let count = 0;
    for (let page = 0; page < 20; page++) {
      const data: { orders: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: OrderNode[] } } = await shopifyGraphql(connectionId, ORDERS_QUERY, { cursor, q: `created_at:>=${since}` });
      for (const o of data.orders.nodes) {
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
        await db.insert(schema.orders).values(row).onConflictDoUpdate({ target: schema.orders.id, set: row });
        count++;
      }
      if (!data.orders.pageInfo.hasNextPage) break;
      cursor = data.orders.pageInfo.endCursor;
    }
    return { result: count, summary: `${count} pedidos sincronizados (últimos ${days} días)` };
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
