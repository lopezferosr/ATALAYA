import Link from 'next/link';
import { unitEconomics } from '@/lib/finance';
import { money } from '@/lib/format';
import { detectNiche } from '@/lib/generator/niches';
import { artDataUri, buildArt } from '@/lib/theme/art';
import type { schema } from '@/lib/db/schema-client';
import type { StoreStatus } from '@/lib/types';
import { StatusBadge } from './ui';

/** Tarjeta de tienda con su imagen (o su ilustración), precio y beneficio estimado por pedido. */
export function StoreCard({ store: s }: { store: typeof schema.stores.$inferSelect }) {
  const photo = s.product?.images.find((i) => i.authorized)?.url;
  const image = photo ?? (s.brand && s.product ? artDataUri(buildArt(detectNiche(s.product).id, s.brand.palette, 0)) : null);
  const ue = s.pricing?.price && s.pricing.costs.unitCost ? unitEconomics(s.pricing.price, s.pricing.costs) : null;
  return (
    <Link href={`/tiendas/${s.id}`} className="group overflow-hidden rounded-xl border border-line bg-white transition hover:shadow-md">
      <div className="relative aspect-[16/10] overflow-hidden bg-canvas">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image && <img src={image} alt="" referrerPolicy="no-referrer" className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" />}
        <span className="absolute top-3 left-3 rounded-full bg-white"><StatusBadge status={s.status as StoreStatus} /></span>
      </div>
      <div className="p-4">
        <p className="truncate font-semibold">{s.name}</p>
        <p className="mt-0.5 truncate text-xs text-ink-3">{s.content?.product.title ?? s.product?.title ?? new URL(s.sourceUrl).hostname}</p>
        <div className="tabular mt-3 flex justify-between gap-3 text-sm">
          <span>{s.pricing?.price ? money(s.pricing.price, s.pricing.currency) : 'Sin precio'}</span>
          {ue && <span className={ue.profitPerOrder < 0 ? 'text-bad' : 'text-ink-2'} title="Estimación con tus costes">≈ {money(ue.profitPerOrder, s.pricing!.currency)} por pedido</span>}
        </div>
      </div>
    </Link>
  );
}
