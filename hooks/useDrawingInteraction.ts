'use client';
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { ChartRefs } from '@/components/chart/chartRefs';
import { hitTest, pointsNeeded, setHitSlop } from '@/components/chart/primitives/drawingGeometry';
import type { HitPart } from '@/components/chart/primitives/drawingGeometry';
import type { Drawing, DrawingPoint } from '@/types';
import { drawingsStore, drawingUiStore } from './stores';
import { selectedDrawingStore, setReplay, replayStore } from './ephemeral';
import { uid } from '@/utils/id';
import { hexToRgba } from '@/utils/format';

interface Options {
  containerRef: RefObject<HTMLDivElement | null>;
  refs: ChartRefs;
  symbol: string;
  paneId: string;
  onActivate: () => void;
}

/**
 * Interacción de dibujo con el ratón: creación (clic-clic o arrastrar),
 * selección, arrastre de puntos/cuerpo, borrar con Supr, Esc para cancelar.
 * Se escucha mousedown en fase de captura y se detiene la propagación
 * cuando el gesto es nuestro, para que el gráfico no haga scroll.
 */
export function useDrawingInteraction({ containerRef, refs, symbol, paneId, onActivate }: Options) {
  const symbolRef = useRef(symbol);
  symbolRef.current = symbol;
  const activateRef = useRef(onActivate);
  activateRef.current = onActivate;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let creating: { drawing: Drawing; downX: number; downY: number; clicks: number } | null = null;
    let touchMode = false;
    let dragging: { id: string; part: HitPart; startL: number; startP: number; orig: Drawing } | null = null;

    const getDrawings = () => drawingsStore.get()[symbolRef.current] ?? [];
    const setDrawings = (fn: (d: Drawing[]) => Drawing[]) =>
      drawingsStore.set((all) => ({ ...all, [symbolRef.current]: fn(all[symbolRef.current] ?? []) }));

    const local = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const inMainPane = (x: number, y: number) => {
      const chart = refs.chart;
      if (!chart) return false;
      const w = chart.timeScale().width();
      const h = chart.panes()[0]?.getHeight() ?? 0;
      return x >= 0 && x <= w && y >= 0 && y <= h;
    };

    /** Convierte píxeles a punto (tiempo, precio), con imán opcional */
    const toPoint = (x: number, y: number): { pt: DrawingPoint; logical: number } | null => {
      const chart = refs.chart;
      const series = refs.series;
      if (!chart || !series) return null;
      const logical = chart.timeScale().coordinateToLogical(x);
      const price = series.coordinateToPrice(y);
      if (logical === null || price === null) return null;
      const rounded = Math.round(logical);
      const time = refs.mapper.logicalToTime(rounded);
      if (time === null) return null;
      let p = price as number;
      if (drawingUiStore.get().magnet) {
        const c = refs.mapper.candleAt(refs.mapper.nearestIndex(rounded));
        if (c && rounded >= 0 && rounded < refs.mapper.length) {
          const cands = [c.open, c.high, c.low, c.close];
          let best = cands[0];
          let bestD = Infinity;
          for (const v of cands) {
            const yy = series.priceToCoordinate(v);
            if (yy === null) continue;
            const dd = Math.abs(yy - y);
            if (dd < bestD) { bestD = dd; best = v; }
          }
          p = best;
        }
      }
      return { pt: { time, price: p }, logical };
    };

    const refresh = () => {
      const sel = selectedDrawingStore.get();
      refs.drawings.setDrawings(
        getDrawings(),
        creating?.drawing ?? null,
        sel && sel.symbol === symbolRef.current ? sel.id : null,
        drawingUiStore.get().hidden,
      );
    };

    const updateLongShort = (d: Drawing, pt: DrawingPoint) => {
      const entry = d.points[0].price;
      const t1 = d.points[0].time;
      const minT2 = t1 + refs.tfSec * 10;
      d.points[1] = { time: Math.max(pt.time, minT2), price: entry };
      let stop = pt.price;
      if (d.type === 'long' && stop >= entry) stop = entry * 0.99;
      if (d.type === 'short' && stop <= entry) stop = entry * 1.01;
      d.stop = stop;
      d.target = entry + (entry - stop) * 2;
    };

    const commit = (d: Drawing) => {
      if (d.type === 'channel' && d.points.length < 3) {
        // canal: anchura inicial = 3 % del precio (luego se ajusta con el asa central)
        const off = (Math.abs(d.points[1].price - d.points[0].price) || d.points[0].price * 0.01) * 0.5;
        d.points[2] = { time: d.points[0].time, price: d.points[0].price - off };
      }
      if (d.type === 'fibext' && d.points.length > 3) d.points.length = 3;
      if (d.type === 'brush' && d.points.length < 2) {
        creating = null;
        refresh();
        return;
      }
      setDrawings((list) => [...list, d]);
      selectedDrawingStore.set({ symbol: symbolRef.current, id: d.id });
      drawingUiStore.set((u) => ({ ...u, tool: 'cursor' }));
      creating = null;
      refresh();
    };

    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      activateRef.current();
      const { x, y } = local(e);

      // Selección de vela de inicio para el replay
      const rp = replayStore.get()[paneId];
      if (rp?.mode === 'select') {
        const chart = refs.chart;
        const l = chart?.timeScale().coordinateToLogical(x);
        if (l !== null && l !== undefined) {
          const idx = Math.max(10, Math.min(refs.candles.length - 1, Math.round(l)));
          setReplay(paneId, { mode: 'active', index: idx, playing: false });
        }
        e.stopPropagation();
        e.preventDefault();
        return;
      }

      if (!inMainPane(x, y)) return;
      const ui = drawingUiStore.get();
      const tool = ui.tool;

      if (tool !== 'cursor') {
        e.stopPropagation();
        e.preventDefault();
        const hit = toPoint(x, y);
        if (!hit) return;
        if (creating) {
          const cd = creating.drawing;
          if (cd.type === 'long' || cd.type === 'short') {
            updateLongShort(cd, hit.pt);
            commit(cd);
            return;
          }
          cd.points[cd.points.length - 1] = hit.pt;
          // herramientas de 3 puntos (extensión de Fibonacci): fijamos y seguimos
          if (cd.points.length < pointsNeeded(cd.type)) {
            cd.points.push({ ...hit.pt });
            creating.downX = x;
            creating.downY = y;
            refresh();
            return;
          }
          commit(cd);
          return;
        }
        const d: Drawing = {
          id: uid('d_'),
          type: tool,
          points: [hit.pt, { ...hit.pt }],
          color: tool === 'ruler' ? '#3b82f6' : ui.color,
          fillColor: hexToRgba(ui.color, 0.15),
          lineWidth: 2,
        };
        if (pointsNeeded(tool) === 1) {
          d.points = [hit.pt];
          if (tool === 'text') d.text = 'Texto';
          if (tool === 'avwap') d.color = ui.color === '#3b82f6' ? '#e91e63' : ui.color;
          commit(d);
          return;
        }
        if (tool === 'brush') d.points = [hit.pt];
        if (tool === 'long' || tool === 'short') {
          const off = hit.pt.price * 0.005;
          updateLongShort(d, { time: hit.pt.time + refs.tfSec * 20, price: tool === 'long' ? hit.pt.price - off : hit.pt.price + off });
        }
        creating = { drawing: d, downX: x, downY: y, clicks: 1 };
        refresh();
        return;
      }

      // Modo cursor: selección / arrastre
      const conv = refs.drawings.converter();
      if (!conv || drawingUiStore.get().hidden) return;
      const list = getDrawings();
      for (let i = list.length - 1; i >= 0; i--) {
        const part = hitTest(list[i], x, y, conv);
        if (!part) continue;
        selectedDrawingStore.set({ symbol: symbolRef.current, id: list[i].id });
        if (!ui.locked) {
          const start = toPoint(x, y);
          const l = refs.chart?.timeScale().coordinateToLogical(x);
          if (start && l !== null && l !== undefined) {
            dragging = { id: list[i].id, part, startL: l, startP: start.pt.price, orig: structuredClone(list[i]) };
          }
        }
        e.stopPropagation();
        e.preventDefault();
        refresh();
        return;
      }
      if (selectedDrawingStore.get()) {
        selectedDrawingStore.set(null);
        refresh();
      }
    };

    const onMove = (e: MouseEvent) => {
      const { x, y } = local(e);
      if (creating) {
        const hit = toPoint(x, y);
        if (!hit) return;
        const d = creating.drawing;
        if (d.type === 'long' || d.type === 'short') {
          if (Math.hypot(x - creating.downX, y - creating.downY) > 4) updateLongShort(d, hit.pt);
        } else if (d.type === 'brush') {
          // pincel: añadimos puntos mientras se arrastra (cada ≥ 3 px)
          const conv = refs.drawings.converter();
          const lastPt = d.points[d.points.length - 1];
          const lx = conv ? (conv.timeToXRaw ?? conv.timeToX)(lastPt.time) : null, ly = conv?.priceToY(lastPt.price);
          if (lx == null || ly == null || Math.hypot(x - lx, y - ly) >= 3) {
            const l = refs.chart?.timeScale().coordinateToLogical(x);
            const t = l == null ? null : refs.mapper.logicalToTime(l);
            const pr = refs.series?.coordinateToPrice(y);
            if (t !== null && pr != null && d.points.length < 2000) d.points.push({ time: t, price: pr as number });
          }
        } else d.points[d.points.length - 1] = hit.pt;
        refresh();
        return;
      }
      if (dragging) {
        const chart = refs.chart;
        const series = refs.series;
        if (!chart || !series) return;
        const l = chart.timeScale().coordinateToLogical(x);
        const pr = series.coordinateToPrice(y);
        const hit = toPoint(x, y);
        if (l === null || pr === null || !hit) return;
        const dl = Math.round(l - dragging.startL);
        const dp = (pr as number) - dragging.startP;
        const o = dragging.orig;
        const shiftT = (t: number) => {
          const lg = refs.mapper.timeToLogical(t);
          return lg === null ? t : refs.mapper.logicalToTime(lg + dl) ?? t;
        };
        const part = dragging.part;
        const id = dragging.id;
        setDrawings((list) =>
          list.map((d) => {
            if (d.id !== id) return d;
            const n: Drawing = structuredClone(o);
            if (part === 'body') {
              n.points = o.points.map((p) => ({ time: shiftT(p.time), price: p.price + dp }));
              if (n.stop !== undefined) n.stop = o.stop! + dp;
              if (n.target !== undefined) n.target = o.target! + dp;
            } else if (part === 'p0') {
              n.points[0] = hit.pt;
              if (o.type === 'long' || o.type === 'short') n.points[1] = { ...o.points[1], price: hit.pt.price };
            } else if (part === 'p1') {
              n.points[1] = o.type === 'long' || o.type === 'short' ? { time: hit.pt.time, price: o.points[0].price } : hit.pt;
            } else if (part === 'p2') {
              if (o.type === 'channel') {
                // el asa está en el centro de la paralela: desplazamiento respecto al centro de la línea principal
                const mid = (o.points[0].price + o.points[1].price) / 2;
                n.points[2] = { time: o.points[0].time, price: o.points[0].price + (hit.pt.price - mid) };
              } else n.points[2] = hit.pt;
            } else if (part === 'stop') {
              n.stop = hit.pt.price;
            } else if (part === 'target') {
              n.target = hit.pt.price;
            }
            return n;
          }),
        );
        return;
      }
      // cursor sobre dibujos
      const tool = drawingUiStore.get().tool;
      if (tool !== 'cursor') {
        el.style.cursor = 'crosshair';
        return;
      }
      const conv = refs.drawings.converter();
      let over: HitPart | null = null;
      if (conv && !drawingUiStore.get().hidden && inMainPane(x, y)) {
        for (const d of getDrawings()) {
          over = hitTest(d, x, y, conv);
          if (over) break;
        }
      }
      el.style.cursor = over ? (over === 'body' ? 'move' : 'pointer') : '';
    };

    const onUp = (e: MouseEvent) => {
      if (dragging) {
        dragging = null;
        return;
      }
      if (creating && creating.drawing.type === 'brush') {
        commit(creating.drawing);
        return;
      }
      if (creating && (touchMode || (creating.drawing.type !== 'long' && creating.drawing.type !== 'short'))) {
        const { x, y } = local(e);
        // arrastrar para dibujar
        if (Math.hypot(x - creating.downX, y - creating.downY) > 6) {
          const cd = creating.drawing;
          if (cd.points.length < pointsNeeded(cd.type)) {
            cd.points.push({ ...cd.points[cd.points.length - 1] });
            creating.downX = x;
            creating.downY = y;
            refresh();
          } else commit(cd);
        }
      }
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.key === 'Escape') {
        if (creating) {
          creating = null;
          refresh();
        }
        drawingUiStore.set((u) => (u.tool === 'cursor' ? u : { ...u, tool: 'cursor' }));
        selectedDrawingStore.set(null);
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const sel = selectedDrawingStore.get();
        if (sel && sel.symbol === symbolRef.current && !drawingUiStore.get().locked) {
          setDrawings((list) => list.filter((d) => d.id !== sel.id));
          selectedDrawingStore.set(null);
        }
      }
    };

    // ── Táctil: arrastrar para dibujar, tocar dos veces para dos puntos, arrastrar para mover ──
    const fake = (t: Touch, ev: TouchEvent) =>
      ({
        button: 0,
        clientX: t.clientX,
        clientY: t.clientY,
        target: ev.target,
        stopPropagation: () => ev.stopPropagation(),
        preventDefault: () => ev.preventDefault(),
      }) as unknown as MouseEvent;
    const onTouchStart = (ev: TouchEvent) => {
      if (ev.touches.length !== 1) return; // dos dedos: zoom del gráfico
      touchMode = true;
      setHitSlop(10);
      onDown(fake(ev.touches[0], ev));
    };
    const onTouchMove = (ev: TouchEvent) => {
      if (!creating && !dragging) return;
      ev.preventDefault();
      ev.stopPropagation();
      onMove(fake(ev.touches[0], ev));
    };
    const onTouchEnd = (ev: TouchEvent) => {
      const t = ev.changedTouches[0];
      if (t) onUp(fake(t, ev));
    };
    const onMouseFirst = () => {
      if (touchMode) {
        touchMode = false;
        setHitSlop(0);
      }
    };
    el.addEventListener('touchstart', onTouchStart, { capture: true, passive: false });
    el.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
    el.addEventListener('touchend', onTouchEnd, true);
    el.addEventListener('mousemove', onMouseFirst);
    el.addEventListener('mousedown', onDown, true);
    el.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onKey);

    // Redibujar cuando cambian los dibujos, la selección o la UI
    const unsubs = [
      drawingsStore.subscribe(refresh),
      selectedDrawingStore.subscribe(refresh),
      drawingUiStore.subscribe(() => {
        if (drawingUiStore.get().tool === 'cursor' && creating) creating = null;
        refresh();
      }),
    ];
    refresh();

    return () => {
      el.removeEventListener('touchstart', onTouchStart, true);
      el.removeEventListener('touchmove', onTouchMove, true);
      el.removeEventListener('touchend', onTouchEnd, true);
      el.removeEventListener('mousemove', onMouseFirst);
      el.removeEventListener('mousedown', onDown, true);
      el.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('keydown', onKey);
      unsubs.forEach((u) => u());
    };
  }, [containerRef, refs, paneId]);

  // Cambio de símbolo: repintar con los dibujos del nuevo símbolo
  useEffect(() => {
    const sel = selectedDrawingStore.get();
    refs.drawings.setDrawings(
      drawingsStore.get()[symbol] ?? [],
      null,
      sel && sel.symbol === symbol ? sel.id : null,
      drawingUiStore.get().hidden,
    );
  }, [symbol, refs]);
}
