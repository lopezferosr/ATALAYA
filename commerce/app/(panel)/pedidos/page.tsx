import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { OrdersView } from '@/components/pages/OrdersView';

export const metadata = { title: 'Pedidos e inventario' };

export default async function OrdersPage() {
  const db = await getDb();
  const [orders, connections, stores] = await Promise.all([
    db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt)).limit(300),
    db.select().from(schema.shopifyConnections),
    db.select({ id: schema.stores.id, name: schema.stores.name }).from(schema.stores),
  ]);
  return (
    <>
      <PageHeader title="Pedidos e inventario" description="Datos reales sincronizados desde Shopify. Sin datos personales de tus clientes en la plataforma." />
      <OrdersView orders={orders} connections={connections.map((c) => ({ id: c.id, shopDomain: c.shopDomain }))} storeNames={Object.fromEntries(stores.map((s) => [s.id, s.name]))} />
    </>
  );
}
