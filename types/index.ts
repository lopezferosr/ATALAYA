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
  /** Instrumento de OANDA (XAU_USD, NAS100_USD…) si no se deduce del símbolo */
  oandaSymbol?: string;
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
  /** precio de ejemplo (generador), no del mercado real */
  synthetic?: boolean;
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
  /** Apariencia automática: tema Atalaya claro u oscuro según el sistema (se desactiva al tocar colores) */
  autoAppearance: boolean;
  twelveDataApiKey: string;
  /** Token personal de OANDA (cuenta demo gratuita o real): precio y velas de bróker */
  oandaToken: string;
  oandaEnv: 'practice' | 'live';
  /** Intervalo de sondeo del precio en vivo para Forex/metales (ms) */
  marketPollMs: number;
  /** La watchlist usa Yahoo para Forex aunque haya API key (ahorra créditos de Twelve Data) */
  watchlistViaYahoo: boolean;
  /** Oro y plata sin clave: perpetuos de Binance Futures (por defecto) o Yahoo + Swissquote */
  goldSource: 'binance-spot' | 'binance-raw' | 'free';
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
  /** copia de tus scripts que usa, para poder aplicarla en un dispositivo que no los tenga */
  scripts?: UserScript[];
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
  /** Temporalidades en las que se calcula y se ve (vacío o sin definir = todas), como en TradingView */
  tfs?: Timeframe[];
  /** Temporalidades en las que NO se muestra (para «todas menos…», p. ej. tras crear una copia para M15) */
  notTfs?: Timeframe[];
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
  /** Borrado (lápida para que el borrado se sincronice; ver utils/scriptMerge.ts) */
  deletedAt?: number;
}

export interface ScriptInputDef {
  name: string;
  defaultValue: number | string | boolean;
  value: number | string | boolean;
  /** Grupo (sección) en la ventana de configuración */
  group?: string;
  /** Inputs con el mismo `inline` (y grupo) se muestran en la misma fila */
  inline?: string;
  tooltip?: string;
  /** Lista desplegable */
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  /** Tipo especial de editor */
  kind?: 'color' | 'session' | 'time' | 'timeframe' | 'int';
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
  /** Serie oculta (sólo para alertas o cálculos, como display = display.none) */
  hidden?: boolean;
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

export type ScriptSize = 'tiny' | 'small' | 'normal' | 'large' | 'huge' | 'auto';

/** Etiqueta de texto anclada a (tiempo, precio), como label.new de Pine */
export interface ScriptLabel {
  time: number;
  price: number;
  text: string;
  /** up: la flecha apunta arriba y el bocadillo queda debajo del precio · down: al revés */
  style: 'up' | 'down' | 'left' | 'right' | 'center' | 'none';
  color: string | null;
  textColor: string | null;
  size: ScriptSize;
  align: 'left' | 'center' | 'right';
}

/** Segmento entre dos puntos, como line.new de Pine */
export interface ScriptLine {
  t1: number;
  t2: number;
  p1: number;
  p2: number;
  color: string | null;
  width: number;
  style: LineStyleName;
  extend: 'none' | 'left' | 'right' | 'both';
}

/** Rectángulo con texto, como box.new de Pine */
export interface ScriptDrawBox {
  t1: number;
  t2: number;
  top: number;
  bottom: number;
  borderColor: string | null;
  borderWidth: number;
  borderStyle: LineStyleName;
  bgColor: string | null;
  text: string;
  textColor: string | null;
  textSize: ScriptSize;
  textHAlign: 'left' | 'center' | 'right';
  textVAlign: 'top' | 'center' | 'bottom';
  extend: 'none' | 'right';
}

export interface ScriptTableCell {
  text: string;
  color: string | null;
  bg: string | null;
  size: ScriptSize | null;
  align: 'left' | 'center' | 'right' | null;
}

/** Panel de texto fijo en una esquina del gráfico, como table.new de Pine */
export interface ScriptTable {
  position: 'top_left' | 'top_center' | 'top_right' | 'middle_left' | 'middle_right' | 'bottom_left' | 'bottom_center' | 'bottom_right';
  bgColor: string | null;
  frameColor: string | null;
  rows: (ScriptTableCell | null)[][];
}

/** Llamada a alert() en una de las últimas velas */
export interface ScriptAlertCall {
  index: number;
  time: number;
  message: string;
  /** bar: en cuanto ocurre (una vez por vela) · close: al cierre de la vela */
  freq: 'bar' | 'close';
}

export interface ScriptAlertCondition {
  title: string;
  message: string;
  /** tiempos de las últimas velas en las que se cumple */
  hits: number[];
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
  labels?: ScriptLabel[];
  lines?: ScriptLine[];
  drawBoxes?: ScriptDrawBox[];
  tables?: ScriptTable[];
  bgcolors?: { from: number; to: number; color: string }[];
  alerts?: ScriptAlertCall[];
  alertConditions?: ScriptAlertCondition[];
  /** Temporalidades que el script pidió con request.security y no se le pasaron */
  requests?: string[];
  /** Operaciones declaradas con strategy.entry / strategy.close (probador de estrategias) */
  strategy?: StrategyEvent[];
  /** Memoria del script para la próxima ejecución (API persist) */
  persist?: Record<string, unknown>;
}

export type StrategyEvent =
  | { type: 'entry'; index: number; side: 'long' | 'short'; price?: number; sl?: number; tp?: number; nextOpen: boolean; comment: string }
  | { type: 'close'; index: number; price?: number; fraction?: number; comment: string };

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
  /**
   * cross*: cruce de plotA con plotB o con un valor · buy/sell/signal: marcadores del script ·
   * alert: cualquier llamada a alert() · alertcondition: la condición `alertName` del script
   */
  condition: CrossCondition | 'buy' | 'sell' | 'signal' | 'alert' | 'alertcondition';
  alertName?: string;
  /** vela de la última llamada a alert() «en cuanto ocurre» que ya avisó */
  lastLiveBarTime?: number;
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
  source: 'simulator' | 'manual' | 'replay';
  tradeId?: string;
  setup: string;
  notes: string;
  tags: string[];
  /** 1-5: cómo de bien se siguió el plan */
  rating?: number;
  hasShot?: boolean;
}
