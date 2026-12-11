import type { IPrimitivePaneView, ISeriesPrimitiveAxisView } from 'lightweight-charts';
import type { Drawing } from '@/types';
import { BasePrimitive } from './BasePrimitive';
import { renderDrawing } from './drawingGeometry';
import type { DrawTarget } from './types';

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
