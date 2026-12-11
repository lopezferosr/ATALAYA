'use client';
import type { ComponentType, ReactNode } from 'react';
import {
  ChartCandlestick, ChartBar, ChartLine, ChartArea, CandlestickChart, Square, Columns2, Rows2, LayoutGrid,
  Crosshair, Link2, History, Settings, PanelRightClose, PanelRightOpen, CodeXml, ChevronDown, Telescope, Bell, FunctionSquare,
} from 'lucide-react';
import { FlaskConical, NotebookPen } from 'lucide-react';
import type { ChartType, LayoutMode } from '@/types';
import { layoutStore, settingsStore, uiStore, scriptsStore } from '@/hooks/stores';
import { alertsStore } from '@/hooks/alerts';
import { updatePane, addIndicator } from '@/hooks/layoutActions';
import { replayStore, setReplay, REPLAY_OFF } from '@/hooks/ephemeral';
import { modalStore } from '@/hooks/ephemeral';
import SymbolSearch from './SymbolSearch';
import FeedIndicator from './FeedIndicator';
import TimeframePicker from './TimeframePicker';
import Popover from '@/components/ui/Popover';

type Icon = ComponentType<{ className?: string }>;
const CHART_TYPES: { id: ChartType; label: string; icon: Icon }[] = [
  { id: 'candles', label: 'Velas japonesas', icon: ChartCandlestick },
  { id: 'hollow', label: 'Velas huecas', icon: CandlestickChart },
  { id: 'bars', label: 'Barras OHLC', icon: ChartBar },
  { id: 'line', label: 'Línea', icon: ChartLine },
  { id: 'area', label: 'Área', icon: ChartArea },
];
const LAYOUTS: { id: LayoutMode; label: string; icon: Icon }[] = [
  { id: '1', label: '1 gráfico', icon: Square },
  { id: '2v', label: '2 verticales (lado a lado)', icon: Columns2 },
  { id: '2h', label: '2 horizontales (uno encima)', icon: Rows2 },
  { id: '4', label: 'Cuadrícula 2×2', icon: LayoutGrid },
];

const iconBtn = (active = false) =>
  `relative flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-2 text-[12px] transition-colors ${
    active ? 'text-[var(--accent)]' : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
  }`;
const Gap = () => <div className="mx-1 hidden h-4 w-px bg-[var(--border)] sm:block" />;

