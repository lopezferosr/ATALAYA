'use client';
import { useEffect, useRef, useState } from 'react';
import { AreaSeries, HistogramSeries, LineSeries, createSeriesMarkers } from 'lightweight-charts';
import type { IPriceLine, ISeriesApi, SeriesMarker, SeriesType, Time, UTCTimestamp } from 'lightweight-charts';
import type { ChartRefs } from '@/components/chart/chartRefs';
import type { Candle, PaneState, ScriptResult, SymbolInfo, Timeframe } from '@/types';
import { scriptRunner } from '@/services/scriptRunner';
import type { ScriptContext } from '@/services/scriptRunner';
import { isPartialHtf, loadHtfCandles } from '@/services/htfData';
import { getScriptMemory, scriptMemoryKey, setScriptMemory } from '@/services/scriptMemory';
import type { FeedConfig } from '@/services/marketData';
import { isValidTf, tfEnd, tfSeconds } from '@/utils/timeframes';
import type { ScriptGraphics } from '@/components/chart/primitives/ScriptGraphicsPrimitive';
import { allScripts, useAllScripts } from './stores';
import { shownOnTf } from './layoutActions';
import { indicatorResultsStore, replayStore } from './ephemeral';
import { indicatorMetaStore } from './ephemeral';
import { evaluateIndicatorAlerts } from './alerts';
import { toLineStyle } from '@/utils/chartOptions';
import { hexToRgba } from '@/utils/format';
import type { TimeBox } from '@/components/chart/primitives/BoxesPrimitive';

export interface LocalResult {
  result: ScriptResult;
  times: number[];
}

const MIN_INTERVAL = 1000;

/**
 * Ejecuta los indicadores del panel (en el worker) y pinta sus salidas:
 * líneas/histogramas (en el gráfico principal o paneles inferiores),
 * líneas horizontales, marcadores Buy/Sell y cajas.
 */
