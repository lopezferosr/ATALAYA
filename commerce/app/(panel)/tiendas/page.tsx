import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { Plus, Store } from 'lucide-react';
import { getDb, schema } from '@/lib/db';
import { money, dateTime } from '@/lib/format';
import { Card, EmptyState, LinkButton, PageHeader, StatusBadge } from '@/components/ui';
import { BrandMark } from '@/components/BrandMark';
import type { StoreStatus } from '@/lib/types';

export const metadata = { title: 'Mis tiendas' };

export default async function StoresPage() {
  const db = await getDb();
  const stores = await db.select().from(schema.stores).orderBy(desc(schema.stores.updatedAt));
  return (
    <>
      <PageHeader title="Mis tiendas" description="Cada tienda nace de un producto. Abre una para revisar, editar y publicar." action={<LinkButton href="/tiendas/nueva"><Plus size={16} /> Nueva tienda</LinkButton>} />
      <Card>
        {stores.length === 0 ? (
          <EmptyState icon={<Store size={20} />} title="Aún no hay tiendas" text="Crea la primera pegando el enlace de un producto." action={<LinkButton href="/tiendas/nueva">Crear tienda</LinkButton>} />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-3">
                <th className="px-5 py-3 font-medium">Tienda</th>
                <th className="px-3 py-3 font-medium">Estado</th>
                <th className="px-3 py-3 font-medium">Precio</th>
                <th className="px-3 py-3 font-medium">Shopify</th>
                <th className="px-5 py-3 text-right font-medium">Actualizada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {stores.map((s) => (
                <tr key={s.id} className="hover:bg-canvas">
                  <td className="px-5 py-3">
                    <Link href={`/tiendas/${s.id}`} className="flex items-center gap-3">
                      <BrandMark store={s} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{s.name}</span>
                        <span className="block truncate text-xs text-ink-3">{s.product?.title || new URL(s.sourceUrl).hostname}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3"><StatusBadge status={s.status as StoreStatus} /></td>
                  <td className="tabular px-3">{s.pricing?.price ? money(s.pricing.price, s.pricing.currency) : '—'}</td>
                  <td className="px-3 text-ink-3">{s.shopifyProductId ? 'Conectada' : '—'}</td>
                  <td className="px-5 text-right text-ink-3">{dateTime(s.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
