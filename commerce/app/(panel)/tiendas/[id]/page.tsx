import { notFound } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { aiAvailable } from '@/lib/server/ai';
import { findStore } from '@/lib/server/pipeline';
import { getBusinessInfo, getPreferences, missingBusinessFields } from '@/lib/server/settings';
import { StoreWorkspace } from '@/components/store/StoreWorkspace';

export default async function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const store = await findStore(id);
  if (!store) notFound();
  const [connections, suppliers, ai, biz, prefs] = await Promise.all([
    db.select().from(schema.shopifyConnections).orderBy(desc(schema.shopifyConnections.createdAt)),
    db.select({ id: schema.suppliers.id, name: schema.suppliers.name }).from(schema.suppliers),
    aiAvailable(),
    getBusinessInfo(),
    getPreferences(),
  ]);
  return (
    <StoreWorkspace
      initial={store}
      connections={connections.map((c) => ({ id: c.id, shopDomain: c.shopDomain, shopName: c.shopName }))}
      suppliers={suppliers}
      aiEnabled={ai}
      webResearch={prefs.aiWebResearch}
      lowMarginPct={prefs.lowMarginPct}
      businessMissing={missingBusinessFields(biz)}
    />
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const store = await db.query.stores.findFirst({ where: eq(schema.stores.id, id), columns: { name: true } });
  return { title: store?.name ?? 'Tienda' };
}
