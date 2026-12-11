'use client';
import { useEffect, useState } from 'react';
import { settingsStore, uiStore } from '@/hooks/stores';
import { useSimulatorAutoClose } from '@/hooks/useSimulator';
import { useCalendarFeed } from '@/hooks/calendar';
import { scriptRunner } from '@/services/scriptRunner';
import TopBar from './layout/TopBar';
import DrawingToolbar from './layout/DrawingToolbar';
import ChartGrid from './chart/ChartGrid';
import PineEditor from './pine/PineEditor';
import RightPanel from './panels/RightPanel';
import BottomNav from './layout/BottomNav';
import { COMPACT_QUERY, matches } from '@/hooks/useMedia';
import SettingsModal from './settings/SettingsModal';
import AlertEngine from './alerts/AlertEngine';
import Toasts from './alerts/Toasts';
import dynamic from 'next/dynamic';
import { modalStore } from '@/hooks/ephemeral';
import LiveStudio from './live/LiveStudio';
import OfflineBanner from './ui/OfflineBanner';
import { onboardingStore } from '@/hooks/onboarding';

// Ventanas pesadas: se descargan sólo al abrirlas
const BacktestModal = dynamic(() => import('./backtest/BacktestModal'), { ssr: false });
const JournalModal = dynamic(() => import('./journal/JournalModal'), { ssr: false });
const ShareModal = dynamic(() => import('./share/ShareModal'), { ssr: false });
const WelcomeTour = dynamic(() => import('./onboarding/WelcomeTour'), { ssr: false });

export default function AppShell() {
  const settings = settingsStore.use();
  const ui = uiStore.use();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const modal = modalStore.use();
  const closeModal = () => modalStore.set(null);
  useSimulatorAutoClose();
  useCalendarFeed();

  // Liberar el worker de scripts al cerrar la app
  useEffect(() => () => scriptRunner.dispose(), []);

  // En el móvil se abre siempre en el gráfico (paneles y editor taparían la pantalla entera)
  useEffect(() => {
    const u = uiStore.get();
    if (matches(COMPACT_QUERY) && (u.rightPanelOpen || u.editorOpen)) uiStore.set({ ...u, rightPanelOpen: false, editorOpen: false });
  }, []);

  // Tutorial de bienvenida la primera vez (cuando el gráfico ya está a la vista)
  useEffect(() => {
    if (onboardingStore.get().seen) return;
    const t = setTimeout(() => {
      if (!onboardingStore.get().seen && modalStore.get() === null) modalStore.set('tour');
    }, 900);
    return () => clearTimeout(t);
  }, []);

  // La interfaz adopta el color del lienzo para un aspecto continuo y minimalista
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.uiTheme;
    // controles nativos y barras del navegador en claro u oscuro según el tema
    root.style.colorScheme = settings.uiTheme;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', settings.uiTheme);
    const bg = settings.bgMode === 'solid' ? settings.bgColor : settings.bgTopColor;
    root.style.setProperty('--bg', bg);
    root.style.setProperty('--panel', bg);
    root.style.setProperty('--border', settings.scaleBorderColor);
  }, [settings.uiTheme, settings.bgMode, settings.bgColor, settings.bgTopColor, settings.scaleBorderColor]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <TopBar onOpenSettings={() => setSettingsOpen(true)} />
      <div className="relative flex min-h-0 flex-1">
        <DrawingToolbar />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <ChartGrid />
          </div>
          {ui.editorOpen && <PineEditor />}
        </main>
        <RightPanel />
      </div>
      <BottomNav />
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {modal === 'backtest' && <BacktestModal onClose={closeModal} />}
      {modal === 'journal' && <JournalModal onClose={closeModal} />}
      {modal === 'share' && <ShareModal />}
      {modal === 'tour' && <WelcomeTour />}
      <LiveStudio />
      <AlertEngine />
      <Toasts />
      <OfflineBanner />
    </div>
  );
}