function MenuItem({ active, onClick, children }: { active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--hover)] ${active ? 'text-[var(--accent)]' : ''}`}>
      {children}
    </button>
  );
}

export default function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const layout = layoutStore.use();
  const settings = settingsStore.use();
  const ui = uiStore.use();
  const scripts = scriptsStore.use();
  const replays = replayStore.use();
  const activeAlerts = alertsStore.use().filter((a) => a.active).length;
  const pane = layout.panes[layout.activePane];
  const replayOn = (replays[pane.id] ?? REPLAY_OFF).mode !== 'off';
  const ct = CHART_TYPES.find((c) => c.id === settings.chartType) ?? CHART_TYPES[0];
  const lt = LAYOUTS.find((l) => l.id === layout.mode) ?? LAYOUTS[0];

  return (
    <header className="flex h-10 shrink-0 items-center gap-0 sm:gap-0.5 border-b border-[var(--border)] bg-[var(--panel)] px-1.5 text-[var(--text)]">
      <div className="hidden h-8 w-8 items-center justify-center sm:flex" title="Atalaya">
        <Telescope className="h-[18px] w-[18px] text-[var(--accent)]" />
      </div>
      <SymbolSearch value={pane.symbol} onSelect={(s) => updatePane(layout.activePane, { symbol: s })} />
      <Gap />
      <TimeframePicker value={pane.timeframe} onChange={(tf) => updatePane(layout.activePane, { timeframe: tf })} />
      <Gap />
      <Popover
        className="w-48 p-1"
        trigger={() => (
          <button className={`${iconBtn()} max-sm:hidden`} title={`Tipo de gráfico: ${ct.label}`}>
            <ct.icon className="h-4 w-4" />
          </button>
        )}
      >
        {(close) =>
          CHART_TYPES.map((c) => (
            <MenuItem key={c.id} active={c.id === settings.chartType} onClick={() => { settingsStore.set({ ...settings, chartType: c.id }); close(); }}>
              <c.icon className="h-4 w-4" /> {c.label}
            </MenuItem>
          ))
        }
      </Popover>
      <Popover
        className="w-64 p-1"
        trigger={() => (
          <button className={iconBtn()} title="Indicadores">
            <FunctionSquare className="h-4 w-4" />
            <span className="hidden lg:inline">Indicadores</span>
          </button>
        )}
      >
        {(close) => (
          <div>
            <div className="px-2.5 pb-1 pt-1.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">Añadir al gráfico activo</div>
            {scripts.map((s) => (
              <MenuItem key={s.id} onClick={() => { addIndicator(layout.activePane, s.id); close(); }}>
                <span className="flex-1">{s.name}</span>
                {s.template && <span className="text-[10px] text-[var(--muted)]">plantilla</span>}
              </MenuItem>
            ))}
            <div className="mt-1 border-t border-[var(--border)] pt-1">
              <MenuItem onClick={() => { uiStore.set({ ...ui, editorOpen: true }); close(); }}>
                <CodeXml className="h-4 w-4 text-[var(--accent)]" /> Abrir Pine Editor
              </MenuItem>
            </div>
          </div>
        )}
      </Popover>
      <button
        className={iconBtn(ui.rightPanelOpen && ui.rightTab === 'alerts')}
        title="Alertas"
        onClick={() => uiStore.set({ ...ui, rightPanelOpen: true, rightTab: 'alerts' })}
      >
        <Bell className="h-4 w-4" />
        {activeAlerts > 0 && (
          <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--accent)] px-0.5 text-[9px] font-semibold text-white">
            {activeAlerts}
          </span>
        )}
      </button>
      <button
        className={iconBtn(replayOn)}
        title="Replay de barras"
        onClick={() => (replayOn ? replayStore.set((s) => ({ ...s, [pane.id]: REPLAY_OFF })) : setReplay(pane.id, { mode: 'select', playing: false }))}
      >
        <History className="h-4 w-4" />
      </button>
      <button className={`${iconBtn()} max-sm:hidden`} title="Probador de estrategias" onClick={() => modalStore.set('backtest')}>
        <FlaskConical className="h-4 w-4" />
      </button>
      <button className={`${iconBtn()} max-md:hidden`} title="Diario de operaciones" onClick={() => modalStore.set('journal')}>
        <NotebookPen className="h-4 w-4" />
      </button>

      <div className="flex-1" />

      <FeedIndicator />
      <Gap />
      <Popover
        align="right"
        className="w-60 p-1"
        trigger={() => (
          <button className={`${iconBtn()} max-sm:hidden`} title="Layout multigráfico">
            <lt.icon className="h-4 w-4" />
            <ChevronDown className="h-3 w-3" />
          </button>
        )}
      >
        {(close) => (
          <div>
            {LAYOUTS.map((l) => (
              <MenuItem
                key={l.id}
                active={l.id === layout.mode}
                onClick={() => {
                  layoutStore.set({ ...layout, mode: l.id, activePane: Math.min(layout.activePane, l.id === '1' ? 0 : l.id === '4' ? 3 : 1) });
                  close();
                }}
              >
                <l.icon className="h-4 w-4" /> {l.label}
              </MenuItem>
            ))}
            <div className="mt-1 space-y-1.5 border-t border-[var(--border)] px-2.5 py-2 text-[12px]">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="flex items-center gap-1.5"><Crosshair className="h-3.5 w-3.5" /> Sincronizar crosshair</span>
                <input type="checkbox" checked={layout.syncCrosshair} onChange={(e) => layoutStore.set({ ...layout, syncCrosshair: e.target.checked })} className="accent-[var(--accent)]" />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Sincronizar símbolo</span>
                <input
                  type="checkbox"
                  checked={layout.syncSymbol}
                  onChange={(e) =>
                    layoutStore.set({
                      ...layout,
                      syncSymbol: e.target.checked,
                      panes: e.target.checked ? layout.panes.map((p) => ({ ...p, symbol: pane.symbol })) : layout.panes,
                    })
                  }
                  className="accent-[var(--accent)]"
                />
              </label>
            </div>
          </div>
        )}
      </Popover>
      <button className={`${iconBtn(ui.editorOpen)} max-sm:hidden`} onClick={() => uiStore.set({ ...ui, editorOpen: !ui.editorOpen })} title="Pine Editor">
        <CodeXml className="h-4 w-4" />
      </button>
      <button className={iconBtn()} onClick={onOpenSettings} title="Configuración del gráfico">
        <Settings className="h-4 w-4" />
      </button>
      <button className={iconBtn()} onClick={() => uiStore.set({ ...ui, rightPanelOpen: !ui.rightPanelOpen })} title="Panel derecho">
        {ui.rightPanelOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
      </button>
    </header>
  );
}
