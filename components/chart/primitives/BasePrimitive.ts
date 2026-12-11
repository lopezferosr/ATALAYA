import type {
  IChartApi, ISeriesApi, ISeriesPrimitive, Logical, SeriesAttachedParameter, SeriesType, Time,
} from 'lightweight-charts';
import type { CoordConverter } from './types';
import { TimeMapper } from './timeMapper';

/** Primitiva base con utilidades de conversión de coordenadas */
export abstract class BasePrimitive implements ISeriesPrimitive<Time> {
  protected chart: IChartApi | null = null;
  protected series: ISeriesApi<SeriesType> | null = null;
  protected requestUpdate: (() => void) | null = null;
  protected mapper: TimeMapper = new TimeMapper([], 60);
  protected precision = 2;
  protected interval = 60;

  attached(param: SeriesAttachedParameter<Time>) {
    this.chart = param.chart as IChartApi;
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
    this.onAttached();
  }

  detached() {
    this.onDetached();
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
  }

  protected onAttached() {}
  protected onDetached() {}

  setMapper(mapper: TimeMapper, interval: number, precision: number) {
    this.mapper = mapper;
    this.interval = interval;
    this.precision = precision;
    this.requestUpdate?.();
  }

  update() {
    this.requestUpdate?.();
  }

  converter(): CoordConverter | null {
    const chart = this.chart;
    const series = this.series;
    if (!chart || !series) return null;
    const ts = chart.timeScale();
    const mapper = this.mapper;
    return {
      timeToX: (t) => {
        const l = mapper.timeToLogical(t);
        return l === null ? null : ts.logicalToCoordinate(l as Logical);
      },
      priceToY: (p) => series.priceToCoordinate(p),
      xToTime: (x) => {
        const l = ts.coordinateToLogical(x);
        return l === null ? null : mapper.logicalToTime(l);
      },
      yToPrice: (y) => series.coordinateToPrice(y),
      width: () => ts.width(),
      height: () => chart.panes()[0]?.getHeight() ?? 0,
      precision: this.precision,
      interval: this.interval,
      timeToLogical: (t) => mapper.timeToLogical(t),
      logicalToX: (l) => ts.logicalToCoordinate(l as Logical),
      candles: () => mapper.all,
    };
  }
}
