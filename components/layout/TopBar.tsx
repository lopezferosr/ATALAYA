'use client';
import AccountButton from '@/components/account/AccountButton';
import type { ComponentType, ReactNode } from 'react';
import {
  ChartCandlestick, ChartBar, ChartLine, ChartArea, CandlestickChart, Square, Columns2, Rows2, LayoutGrid,
  Crosshair, Link2, History, Settings, PanelRightClose, PanelRightOpen, CodeXml, ChevronDown, Bell, Share2, CircleHelp,
} from 'lucide-react';
import { ChartColumnIncreasing, FlaskConical, NotebookPen, Radio } from 'lucide-react';
import type { ChartType, LayoutMode } from '@/types';
import { layoutStore, settingsStore, uiStore } from '@/hooks/stores';
import { alertsStore } from '@/hooks/alerts';
import { updatePane } from '@/hooks/layoutActions';
import { replayStore, setReplay, REPLAY_OFF } from '@/hooks/ephemeral';
import { modalStore } from '@/hooks/ephemeral';
import SymbolSearch from './SymbolSearch';
import FeedIndicator from './FeedIndicator';
import TemplatesMenu from './TemplatesMenu';
import TimeframePicker from './TimeframePicker';
import IndicatorsMenu from './IndicatorsMenu';
import Popover from '@/components/ui/Popover';
import InstallButton from '@/components/pwa/InstallButton';
import { useCompact } from '@/hooks/useMedia';
import MoreMenu from './MoreMenu';
import { LogoMark } from '@/components/brand/Logo';
import Link from 'next/link';

type Icon = ComponentType<{ className?: string }>;
export const CHART_TYPES: { id: ChartType; label: string; icon: Icon }[] = [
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

export const iconBtn = (active = false) =>
  `relative flex h-8 min-w-8 compact:h-11 compact:min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-[12.5px] transition-colors ${
    active ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
  }`;
const Gap = () => <div className="mx-1.5 hidden h-4 w-px bg-[var(--border)] sm:block" />;

export function MenuItem({ active, onClick, children }: { active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] compact:py-3 compact:text-[14px] hover:bg-[var(--hover)] ${active ? 'text-[var(--accent)]' : ''}`}>
      {children}
    </button>
  );
}

export default function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const layout = layoutStore.use();
  const settings = settingsStore.use();
  const ui = uiStore.use();
  const replays = replayStore.use();
  const modal = modalStore.use();
  const activeAlerts = alertsStore.use().filter((a) => a.active).length;
  const pane = layout.panes[layout.activePane];
  const replayOn = (replays[pane.id] ?? REPLAY_OFF).mode !== 'off';
  const ct = CHART_TYPES.find((c) => c.id === settings.chartType) ?? CHART_TYPES[0];
  const lt = LAYOUTS.find((l) => l.id === layout.mode) ?? LAYOUTS[0];
  const compact = useCompact();

  if (compact) {
    // Móvil: sólo lo esencial a la vista; el resto va en la hoja «Más»
    return (
      <header className="flex h-12 shrink-0 items-center border-b border-[var(--border)] bg-[var(--panel)] px-1.5 text-[var(--text)]">
        <SymbolSearch value={pane.symbol} onSelect={(s) => updatePane(layout.activePane, { symbol: s })} />
        <TimeframePicker value={pane.timeframe} onChange={(tf) => updatePane(layout.activePane, { timeframe: tf })} />
        <IndicatorsMenu buttonClass={iconBtn()} />
        {replayOn && (
          <button className={iconBtn(true)} title="Salir del replay" onClick={() => replayStore.set((s) => ({ ...s, [pane.id]: REPLAY_OFF }))}>
            <History className="h-4 w-4" />
          </button>
        )}
        <div className="flex-1" />
        <FeedIndicator />
        <AccountButton className={iconBtn()} />
        <MoreMenu buttonClass={iconBtn()} onOpenSettings={onOpenSettings} />
      </header>
    );
  }

  return (
    <header className="flex h-11 shrink-0 items-center gap-0 sm:gap-0.5 border-b border-[var(--border)] bg-[var(--panel)] px-2 text-[var(--text)]">
      <Link href="/?inicio" className="hidden h-8 w-8 items-center justify-center rounded-md text-[var(--text)] hover:bg-[var(--hover)] sm:flex" title="Atalaya · página de inicio">
        <LogoMark size={18} />
      </Link>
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
      <IndicatorsMenu buttonClass={iconBtn()} />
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
      <button className={iconBtn(modal === 'results')} title="Resultados de tus indicadores en todo el histórico" onClick={() => modalStore.set('results')}>
        <ChartColumnIncreasing className="h-4 w-4" />
        <span className="max-lg:hidden">Resultados</span>
      </button>
      <button className={`${iconBtn()} max-sm:hidden`} title="Probador de estrategias" onClick={() => modalStore.set('backtest')}>
        <FlaskConical className="h-4 w-4" />
      </button>
      <button className={`${iconBtn()} max-md:hidden`} title="Diario de operaciones" onClick={() => modalStore.set('journal')}>
        <NotebookPen className="h-4 w-4" />
      </button>
      <button className={iconBtn(modal === 'live')} title="Directo" onClick={() => modalStore.set(modal === 'live' ? null : 'live')}>
        <Radio className="h-4 w-4" />
      </button>

      <button className={iconBtn(modal === 'share')} title="Compartir análisis (imagen)" onClick={() => modalStore.set('share')}>
        <Share2 className="h-4 w-4" />
      </button>

      <div className="flex-1" />

      <FeedIndicator />
      <Gap />
      <span className="max-sm:hidden"><TemplatesMenu buttonClass={iconBtn()} /></span>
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
        {(close) => <LayoutBody close={close} />}
      </Popover>
      <InstallButton className={iconBtn()} />
      <button className={`${iconBtn(ui.editorOpen)} max-sm:hidden`} onClick={() => uiStore.set({ ...ui, editorOpen: !ui.editorOpen })} title="Pine Editor">
        <CodeXml className="h-4 w-4" />
      </button>
      <button className={`${iconBtn(modal === 'tour')} max-md:hidden`} onClick={() => modalStore.set('tour')} title="Tutorial de bienvenida">
        <CircleHelp className="h-4 w-4" />
      </button>
      <button className={iconBtn()} onClick={onOpenSettings} title="Configuración del gráfico">
        <Settings className="h-4 w-4" />
      </button>
      <button className={iconBtn()} onClick={() => uiStore.set({ ...ui, rightPanelOpen: !ui.rightPanelOpen })} title="Panel derecho">
        {ui.rightPanelOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
      </button>
      <AccountButton className={iconBtn()} />
    </header>
  );
}

/** Elegir cuántos gráficos y qué sincronizar (menú de la barra y hoja «Más» del móvil) */
export function LayoutBody({ close }: { close: () => void }) {
  const layout = layoutStore.use();
  const pane = layout.panes[layout.activePane];
  return (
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
        <label className="flex cursor-pointer items-center justify-between gap-2 compact:py-2">
          <span className="flex items-center gap-1.5"><Crosshair className="h-3.5 w-3.5" /> Sincronizar crosshair</span>
          <input type="checkbox" checked={layout.syncCrosshair} onChange={(e) => layoutStore.set({ ...layout, syncCrosshair: e.target.checked })} className="accent-[var(--accent)]" />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-2 compact:py-2">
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
  );
}
