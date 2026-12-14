'use client';
import { COLOR_PRESETS } from '@/utils/defaults';

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  presets?: boolean;
}

/** Selector de color: <input type="color"> + presets rápidos */
export default function ColorField({ label, value, onChange, presets = true }: Props) {
  const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000';
  return (
    <div className="flex flex-col gap-1.5 py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[var(--muted)]">{label}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-[var(--muted)]">{value}</span>
          <input
            type="color"
            value={hex}
            onChange={(e) => onChange(e.target.value)}
            className="h-6 w-8 cursor-pointer rounded border border-[var(--border)] bg-transparent p-0"
          />
        </div>
      </div>
      {presets && (
        <div className="flex flex-wrap justify-end gap-1">
          {COLOR_PRESETS.map((c) => (
            <button
              key={c}
              title={c}
              onClick={() => onChange(c)}
              className={`h-4 w-4 rounded-sm border ${c.toLowerCase() === value.toLowerCase() ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'}`}
              style={{ background: c }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
