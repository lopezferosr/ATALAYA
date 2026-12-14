'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart } from 'lightweight-charts';
import type { MouseEventParams, Time, UTCTimestamp } from 'lightweight-charts';
import { Loader2, AlertTriangle, X } from 'lucide-react';
import type { PaneState } from '@/types';
import { settingsStore, layoutStore } from '@/hooks/stores';
import { useSymbols, findSymbol } from '@/hooks/useSymbols';
import { useMarketData } from '@/hooks/useMarketData';
import { useIndicatorEngine } from '@/hooks/useIndicatorEngine';
import { useReplayPractice } from '@/hooks/useReplayPractice';
import { useBacktestOverlay } from '@/hooks/useBacktestOverlay';
import { useCalendarOverlay } from '@/hooks/useCalendarOverlay';
import { useDrawingInteraction } from '@/hooks/useDrawingInteraction';
import { replayStore, REPLAY_OFF, lastPriceStore } from '@/hooks/ephemeral';
import { alertsStore, requestNotificationPermission, pushToast } from '@/hooks/alerts';
import type { IPriceLine } from 'lightweight-charts';
import { uid } from '@/utils/id';
import { formatPrice as fmtPrice } from '@/utils/format';
import { buildChartOptions, chartLabelColor, priceFormatOf } from '@/utils/chartOptions';
import { crosshairBus } from '@/utils/crosshairBus';
import { tfEnd, tfSeconds } from '@/utils/timeframes';
import { guessPrecision } from '@/utils/format';
import { createRefs, addMainSeries, mainSeriesOptions, toSeriesItem } from './chartRefs';
import { TimeMapper } from './primitives/timeMapper';
import ChartLegend from './ChartLegend';
import ScriptTables from './ScriptTables';
import ReplayBar from './ReplayBar';
import DrawingStyleBar from './DrawingStyleBar';
import { registerChart } from '@/utils/chartRegistry';

interface Props {
  pane: PaneState;
  index: number;
  active: boolean;
  showBorder: boolean;
}

