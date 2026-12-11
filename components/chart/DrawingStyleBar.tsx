'use client';
import { Trash2, Copy } from 'lucide-react';
import { drawingsStore, drawingUiStore } from '@/hooks/stores';
import { selectedDrawingStore } from '@/hooks/ephemeral';
import { hexToRgba } from '@/utils/format';
import { uid } from '@/utils/id';
import type { Drawing } from '@/types';

const NAMES: Record<Drawing['type'], string> = {
  trendline: 'Línea de tendencia', hray: 'Rayo horizontal', hline: 'Línea horizontal', rect: 'Rectángulo',
  fib: 'Fibonacci', long: 'Posición larga', short: 'Posición corta', ruler: 'Regla',
};

/** Barra flotante para editar el dibujo seleccionado */
export default function DrawingStyleBar({ symbol }: { symbol: string }) {
  const sel = selectedDrawingStore.use();
  const all = drawingsStore.use();
  const locked = drawingUiStore.use().locked;
  if (!sel || sel.symbol !== symbol) return null;
  const d = (all[symbol] ?? []).find((x) => x.id === sel.id);
  if (!d) return null;

  const patch = (p: Partial<Drawing>) =>
    drawingsStore.set((a) => ({ ...a, [symbol]: (a[symbol] ?? []).map((x) => (x.id === d.id ? { ...x, ...p } : x)) }));

  return (
    <div className="absolute left-1/2 top-2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-xs text-[var(--text)] shadow-lg">
      <span className="text-[var(--muted)]">{NAMES[d.type]}</span>
      {d.type !== 'long' && d.type !== 'short' && (
        <label className="flex items-center gap-1" title="Color de línea">
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#2962ff'}
            disabled={locked}
            onChange={(e) => patch({ color: e.target.value, fillColor: hexToRgba(e.target.value, 0.15) })}
            className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
      )}
      {d.type === 'rect' && (
        <label className="flex items-center gap-1" title="Opacidad del relleno">
          <span className="text-[var(--muted)]">Relleno</span>
          <input
            type="range" min={0} max={0.6} step={0.05} disabled={locked}
            defaultValue={Number(/,\s*([\d.]+)\)$/.exec(d.fillColor)?.[1] ?? 0.15)}
            onChange={(e) => patch({ fillColor: hexToRgba(d.color, Number(e.target.value)) })}
            className="w-16 accent-[#2962ff]"
          />
        </label>
      )}
      {['trendline', 'hray', 'hline', 'rect'].includes(d.type) && (
        <select value={d.lineWidth} disabled={locked} onChange={(e) => patch({ lineWidth: Number(e.target.value) })} className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 py-0.5">
          {[1, 2, 3, 4].map((w) => <option key={w} value={w}>{w}px</option>)}
        </select>
      )}
      <button
        title="Duplicar"
        disabled={locked}
        className="rounded p-1 hover:bg-[var(--hover)] disabled:opacity-30"
        onClick={() => {
          const copy: Drawing = { ...structuredClone(d), id: uid('d_') };
          copy.points = copy.points.map((p) => ({ ...p, price: p.price * 1.002 }));
          drawingsStore.set((a) => ({ ...a, [symbol]: [...(a[symbol] ?? []), copy] }));
          selectedDrawingStore.set({ symbol, id: copy.id });
        }}
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
      <button
        title="Eliminar (Supr)"
        disabled={locked}
        className="rounded p-1 hover:bg-[var(--hover)] hover:text-[#f23645] disabled:opacity-30"
        onClick={() => {
          drawingsStore.set((a) => ({ ...a, [symbol]: (a[symbol] ?? []).filter((x) => x.id !== d.id) }));
          selectedDrawingStore.set(null);
        }}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
