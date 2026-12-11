'use client';
import { useEffect, useRef } from 'react';
import { createSeriesMarkers } from 'lightweight-charts';
import type { ISeriesMarkersPluginApi, SeriesMarker, Time, UTCTimestamp } from 'lightweight-charts';
import type { ChartRefs } from '@/components/chart/chartRefs';
import { BoxesPrimitive } from '@/components/chart/primitives/BoxesPrimitive';
import type { TimeBox } from '@/components/chart/primitives/BoxesPrimitive';
import type { Candle, PaneState } from '@/types';
import type { BtTrade } from '@/services/backtest';
import { createStore } from '@/utils/store';

/** Operaciones del último backtest que se muestran en el gráfico, por panel */
export const backtestOverlayStore = createStore<Record<string, { symbol: string; timeframe: string; trades: BtTrade[] } | undefined>>({});

export function showBacktestOnChart(paneId: string, symbol: string, timeframe: string, trades: BtTrade[] | null) {
  backtestOverlayStore.set((s) => ({ ...s, [paneId]: trades ? { symbol, timeframe, trades } : undefined }));
}

const GREEN = '#22ab94';
const RED = '#f7525f';

/** Dibuja las operaciones del probador: cajas SL/TP, flecha de entrada y resultado a la salida */
export function useBacktestOverlay(refs: ChartRefs, pane: PaneState, display: Candle[], seriesVersion: number) {
  const overlay = backtestOverlayStore.use()[pane.id];
  const boxes = useRef(new BoxesPrimitive()).current;
  const markers = useRef<ISeriesMarkersPluginApi<Time> | null>(null);

  useEffect(() => {
    const s = refs.series;
    if (!s) return;
    s.attachPrimitive(boxes);
    markers.current = createSeriesMarkers(s, []);
    return () => {
      try { s.detachPrimitive(boxes); markers.current?.detach(); } catch { /* serie ya eliminada */ }
      markers.current = null;
    };
  }, [seriesVersion, refs, boxes]);

  useEffect(() => {
    if (!refs.series) return;
    boxes.setMapper(refs.mapper, refs.tfSec, refs.precision);
    const trades = overlay && overlay.symbol === pane.symbol && overlay.timeframe === pane.timeframe ? overlay.trades : [];
    const lastTime = display[display.length - 1]?.time ?? 0;
    const bx: TimeBox[] = [];
    const mk: SeriesMarker<Time>[] = [];
    // las últimas 400 operaciones bastan para no saturar el gráfico
    for (const t of trades.slice(-400)) {
      if (t.entryTime > lastTime) continue;
      const to = Math.min(t.exitTime, lastTime);
      if (t.stop !== null) bx.push({ fromTime: t.entryTime, toTime: to, top: Math.max(t.entryPrice, t.stop), bottom: Math.min(t.entryPrice, t.stop), color: 'rgba(247,82,95,0.45)', fillColor: 'rgba(247,82,95,0.12)', label: '', extend: false });
      if (t.target !== null) bx.push({ fromTime: t.entryTime, toTime: to, top: Math.max(t.entryPrice, t.target), bottom: Math.min(t.entryPrice, t.target), color: 'rgba(34,171,148,0.45)', fillColor: 'rgba(34,171,148,0.12)', label: '', extend: false });
      mk.push({
        time: t.entryTime as UTCTimestamp,
        position: t.side === 'long' ? 'belowBar' : 'aboveBar',
        shape: t.side === 'long' ? 'arrowUp' : 'arrowDown',
        color: t.side === 'long' ? GREEN : RED,
        text: t.side === 'long' ? 'L' : 'C',
      });
      if (t.exitTime <= lastTime) {
        mk.push({
          time: t.exitTime as UTCTimestamp,
          position: t.side === 'long' ? 'aboveBar' : 'belowBar',
          shape: 'circle',
          color: t.pnl > 0 ? GREEN : RED,
          text: t.r !== null ? `${t.r >= 0 ? '+' : ''}${t.r.toFixed(1)}R` : `${t.pnlPct >= 0 ? '+' : ''}${t.pnlPct.toFixed(1)}%`,
        });
      }
    }
    mk.sort((a, b) => (a.time as number) - (b.time as number));
    boxes.setBoxes(bx);
    markers.current?.setMarkers(mk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlay, display, seriesVersion, pane.symbol, pane.timeframe]);
}
