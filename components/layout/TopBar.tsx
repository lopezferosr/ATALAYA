'use client';
import type { ComponentType } from 'react';
import {
  ChartCandlestick, ChartBar, ChartLine, ChartArea, CandlestickChart, Square, Columns2, Rows2, LayoutGrid,
  Crosshair, Link2, History, Settings, PanelRightClose, PanelRightOpen, CodeXml, ChevronDown, Plus, Telescope,
} from 'lucide-react';
import type { ChartType, LayoutMode } from '@/types';
import { layoutStore, settingsStore, uiStore, scriptsStore } from '@/hooks/stores';
import { updatePane, addIndicator } from '@/hooks/layoutActions';
import { replayStore, setReplay, REPLAY_OFF } from '@/hooks/ephemeral';
import { TIMEFRAMES } from '@/utils/timeframes';
import SymbolSearch from './SymbolSearch';
import FeedIndicator from './FeedIndicator';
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

export default function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const layout = layoutStore.use();
  const settings = settingsStore.use();
  const ui = uiStore.use();
  const scripts = scriptsStore.use();
  const replays = replayStore.use();
  const pane = layout.panes[layout.activePane];
  const replayOn = (replays[pane.id] ?? REPLAY_OFF).mode !== 'off';
  const ct = CHART_TYPES.find((c) => c.id === settings.chartType) ?? CHART_TYPES[0];
  const lt = LAYOUTS.find((l) => l.id === layout.mode) ?? LAYOUTS[0];

  const iconBtn = (active = false) =>
    `flex h-8 items-center gap-1.5 rounded px-2 text-xs transition-colors ${active ? 'bg-[#2962ff]/20 text-[#2962ff]' : 'hover:bg-[var(--hover)]'}`;
  const sep = <div className="mx-1 h-5 w-px bg-[var(--border)]" />;

  return (
    <header className="flex h-11 shrink-0 items-center gap-1 border-b border-[var(--border)] bg-[var(--panel)] px-2 text-[var(--text)]">
      <div className="mr-2 flex items-center gap-1.5 pl-1">
        <Telescope className="h-5 w-5 text-[#2962ff]" />
        <span className="text-sm font-bold tracking-wide">Atalaya</span>
      </div>
      {sep}
      <SymbolSearch value={pane.symbol} onSelect={(s) => updatePane(layout.activePane, { symbol: s })} />
      {sep}
      <div className="flex items-center">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            onClick={() => updatePane(layout.activePane, { timeframe: tf })}
            className={`rounded px-1.5 py-1 text-xs font-medium ${pane.timeframe === tf ? 'text-[#2962ff]' : 'text-[var(--text)] hover:bg-[var(--hover)]'}`}
          >
            {tf}
          </button>
        ))}
      </div>
      {sep}
      <Popover
        className="w-48 py-1"
        trigger={() => (
          <button className={iconBtn()} title="Tipo de gráfico">
            <ct.icon className="h-4 w-4" />
            <ChevronDown className="h-3 w-3 text-[var(--muted)]" />
          </button>
        )}
      >
        {(close) =>
          CHART_TYPES.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                settingsStore.set({ ...settings, chartType: c.id });
                close();
              }}
              className={`flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-[var(--hover)] ${c.id === settings.chartType ? 'text-[#2962ff]' : ''}`}
            >
              <c.icon className="h-4 w-4" /> {c.label}
            </button>
          ))
        }
      </Popover>
      <Popover
        className="w-64 py-1"
        trigger={() => (
          <button className={iconBtn()} title="Indicadores">
            <Plus className="h-4 w-4" /> Indicadores
          </button>
        )}
      >
        {(close) => (
          <div>
            <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Añadir al gráfico activo</div>
            {scripts.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  addIndicator(layout.activePane, s.id);
                  close();
                }}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[var(--hover)]"
              >
                <span>{s.name}</span>
                {s.template && <span className="text-[10px] text-[var(--muted)]">plantilla</span>}
              </button>
            ))}
            <div className="mt-1 border-t border-[var(--border)] pt-1">
              <button
                onClick={() => {
                  uiStore.set({ ...ui, editorOpen: true });
                  close();
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[#2962ff] hover:bg-[var(--hover)]"
              >
                <CodeXml className="h-4 w-4" /> Abrir Pine Editor
              </button>
            </div>
          </div>
        )}
      </Popover>
      <button className={iconBtn(ui.editorOpen)} onClick={() => uiStore.set({ ...ui, editorOpen: !ui.editorOpen })} title="Pine Editor">
        <CodeXml className="h-4 w-4" /> Editor
      </button>
      {sep}
      <Popover
        className="w-60 py-1"
        trigger={() => (
          <button className={iconBtn()} title="Layout multigráfico">
            <lt.icon className="h-4 w-4" />
            <ChevronDown className="h-3 w-3 text-[var(--muted)]" />
          </button>
        )}
      >
        {(close) => (
          <div>
            {LAYOUTS.map((l) => (
              <button
                key={l.id}
                onClick={() => {
                  layoutStore.set({ ...layout, mode: l.id, activePane: Math.min(layout.activePane, l.id === '1' ? 0 : l.id === '4' ? 3 : 1) });
                  close();
                }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-[var(--hover)] ${l.id === layout.mode ? 'text-[#2962ff]' : ''}`}
              >
                <l.icon className="h-4 w-4" /> {l.label}
              </button>
            ))}
            <div className="mt-1 space-y-1 border-t border-[var(--border)] px-3 py-2 text-xs">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="flex items-center gap-1.5"><Crosshair className="h-3.5 w-3.5" /> Sincronizar crosshair</span>
                <input type="checkbox" checked={layout.syncCrosshair} onChange={(e) => layoutStore.set({ ...layout, syncCrosshair: e.target.checked })} className="accent-[#2962ff]" />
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
                  className="accent-[#2962ff]"
                />
              </label>
            </div>
          </div>
        )}
      </Popover>
      <button
        className={iconBtn(replayOn)}
        title="Replay de barras"
        onClick={() => (replayOn ? replayStore.set((s) => ({ ...s, [pane.id]: REPLAY_OFF })) : setReplay(pane.id, { mode: 'select', playing: false }))}
      >
        <History className="h-4 w-4" /> Replay
      </button>
      <div className="flex-1" />
      <FeedIndicator />
      <button className={iconBtn()} onClick={onOpenSettings} title="Configuración del gráfico">
        <Settings className="h-4 w-4" />
      </button>
      <button className={iconBtn()} onClick={() => uiStore.set({ ...ui, rightPanelOpen: !ui.rightPanelOpen })} title="Panel derecho">
        {ui.rightPanelOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
      </button>
    </header>
  );
}
