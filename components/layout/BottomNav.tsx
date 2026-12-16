'use client';
import type { ComponentType } from 'react';
import { Bell, CalendarDays, ChartCandlestick, ChartColumnIncreasing, List, Scale } from 'lucide-react';
import { modalStore } from '@/hooks/ephemeral';
import { uiStore, type UiState } from '@/hooks/stores';
import { alertsStore } from '@/hooks/alerts';
import { usePhone } from '@/hooks/useMedia';

type Icon = ComponentType<{ className?: string }>;
const ITEMS: { id: 'chart' | 'results' | UiState['rightTab']; label: string; icon: Icon }[] = [
  { id: 'chart', label: 'Gráfico', icon: ChartCandlestick },
  { id: 'results', label: 'Resultados', icon: ChartColumnIncreasing },
  { id: 'watchlist', label: 'Lista', icon: List },
  { id: 'alerts', label: 'Alertas', icon: Bell },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'simulator', label: 'Riesgo', icon: Scale },
];

/** Navegación inferior del móvil en vertical: gráfico y paneles a pantalla completa */
export default function BottomNav() {
  const phone = usePhone();
  const ui = uiStore.use();
  const activeAlerts = alertsStore.use().filter((a) => a.active).length;
  if (!phone) return null;
  const current = ui.rightPanelOpen ? ui.rightTab : 'chart';
  return (
    <nav className="flex h-[54px] shrink-0 items-stretch border-t border-[var(--border)] bg-[var(--panel)]">
      {ITEMS.map((it) => {
        const on = current === it.id;
        return (
          <button
            key={it.id}
            aria-current={on ? 'page' : undefined}
            onClick={() =>
              it.id === 'results' ? modalStore.set('results') : uiStore.set({
                ...uiStore.get(),
                ...(it.id === 'chart' ? { rightPanelOpen: false } : { rightPanelOpen: true, rightTab: it.id, editorOpen: false }),
              })
            }
            className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${on ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`}
          >
            <span className="relative">
              <it.icon className="h-[22px] w-[22px]" />
              {it.id === 'alerts' && activeAlerts > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--accent)] px-0.5 text-[9px] font-semibold text-white">
                  {activeAlerts}
                </span>
              )}
            </span>
            {it.label}
          </button>
        );
      })}
    </nav>
  );
}
