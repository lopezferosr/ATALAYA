'use client';
import { useState } from 'react';
import { ChevronDown, Plus, Star, X } from 'lucide-react';
import type { Timeframe, TimeframeUnit } from '@/types';
import { TIMEFRAMES, UNIT_LABEL, UNIT_MAX, compareTf, normalizeTf, parseTf, tfLongLabel } from '@/utils/timeframes';
import { uiStore } from '@/hooks/stores';
import Popover from '@/components/ui/Popover';

const GROUPS: { label: string; units: TimeframeUnit[] }[] = [
  { label: 'Minutos', units: ['m'] },
  { label: 'Horas', units: ['h'] },
  { label: 'Días, semanas y meses', units: ['D', 'W', 'M'] },
];

/** Temporalidades favoritas visibles + desplegable con todas (estrella para fijar, crear personalizadas) */
export default function TimeframePicker({ value, onChange }: { value: Timeframe; onChange: (tf: Timeframe) => void }) {
  const ui = uiStore.use();
  const custom = ui.customTimeframes ?? [];
  const all = [...new Set<Timeframe>([...TIMEFRAMES, ...custom])].sort(compareTf);
  const favs = all.filter((t) => ui.favoriteTimeframes.includes(t));
  const shown = favs.includes(value) ? favs : [...favs, value].sort(compareTf);

  const toggleFav = (tf: Timeframe) => {
    const u = uiStore.get();
    uiStore.set({ ...u, favoriteTimeframes: u.favoriteTimeframes.includes(tf) ? u.favoriteTimeframes.filter((x) => x !== tf) : [...u.favoriteTimeframes, tf] });
  };
  const remove = (tf: Timeframe) => {
    const u = uiStore.get();
    uiStore.set({ ...u, customTimeframes: (u.customTimeframes ?? []).filter((x) => x !== tf), favoriteTimeframes: u.favoriteTimeframes.filter((x) => x !== tf) });
    if (value === tf) onChange('1h');
  };

  return (
    <div className="flex items-center">
      <div className="hidden items-center md:flex">
        {shown.map((tf) => (
          <button
            key={tf}
            onClick={() => onChange(tf)}
            title={tfLongLabel(tf)}
            className={`h-7 rounded-md px-1.5 text-[12px] tabular-nums compact:h-11 transition-colors ${
              value === tf ? 'font-semibold text-[var(--text)]' : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
            }`}
          >
            {tf}
          </button>
        ))}
      </div>
      <Popover
        className="w-64 p-2"
        trigger={() => (
          <button className="flex h-7 items-center gap-0.5 rounded-md px-1.5 compact:h-11 compact:px-2.5 text-[12px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]" title="Todas las temporalidades">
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
                  {all.filter((tf) => g.units.includes(parseTf(tf)!.unit)).map((tf) => {
                    const isCustom = !TIMEFRAMES.includes(tf);
                    const fav = ui.favoriteTimeframes.includes(tf);
                    return (
                      <div key={tf} className="group relative">
                        <button
                          onClick={() => { onChange(tf); close(); }}
                          title={tfLongLabel(tf) + (isCustom ? ' (personalizada)' : '')}
                          className={`h-7 w-full rounded-md text-[12px] tabular-nums compact:h-11 ${value === tf ? 'bg-[var(--accent)] text-white' : 'hover:bg-[var(--hover)]'} ${isCustom && value !== tf ? 'text-[var(--accent)]' : ''}`}
                        >
                          {tf}
                        </button>
                        <button
                          onClick={() => toggleFav(tf)}
                          aria-label={fav ? `Quitar ${tf} de favoritas` : `Añadir ${tf} a favoritas`}
                          title={fav ? 'Quitar de favoritas' : 'Añadir a favoritas'}
                          className={`absolute -right-1 -top-1 rounded-full bg-[var(--elev)] p-0.5 ${fav ? 'block' : 'hidden group-hover:block [@media(hover:none)]:block'}`}
                        >
                          <Star className={`h-2.5 w-2.5 ${fav ? 'fill-[var(--warn)] text-[var(--warn)]' : 'text-[var(--muted)]'}`} />
                        </button>
                        {isCustom && (
                          <button
                            onClick={() => remove(tf)}
                            aria-label={`Borrar ${tf}`}
                            title="Borrar temporalidad"
                            className="absolute -left-1 -top-1 hidden rounded-full bg-[var(--elev)] p-0.5 text-[var(--muted)] hover:text-[var(--down)] group-hover:block [@media(hover:none)]:block"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <CreateCustom
              onCreate={(tf) => {
                const u = uiStore.get();
                if (!TIMEFRAMES.includes(tf) && !(u.customTimeframes ?? []).includes(tf)) {
                  uiStore.set({ ...u, customTimeframes: [...(u.customTimeframes ?? []), tf] });
                }
                onChange(tf);
                close();
              }}
            />
            <p className="px-1 text-[10px] leading-snug text-[var(--muted)]">La estrella fija una temporalidad en la barra. Las personalizadas (en azul) se construyen agregando velas menores cuando el proveedor no las tiene.</p>
          </div>
        )}
      </Popover>
    </div>
  );
}

function CreateCustom({ onCreate }: { onCreate: (tf: Timeframe) => void }) {
  const [open, setOpen] = useState(false);
  const [n, setN] = useState('2');
  const [unit, setUnit] = useState<TimeframeUnit>('m');
  const num = Number(n);
  const valid = Number.isInteger(num) && num >= 1 && num <= UNIT_MAX[unit];
  const preview = valid ? normalizeTf(num, unit) : null;

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex w-full items-center gap-1.5 rounded-md border border-dashed border-[var(--border)] px-2 py-1.5 text-[12px] text-[var(--muted)] compact:py-3 hover:border-[var(--accent)] hover:text-[var(--text)]">
        <Plus className="h-3.5 w-3.5" /> Crear temporalidad personalizada
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (preview) onCreate(preview);
      }}
      className="space-y-1.5 rounded-md border border-[var(--border)] p-2"
    >
      <div className="text-[11px] font-medium">Nueva temporalidad</div>
      <div className="flex gap-1.5">
        <input
          autoFocus
          inputMode="numeric"
          aria-label="Cantidad"
          value={n}
          onChange={(e) => setN(e.target.value.replace(/\D/g, '').slice(0, 4))}
          className="h-7 w-14 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-[12px] tabular-nums outline-none focus:border-[var(--accent)]"
        />
        <select
          aria-label="Unidad"
          value={unit}
          onChange={(e) => setUnit(e.target.value as TimeframeUnit)}
          className="h-7 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 text-[12px] outline-none focus:border-[var(--accent)]"
        >
          {(Object.keys(UNIT_LABEL) as TimeframeUnit[]).map((u) => (
            <option key={u} value={u}>{UNIT_LABEL[u][1]}</option>
          ))}
        </select>
        <button type="submit" disabled={!valid} className="h-7 rounded-md bg-[var(--accent)] px-2.5 text-[12px] font-medium text-white disabled:opacity-40">
          Crear
        </button>
      </div>
      <div className="text-[10px] text-[var(--muted)]">
        {valid ? <>Se mostrará como <b className="text-[var(--text)]">{preview}</b></> : `Entre 1 y ${UNIT_MAX[unit]} ${UNIT_LABEL[unit][1]}`}
      </div>
    </form>
  );
}
