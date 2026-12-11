import {
  AreaSeries, BarSeries, CandlestickSeries, LineSeries,
} from 'lightweight-charts';
import type {
  IChartApi, ISeriesApi, ISeriesMarkersPluginApi, SeriesType, Time, UTCTimestamp,
} from 'lightweight-charts';
import type { Candle, ChartSettings, ChartType } from '@/types';
import { hexToRgba } from '@/utils/format';
import { DrawingsPrimitive } from './primitives/DrawingsPrimitive';
import { BoxesPrimitive } from './primitives/BoxesPrimitive';
import { ScriptGraphicsPrimitive } from './primitives/ScriptGraphicsPrimitive';
import { CountdownPrimitive } from './primitives/CountdownPrimitive';
import { TimeMapper } from './primitives/timeMapper';

export interface ChartRefs {
  chart: IChartApi | null;
  series: ISeriesApi<SeriesType> | null;
  markers: ISeriesMarkersPluginApi<Time> | null;
  drawings: DrawingsPrimitive;
  boxes: BoxesPrimitive;
  graphics: ScriptGraphicsPrimitive;
  countdown: CountdownPrimitive;
  mapper: TimeMapper;
  candles: Candle[];
  precision: number;
  tfSec: number;
}

export function createRefs(): ChartRefs {
  return {
    chart: null,
    series: null,
    markers: null,
    drawings: new DrawingsPrimitive(),
    boxes: new BoxesPrimitive(),
    graphics: new ScriptGraphicsPrimitive(),
    countdown: new CountdownPrimitive(),
    mapper: new TimeMapper([], 60),
    candles: [],
    precision: 2,
    tfSec: 60,
  };
}

export function mainSeriesOptions(type: ChartType, s: ChartSettings) {
  switch (type) {
    case 'candles':
      return {
        upColor: s.upColor, downColor: s.downColor, wickUpColor: s.wickUpColor, wickDownColor: s.wickDownColor,
        borderUpColor: s.borderUpColor, borderDownColor: s.borderDownColor, borderVisible: true, wickVisible: true,
      };
    case 'hollow':
      return {
        upColor: 'rgba(0,0,0,0)', downColor: s.downColor, wickUpColor: s.wickUpColor, wickDownColor: s.wickDownColor,
        borderUpColor: s.borderUpColor, borderDownColor: s.borderDownColor, borderVisible: true, wickVisible: true,
      };
    case 'bars':
      return { upColor: s.upColor, downColor: s.downColor, thinBars: false, openVisible: true };
    case 'line':
      return { color: s.lineColor, lineWidth: 2 as const };
    case 'area':
      return { lineColor: s.lineColor, topColor: hexToRgba(s.lineColor, 0.4), bottomColor: hexToRgba(s.lineColor, 0.02), lineWidth: 2 as const };
  }
}

export function addMainSeries(chart: IChartApi, type: ChartType, s: ChartSettings): ISeriesApi<SeriesType> {
  switch (type) {
    case 'candles':
    case 'hollow':
      return chart.addSeries(CandlestickSeries, mainSeriesOptions(type, s));
    case 'bars':
      return chart.addSeries(BarSeries, mainSeriesOptions(type, s));
    case 'line':
      return chart.addSeries(LineSeries, mainSeriesOptions(type, s));
    case 'area':
      return chart.addSeries(AreaSeries, mainSeriesOptions(type, s));
  }
}

export function toSeriesItem(c: Candle, type: ChartType) {
  const time = c.time as UTCTimestamp;
  if (type === 'line' || type === 'area') return { time, value: c.close };
  return { time, open: c.open, high: c.high, low: c.low, close: c.close };
}
