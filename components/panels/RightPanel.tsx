'use client';
import { List, Calculator } from 'lucide-react';
import { uiStore } from '@/hooks/stores';
import Watchlist from './Watchlist';
import Simulator from './Simulator';

export default function RightPanel() {
  const ui = uiStore.use();
  if (!ui.rightPanelOpen) return null;
  const tab = (id: 'watchlist' | 'simulator', label: string, Icon: typeof List) => (
    <button
      onClick={() => uiStore.set({ ...ui, rightTab: id })}
      className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2 text-xs ${
        ui.rightTab === id ? 'border-[#2962ff] text-[var(--text)]' : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
      }`}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--panel)] text-[var(--text)]">
      <div className="flex border-b border-[var(--border)]">
        {tab('watchlist', 'Watchlist', List)}
        {tab('simulator', 'Simulador / Riesgo', Calculator)}
      </div>
      <div className="min-h-0 flex-1">{ui.rightTab === 'watchlist' ? <Watchlist /> : <Simulator />}</div>
    </aside>
  );
}
