'use client';
import type { AssetClass } from '@/types';

export type AssetFilterValue = 'all' | AssetClass;

const OPTIONS: { id: AssetFilterValue; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'crypto', label: 'Cripto' },
  { id: 'forex', label: 'Forex/Oro' },
];

export default function AssetFilter({ value, onChange }: { value: AssetFilterValue; onChange: (v: AssetFilterValue) => void }) {
  return (
    <div className="seg">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className="seg-item"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AssetBadge({ cls }: { cls: AssetClass }) {
  return (
    <span
      title={cls === 'crypto' ? 'Criptomonedas' : 'Forex y metales'}
      className="min-w-0 truncate text-[10px] font-medium text-[var(--muted)]"
    >
      {cls === 'crypto' ? 'Cripto' : 'FX/Oro'}
    </span>
  );
}
