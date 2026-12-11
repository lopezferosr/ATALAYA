'use client';
import { useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import {
  Crosshair, TrendingUp, MoveRight, Minus, Square, Ruler, Magnet, Lock, LockOpen, Trash2, Eye, EyeOff,
  ArrowUpFromLine, ArrowDownFromLine, AlignVerticalSpaceAround, MoveUpRight, Equal, Brush, Type, Waypoints,
  Anchor, ChartBarBig,
} from 'lucide-react';
import type { DrawingTool } from '@/types';
import { drawingUiStore, drawingsStore, layoutStore } from '@/hooks/stores';
import { selectedDrawingStore } from '@/hooks/ephemeral';
import { useCompact } from '@/hooks/useMedia';
import Sheet from '@/components/ui/Sheet';

type Icon = ComponentType<{ className?: string }>;
type ToolDef = { id: DrawingTool; label: string; icon: Icon; iconClass?: string };
const GROUPS: { name: string; tools: ToolDef[] }[] = [
  { name: 'Cursor', tools: [{ id: 'cursor', label: 'Cursor en cruz / selección (Esc)', icon: Crosshair }] },
  {
    name: 'Líneas',
    tools: [
      { id: 'trendline', label: 'Línea de tendencia', icon: TrendingUp },
      { id: 'arrow', label: 'Flecha', icon: MoveUpRight },
      { id: 'hray', label: 'Rayo horizontal', icon: MoveRight },
      { id: 'hline', label: 'Línea horizontal (soporte / resistencia)', icon: Minus },
      { id: 'channel', label: 'Canal paralelo', icon: Equal, iconClass: '-rotate-[30deg]' },
    ],
  },
  {
    name: 'Formas y notas',
    tools: [
      { id: 'rect', label: 'Rectángulo / zona de oferta y demanda', icon: Square },
      { id: 'brush', label: 'Pincel (mano alzada)', icon: Brush },
      { id: 'text', label: 'Texto / nota', icon: Type },
    ],
  },
  {
    name: 'Fibonacci',
    tools: [
      { id: 'fib', label: 'Retroceso de Fibonacci', icon: AlignVerticalSpaceAround },
      { id: 'fibext', label: 'Extensión de Fibonacci (3 puntos)', icon: Waypoints },
    ],
  },
  {
    name: 'Posiciones y medición',
    tools: [
      { id: 'long', label: 'Posición larga', icon: ArrowUpFromLine },
      { id: 'short', label: 'Posición corta', icon: ArrowDownFromLine },
      { id: 'ruler', label: 'Regla de medición', icon: Ruler },
    ],
  },
  {
    name: 'Volumen',
    tools: [
      { id: 'avwap', label: 'VWAP anclado', icon: Anchor },
      { id: 'vprofile', label: 'Perfil de volumen de rango fijo', icon: ChartBarBig },
    ],
  },
];

/**
 * Grupo de herramientas al estilo TradingView: muestra la última usada del grupo;
 * la flecha de la esquina (o un segundo clic sobre la herramienta activa) abre el resto.
 */
function ToolGroup({ name, tools, current, onPick }: { name: string; tools: ToolDef[]; current: DrawingTool; onPick: (t: DrawingTool) => void }) {
  const [last, setLast] = useState<DrawingTool>(tools[0].id);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inGroup = tools.some((t) => t.id === current);
  const shown = tools.find((t) => t.id === (inGroup ? current : last)) ?? tools[0];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pick = (t: DrawingTool) => {
    setLast(t);
    setOpen(false);
    onPick(t);
  };

  return (
    <div ref={ref} className="relative">
      <Btn
        title={tools.length > 1 && inGroup ? `${shown.label} · pulsa otra vez para ver más` : shown.label}
        active={inGroup}
        onClick={() => (tools.length > 1 && inGroup ? setOpen((o) => !o) : pick(shown.id))}
      >
        <shown.icon className={`h-4 w-4 ${shown.iconClass ?? ''}`} />
      </Btn>
      {tools.length > 1 && (
        <button
          aria-label={`Más herramientas: ${name}`}
          onClick={() => setOpen((o) => !o)}
          className="absolute bottom-0 right-0 h-3 w-3 text-[var(--muted)] hover:text-[var(--text)]"
        >
          <svg viewBox="0 0 6 6" className="h-full w-full"><path d="M6 1v5H1z" fill="currentColor" /></svg>
        </button>
      )}
      {open && (
        <div className="absolute left-10 top-0 z-50 w-60 rounded-lg border border-[var(--border)] bg-[var(--elev)] p-1 text-[var(--text)] shadow-xl shadow-black/30">
          <div className="px-2 pb-1 pt-1 text-[10px] uppercase tracking-wider text-[var(--muted)]">{name}</div>
          {tools.map((t) => (
            <button
              key={t.id}
              onClick={() => pick(t.id)}
              className={`flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-[var(--hover)] ${current === t.id ? 'text-[var(--accent)]' : ''}`}
            >
              <t.icon className={`h-4 w-4 ${t.iconClass ?? ''}`} /> {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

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
  return useCompact() ? <CompactDrawingBar /> : <DesktopDrawingBar />;
}

const ALL_TOOLS = GROUPS.flatMap((g) => g.tools);

/**
 * Móvil: la barra lateral se pliega en un botón flotante sobre el gráfico.
 * Al tocarlo sale una hoja con todas las herramientas; al elegir una se cierra sola.
 */
function CompactDrawingBar() {
  const ui = drawingUiStore.use();
  const layout = layoutStore.use();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const symbol = layout.panes[layout.activePane].symbol;
  const count = (drawingsStore.use()[symbol] ?? []).length;
  const current = ALL_TOOLS.find((t) => t.id === ui.tool) ?? ALL_TOOLS[0];
  const drawing = ui.tool !== 'cursor';
  const pick = (t: DrawingTool) => {
    drawingUiStore.set({ ...drawingUiStore.get(), tool: t });
    setOpen(false);
  };
  const fab = 'flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--elev)] shadow-lg shadow-black/30';
  const toggle = (on: boolean) =>
    `flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border text-[11px] ${on ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)]'}`;

  return (
    <>
      <div className="absolute bottom-24 left-2 z-20 flex flex-col gap-2">
        {drawing && (
          <button aria-label="Volver al cursor" title="Volver al cursor" onClick={() => pick('cursor')} className={`${fab} text-[var(--muted)]`}>
            <Crosshair className="h-5 w-5" />
          </button>
        )}
        <button
          aria-label="Herramientas de dibujo"
          title={`Dibujo: ${current.label}`}
          onClick={() => setOpen(true)}
          className={`${fab} ${drawing ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`}
        >
          {drawing ? <current.icon className={`h-5 w-5 ${current.iconClass ?? ''}`} /> : <Brush className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <Sheet onClose={() => setOpen(false)} title="Dibujo">
          <div className="space-y-3 px-3 pb-3">
            {GROUPS.slice(1).map((g) => (
              <div key={g.name}>
                <div className="px-1 pb-1.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">{g.name}</div>
                <div className="grid grid-cols-3 gap-2">
                  {g.tools.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => pick(t.id)}
                      className={`flex h-[60px] flex-col items-center justify-center gap-1 rounded-xl border px-1 text-center text-[10.5px] leading-tight ${
                        ui.tool === t.id ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border)]'
                      }`}
                    >
                      <t.icon className={`h-5 w-5 shrink-0 ${t.iconClass ?? ''}`} />
                      <span className="line-clamp-2">{t.label.split(' (')[0].split(' / ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <div className="px-1 pb-1.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">Opciones</div>
              <div className="flex gap-2">
                <label className={`${toggle(false)} relative cursor-pointer`}>
                  <span className="h-4 w-4 rounded-full ring-1 ring-[var(--border)]" style={{ background: ui.color }} />
                  <input type="color" value={ui.color} onChange={(e) => drawingUiStore.set({ ...ui, color: e.target.value })} className="absolute inset-0 h-full w-full opacity-0" />
                </label>
                <button aria-label="Imán OHLC" className={toggle(ui.magnet)} onClick={() => drawingUiStore.set({ ...ui, magnet: !ui.magnet })}>
                  <Magnet className="h-4 w-4" />
                </button>
                <button aria-label={ui.locked ? 'Desbloquear dibujos' : 'Bloquear dibujos'} className={toggle(ui.locked)} onClick={() => drawingUiStore.set({ ...ui, locked: !ui.locked })}>
                  {ui.locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
                </button>
                <button aria-label={ui.hidden ? 'Mostrar dibujos' : 'Ocultar dibujos'} className={toggle(ui.hidden)} onClick={() => drawingUiStore.set({ ...ui, hidden: !ui.hidden })}>
                  {ui.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  aria-label={`Limpiar dibujos de ${symbol}`}
                  disabled={count === 0}
                  className={`${toggle(false)} disabled:opacity-30 ${confirm ? '!border-[#f7525f] !text-[#f7525f]' : ''}`}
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
                  <Trash2 className="h-4 w-4" />
                  {confirm && <span>¿{count}?</span>}
                </button>
              </div>
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
}

function DesktopDrawingBar() {
  const ui = drawingUiStore.use();
  const layout = layoutStore.use();
  const [confirm, setConfirm] = useState(false);
  const symbol = layout.panes[layout.activePane].symbol;
  const count = (drawingsStore.use()[symbol] ?? []).length;
  const ic = 'h-4 w-4';

  return (
    <aside className="flex w-10 shrink-0 flex-col items-center gap-0.5 border-r border-[var(--border)] bg-[var(--panel)] py-1.5">
      {GROUPS.map((g, gi) => (
        <div key={g.name} className={gi === 1 ? 'mt-2' : ''}>
          <ToolGroup name={g.name} tools={g.tools} current={ui.tool} onPick={(t) => drawingUiStore.set({ ...drawingUiStore.get(), tool: t })} />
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
