'use client';
import { ChevronDown, Star } from 'lucide-react';
import type { Timeframe } from '@/types';
import { TIMEFRAMES } from '@/utils/timeframes';
import { uiStore } from '@/hooks/stores';
import Popover from '@/components/ui/Popover';

const GROUPS: { label: string; items: Timeframe[] }[] = [
  { label: 'Minutos', items: ['1m', '3m', '5m', '15m', '30m'] },
  { label: 'Horas', items: ['1h', '2h', '4h', '6h', '12h'] },
  { label: 'Días', items: ['1D', '1W'] },
];

/** Temporalidades favoritas visibles + desplegable con todas (estrella para fijar) */
export default function TimeframePicker({ value, onChange }: { value: Timeframe; onChange: (tf: Timeframe) => void }) {
  const ui = uiStore.use();
  const favs = TIMEFRAMES.filter((t) => ui.favoriteTimeframes.includes(t));
  const shown = favs.includes(value) ? favs : [...favs, value].sort((a, b) => TIMEFRAMES.indexOf(a) - TIMEFRAMES.indexOf(b));
  const toggleFav = (tf: Timeframe) =>
    uiStore.set({
      ...uiStore.get(),
      favoriteTimeframes: ui.favoriteTimeframes.includes(tf) ? ui.favoriteTimeframes.filter((x) => x !== tf) : [...ui.favoriteTimeframes, tf],
    });

  return (
    <div className="flex items-center">
      <div className="hidden items-center md:flex">
        {shown.map((tf) => (
          <button
            key={tf}
            onClick={() => onChange(tf)}
            className={`h-7 rounded-md px-1.5 text-[12px] tabular-nums transition-colors ${
              value === tf ? 'font-semibold text-[var(--text)]' : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
            }`}
          >
            {tf}
          </button>
        ))}
      </div>
      <Popover
        className="w-56 p-2"
        trigger={() => (
          <button className="flex h-7 items-center gap-0.5 rounded-md px-1.5 text-[12px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]" title="Todas las temporalidades">
            <span className="font-semibold text-[var(--text)] md:hidden">{value}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        )}
      >
        {(close) => (
          <div className="space-y-2">
            {GROUPS.map((g) => (
              <div key={g.label}>
                <div className="px-1 pb-1 text-[10px] uppercase tracking-wider text-[var(--muted)]">{g.label}</div>
                <div className="grid grid-cols-5 gap-1">
                  {g.items.map((tf) => (
                    <div key={tf} className="group relative">
                      <button
                        onClick={() => {
                          onChange(tf);
                          close();
                        }}
                        className={`h-7 w-full rounded-md text-[12px] ${value === tf ? 'bg-[var(--accent)] text-white' : 'hover:bg-[var(--hover)]'}`}
                      >
                        {tf}
                      </button>
                      <button
                        onClick={() => toggleFav(tf)}
                        title={ui.favoriteTimeframes.includes(tf) ? 'Quitar de favoritas' : 'Añadir a favoritas'}
                        className="absolute -right-1 -top-1 hidden rounded-full bg-[var(--elev)] p-0.5 group-hover:block"
                      >
                        <Star className={`h-2.5 w-2.5 ${ui.favoriteTimeframes.includes(tf) ? 'fill-[#f5b301] text-[#f5b301]' : 'text-[var(--muted)]'}`} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="px-1 text-[10px] text-[var(--muted)]">Pasa el ratón sobre una temporalidad y pulsa la estrella para fijarla en la barra.</p>
          </div>
        )}
      </Popover>
    </div>
  );
}
