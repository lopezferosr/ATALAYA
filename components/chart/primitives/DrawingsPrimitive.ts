import type { IPrimitivePaneView, ISeriesPrimitiveAxisView } from 'lightweight-charts';
import type { Drawing } from '@/types';
import { BasePrimitive } from './BasePrimitive';
import { renderDrawing } from './drawingGeometry';
import type { CoordConverter, DrawTarget } from './types';
import type { Logical } from 'lightweight-charts';

/** Renderiza todos los dibujos del usuario sincronizados con zoom/scroll */
export class DrawingsPrimitive extends BasePrimitive {
  private drawings: Drawing[] = [];
  private preview: Drawing | null = null;
  private selectedId: string | null = null;
  private hidden = false;

  setDrawings(drawings: Drawing[], preview: Drawing | null, selectedId: string | null, hidden: boolean) {
    this.drawings = drawings;
    this.preview = preview;
    this.selectedId = selectedId;
    this.hidden = hidden;
    this.requestUpdate?.();
  }

  /**
   * Los dibujos se anclan a la vela que contiene cada punto, en cualquier temporalidad;
   * el pincel (trazo continuo) usa la posición interpolada.
   */
  override converter(): CoordConverter | null {
    const base = super.converter();
    const chart = this.chart;
    if (!base || !chart) return base;
    const ts = chart.timeScale();
    const mapper = this.mapper;
    return {
      ...base,
      timeToXRaw: base.timeToX,
      timeToX: (t) => {
        const l = mapper.timeToLogicalSnapped(t);
        return l === null ? null : ts.logicalToCoordinate(l as Logical);
      },
      timeToLogical: (t) => mapper.timeToLogicalSnapped(t),
    };
  }

  private readonly view: IPrimitivePaneView = {
    zOrder: () => 'top',
    renderer: () => ({
      draw: (target: DrawTarget) => {
        const conv = this.converter();
        if (!conv) return;
        target.useMediaCoordinateSpace(({ context }) => {
          if (!this.hidden) {
            for (const d of this.drawings) renderDrawing(context, d, conv, d.id === this.selectedId);
          }
          if (this.preview) renderDrawing(context, this.preview, conv, true);
        });
      },
    }),
  };

  paneViews() {
    return [this.view];
  }

  priceAxisViews(): ISeriesPrimitiveAxisView[] {
    if (this.hidden || !this.series) return [];
    const series = this.series;
    const list = [...this.drawings, ...(this.preview ? [this.preview] : [])];
    const views: ISeriesPrimitiveAxisView[] = [];
    for (const d of list) {
      if (d.type === 'hline' || d.type === 'hray') {
        const price = d.points[0].price;
        const y = series.priceToCoordinate(price);
        if (y === null) continue;
        views.push({
          coordinate: () => y,
          text: () => price.toFixed(this.precision),
          textColor: () => '#ffffff',
          backColor: () => d.color,
        });
      }
    }
    return views;
  }
}
