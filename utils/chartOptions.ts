import { ColorType, CrosshairMode, LineStyle } from 'lightweight-charts';
import type { DeepPartial, ChartOptions, Time } from 'lightweight-charts';
import type { ChartSettings, LineStyleName } from '@/types';
import { formatDateTime, formatTick } from './format';

export const toLineStyle = (s: LineStyleName): LineStyle =>
  s === 'dotted' ? LineStyle.Dotted : s === 'dashed' ? LineStyle.Dashed : LineStyle.Solid;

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
      attributionLogo: false,
      panes: { separatorColor: s.scaleBorderColor, separatorHoverColor: 'rgba(41,98,255,0.3)', enableResize: true },
    },
    grid: {
      vertLines: { visible: s.vertGridVisible, color: s.vertGridColor },
      horzLines: { visible: s.horzGridVisible, color: s.horzGridColor },
    },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: s.crosshairColor, style: toLineStyle(s.crosshairStyle), labelBackgroundColor: '#363a45' },
      horzLine: { color: s.crosshairColor, style: toLineStyle(s.crosshairStyle), labelBackgroundColor: '#363a45' },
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
