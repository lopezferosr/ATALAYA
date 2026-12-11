'use client';
import { useEffect, useState } from 'react';
import { settingsStore, uiStore } from '@/hooks/stores';
import { useSimulatorAutoClose } from '@/hooks/useSimulator';
import { scriptRunner } from '@/services/scriptRunner';
import TopBar from './layout/TopBar';
import DrawingToolbar from './layout/DrawingToolbar';
import ChartGrid from './chart/ChartGrid';
import PineEditor from './pine/PineEditor';
import RightPanel from './panels/RightPanel';
import SettingsModal from './settings/SettingsModal';

export default function AppShell() {
  const settings = settingsStore.use();
  const ui = uiStore.use();
  const [settingsOpen, setSettingsOpen] = useState(false);
  useSimulatorAutoClose();

  // Liberar el worker de scripts al cerrar la app
  useEffect(() => () => scriptRunner.dispose(), []);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.uiTheme;
  }, [settings.uiTheme]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <TopBar onOpenSettings={() => setSettingsOpen(true)} />
      <div className="flex min-h-0 flex-1">
        <DrawingToolbar />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <ChartGrid />
          </div>
          {ui.editorOpen && <PineEditor />}
        </main>
        <RightPanel />
      </div>
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