export default function ChartPane({ pane, index, active, showBorder }: Props) {
  const paneRef = useRef(pane);
  paneRef.current = pane;
  const settings = settingsStore.use();
  const syncCrosshair = layoutStore.use().syncCrosshair;
  const symbols = useSymbols();
  const sym = findSymbol(symbols, pane.symbol);
  const { candles, loading, error, source, retry } = useMarketData(sym, pane.timeframe, settings, pane.id);
  const replay = replayStore.use()[pane.id] ?? REPLAY_OFF;

  const containerRef = useRef<HTMLDivElement>(null);
  const refs = useRef(createRefs()).current;
  const [seriesVersion, setSeriesVersion] = useState(0);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [hiddenError, setHiddenError] = useState<string | null>(null);
  const tfSec = tfSeconds(pane.timeframe);

  const display = useMemo(
    () => (replay.mode === 'active' ? candles.slice(0, Math.min(candles.length, replay.index + 1)) : candles),
    [candles, replay.mode, replay.index],
  );
  const last = display[display.length - 1];
  const dataKey = `${pane.symbol}|${pane.timeframe}|${display.length}|${last?.time}|${last?.close}`;
  const feedRef = useRef<{ sym: typeof sym; cfg: typeof settings } | null>(null);
  feedRef.current = { sym, cfg: settings };
  const precision = sym.provider === 'binance' && last ? Math.max(sym.precision, guessPrecision(last.close)) : sym.precision;

  // ── Creación / destrucción del gráfico ──
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const s = settingsStore.get();
    const chart = createChart(el, buildChartOptions(s));
    refs.chart = chart;
    const unregister = registerChart(pane.id, {
      chart,
      candles: () => refs.candles,
      symbol: () => paneRef.current.symbol,
      timeframe: () => paneRef.current.timeframe,
      precision: () => refs.precision,
      feed: () => feedRef.current,
    });
    const series = addMainSeries(chart, s.chartType, s);
    refs.series = series;
    series.attachPrimitive(refs.boxes);
    series.attachPrimitive(refs.graphics);
    series.attachPrimitive(refs.drawings);
    series.attachPrimitive(refs.countdown);
    setSeriesVersion((v) => v + 1);

    const onCross = (param: MouseEventParams<Time>) => {
      const logical = param.logical;
      setHoverIndex(param.point && logical !== undefined ? Math.round(logical) : null);
      // Sólo re-emitimos movimientos reales del ratón (evita bucles de sincronización)
      if (!param.sourceEvent || !layoutStore.get().syncCrosshair) return;
      const price = param.point && refs.series ? refs.series.coordinateToPrice(param.point.y) : null;
      crosshairBus.emit({
        source: pane.id,
        time: param.time !== undefined ? (param.time as number) : null,
        price: price as number | null,
        symbol: refs.candles.length ? pane.symbol : '',
      });
    };
    chart.subscribeCrosshairMove(onCross);

    return () => {
      chart.unsubscribeCrosshairMove(onCross);
      // Desacoplar primitivas antes de destruir (paran sus timers internos)
      const sr = refs.series;
      if (sr) {
        try {
          sr.detachPrimitive(refs.boxes);
          sr.detachPrimitive(refs.graphics);
          sr.detachPrimitive(refs.drawings);
          sr.detachPrimitive(refs.countdown);
          refs.markers?.detach();
        } catch { /* ya desacopladas */ }
      }
      unregister();
      chart.remove(); // libera canvas, listeners y ResizeObserver
      refs.chart = null;
      refs.series = null;
      refs.markers = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Cambio de tipo de gráfico: recrear la serie principal ──
  const firstType = useRef(true);
  useEffect(() => {
    if (firstType.current) {
      firstType.current = false;
      return;
    }
    const chart = refs.chart;
    if (!chart || !refs.series) return;
    const old = refs.series;
    old.detachPrimitive(refs.boxes);
    old.detachPrimitive(refs.graphics);
    old.detachPrimitive(refs.drawings);
    old.detachPrimitive(refs.countdown);
    refs.markers?.detach();
    chart.removeSeries(old);
    const series = addMainSeries(chart, settings.chartType, settings);
    series.moveToPane(0);
    refs.series = series;
    series.attachPrimitive(refs.boxes);
    series.attachPrimitive(refs.graphics);
    series.attachPrimitive(refs.drawings);
    series.attachPrimitive(refs.countdown);
    series.setData(refs.candles.map((c) => toSeriesItem(c, settings.chartType)));
    series.applyOptions({ priceFormat: priceFormatOf(refs.precision) });
    setSeriesVersion((v) => v + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.chartType]);

  // ── Opciones visuales en tiempo real ──
  useEffect(() => {
    refs.chart?.applyOptions(buildChartOptions(settings));
    refs.series?.applyOptions(mainSeriesOptions(settings.chartType, settings));
  }, [settings, refs]);

  // ── Datos ──
  const loadKey = useRef('');
  const lastData = useRef({ first: 0, len: 0, lastTime: 0 });
  useEffect(() => {
    const series = refs.series;
    if (!series) return;
    const type = settingsStore.get().chartType;
    refs.candles = display;
    refs.tfSec = tfSec;
    refs.precision = precision;
    refs.mapper = new TimeMapper(display, tfSec);
    [refs.drawings, refs.boxes, refs.graphics, refs.countdown].forEach((p) => p.setMapper(refs.mapper, tfSec, precision));

    const ld = lastData.current;
    const n = display.length;
    if (n === 0) {
      series.setData([]);
      lastData.current = { first: 0, len: 0, lastTime: 0 };
    } else {
      const l = display[n - 1];
      const canUpdate = ld.len > 0 && ld.first === display[0].time && (n === ld.len || n === ld.len + 1) && l.time >= ld.lastTime;
      if (canUpdate) series.update(toSeriesItem(l, type));
      else series.setData(display.map((c) => toSeriesItem(c, type)));
      lastData.current = { first: display[0].time, len: n, lastTime: l.time };
      refs.countdown.setInfo(l.close, l.time, tfEnd(l.time, pane.timeframe) - l.time, settingsStore.get().showCountdown && replay.mode !== 'active', chartLabelColor(settingsStore.get()));
      if (replay.mode !== 'active') lastPriceStore.set((s) => (s[pane.symbol] === l.close ? s : { ...s, [pane.symbol]: l.close }));
    }

    const key = `${pane.symbol}|${pane.timeframe}`;
    if (n > 0 && loadKey.current !== key) {
      loadKey.current = key;
      series.applyOptions({ priceFormat: priceFormatOf(precision) });
      refs.chart?.priceScale('right').applyOptions({ autoScale: true });
      refs.chart?.timeScale().setVisibleLogicalRange({ from: n - 150, to: n + 8 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [display, seriesVersion]);

  useEffect(() => {
    refs.series?.applyOptions({ priceFormat: priceFormatOf(precision) });
  }, [precision, refs]);

  const labelColor = chartLabelColor(settings);
  useEffect(() => {
    const l = refs.candles[refs.candles.length - 1];
    refs.countdown.setInfo(l?.close ?? null, l?.time ?? 0, l ? tfEnd(l.time, pane.timeframe) - l.time : tfSec, settings.showCountdown && replay.mode !== 'active', labelColor);
  }, [settings.showCountdown, labelColor, replay.mode, tfSec, pane.timeframe, refs]);

  // ── Sincronización de crosshair entre paneles ──
  useEffect(() => {
    if (!syncCrosshair) return;
    return crosshairBus.on((e) => {
      if (e.source === pane.id || !refs.chart || !refs.series) return;
      if (e.time === null) {
        refs.chart.clearCrosshairPosition();
        return;
      }
      const c = refs.candles;
      if (!c.length) return;
      // vela de este gráfico que contiene ese instante
      let lo = 0;
      let hi = c.length - 1;
      if (e.time < c[0].time) return;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (c[mid].time <= e.time) lo = mid;
        else hi = mid - 1;
      }
      const bar = c[lo];
      const price = e.symbol === pane.symbol && e.price !== null ? e.price : bar.close;
      refs.chart.setCrosshairPosition(price, bar.time as UTCTimestamp, refs.series);
    });
  }, [syncCrosshair, pane.id, pane.symbol, refs]);

  // ── Restablecer vista: clic izquierdo en la escala de precios (o Alt+R) ──
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const reset = () => {
      const chart = refs.chart;
      if (!chart) return;
      chart.panes().forEach((p) => p.priceScale('right').setAutoScale(true));
      const n = refs.candles.length;
      if (n > 0) chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 150), to: n + 8 });
    };
    let down: { x: number; y: number } | null = null;
    const pos = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      return { x: cx - r.left, y: cy - r.top };
    };
    const onAxis = (x: number, y: number) => {
      const chart = refs.chart;
      if (!chart) return false;
      const w = chart.timeScale().width();
      const h = el.clientHeight - chart.timeScale().height();
      return x > w && y < h;
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const p = pos(e.clientX, e.clientY);
      down = onAxis(p.x, p.y) ? p : null;
    };
    const onUp = (e: MouseEvent) => {
      if (!down) return;
      const p = pos(e.clientX, e.clientY);
      // sólo un clic: si se arrastró, el usuario estaba escalando el eje
      if (Math.hypot(p.x - down.x, p.y - down.y) < 4) reset();
      down = null;
    };
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const p = t ? pos(t.clientX, t.clientY) : null;
      down = p && onAxis(p.x, p.y) ? p : null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!down || !t) return;
      const p = pos(t.clientX, t.clientY);
      if (Math.hypot(p.x - down.x, p.y - down.y) < 8) reset();
      down = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyR' && layoutStore.get().activePane === index) {
        e.preventDefault();
        reset();
      }
    };
    el.addEventListener('mousedown', onDown);
    el.addEventListener('mouseup', onUp);
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('mousedown', onDown);
      el.removeEventListener('mouseup', onUp);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, [refs, index]);

  // ── Líneas de alertas de precio + Alt+A para crear una alerta en el cursor ──
  const alerts = alertsStore.use();
  const alertLines = useRef<IPriceLine[]>([]);
  useEffect(() => {
    const series = refs.series;
    if (!series) return;
    alertLines.current.forEach((l) => {
      try { series.removePriceLine(l); } catch { /* serie recreada */ }
    });
    alertLines.current = alerts
      .filter((a) => a.kind === 'price' && a.active && a.symbol === pane.symbol)
      .map((a) =>
        series.createPriceLine({
          price: (a as { price: number }).price, color: settingsStore.get().uiTheme === 'light' ? '#c27a0e' : '#e3a32b', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '🔔',
        }),
      );
  }, [alerts, pane.symbol, seriesVersion, refs]);

  const hoverPrice = useRef<number | null>(null);
  useEffect(() => {
    const chart = refs.chart;
    if (!chart) return;
    const onMove = (p: MouseEventParams<Time>) => {
      hoverPrice.current = p.point && refs.series ? (refs.series.coordinateToPrice(p.point.y) as number | null) : null;
    };
    chart.subscribeCrosshairMove(onMove);
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.code !== 'KeyA' || layoutStore.get().activePane !== index) return;
      e.preventDefault();
      const last = refs.candles[refs.candles.length - 1];
      const price = hoverPrice.current ?? last?.close;
      if (!price) return;
      const rounded = Number(price.toFixed(refs.precision));
      requestNotificationPermission();
      alertsStore.set((l) => [
        { id: uid('al_'), kind: 'price', symbol: pane.symbol, condition: 'cross', price: rounded, once: true, active: true, note: '', createdAt: Date.now() },
        ...l,
      ]);
      pushToast('Alerta creada', `${pane.symbol} cruza ${fmtPrice(rounded, refs.precision)}`);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      try {
        chart.unsubscribeCrosshairMove(onMove);
      } catch {
        /* el gráfico ya se destruyó */
      }
      window.removeEventListener('keydown', onKey);
    };
  }, [refs, index, pane.symbol, seriesVersion]);

  const indicatorResults = useIndicatorEngine(refs, pane, display, dataKey, seriesVersion, { sym, cfg: settings, precision });
  useCalendarOverlay(refs, sym, seriesVersion, dataKey);
  useReplayPractice(refs, pane, candles, display, replay, seriesVersion);
  useBacktestOverlay(refs, pane, display, seriesVersion);

  useDrawingInteraction({
    containerRef,
    refs,
    symbol: pane.symbol,
    paneId: pane.id,
    onActivate: () => {
      if (layoutStore.get().activePane !== index) layoutStore.set((l) => ({ ...l, activePane: index }));
    },
  });

  const hoverCandle = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < display.length ? display[hoverIndex] : last;
  const prevCandle = hoverCandle ? display[display.indexOf(hoverCandle) - 1] : undefined;

  return (
    <div
      className={`relative h-full w-full min-h-0 min-w-0 overflow-hidden ${
        showBorder ? (active ? 'ring-1 ring-inset ring-[var(--accent)]' : 'ring-1 ring-inset ring-[var(--border)]') : ''
      }`}
    >
      <div ref={containerRef} className="chart-surface absolute inset-0" />
      <ChartLegend
        pane={pane}
        paneIndex={index}
        sym={sym}
        candle={hoverCandle}
        prev={prevCandle}
        precision={precision}
        results={indicatorResults}
        hoverIndex={hoverIndex}
        source={source}
      />
      <ScriptTables pane={pane} results={indicatorResults} refs={refs} />
      {active && <DrawingStyleBar symbol={pane.symbol} />}
      {loading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      )}
      {error && !loading && hiddenError !== error && (
        <div role="status" className="surface-pop absolute bottom-8 left-3 z-20 flex max-w-[calc(100%-5rem)] items-center gap-1.5 rounded-full py-1 pl-3 pr-1 text-[11.5px] text-[var(--text)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
          <span className="truncate" title={error}>{error}</span>
          <button onClick={retry} className="ml-1 shrink-0 rounded-full px-2 py-0.5 font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10">
            Reintentar
          </button>
          <button onClick={() => setHiddenError(error)} aria-label="Ocultar aviso" className="shrink-0 rounded-full p-1 text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {replay.mode !== 'off' && <ReplayBar paneId={pane.id} total={candles.length} replay={replay} candleTime={last?.time} candles={candles} precision={precision} active={active} />}
    </div>
  );
}
