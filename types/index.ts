// ─── Datos de mercado ────────────────────────────────────────────────
export interface Candle {
  /** Unix timestamp en segundos (UTC), apertura de la vela */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** Unidades: minutos, horas, días, semanas, meses */
export type TimeframeUnit = 'm' | 'h' | 'D' | 'W' | 'M';
/** Temporalidad «N + unidad»: 1m, 45m, 4h, 8h, 1D, 3D, 1W, 1M… (ver utils/timeframes.ts) */
export type Timeframe = `${number}${TimeframeUnit}`;

/** binance = cripto directo · market = /api/market (Twelve Data o Yahoo) · synthetic = generador */
export type ProviderId = 'binance' | 'market' | 'synthetic';
export type AssetClass = 'crypto' | 'forex';
export type SymbolCategory = 'crypto' | 'forex' | 'metal' | 'index' | 'custom';

export interface SymbolInfo {
  symbol: string;            // Identificador visible (BTCUSDT, XAUUSD…)
  name: string;
  provider: ProviderId;
  /** Símbolo en el proveedor (Binance o Twelve Data, p. ej. "XAU/USD") */
  providerSymbol?: string;
  /** Símbolo en Yahoo Finance (respaldo sin API key, p. ej. "GC=F") */
  yahooSymbol?: string;
  /** Spot real sin API key (metales): par en Swissquote y código en gold-api.com */
  spot?: { swissquote: string; goldApi: string };
  category: SymbolCategory;
  precision: number;
  /** Para el generador sintético */
  basePrice?: number;
  /** Volatilidad diaria aproximada (fracción, p. ej. 0.01 = 1%) */
  dailyVol?: number;
  /** Tamaño de contrato de 1 lote (para la calculadora) */
  contractSize?: number;
  custom?: boolean;
}

export interface TickerData {
  symbol: string;
  price: number;
  changePct: number;
}

// ─── Ajustes visuales ───────────────────────────────────────────────
export type ChartType = 'candles' | 'hollow' | 'bars' | 'line' | 'area';
export type LineStyleName = 'solid' | 'dotted' | 'dashed';
export type TimezoneId = 'UTC' | 'America/New_York' | 'Europe/Madrid' | 'Asia/Tokyo';

export interface ChartSettings {
  chartType: ChartType;
  upColor: string;
  downColor: string;
  wickUpColor: string;
  wickDownColor: string;
  borderUpColor: string;
  borderDownColor: string;
  lineColor: string;

  bgMode: 'solid' | 'gradient';
  bgColor: string;
  bgTopColor: string;
  bgBottomColor: string;
  vertGridVisible: boolean;
  vertGridColor: string;
  horzGridVisible: boolean;
  horzGridColor: string;
  textColor: string;
  scaleBorderColor: string;

  crosshairStyle: LineStyleName;
  crosshairColor: string;
  timezone: TimezoneId;
  showCountdown: boolean;

