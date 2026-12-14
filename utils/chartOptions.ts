import { ColorType, CrosshairMode, LineStyle } from 'lightweight-charts';
import type { DeepPartial, ChartOptions, Time } from 'lightweight-charts';
import type { ChartSettings, LineStyleName } from '@/types';
import { formatDateTime, formatPrice, formatTick } from './format';

export const toLineStyle = (s: LineStyleName): LineStyle =>
  s === 'dotted' ? LineStyle.Dotted : s === 'dashed' ? LineStyle.Dashed : LineStyle.Solid;

/** Letra del gráfico: la del sistema en Apple, Inter en el resto (como la interfaz) */
export const CHART_FONT = "-apple-system, BlinkMacSystemFont, Inter, 'Segoe UI', Roboto, sans-serif";

/** Etiquetas neutras de los ejes (cursor, cuenta atrás): grafito, nunca del color de las velas */
export const chartLabelColor = (s: ChartSettings) => (s.uiTheme === 'light' ? '#3a3a42' : '#2e2e34');

/** Formato de precios de la escala: separador de miles y decimales fijos del símbolo (95,604.86) */
export const priceFormatOf = (precision: number) =>
  ({ type: 'custom', minMove: 1 / 10 ** precision, formatter: (p: number) => formatPrice(p, precision) }) as const;

export function buildChartOptions(s: ChartSettings): DeepPartial<ChartOptions> {
  const tz = s.timezone;
  return {
    autoSize: true,
    layout: {
      background:
        s.bgMode === 'gradient'
          ? { type: ColorType.VerticalGradient, topColor: s.bgTopColor, bottomColor: s.bgBottomColor }
          : { type: ColorType.Solid, color: s.bgColor },
      textColor: s.textColor,
      fontSize: 11,
      fontFamily: CHART_FONT,
      attributionLogo: false,
      panes: { separatorColor: s.scaleBorderColor, separatorHoverColor: s.uiTheme === 'light' ? 'rgba(61,92,224,0.25)' : 'rgba(111,139,255,0.3)', enableResize: true },
    },
    grid: {
      vertLines: { visible: s.vertGridVisible, color: s.vertGridColor },
      horzLines: { visible: s.horzGridVisible, color: s.horzGridColor },
    },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: s.crosshairColor, style: toLineStyle(s.crosshairStyle), labelBackgroundColor: chartLabelColor(s) },
      horzLine: { color: s.crosshairColor, style: toLineStyle(s.crosshairStyle), labelBackgroundColor: chartLabelColor(s) },
    },
    rightPriceScale: { borderColor: s.scaleBorderColor, scaleMargins: { top: 0.1, bottom: 0.1 } },
    timeScale: {
      borderColor: s.scaleBorderColor,
      timeVisible: true,
      secondsVisible: false,
      rightOffset: 8,
      tickMarkFormatter: (time: Time, tickType: number) => formatTick(time as number, tickType, tz),
    },
    localization: {
      locale: 'es-ES',
      timeFormatter: (time: Time) => formatDateTime(time as number, tz),
    },
  };
}
