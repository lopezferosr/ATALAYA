import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { requireUser } from '@/lib/server/auth';
import { getBusinessInfo } from '@/lib/server/settings';
import { StorePreview } from '@/components/preview/StorePreview';
import type { Brand, Pricing, ProductData, StoreContent } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ p?: string }> }) {
  await requireUser();
  const { id } = await params;
  const { p = 'home' } = await searchParams;
  const db = await getDb();
  const store = await db.query.stores.findFirst({ where: eq(schema.stores.id, id) });
  if (!store?.brand || !store.content) notFound();
  const biz = await getBusinessInfo();
  return (
    <StorePreview
      page={p}
      brand={store.brand as Brand}
      content={store.content as StoreContent}
      product={store.product as ProductData}
      pricing={store.pricing as Pricing}
      email={biz.email}
      freeShippingThreshold={biz.freeShippingThreshold}
    />
  );
}
