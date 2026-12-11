import type { ChartSettings, LayoutState, PaneState, SimulatorState } from '@/types';

export { SYMBOL_REGISTRY as DEFAULT_SYMBOLS } from '@/config/symbols';

export const THEME_PRESETS: Record<string, { label: string; values: Partial<ChartSettings> }> = {
  minimal: {
    label: 'Minimal (por defecto)',
    values: {
      uiTheme: 'dark', bgMode: 'solid', bgColor: '#0e1014', bgTopColor: '#0e1014', bgBottomColor: '#0e1014',
      vertGridVisible: false, horzGridVisible: true,
      vertGridColor: '#15181e', horzGridColor: '#14171c', textColor: '#6b7080', scaleBorderColor: '#1b1e25',
      crosshairColor: '#4b5263', crosshairStyle: 'dashed',
      upColor: '#22ab94', downColor: '#f7525f', wickUpColor: '#22ab94', wickDownColor: '#f7525f',
      borderUpColor: '#22ab94', borderDownColor: '#f7525f', lineColor: '#3b82f6',
    },
  },
  dark: {
    label: 'Dark Classic',
    values: {
      uiTheme: 'dark', bgMode: 'solid', bgColor: '#131722', bgTopColor: '#131722', bgBottomColor: '#131722',
      vertGridColor: '#1f2433', horzGridColor: '#1f2433', textColor: '#b2b5be', scaleBorderColor: '#2a2e39',
      crosshairColor: '#758696',
    },
  },
  amoled: {
    label: 'AMOLED Pure Black',
    values: {
      uiTheme: 'dark', bgMode: 'solid', bgColor: '#000000', bgTopColor: '#000000', bgBottomColor: '#000000',
      vertGridColor: '#111111', horzGridColor: '#111111', textColor: '#9ca3af', scaleBorderColor: '#1a1a1a',
      crosshairColor: '#6b7280',
    },
  },
  light: {
    label: 'Light Mode',
    values: {
      uiTheme: 'light', bgMode: 'solid', bgColor: '#ffffff', bgTopColor: '#ffffff', bgBottomColor: '#ffffff',
      vertGridColor: '#f0f3fa', horzGridColor: '#f0f3fa', textColor: '#131722', scaleBorderColor: '#d1d4dc',
      crosshairColor: '#9598a1',
    },
  },
  midnight: {
    label: 'Midnight Blue',
    values: {
      uiTheme: 'dark', bgMode: 'gradient', bgColor: '#0b1530', bgTopColor: '#0f1d40', bgBottomColor: '#060b1a',
      vertGridColor: '#16244a', horzGridColor: '#16244a', textColor: '#a5b4fc', scaleBorderColor: '#1e2d5a',
      crosshairColor: '#6366f1',
    },
  },
};

export const DEFAULT_SETTINGS: ChartSettings = {
  chartType: 'candles',
  upColor: '#22ab94',
  downColor: '#f7525f',
  wickUpColor: '#22ab94',
  wickDownColor: '#f7525f',
  borderUpColor: '#22ab94',
  borderDownColor: '#f7525f',
  lineColor: '#3b82f6',
  bgMode: 'solid',
  bgColor: '#0e1014',
  bgTopColor: '#0e1014',
  bgBottomColor: '#0e1014',
  vertGridVisible: false,
  vertGridColor: '#15181e',
  horzGridVisible: true,
  horzGridColor: '#14171c',
  textColor: '#6b7080',
  scaleBorderColor: '#1b1e25',
  crosshairStyle: 'dashed',
  crosshairColor: '#4b5263',
  timezone: 'Europe/Madrid',
  showCountdown: true,
  uiTheme: 'dark',
  twelveDataApiKey: '',
  marketPollMs: 10000,
  watchlistViaYahoo: true,
  designVersion: 2,
};

const pane = (id: string, symbol: string, timeframe: PaneState['timeframe']): PaneState => ({
  id, symbol, timeframe, indicators: [],
});

export const DEFAULT_LAYOUT: LayoutState = {
  mode: '1',
  panes: [
    pane('p1', 'BTCUSDT', '1h'),
    pane('p2', 'ETHUSDT', '1h'),
    pane('p3', 'XAUUSD', '1h'),
    pane('p4', 'EURUSD', '1h'),
  ],
  activePane: 0,
  syncCrosshair: true,
  syncSymbol: false,
};

export const DEFAULT_SIMULATOR: SimulatorState = {
  initialCapital: 10000,
  riskPct: 1,
  trades: [],
};

export const COLOR_PRESETS = [
  '#26a69a', '#089981', '#22c55e', '#3b82f6', '#3b82f6', '#06b6d4', '#a855f7', '#e91e63',
  '#ef5350', '#f23645', '#ff9800', '#facc15', '#ffffff', '#b2b5be', '#787b86', '#000000',
];
