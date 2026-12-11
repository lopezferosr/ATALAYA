'use client';
import { useEffect, useRef } from 'react';
import { createSeriesMarkers } from 'lightweight-charts';
import type { IPriceLine, ISeriesMarkersPluginApi, SeriesMarker, Time, UTCTimestamp } from 'lightweight-charts';
import type { ChartRefs } from '@/components/chart/chartRefs';
import { BoxesPrimitive } from '@/components/chart/primitives/BoxesPrimitive';
import type { TimeBox } from '@/components/chart/primitives/BoxesPrimitive';
import type { Candle, PaneState } from '@/types';
import type { ReplayState } from './ephemeral';
import { ensureSession, practiceStore, syncPractice } from './replayTrading';

const GREEN = '#22ab94';
const RED = '#f7525f';

/**
 * Práctica en el replay: mantiene la sesión al día con la vela actual y dibuja
 * las operaciones en el gráfico (cajas de riesgo/beneficio, líneas de la abierta y marcas).
 */
export function useReplayPractice(refs: ChartRefs, pane: PaneState, candles: Candle[], display: Candle[], replay: ReplayState, seriesVersion: number) {
  const active = replay.mode === 'active';
  const sessions = practiceStore.use();
  const session = sessions[pane.id];

  // sesión y SL/TP vela a vela
  useEffect(() => {
    if (!active || candles.length === 0) return;
    ensureSession(pane.id, pane.symbol, pane.timeframe, replay.index);
    syncPractice(pane.id, candles, Math.min(replay.index, candles.length - 1));
  }, [active, replay.index, candles, pane.id, pane.symbol, pane.timeframe]);

  // primitivas propias (no chocan con las de los indicadores)
  const boxes = useRef(new BoxesPrimitive()).current;
  const markers = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const lines = useRef<IPriceLine[]>([]);
  useEffect(() => {
    const s = refs.series;
    if (!s) return;
    s.attachPrimitive(boxes);
    markers.current = createSeriesMarkers(s, []);
    return () => {
      lines.current.forEach((l) => { try { s.removePriceLine(l); } catch { /* */ } });
      lines.current = [];
      try { s.detachPrimitive(boxes); markers.current?.detach(); } catch { /* serie ya eliminada */ }
      markers.current = null;
    };
  }, [seriesVersion, refs, boxes]);

  useEffect(() => {
    const s = refs.series;
    if (!s) return;
    boxes.setMapper(refs.mapper, refs.tfSec, refs.precision);
    lines.current.forEach((l) => { try { s.removePriceLine(l); } catch { /* */ } });
    lines.current = [];
    const trades = active && session && session.symbol === pane.symbol && session.timeframe === pane.timeframe ? session.trades : [];
    const lastTime = display[display.length - 1]?.time ?? 0;
    const bx: TimeBox[] = [];
    const mk: SeriesMarker<Time>[] = [];
    for (const t of trades) {
      if (t.entryTime > lastTime) continue;
      const to = t.status === 'closed' ? t.exitTime ?? lastTime : lastTime;
      bx.push({ fromTime: t.entryTime, toTime: to, top: Math.max(t.entry, t.stop), bottom: Math.min(t.entry, t.stop), color: 'rgba(247,82,95,0.5)', fillColor: 'rgba(247,82,95,0.14)', label: '', extend: false });
      bx.push({ fromTime: t.entryTime, toTime: to, top: Math.max(t.entry, t.target), bottom: Math.min(t.entry, t.target), color: 'rgba(34,171,148,0.5)', fillColor: 'rgba(34,171,148,0.14)', label: '', extend: false });
      mk.push({
        time: t.entryTime as UTCTimestamp,
        position: t.side === 'long' ? 'belowBar' : 'aboveBar',
        shape: t.side === 'long' ? 'arrowUp' : 'arrowDown',
        color: t.side === 'long' ? GREEN : RED,
        text: t.side === 'long' ? 'Compra' : 'Venta',
      });
      if (t.status === 'closed' && t.exitTime) {
        const r = t.r ?? 0;
        mk.push({
          time: t.exitTime as UTCTimestamp,
          position: t.side === 'long' ? 'aboveBar' : 'belowBar',
          shape: 'circle',
          color: r > 0 ? GREEN : r < 0 ? RED : '#9598a1',
          text: `${r >= 0 ? '+' : ''}${r.toFixed(2)}R`,
        });
      } else {
        lines.current.push(
          s.createPriceLine({ price: t.entry, color: '#9598a1', lineWidth: 1, lineStyle: 0, axisLabelVisible: true, title: 'Entrada' }),
          s.createPriceLine({ price: t.stop, color: RED, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'SL' }),
          s.createPriceLine({ price: t.target, color: GREEN, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'TP' }),
        );
      }
    }
    mk.sort((a, b) => (a.time as number) - (b.time as number));
    boxes.setBoxes(bx);
    markers.current?.setMarkers(mk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, active, display, seriesVersion, pane.symbol, pane.timeframe]);
}
