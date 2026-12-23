import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/server/auth';
import { findStore } from '@/lib/server/pipeline';
import { getBusinessInfo } from '@/lib/server/settings';
import { StorePreview } from '@/components/preview/StorePreview';
import type { Brand, Pricing, ProductData, StoreContent } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ p?: string; fotos?: string }> }) {
  await requireUser();
  const { id } = await params;
  const { p = 'home', fotos } = await searchParams;
  const store = await findStore(id);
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
      sourcePhotos={fotos === '1'}
    />
  );
}
