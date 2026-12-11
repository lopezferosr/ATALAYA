'use client';
import { X } from 'lucide-react';
import { uiStore } from '@/hooks/stores';
import { useCompact, usePhone } from '@/hooks/useMedia';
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
  const compact = useCompact();
  const phone = usePhone();
  if (!ui.rightPanelOpen) return null;
  // En el móvil el panel ocupa todo el área del gráfico; en vertical se cambia de pestaña con la barra inferior
  const frame = compact
    ? 'absolute inset-0 z-40 w-full bg-[var(--panel)]'
    : 'absolute inset-y-0 right-0 z-30 w-[280px] border-l shadow-2xl lg:static lg:shadow-none';
  return (
    <aside className={`flex shrink-0 flex-col border-[var(--border)] bg-[var(--panel)] text-[var(--text)] ${frame}`}>
      {!phone && (
        <div className={`flex items-center gap-3 border-b border-[var(--border)] px-3 ${compact ? 'h-11 gap-5' : 'h-9'}`}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => uiStore.set({ ...ui, rightTab: t.id })}
              className={`relative h-full transition-colors ${compact ? 'text-[13px]' : 'text-[12px]'} ${
                ui.rightTab === t.id ? 'font-medium text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {t.label}
              {ui.rightTab === t.id && <span className="absolute inset-x-0 -bottom-px h-px bg-[var(--text)]" />}
            </button>
          ))}
          {compact && (
            <button
              aria-label="Volver al gráfico"
              onClick={() => uiStore.set({ ...ui, rightPanelOpen: false })}
              className="ml-auto flex h-11 w-11 items-center justify-center text-[var(--muted)]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      )}
      <div className={`min-h-0 flex-1 ${compact ? 'compact-panel' : ''}`}>
        {ui.rightTab === 'watchlist' ? <Watchlist /> : ui.rightTab === 'simulator' ? <Simulator /> : ui.rightTab === 'calendar' ? <CalendarPanel /> : <AlertsPanel />}
      </div>
    </aside>
  );
}
