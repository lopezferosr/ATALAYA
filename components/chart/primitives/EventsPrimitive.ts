import type { IPrimitivePaneView } from 'lightweight-charts';
import type { EconomicEvent } from '@/types';
import { BasePrimitive } from './BasePrimitive';
import type { DrawTarget } from './types';
import { IMPACT_COLOR } from '@/hooks/calendar';

/** Noticias del calendario económico como líneas verticales discontinuas con etiqueta abajo */
export class EventsPrimitive extends BasePrimitive {
  private events: EconomicEvent[] = [];

  setEvents(events: EconomicEvent[]) {
    this.events = events;
    this.requestUpdate?.();
  }

  private readonly view: IPrimitivePaneView = {
    zOrder: () => 'bottom',
    renderer: () => ({
      draw: (target: DrawTarget) => {
        const c = this.converter();
        if (!c || this.events.length === 0) return;
        target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          const H = mediaSize.height;
          // agrupamos eventos que caen en el mismo píxel (misma hora)
          const byX = new Map<number, EconomicEvent[]>();
          for (const e of this.events) {
            const x = c.timeToX(e.time);
            if (x === null || x < 0 || x > mediaSize.width) continue;
            const k = Math.round(x);
            byX.set(k, [...(byX.get(k) ?? []), e]);
          }
          ctx.font = '10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.textBaseline = 'middle';
          // de derecha a izquierda: las noticias más recientes / próximas tienen prioridad para la etiqueta
          let nextLabelLeft = Infinity;
          for (const [x, list] of [...byX.entries()].sort((a, b) => b[0] - a[0])) {
            const top = list.some((e) => e.impact === 'high') ? 'high' : list.some((e) => e.impact === 'medium') ? 'medium' : 'low';
            const color = IMPACT_COLOR[top];
            ctx.save();
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.55;
            ctx.setLineDash([3, 4]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + 0.5, 0);
            ctx.lineTo(x + 0.5, H - 30);
            ctx.stroke();
            ctx.restore();
            // etiqueta: «USD · Non-Farm Payrolls (+2)»; se omite si pisa la anterior
            const first = list.find((e) => e.impact === top) ?? list[0];
            let text = `${first.currency} · ${first.title}`;
            if (text.length > 26) text = text.slice(0, 25) + '…';
            if (list.length > 1) text += ` +${list.length - 1}`;
            const w = ctx.measureText(text).width + 10;
            const left = Math.min(mediaSize.width - w - 2, Math.max(2, x - w / 2));
            if (left + w > nextLabelLeft - 4) {
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(x + 0.5, H - 20, 3, 0, Math.PI * 2);
              ctx.fill();
              continue;
            }
            ctx.fillStyle = color;
            ctx.globalAlpha = 0.9;
            ctx.beginPath();
            ctx.roundRect(left, H - 28, w, 16, 3);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'left';
            ctx.fillText(text, left + 5, H - 20);
            nextLabelLeft = left;
          }
        });
      },
    }),
  };

  paneViews() {
    return [this.view];
  }
}
