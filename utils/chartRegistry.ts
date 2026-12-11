import type { IChartApi } from 'lightweight-charts';
import type { Candle, SymbolInfo, Timeframe } from '@/types';
import type { FeedConfig } from '@/services/marketData';

/** Gráficos montados por panel: para capturas (diario) y datos del probador de estrategias */
interface Entry {
  chart: IChartApi;
  candles: () => Candle[];
  symbol: () => string;
  timeframe: () => Timeframe;
  precision?: () => number;
  /** fuente de datos (para cargar otras temporalidades en el probador de estrategias) */
  feed?: () => { sym: SymbolInfo; cfg: FeedConfig } | null;
}

const charts = new Map<string, Entry>();

export const registerChart = (paneId: string, e: Entry) => {
  charts.set(paneId, e);
  return () => {
    if (charts.get(paneId) === e) charts.delete(paneId);
  };
};

export const getChart = (paneId: string) => charts.get(paneId) ?? null;

/** Captura JPEG reducida del gráfico (para miniaturas del diario) */
export function captureChart(paneId: string, maxWidth = 720, quality = 0.7): string | null {
  const e = charts.get(paneId);
  if (!e) return null;
  try {
    const src = e.chart.takeScreenshot();
    const scale = Math.min(1, maxWidth / src.width);
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * scale);
    c.height = Math.round(src.height * scale);
    c.getContext('2d')?.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } catch {
    return null;
  }
}
