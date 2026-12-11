'use client';
import { useState } from 'react';
import type { ComponentType } from 'react';
import {
  Crosshair, TrendingUp, MoveRight, Minus, Square, Ruler, Magnet, Lock, LockOpen, Trash2, Eye, EyeOff,
  ArrowUpFromLine, ArrowDownFromLine, AlignVerticalSpaceAround,
} from 'lucide-react';
import type { DrawingTool } from '@/types';
import { drawingUiStore, drawingsStore, layoutStore } from '@/hooks/stores';
import { selectedDrawingStore } from '@/hooks/ephemeral';

type Icon = ComponentType<{ className?: string }>;
const TOOLS: { id: DrawingTool; label: string; icon: Icon; key?: string }[] = [
  { id: 'cursor', label: 'Cursor en cruz / selección (Esc)', icon: Crosshair },
  { id: 'trendline', label: 'Línea de tendencia', icon: TrendingUp },
  { id: 'hray', label: 'Rayo horizontal', icon: MoveRight },
  { id: 'hline', label: 'Línea horizontal (soporte / resistencia)', icon: Minus },
  { id: 'rect', label: 'Rectángulo / zona de oferta y demanda', icon: Square },
  { id: 'fib', label: 'Retroceso de Fibonacci', icon: AlignVerticalSpaceAround },
  { id: 'long', label: 'Posición larga', icon: ArrowUpFromLine },
  { id: 'short', label: 'Posición corta', icon: ArrowDownFromLine },
  { id: 'ruler', label: 'Regla de medición', icon: Ruler },
];

export default function DrawingToolbar() {
  const ui = drawingUiStore.use();
  const layout = layoutStore.use();
  const [confirm, setConfirm] = useState(false);
  const symbol = layout.panes[layout.activePane].symbol;
  const count = (drawingsStore.use()[symbol] ?? []).length;

  const btn = (active: boolean) =>
    `group relative flex h-9 w-9 items-center justify-center rounded transition-colors ${
      active ? 'bg-[#2962ff]/20 text-[#2962ff]' : 'text-[var(--text)] hover:bg-[var(--hover)]'
    }`;

  const Tip = ({ text }: { text: string }) => (
    <span className="pointer-events-none absolute left-11 z-50 hidden whitespace-nowrap rounded bg-[#363a45] px-2 py-1 text-[11px] text-white shadow group-hover:block">
      {text}
    </span>
  );

  return (
    <aside className="flex w-[46px] shrink-0 flex-col items-center gap-0.5 border-r border-[var(--border)] bg-[var(--panel)] py-2">
      {TOOLS.map((t) => (
        <button key={t.id} className={btn(ui.tool === t.id)} onClick={() => drawingUiStore.set({ ...ui, tool: t.id })}>
          <t.icon className="h-[18px] w-[18px]" />
          <Tip text={t.label} />
        </button>
      ))}
      <div className="my-1 h-px w-7 bg-[var(--border)]" />
      <label className={`${btn(false)} cursor-pointer`}>
        <span className="h-4 w-4 rounded-full border border-[var(--border)]" style={{ background: ui.color }} />
        <input type="color" value={ui.color} onChange={(e) => drawingUiStore.set({ ...ui, color: e.target.value })} className="absolute h-0 w-0 opacity-0" />
        <Tip text="Color de nuevos dibujos" />
      </label>
      <button className={btn(ui.magnet)} onClick={() => drawingUiStore.set({ ...ui, magnet: !ui.magnet })}>
        <Magnet className="h-[18px] w-[18px]" />
        <Tip text={`Modo imán (OHLC): ${ui.magnet ? 'activado' : 'desactivado'}`} />
      </button>
      <button className={btn(ui.locked)} onClick={() => drawingUiStore.set({ ...ui, locked: !ui.locked })}>
        {ui.locked ? <Lock className="h-[18px] w-[18px]" /> : <LockOpen className="h-[18px] w-[18px]" />}
        <Tip text={ui.locked ? 'Dibujos bloqueados' : 'Bloquear dibujos'} />
      </button>
      <button className={btn(ui.hidden)} onClick={() => drawingUiStore.set({ ...ui, hidden: !ui.hidden })}>
        {ui.hidden ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        <Tip text={ui.hidden ? 'Mostrar dibujos' : 'Ocultar dibujos'} />
      </button>
      <button
        className={`${btn(confirm)} ${confirm ? '!bg-[#f23645]/20 !text-[#f23645]' : ''}`}
        disabled={count === 0}
        onClick={() => {
          if (!confirm) {
            setConfirm(true);
            setTimeout(() => setConfirm(false), 2500);
            return;
          }
          drawingsStore.set((a) => ({ ...a, [symbol]: [] }));
          selectedDrawingStore.set(null);
          setConfirm(false);
        }}
      >
        <Trash2 className="h-[18px] w-[18px]" />
        <Tip text={confirm ? `Pulsa otra vez para borrar ${count} dibujos` : `Limpiar todos los dibujos de ${symbol}`} />
      </button>
    </aside>
  );
}
