'use client';
import { createPersistentStore } from '@/utils/persistentStore';
import { systemPrefersDark } from '@/utils/theme';
import { DEFAULT_LAYOUT, DEFAULT_SETTINGS, DEFAULT_SIMULATOR, THEME_PRESETS } from '@/utils/defaults';
import { SYMBOL_REGISTRY } from '@/config/symbols';
import { BUILTIN_SCRIPTS } from '@/utils/builtinIndicators';
import { TEMPLATE_SCRIPTS } from '@/utils/scriptTemplates';
import { liveScripts } from '@/utils/scriptMerge';
import type {
  ChartSettings, Drawing, DrawingTool, LayoutState, SimulatorState, SymbolInfo, Timeframe, UserScript,
} from '@/types';

export const settingsStore = createPersistentStore<ChartSettings>('atalaya:settings', DEFAULT_SETTINGS, (stored, d) => {
  const s = { ...d, ...(stored as Partial<ChartSettings>) };
  const version = (stored as Partial<ChartSettings>)?.designVersion ?? 0;
  if (stored && version < 3) {
    // Quien seguía con el tema por defecto de antes (Dark Classic o Minimal sin tocar) pasa al tema
    // Atalaya automático; quien eligió otro tema o colores propios lo conserva.
    const untouched = s.bgMode === 'solid' && (s.bgColor === '#131722' || (s.bgColor === '#0e1014' && s.upColor === '#22ab94'));
    s.autoAppearance = untouched;
    s.designVersion = 3;
  }
  if (s.autoAppearance) Object.assign(s, THEME_PRESETS[systemPrefersDark() ? 'atalayaDark' : 'atalayaLight'].values);
  return s;
});

export const layoutStore = createPersistentStore<LayoutState>('atalaya:layout', DEFAULT_LAYOUT, (stored, d) => {
  const s = stored as Partial<LayoutState>;
  if (!s || !Array.isArray(s.panes) || s.panes.length !== 4) return d;
  return { ...d, ...s };
});

/**
 * Scripts del usuario (las plantillas se siembran la primera vez).
 * Incluye lápidas de scripts borrados (deletedAt): para mostrarlos usa useUserScripts/allScripts.
 */
export const scriptsStore = createPersistentStore<UserScript[]>('atalaya:scripts', TEMPLATE_SCRIPTS, (stored, d) =>
  Array.isArray(stored) ? (stored as UserScript[]) : d,
);

let liveCache: { stored: UserScript[]; live: UserScript[] } | null = null;
/** Scripts propios visibles (sin borrados) */
export function userScripts(stored: UserScript[] = scriptsStore.get()): UserScript[] {
  if (liveCache?.stored !== stored) liveCache = { stored, live: liveScripts(stored) };
  return liveCache.live;
}
export const useUserScripts = () => userScripts(scriptsStore.use());

/** Scripts del usuario + indicadores integrados (los integrados no se guardan: siempre la última versión) */
let allCache: { stored: UserScript[]; all: UserScript[] } | null = null;
export function allScripts(stored: UserScript[] = scriptsStore.get()): UserScript[] {
  if (allCache?.stored !== stored) allCache = { stored, all: [...BUILTIN_SCRIPTS, ...userScripts(stored)] };
  return allCache.all;
}
export const useAllScripts = () => allScripts(scriptsStore.use());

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
  color: '#3d5ce0',
});

export interface UiState {
  rightPanelOpen: boolean;
  rightTab: 'watchlist' | 'simulator' | 'alerts' | 'calendar';
  editorOpen: boolean;
  editorHeight: number;
  activeScriptId: string | null;
  favoriteTimeframes: Timeframe[];
  /** Temporalidades creadas por el usuario (2m, 45m, 8h, 3D…) */
  customTimeframes: Timeframe[];
}
export const uiStore = createPersistentStore<UiState>('atalaya:ui', {
  rightPanelOpen: typeof window === 'undefined' || window.innerWidth >= 900,
  rightTab: 'watchlist',
  editorOpen: false,
  editorHeight: 300,
  activeScriptId: null,
  favoriteTimeframes: ['1m', '5m', '15m', '1h', '4h', '1D'],
  customTimeframes: [],
});