  /** Tema de la UI que rodea al gráfico */
  uiTheme: 'dark' | 'light';
  twelveDataApiKey: string;
  /** Intervalo de sondeo del precio en vivo para Forex/metales (ms) */
  marketPollMs: number;
  /** La watchlist usa Yahoo para Forex aunque haya API key (ahorra créditos de Twelve Data) */
  watchlistViaYahoo: boolean;
  /** Versión del diseño (para migrar ajustes antiguos al tema Minimal) */
  designVersion: number;
}

// ─── Plantillas de gráfico ──────────────────────────────────────────
export interface ChartTemplate {
  id: string;
  name: string;
  indicators: Omit<IndicatorInstance, 'id'>[];
  /** estilo opcional: tipo de gráfico y colores de velas */
  style?: Partial<ChartSettings>;
  createdAt: number;
}

// ─── Calendario económico ──────────────────────────────────────────
export type EventImpact = 'high' | 'medium' | 'low' | 'holiday';
export interface EconomicEvent {
  id: string;
  /** epoch en segundos */
  time: number;
  currency: string;
  title: string;
  impact: EventImpact;
  forecast: string;
  previous: string;
}

// ─── Layout multigráfico ────────────────────────────────────────────
export type LayoutMode = '1' | '2v' | '2h' | '4';

export interface IndicatorInstance {
  id: string;
  scriptId: string;
  visible: boolean;
  /** Valores de inputs que sobrescriben los de input() */
  params: Record<string, number | string | boolean>;
  /** Colores personalizados por título de plot */
  colors: Record<string, string>;
}

export interface PaneState {
  id: string;
  symbol: string;
  timeframe: Timeframe;
  indicators: IndicatorInstance[];
}

export interface LayoutState {
  mode: LayoutMode;
  panes: PaneState[]; // siempre 4, se muestran según el modo
  activePane: number;
  syncCrosshair: boolean;
  syncSymbol: boolean;
}

// ─── Scripts (Pine Editor) ──────────────────────────────────────────
export interface UserScript {
  id: string;
  name: string;
  code: string;
  updatedAt: number;
  template?: boolean;
  /** Indicador integrado (sólo lectura, ver utils/builtinIndicators.ts) */
  builtin?: boolean;
  category?: string;
  description?: string;
}

export interface ScriptInputDef {
  name: string;
  defaultValue: number | string | boolean;
  value: number | string | boolean;
}

export interface ScriptPlot {
  title: string;
  type: 'line' | 'histogram' | 'area';
  color: string;
  lineWidth: number;
  /** 'main' = gráfico principal. Cualquier otro nombre = panel inferior */
  pane: string;
  style: LineStyleName;
  data: (number | null)[];
  /** Colores por barra (histogramas) */
  colors?: (string | null)[];
}

export interface ScriptMarker {
  index: number;
  position: 'above' | 'below' | 'in';
  shape: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
  color: string;
  text: string;
}

export interface ScriptHLine {
  price: number;
  color: string;
  pane: string;
  title: string;
  style: LineStyleName;
}

export interface ScriptBox {
  fromIndex: number;
  toIndex: number;
  top: number;
  bottom: number;
  color: string;
  fillColor: string;
  label: string;
  extend: boolean;
}

export interface ScriptResult {
  plots: ScriptPlot[];
  markers: ScriptMarker[];
  hlines: ScriptHLine[];
  boxes: ScriptBox[];
  inputs: ScriptInputDef[];
  logs: string[];
  error: string | null;
  durationMs: number;
}

// ─── Dibujos ────────────────────────────────────────────────────────
export type DrawingTool =
  | 'cursor' | 'trendline' | 'arrow' | 'hray' | 'hline' | 'channel' | 'rect' | 'brush' | 'text'
  | 'fib' | 'fibext' | 'long' | 'short' | 'ruler' | 'avwap' | 'vprofile';

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface Drawing {
  id: string;
  type: Exclude<DrawingTool, 'cursor'>;
  points: DrawingPoint[];
  color: string;
  fillColor: string;
  lineWidth: number;
  /** Solo long/short: precio de stop y objetivo */
  stop?: number;
  target?: number;
  /** Solo texto: contenido de la nota */
  text?: string;
}

// ─── Simulador ──────────────────────────────────────────────────────
export interface SimTrade {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  entry: number;
  stop: number;
  target: number;
  size: number;
  riskAmount: number;
  openedAt: number;
  closedAt?: number;
  exitPrice?: number;
  pnl?: number;
  status: 'open' | 'closed';
}

export interface SimulatorState {
  initialCapital: number;
  riskPct: number;
  trades: SimTrade[];
}

// ─── Alertas ────────────────────────────────────────────────────────
export type CrossCondition = 'crossUp' | 'crossDown' | 'cross';

export interface PriceAlert {
  id: string;
  kind: 'price';
  symbol: string;
  condition: CrossCondition;
  price: number;
  /** true = se desactiva al dispararse; false = cada vez que cruce */
  once: boolean;
  active: boolean;
  note: string;
  createdAt: number;
  triggeredAt?: number;
}

export interface IndicatorAlert {
  id: string;
  kind: 'indicator';
  paneId: string;
  symbol: string;
  timeframe: Timeframe;
  instanceId: string;
  scriptName: string;
  /** cross*: cruce de plotA con plotB o con un valor · buy/sell/signal: marcadores del script */
  condition: CrossCondition | 'buy' | 'sell' | 'signal';
  plotA: string;
  target: { type: 'plot'; plot: string } | { type: 'value'; value: number };
  once: boolean;
  active: boolean;
  note: string;
  createdAt: number;
  triggeredAt?: number;
  /** tiempo de la última vela que la disparó (una vez por vela cerrada) */
  lastBarTime?: number;
}

export type Alert = PriceAlert | IndicatorAlert;

export interface AlertLogEntry {
  id: string;
  alertId: string;
  message: string;
  time: number;
}

// ─── Diario de operaciones ──────────────────────────────────────────
export interface JournalEntry {
  id: string;
  symbol: string;
  timeframe?: string;
  side: 'long' | 'short';
  entry: number;
  exit?: number;
  stop?: number;
  target?: number;
  size?: number;
  pnl?: number;
  /** resultado en múltiplos de R (riesgo inicial) */
  r?: number;
  openedAt: number;
  closedAt?: number;
  /** origen: operación del simulador o entrada manual */
  source: 'simulator' | 'manual';
  tradeId?: string;
  setup: string;
  notes: string;
  tags: string[];
  /** 1-5: cómo de bien se siguió el plan */
  rating?: number;
  hasShot?: boolean;
}
