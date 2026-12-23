import { headers } from 'next/headers';
import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { getBusinessInfo, getCostDefaults, getPreferences, missingBusinessFields, secretStatus } from '@/lib/server/settings';
import { SHOPIFY_SCOPES } from '@/lib/server/shopify/auth';
import { Notice, PageHeader } from '@/components/ui';
import { IntegrationsView } from '@/components/pages/IntegrationsView';

export const metadata = { title: 'Integraciones y ajustes' };

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const db = await getDb();
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3100';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  const origin = process.env.APP_URL || `${proto}://${host}`;
  const [business, costs, preferences, secrets, connections] = await Promise.all([
    getBusinessInfo(),
    getCostDefaults(),
    getPreferences(),
    secretStatus(),
    db.select().from(schema.shopifyConnections).orderBy(desc(schema.shopifyConnections.createdAt)),
  ]);
  return (
    <>
      <PageHeader title="Integraciones y ajustes" description="Conecta Shopify y la IA, y define los datos de tu negocio. Las claves se guardan cifradas en el servidor y nunca se muestran completas." />
      {sp.ok && <Notice tone="ok" className="mb-6">{sp.ok}</Notice>}
      {sp.error && <Notice tone="bad" className="mb-6">{sp.error}</Notice>}
      <IntegrationsView
        business={business}
        businessMissing={missingBusinessFields(business)}
        costs={costs}
        preferences={preferences}
        secrets={secrets}
        connections={connections.map((c) => ({ id: c.id, shopDomain: c.shopDomain, shopName: c.shopName, authType: c.authType, scopes: c.scopes, currency: c.currency, updatedAt: c.updatedAt }))}
        shopify={{ redirectUri: `${origin}/api/shopify/callback`, appUrl: origin, scopes: SHOPIFY_SCOPES }}
        appUrlConfigured={!!process.env.APP_URL}
      />
    </>
  );
}
