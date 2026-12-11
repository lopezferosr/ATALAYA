'use client';
import { uiStore } from '@/hooks/stores';
import Watchlist from './Watchlist';
import Simulator from './Simulator';
import AlertsPanel from './AlertsPanel';
import CalendarPanel from '@/components/calendar/CalendarPanel';

const TABS = [
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'simulator', label: 'Riesgo' },
  { id: 'alerts', label: 'Alertas' },
  { id: 'calendar', label: 'Agenda' },
] as const;

export default function RightPanel() {
  const ui = uiStore.use();
  if (!ui.rightPanelOpen) return null;
  return (
    <aside className="absolute inset-y-0 right-0 z-30 flex w-[280px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--panel)] text-[var(--text)] shadow-2xl lg:static lg:shadow-none">
      <div className="flex h-9 items-center gap-3 border-b border-[var(--border)] px-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => uiStore.set({ ...ui, rightTab: t.id })}
            className={`relative h-full text-[12px] transition-colors ${
              ui.rightTab === t.id ? 'font-medium text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {t.label}
            {ui.rightTab === t.id && <span className="absolute inset-x-0 -bottom-px h-px bg-[var(--text)]" />}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {ui.rightTab === 'watchlist' ? <Watchlist /> : ui.rightTab === 'simulator' ? <Simulator /> : ui.rightTab === 'calendar' ? <CalendarPanel /> : <AlertsPanel />}
      </div>
    </aside>
  );
}
