import { Store } from 'lucide-react';
import type { Brand } from '@/lib/types';

export function BrandMark({ store, size = 36 }: { store: { brand: Brand | null; name: string }; size?: number }) {
  if (!store.brand) {
    return <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-lg border border-line bg-white"><Store size={16} className="text-ink-3" /></div>;
  }
  const b = store.brand;
  return (
    <div style={{ width: size, height: size, background: b.palette.primary, color: b.palette.primaryText, fontFamily: `'${b.fonts.heading}', system-ui` }} className="grid shrink-0 place-items-center rounded-lg text-sm font-bold" aria-hidden="true">
      {b.name.slice(0, 1).toUpperCase()}
    </div>
  );
}
