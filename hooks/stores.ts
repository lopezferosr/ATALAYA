'use client';
import { createPersistentStore } from '@/utils/persistentStore';
import { DEFAULT_LAYOUT, DEFAULT_SETTINGS, DEFAULT_SIMULATOR } from '@/utils/defaults';
import { SYMBOL_REGISTRY } from '@/config/symbols';
import { TEMPLATE_SCRIPTS } from '@/utils/scriptTemplates';
import type {
  ChartSettings, Drawing, DrawingTool, LayoutState, SimulatorState, SymbolInfo, UserScript,
} from '@/types';

export const settingsStore = createPersistentStore<ChartSettings>('atalaya:settings', DEFAULT_SETTINGS);

export const layoutStore = createPersistentStore<LayoutState>('atalaya:layout', DEFAULT_LAYOUT, (stored, d) => {
  const s = stored as Partial<LayoutState>;
  if (!s || !Array.isArray(s.panes) || s.panes.length !== 4) return d;
  return { ...d, ...s };
});

/** Scripts del usuario (las plantillas se siembran la primera vez) */
export const scriptsStore = createPersistentStore<UserScript[]>('atalaya:scripts', TEMPLATE_SCRIPTS, (stored, d) =>
  Array.isArray(stored) ? (stored as UserScript[]) : d,
);

/** Dibujos agrupados por símbolo */
export const drawingsStore = createPersistentStore<Record<string, Drawing[]>>('atalaya:drawings', {});

export const customSymbolsStore = createPersistentStore<SymbolInfo[]>('atalaya:customSymbols', [], (s, d) =>
  Array.isArray(s) ? (s as SymbolInfo[]) : d,
);

export const watchlistStore = createPersistentStore<string[]>(
  'atalaya:watchlist:v2',
  SYMBOL_REGISTRY.map((s) => s.symbol),
  (s, d) => (Array.isArray(s) ? (s as string[]) : d),
);

export const simulatorStore = createPersistentStore<SimulatorState>('atalaya:simulator', DEFAULT_SIMULATOR);

export interface DrawingUiState {
  tool: DrawingTool;
  magnet: boolean;
  locked: boolean;
  hidden: boolean;
  /** color por defecto de los nuevos dibujos */
  color: string;
}
export const drawingUiStore = createPersistentStore<DrawingUiState>('atalaya:drawingUi', {
  tool: 'cursor',
  magnet: false,
  locked: false,
  hidden: false,
  color: '#2962ff',
});

export interface UiState {
  rightPanelOpen: boolean;
  rightTab: 'watchlist' | 'simulator';
  editorOpen: boolean;
  editorHeight: number;
  activeScriptId: string | null;
}
export const uiStore = createPersistentStore<UiState>('atalaya:ui', {
  rightPanelOpen: true,
  rightTab: 'watchlist',
  editorOpen: false,
  editorHeight: 300,
  activeScriptId: null,
});
