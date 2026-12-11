import type { ChartSettings, LayoutState, PaneState, SimulatorState, SymbolInfo } from '@/types';

export const DEFAULT_SYMBOLS: SymbolInfo[] = [
  { symbol: 'BTCUSDT', name: 'Bitcoin / Tether', provider: 'binance', category: 'crypto', precision: 2, contractSize: 1 },
  { symbol: 'ETHUSDT', name: 'Ethereum / Tether', provider: 'binance', category: 'crypto', precision: 2, contractSize: 1 },
  { symbol: 'SOLUSDT', name: 'Solana / Tether', provider: 'binance', category: 'crypto', precision: 3, contractSize: 1 },
  { symbol: 'XAUUSD', name: 'Oro / Dólar', provider: 'twelvedata', providerSymbol: 'XAU/USD', category: 'metal', precision: 2, basePrice: 2650, dailyVol: 0.009, contractSize: 100 },
  { symbol: 'EURUSD', name: 'Euro / Dólar', provider: 'twelvedata', providerSymbol: 'EUR/USD', category: 'forex', precision: 5, basePrice: 1.0850, dailyVol: 0.0045, contractSize: 100000 },
  { symbol: 'NAS100', name: 'Nasdaq 100', provider: 'twelvedata', providerSymbol: 'NDX', category: 'index', precision: 2, basePrice: 21000, dailyVol: 0.012, contractSize: 1 },
];

export const THEME_PRESETS: Record<string, { label: string; values: Partial<ChartSettings> }> = {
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
  upColor: '#26a69a',
  downColor: '#ef5350',
  wickUpColor: '#26a69a',
  wickDownColor: '#ef5350',
  borderUpColor: '#26a69a',
  borderDownColor: '#ef5350',
  lineColor: '#2962ff',
  bgMode: 'solid',
  bgColor: '#131722',
  bgTopColor: '#131722',
  bgBottomColor: '#131722',
  vertGridVisible: true,
  vertGridColor: '#1f2433',
  horzGridVisible: true,
  horzGridColor: '#1f2433',
  textColor: '#b2b5be',
  scaleBorderColor: '#2a2e39',
  crosshairStyle: 'dashed',
  crosshairColor: '#758696',
  timezone: 'Europe/Madrid',
  showCountdown: true,
  uiTheme: 'dark',
  twelveDataApiKey: '',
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
  '#26a69a', '#089981', '#22c55e', '#2962ff', '#3b82f6', '#06b6d4', '#a855f7', '#e91e63',
  '#ef5350', '#f23645', '#ff9800', '#facc15', '#ffffff', '#b2b5be', '#787b86', '#000000',
];
