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
    <div className="flex gap-1">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full px-2.5 py-0.5 text-[11px] ${value === o.id ? 'bg-[#3b82f6] text-white' : 'bg-[var(--hover)] text-[var(--muted)] hover:text-[var(--text)]'}`}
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
      className={`min-w-0 truncate rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide ${
        cls === 'crypto' ? 'bg-[#f7931a]/15 text-[#f7931a]' : 'bg-[#ffd54f]/15 text-[#e0b100]'
      }`}
    >
      {cls === 'crypto' ? 'Cripto' : 'FX/Oro'}
    </span>
  );
}
