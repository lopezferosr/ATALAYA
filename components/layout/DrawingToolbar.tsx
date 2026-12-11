'use client';
import { useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import {
  Crosshair, TrendingUp, MoveRight, Minus, Square, Ruler, Magnet, Lock, LockOpen, Trash2, Eye, EyeOff,
  ArrowUpFromLine, ArrowDownFromLine, AlignVerticalSpaceAround,
} from 'lucide-react';
import type { DrawingTool } from '@/types';
import { drawingUiStore, drawingsStore, layoutStore } from '@/hooks/stores';
import { selectedDrawingStore } from '@/hooks/ephemeral';

type Icon = ComponentType<{ className?: string }>;
const GROUPS: { id: DrawingTool; label: string; icon: Icon }[][] = [
  [{ id: 'cursor', label: 'Cursor en cruz / selección (Esc)', icon: Crosshair }],
  [
    { id: 'trendline', label: 'Línea de tendencia', icon: TrendingUp },
    { id: 'hray', label: 'Rayo horizontal', icon: MoveRight },
    { id: 'hline', label: 'Línea horizontal (soporte / resistencia)', icon: Minus },
    { id: 'rect', label: 'Rectángulo / zona de oferta y demanda', icon: Square },
    { id: 'fib', label: 'Retroceso de Fibonacci', icon: AlignVerticalSpaceAround },
  ],
  [
    { id: 'long', label: 'Posición larga', icon: ArrowUpFromLine },
    { id: 'short', label: 'Posición corta', icon: ArrowDownFromLine },
    { id: 'ruler', label: 'Regla de medición', icon: Ruler },
  ],
];

function Btn({ active, danger, title, onClick, disabled, children }: { active?: boolean; danger?: boolean; title: string; onClick?: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button aria-label={title}
      onClick={onClick}
      disabled={disabled}
      className={`group relative flex h-8 w-8 items-center justify-center rounded-md transition-colors disabled:opacity-30 ${
        danger ? 'bg-[#f7525f]/15 text-[#f7525f]' : active ? 'bg-[var(--hover)] text-[var(--accent)]' : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
      }`}
    >
      {children}
      <span className="pointer-events-none absolute left-10 z-50 hidden whitespace-nowrap rounded-md bg-[var(--elev)] px-2 py-1 text-[11px] text-[var(--text)] shadow-lg ring-1 ring-[var(--border)] group-hover:block">
        {title}
      </span>
    </button>
  );
}

export default function DrawingToolbar() {
  const ui = drawingUiStore.use();
  const layout = layoutStore.use();
  const [confirm, setConfirm] = useState(false);
  const symbol = layout.panes[layout.activePane].symbol;
  const count = (drawingsStore.use()[symbol] ?? []).length;
  const ic = 'h-4 w-4';

  return (
    <aside className="flex w-10 shrink-0 flex-col items-center gap-0.5 border-r border-[var(--border)] bg-[var(--panel)] py-1.5">
      {GROUPS.map((g, gi) => (
        <div key={gi} className={`flex flex-col gap-0.5 ${gi > 0 ? 'mt-2' : ''}`}>
          {g.map((t) => (
            <Btn key={t.id} title={t.label} active={ui.tool === t.id} onClick={() => drawingUiStore.set({ ...ui, tool: t.id })}>
              <t.icon className={ic} />
            </Btn>
          ))}
        </div>
      ))}
      <div className="mt-auto flex flex-col gap-0.5">
        <label className="group relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--hover)]" title="Color de nuevos dibujos">
          <span className="h-3 w-3 rounded-full ring-1 ring-[var(--border)]" style={{ background: ui.color }} />
          <input type="color" value={ui.color} onChange={(e) => drawingUiStore.set({ ...ui, color: e.target.value })} className="absolute h-0 w-0 opacity-0" />
        </label>
        <Btn title={`Imán OHLC: ${ui.magnet ? 'activado' : 'desactivado'}`} active={ui.magnet} onClick={() => drawingUiStore.set({ ...ui, magnet: !ui.magnet })}>
          <Magnet className={ic} />
        </Btn>
        <Btn title={ui.locked ? 'Dibujos bloqueados' : 'Bloquear dibujos'} active={ui.locked} onClick={() => drawingUiStore.set({ ...ui, locked: !ui.locked })}>
          {ui.locked ? <Lock className={ic} /> : <LockOpen className={ic} />}
        </Btn>
        <Btn title={ui.hidden ? 'Mostrar dibujos' : 'Ocultar dibujos'} active={ui.hidden} onClick={() => drawingUiStore.set({ ...ui, hidden: !ui.hidden })}>
          {ui.hidden ? <EyeOff className={ic} /> : <Eye className={ic} />}
        </Btn>
        <Btn
          title={confirm ? `Pulsa otra vez para borrar ${count} dibujos` : `Limpiar dibujos de ${symbol}`}
          danger={confirm}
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
          <Trash2 className={ic} />
        </Btn>
      </div>
    </aside>
  );
}
