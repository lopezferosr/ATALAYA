'use client';
import { useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import {
  Bell, CalendarDays, ChartColumnIncreasing, ChevronLeft, CodeXml, Download, Ellipsis, FlaskConical, History, LayoutGrid, LayoutTemplate,
  List, NotebookPen, Radio, Scale, Settings, Share2, CircleHelp,
} from 'lucide-react';
import { layoutStore, settingsStore, uiStore, type UiState } from '@/hooks/stores';
import { alertsStore } from '@/hooks/alerts';
import { modalStore, replayStore, setReplay, REPLAY_OFF } from '@/hooks/ephemeral';
import { pwaStore, promptInstall, openInstallHelp } from '@/hooks/pwa';
import { usePhone } from '@/hooks/useMedia';
import Popover from '@/components/ui/Popover';
import { TemplatesBody } from './TemplatesMenu';
import { CHART_TYPES, LayoutBody } from './TopBar';
import Link from 'next/link';
import { LEGAL_LINKS } from '@/config/legal';

type Icon = ComponentType<{ className?: string }>;

function Tile({ icon: I, label, active, badge, onClick }: { icon: Icon; label: string; active?: boolean; badge?: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl text-[11px] transition-colors ${
        active ? 'bg-[var(--accent)]/12 text-[var(--accent)]' : 'bg-[var(--hover)] text-[var(--text)]'
      }`}
    >
      <I className="h-5 w-5" />
      <span className="leading-none">{label}</span>
      {!!badge && (
        <span className="absolute right-2 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-white">{badge}</span>
      )}
    </button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-3 pb-3">
      <div className="px-1 pb-1.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">{title}</div>
      {children}
    </div>
  );
}

/** Hoja «Más» de la barra superior en el móvil: todo lo que no cabe a la vista */
export default function MoreMenu({ buttonClass, onOpenSettings }: { buttonClass: string; onOpenSettings: () => void }) {
  return (
    <Popover
      align="right"
      className="p-0"
      trigger={() => (
        <button className={buttonClass} title="Más opciones" aria-label="Más opciones">
          <Ellipsis className="h-5 w-5" />
        </button>
      )}
    >
      {(close) => <Body close={close} onOpenSettings={onOpenSettings} />}
    </Popover>
  );
}

function Body({ close, onOpenSettings }: { close: () => void; onOpenSettings: () => void }) {
  const [view, setView] = useState<'main' | 'templates' | 'layout'>('main');
  const settings = settingsStore.use();
  const layout = layoutStore.use();
  const ui = uiStore.use();
  const pwa = pwaStore.use();
  const replays = replayStore.use();
  const activeAlerts = alertsStore.use().filter((a) => a.active).length;
  const phone = usePhone();
  const pane = layout.panes[layout.activePane];
  const replayOn = (replays[pane.id] ?? REPLAY_OFF).mode !== 'off';
  const run = (fn: () => void) => () => { fn(); close(); };
  const openPanel = (tab: UiState['rightTab']) => run(() => uiStore.set({ ...uiStore.get(), rightPanelOpen: true, rightTab: tab, editorOpen: false }));

  if (view !== 'main') {
    return (
      <div className="pb-2">
        <button onClick={() => setView('main')} className="flex h-11 items-center gap-1 px-3 text-[13px] text-[var(--muted)]">
          <ChevronLeft className="h-4 w-4" /> {view === 'templates' ? 'Plantillas de gráfico' : 'Diseño de gráficos'}
        </button>
        <div className="px-1">{view === 'templates' ? <TemplatesBody close={close} /> : <LayoutBody close={close} />}</div>
      </div>
    );
  }

  return (
    <div className="pt-1">
      <Section title="Tipo de gráfico">
        <div className="grid grid-cols-5 gap-2">
          {CHART_TYPES.map((c) => (
            <button
              key={c.id}
              aria-label={c.label}
              title={c.label}
              onClick={run(() => settingsStore.set({ ...settings, chartType: c.id }))}
              className={`flex h-11 items-center justify-center rounded-2xl ${
                c.id === settings.chartType ? 'bg-[var(--accent)]/12 text-[var(--accent)]' : 'bg-[var(--hover)] text-[var(--muted)]'
              }`}
            >
              <c.icon className="h-5 w-5" />
            </button>
          ))}
        </div>
      </Section>
      {!phone && (
        // en horizontal no hay barra inferior: los paneles se abren desde aquí
        <Section title="Paneles">
          <div className="grid grid-cols-4 gap-2">
            <Tile icon={List} label="Lista" onClick={openPanel('watchlist')} />
            <Tile icon={Bell} label="Alertas" badge={activeAlerts} onClick={openPanel('alerts')} />
            <Tile icon={CalendarDays} label="Agenda" onClick={openPanel('calendar')} />
            <Tile icon={Scale} label="Riesgo" onClick={openPanel('simulator')} />
          </div>
        </Section>
      )}
      <Section title="Herramientas">
        <div className="grid grid-cols-4 gap-2">
          <Tile icon={ChartColumnIncreasing} label="Resultados" onClick={run(() => modalStore.set('results'))} />
          <Tile icon={Share2} label="Compartir" onClick={run(() => modalStore.set('share'))} />
          <Tile
            icon={History}
            label="Replay"
            active={replayOn}
            onClick={run(() => (replayOn ? replayStore.set((s) => ({ ...s, [pane.id]: REPLAY_OFF })) : setReplay(pane.id, { mode: 'select', playing: false })))}
          />
          <Tile icon={FlaskConical} label="Probador" onClick={run(() => modalStore.set('backtest'))} />
          <Tile icon={NotebookPen} label="Diario" onClick={run(() => modalStore.set('journal'))} />
          <Tile icon={Radio} label="Directo" onClick={run(() => modalStore.set('live'))} />
          <Tile icon={CodeXml} label="Editor" active={ui.editorOpen} onClick={run(() => uiStore.set({ ...uiStore.get(), editorOpen: !ui.editorOpen, rightPanelOpen: false }))} />
          <Tile icon={LayoutTemplate} label="Plantillas" onClick={() => setView('templates')} />
          <Tile icon={LayoutGrid} label="Diseño" onClick={() => setView('layout')} />
          <Tile icon={Settings} label="Ajustes" onClick={run(onOpenSettings)} />
          {!pwa.standalone && (pwa.canPrompt || pwa.ios) && (
            <Tile icon={Download} label="Instalar" onClick={run(() => (pwa.canPrompt ? void promptInstall() : openInstallHelp()))} />
          )}
          <Tile icon={CircleHelp} label="Tutorial" onClick={run(() => modalStore.set('tour'))} />
        </div>
      </Section>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-[var(--border)] px-3 py-3 text-[11px] text-[var(--muted)]">
        <Link href="/?inicio" onClick={close}>Inicio</Link>
        {LEGAL_LINKS.map((l) => (
          <Link key={l.href} href={l.href} onClick={close}>{l.label}</Link>
        ))}
      </div>
    </div>
  );
}