export function useIndicatorEngine(
  refs: ChartRefs,
  pane: PaneState,
  candles: Candle[],
  dataKey: string,
  seriesVersion: number,
  feed?: { sym: SymbolInfo; cfg: FeedConfig; precision: number },
): Record<string, LocalResult> {
  const feedRef = useRef(feed);
  feedRef.current = feed;
  /** temporalidades que pidió cada instancia con request.security (se precargan en cada ejecución) */
  const neededTfs = useRef(new Map<string, string[]>());
  const scripts = useAllScripts();
  const [results, setResults] = useState<Record<string, LocalResult>>({});
  const candlesRef = useRef(candles);
  candlesRef.current = candles;
  const lastRun = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runId = useRef(0);

  // Clave de lo que afecta al cálculo (no a los colores/visibilidad)
  const calcKey = JSON.stringify(
    pane.indicators.map((i) => [i.id, i.scriptId, i.params, scripts.find((s) => s.id === i.scriptId)?.code ?? '', shownOnTf(i, pane.timeframe)]),
  );

  // ── Ejecución ──
  const running = useRef(false);
  const pending = useRef(false);
  const timedOut = useRef(new Map<string, ScriptResult>());
  const runRef = useRef<() => void>(() => {});

  runRef.current = async () => {
    timer.current = null;
    if (running.current) {
      // ya hay una ejecución en curso: repetimos al terminar
      pending.current = true;
      return;
    }
    running.current = true;
    pending.current = false;
    lastRun.current = Date.now();
    const id = ++runId.current;
    try {
      const data = candlesRef.current;
      if (data.length === 0) return;
      const times = data.map((c) => c.time);
      const out: Record<string, LocalResult> = {};
      for (const inst of pane.indicators) {
        // solo en las temporalidades elegidas para este indicador (no se calcula en las demás)
        if (!shownOnTf(inst, pane.timeframe)) continue;
        const script = allScripts().find((s) => s.id === inst.scriptId);
        if (!script) continue;
        // Un script que excedió el tiempo no se re-ejecuta en cada tick
        const toKey = `${inst.id}|${script.code}|${JSON.stringify(inst.params)}`;
        const cached = timedOut.current.get(toKey);
        if (cached) {
          out[inst.id] = { result: cached, times };
          continue;
        }
        indicatorMetaStore.set((m) => (m[inst.id]?.code === script.code && m[inst.id]?.params === inst.params && m[inst.id]?.name === script.name
          ? m
          : { ...m, [inst.id]: { name: script.name, code: script.code, params: inst.params } }));
        const f = feedRef.current;
        const lastC = data[data.length - 1];
        const replaying = replayStore.get()[pane.id]?.mode === 'active';
        const baseCtx: ScriptContext = {
          symbol: pane.symbol,
          timeframe: pane.timeframe,
          tfSec: tfSeconds(pane.timeframe),
          precision: f?.precision,
          mintick: f ? Math.pow(10, -f.precision) : undefined,
          lastClosed: replaying || Date.now() / 1000 >= tfEnd(lastC.time, pane.timeframe),
        };
        // si alguna temporalidad superior no llegó del proveedor (se agrupó del gráfico), las
        // señales nuevas de esta ejecución no se guardan: se recalcularán con los datos buenos
        let partial = false;
        const loadAll = async (tfs: string[]) => {
          const htf: Record<string, Candle[]> = {};
          partial = false;
          if (!f) return htf;
          await Promise.all(tfs.filter(isValidTf).map(async (tf) => {
            htf[tf] = await loadHtfCandles(f.sym, tf as Timeframe, f.cfg, data);
            if (isPartialHtf(htf[tf])) partial = true;
          }));
          return htf;
        };
        // Memoria entre ejecuciones (API persist): solo en vivo, nunca en el replay
        const memKey = replaying ? null : scriptMemoryKey(inst.id, pane.symbol, pane.timeframe, inst.params);
        if (memKey) baseCtx.persist = getScriptMemory(memKey);
        let tfs = neededTfs.current.get(inst.id) ?? [];
        let result = await scriptRunner.run(script.code, data, inst.params, { ...baseCtx, htf: await loadAll(tfs) });
        const missing = (result.requests ?? []).filter((tf) => !tfs.includes(tf) && isValidTf(tf));
        if (missing.length > 0 && f && id === runId.current) {
          tfs = [...tfs, ...missing];
          neededTfs.current.set(inst.id, tfs);
          result = await scriptRunner.run(script.code, data, inst.params, { ...baseCtx, htf: await loadAll(tfs) });
        }
        if (result.error?.startsWith('Tiempo de ejecución excedido')) timedOut.current.set(toKey, result);
        else if (memKey && result.persist && !result.error && !partial && id === runId.current) setScriptMemory(memKey, result.persist);
        out[inst.id] = { result, times };
      }
      if (id !== runId.current) return; // desmontado
      setResults(out);
      indicatorResultsStore.set((s) => {
        const next = { ...s };
        for (const k of Object.keys(out)) next[k] = out[k].result;
        return next;
      });
      if (replayStore.get()[pane.id]?.mode !== 'active') evaluateIndicatorAlerts(pane.id, pane.symbol, pane.timeframe, out);
    } finally {
      running.current = false;
      if (pending.current && id === runId.current) {
        pending.current = false;
        timer.current = setTimeout(() => runRef.current(), MIN_INTERVAL);
      }
    }
  };

  useEffect(() => {
    if (running.current) {
      pending.current = true;
      return;
    }
    const elapsed = Date.now() - lastRun.current;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => runRef.current(), elapsed >= MIN_INTERVAL ? 0 : MIN_INTERVAL - elapsed);
     
  }, [calcKey, dataKey]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // invalidar ejecuciones en curso al desmontar
  useEffect(() => () => {
    runId.current++;
  }, []);

  // ── Render en el gráfico ──
  const seriesMap = useRef(new Map<string, ISeriesApi<SeriesType>>());
  const structure = useRef('');
  const priceLines = useRef<{ series: ISeriesApi<SeriesType>; line: IPriceLine }[]>([]);
  const lastSeriesVersion = useRef(-1);

  useEffect(() => {
    const chart = refs.chart;
    const main = refs.series;
    if (!chart || !main) return;

    if (lastSeriesVersion.current !== seriesVersion) {
      // la serie principal cambió: el plugin de marcadores debe recrearse
      lastSeriesVersion.current = seriesVersion;
      refs.markers = createSeriesMarkers(main, []);
      priceLines.current = priceLines.current.filter((p) => p.series !== main);
    }

    const visible = pane.indicators.filter((i) => i.visible && results[i.id]);

    // 1) Paneles inferiores en orden
    const lowerPanes: string[] = [];
    type PlotDesc = { key: string; paneIdx: number; inst: (typeof visible)[number]; plotIdx: number };
    const plots: PlotDesc[] = [];
    for (const inst of visible) {
      results[inst.id].result.plots.forEach((p, k) => {
        if (p.hidden) return;
        let paneIdx = 0;
        if (p.pane !== 'main') {
          const pk = `${inst.id}:${p.pane}`;
          if (!lowerPanes.includes(pk)) lowerPanes.push(pk);
          paneIdx = 1 + lowerPanes.indexOf(pk);
        }
        plots.push({ key: `${inst.id}:${k}:${p.type}`, paneIdx, inst, plotIdx: k });
      });
    }
    const newStructure = plots.map((p) => `${p.key}@${p.paneIdx}`).join('|');

    // 2) Si cambia la estructura, recreamos las series de indicadores
    if (newStructure !== structure.current) {
      priceLines.current.forEach(({ series, line }) => {
        try { series.removePriceLine(line); } catch { /* serie eliminada */ }
      });
      priceLines.current = [];
      seriesMap.current.forEach((s) => {
        try { chart.removeSeries(s); } catch { /* ya eliminada */ }
      });
      seriesMap.current.clear();
      for (const p of plots) {
        const plot = results[p.inst.id].result.plots[p.plotIdx];
        const common = { priceLineVisible: false, lastValueVisible: true, title: '' };
        let s: ISeriesApi<SeriesType>;
        if (plot.type === 'histogram') s = chart.addSeries(HistogramSeries, { ...common }, p.paneIdx);
        else if (plot.type === 'area') s = chart.addSeries(AreaSeries, { ...common }, p.paneIdx);
        else s = chart.addSeries(LineSeries, { ...common }, p.paneIdx);
        seriesMap.current.set(p.key, s);
      }
      const panes = chart.panes();
      panes.forEach((pn, i) => pn.setStretchFactor(i === 0 ? 3 : 1));
      structure.current = newStructure;
    }

    // 3) Datos y estilos
    for (const p of plots) {
      const s = seriesMap.current.get(p.key);
      if (!s) continue;
      const { result, times } = results[p.inst.id];
      const plot = result.plots[p.plotIdx];
      const color = p.inst.colors[plot.title] ?? plot.color;
      if (plot.type === 'histogram') {
        s.applyOptions({ color });
      } else if (plot.type === 'area') {
        s.applyOptions({ lineColor: color, topColor: hexToRgba(color, 0.35), bottomColor: hexToRgba(color, 0.02), lineWidth: plot.lineWidth as 1 | 2 | 3 | 4, lineStyle: toLineStyle(plot.style) });
      } else {
        s.applyOptions({ color, lineWidth: plot.lineWidth as 1 | 2 | 3 | 4, lineStyle: toLineStyle(plot.style) });
      }
      const data = times.map((t, i) => {
        const v = plot.data[i];
        const time = t as UTCTimestamp;
        if (v === null || v === undefined) return { time };
        const c = plot.colors?.[i];
        return c ? { time, value: v, color: c } : { time, value: v };
      });
      s.setData(data);
    }

    // 4) Líneas horizontales
    priceLines.current.forEach(({ series, line }) => {
      try { series.removePriceLine(line); } catch { /* */ }
    });
    priceLines.current = [];
    for (const inst of visible) {
      for (const h of results[inst.id].result.hlines) {
        let target: ISeriesApi<SeriesType> | undefined = main;
        if (h.pane !== 'main') {
          const idx = results[inst.id].result.plots.findIndex((pl) => pl.pane === h.pane);
          if (idx < 0) continue;
          const pl = results[inst.id].result.plots[idx];
          target = seriesMap.current.get(`${inst.id}:${idx}:${pl.type}`);
        }
        if (!target) continue;
        const line = target.createPriceLine({
          price: h.price, color: h.color, lineWidth: 1, lineStyle: toLineStyle(h.style), axisLabelVisible: true, title: h.title,
        });
        priceLines.current.push({ series: target, line });
      }
    }

    // 5) Marcadores
    const markers: SeriesMarker<Time>[] = [];
    for (const inst of visible) {
      const { result, times } = results[inst.id];
      for (const m of result.markers) {
        const t = times[m.index];
        if (t === undefined) continue;
        markers.push({
          time: t as UTCTimestamp,
          position: m.position === 'above' ? 'aboveBar' : m.position === 'below' ? 'belowBar' : 'inBar',
          shape: m.shape,
          color: m.color,
          text: m.text,
        });
      }
    }
    markers.sort((a, b) => (a.time as number) - (b.time as number));
    refs.markers?.setMarkers(markers);

    // 6) Cajas
    const boxes: TimeBox[] = [];
    for (const inst of visible) {
      const { result, times } = results[inst.id];
      for (const b of result.boxes) {
        const ft = times[b.fromIndex];
        const tt = times[b.toIndex];
        if (ft === undefined || tt === undefined) continue;
        boxes.push({ fromTime: ft, toTime: tt, top: b.top, bottom: b.bottom, color: b.color, fillColor: b.fillColor, label: b.label, extend: b.extend });
      }
    }
    refs.boxes.setBoxes(boxes);

    // 7) Dibujos estilo Pine: fondos, cajas, líneas y etiquetas
    const g: ScriptGraphics = { bg: [], boxes: [], lines: [], labels: [] };
    for (const inst of visible) {
      const r = results[inst.id].result;
      if (r.bgcolors) g.bg.push(...r.bgcolors);
      if (r.drawBoxes) g.boxes.push(...r.drawBoxes);
      if (r.lines) g.lines.push(...r.lines);
      if (r.labels) g.labels.push(...r.labels);
    }
    refs.graphics.setGraphics(g);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, pane.indicators, seriesVersion]);

  // Limpiar resultados de instancias eliminadas
  useEffect(() => {
    const ids = new Set(pane.indicators.map((i) => i.id));
    setResults((r) => {
      const keys = Object.keys(r);
      if (keys.every((k) => ids.has(k))) return r;
      const next: Record<string, LocalResult> = {};
      keys.forEach((k) => { if (ids.has(k)) next[k] = r[k]; });
      return next;
    });
  }, [pane.indicators]);

  return results;
}
