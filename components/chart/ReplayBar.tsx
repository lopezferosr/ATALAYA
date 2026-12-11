'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, Pause, SkipForward, SkipBack, X, MousePointerClick, Shuffle, BarChart3, ShieldCheck } from 'lucide-react';
import type { Candle } from '@/types';
import type { ReplayState } from '@/hooks/ephemeral';
import { setReplay, REPLAY_OFF, replayStore } from '@/hooks/ephemeral';
import { settingsStore } from '@/hooks/stores';
import { formatDateTime, formatNumber } from '@/utils/format';
import { getChart } from '@/utils/chartRegistry';
import {
  closePracticeTrade, openPnl, openPracticeTrade, practiceStore, randomReplayIndex, updatePracticeLevels,
} from '@/hooks/replayTrading';
import { pushToast } from '@/hooks/alerts';
import PracticeModal from './PracticeModal';

interface Props {
  paneId: string;
  total: number;
  replay: ReplayState;
  candleTime?: number;
  candles: Candle[];
  precision: number;
  active: boolean;
}

/** Salta a una vela al azar y centra la vista en ella */
export function goToRandomBar(paneId: string, total: number) {
  if (total < 20) return;
  const idx = randomReplayIndex(total);
  setReplay(paneId, { mode: 'active', index: idx, playing: false });
  // al recortar las velas, dejamos la última visible a la derecha con margen
  setTimeout(() => {
    getChart(paneId)?.chart.timeScale().setVisibleLogicalRange({ from: idx - 110, to: idx + 12 });
  }, 60);
}

export default function ReplayBar({ paneId, total, replay, candleTime, candles, precision, active }: Props) {
  const tz = settingsStore.use().timezone;
  const session = practiceStore.use()[paneId];
  const [panel, setPanel] = useState(false);
  const idx = Math.min(replay.index, candles.length - 1);
  const price = candles[idx]?.close ?? 0;
  const openTrade = session?.trades.find((t) => t.status === 'open');
  const closedCount = session?.trades.filter((t) => t.status === 'closed').length ?? 0;

  useEffect(() => {
    if (replay.mode !== 'active' || !replay.playing) return;
    const id = setInterval(() => {
      const cur = replayStore.get()[paneId];
      if (!cur) return;
      if (cur.index >= total - 1) setReplay(paneId, { playing: false });
      else setReplay(paneId, { index: cur.index + 1 });
    }, 1000 / replay.speed);
    return () => clearInterval(id);
  }, [replay.mode, replay.playing, replay.speed, total, paneId]);

  const exit = () => replayStore.set((s) => ({ ...s, [paneId]: REPLAY_OFF }));
  const step = (d: number) => {
    const cur = replayStore.get()[paneId];
    if (!cur) return;
    const next = Math.max(1, Math.min(total - 1, cur.index + d));
    setReplay(paneId, { index: next, playing: false });
  };
  const trade = (side: 'long' | 'short') => {
    if (openTrade) closePracticeTrade(paneId, openTrade.id, candles, idx);
    const err = openPracticeTrade(paneId, side, candles, idx);
    if (err) pushToast('Práctica', err);
  };

  // Atajos (sólo en el gráfico activo): Shift+→ avanzar, Shift+← retroceder, Shift+B comprar, Shift+S vender, Shift+C cerrar
  useEffect(() => {
    if (!active || replay.mode !== 'active') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (!e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (k === 'b') trade('long');
      else if (k === 's') trade('short');
      else if (k === 'c' && openTrade) closePracticeTrade(paneId, openTrade.id, candles, idx);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (replay.mode === 'select') {
    return (
      <div className="absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--elev)] px-3 py-2 text-xs compact:inset-x-2 compact:bottom-8 compact:translate-x-0 compact:py-1 text-[var(--text)] shadow-lg">
        <MousePointerClick className="h-4 w-4 shrink-0 text-[#3b82f6]" />
        <span className="flex-1">Toca una vela para empezar desde ahí, o</span>
        <button
          onClick={() => goToRandomBar(paneId, total)}
          className="flex shrink-0 items-center gap-1.5 rounded-md bg-[#3b82f6] px-2.5 py-1.5 font-semibold text-white hover:bg-[#2563eb] compact:py-2"
        >
          <Shuffle className="h-3.5 w-3.5" /> Vela al azar
        </button>
        <button onClick={exit} aria-label="Salir del replay" className="rounded p-1 compact:p-2.5 hover:bg-[var(--hover)]"><X className="h-3.5 w-3.5" /></button>
      </div>
    );
  }

  const btn = 'rounded p-1.5 compact:p-2.5 hover:bg-[var(--hover)] disabled:opacity-30';
  const pnl = openTrade ? openPnl(openTrade, price) : 0;
  const initRisk = openTrade ? Math.abs(openTrade.entry - openTrade.initialStop) * openTrade.size : 0;
  const rNow = openTrade && initRisk > 0 ? pnl / initRisk : 0;
  const atBe = openTrade ? (openTrade.side === 'long' ? openTrade.stop >= openTrade.entry : openTrade.stop <= openTrade.entry) : false;
  const canBe = openTrade && !atBe && (openTrade.side === 'long' ? price > openTrade.entry : price < openTrade.entry);

  return (
    <>
      <div className="absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 flex-col gap-1 rounded-lg border border-[var(--border)] bg-[var(--elev)] p-1 text-xs text-[var(--text)] shadow-lg compact:inset-x-2 compact:bottom-8 compact:translate-x-0">
        {/* Operar */}
        <div className="flex items-center gap-1">
          {openTrade ? (
            <>
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${openTrade.side === 'long' ? 'bg-[#22ab94]' : 'bg-[#f7525f]'}`}>
                {openTrade.side === 'long' ? 'LARGO' : 'CORTO'}
              </span>
              <span className={`min-w-0 flex-1 truncate px-1 font-mono font-semibold ${pnl >= 0 ? 'text-[#22ab94]' : 'text-[#f7525f]'}`}>
                {pnl >= 0 ? '+' : ''}{formatNumber(pnl, 2)} <span className="font-normal opacity-80">({rNow >= 0 ? '+' : ''}{rNow.toFixed(2)}R)</span>
              </span>
              <button
                className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] hover:bg-[var(--hover)] disabled:opacity-30 compact:py-2"
                title="Mover el SL a la entrada"
                disabled={!canBe}
                onClick={() => {
                  const err = updatePracticeLevels(paneId, openTrade.id, { stop: openTrade.entry }, price);
                  if (err) pushToast('Práctica', err);
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> BE
              </button>
              <button
                className="rounded-md bg-[var(--hover)] px-2.5 py-1.5 text-[11px] font-semibold hover:brightness-110 compact:py-2"
                title="Cerrar a mercado (Shift+C)"
                onClick={() => closePracticeTrade(paneId, openTrade.id, candles, idx)}
              >
                Cerrar
              </button>
            </>
          ) : (
            <>
              <button
                className="flex-1 rounded-md bg-[#22ab94] px-3 py-1.5 text-[11px] font-bold text-white hover:brightness-110 compact:py-2.5"
                title="Comprar al cierre de esta vela (Shift+B)"
                onClick={() => trade('long')}
              >
                Comprar
              </button>
              <button
                className="flex-1 rounded-md bg-[#f7525f] px-3 py-1.5 text-[11px] font-bold text-white hover:brightness-110 compact:py-2.5"
                title="Vender al cierre de esta vela (Shift+S)"
                onClick={() => trade('short')}
              >
                Vender
              </button>
            </>
          )}
          <button className={`${btn} flex items-center gap-1`} title="Operaciones, resultados y ajustes" onClick={() => setPanel(true)}>
            <BarChart3 className="h-4 w-4" />
            {closedCount > 0 && <span className="font-mono text-[10px]">{closedCount}</span>}
          </button>
        </div>

        {/* Reproducción */}
        <div className="flex items-center gap-1 compact:justify-between compact:gap-0">
          <span className="px-1 font-semibold text-[#3b82f6] compact:hidden">Replay</span>
          <button className={btn} title="Retroceder vela (Shift+←)" disabled={replay.index <= 1} onClick={() => step(-1)}>
            <SkipBack className="h-4 w-4" />
          </button>
          <button className={btn} title={replay.playing ? 'Pausa' : 'Reproducir'} onClick={() => setReplay(paneId, { playing: !replay.playing })}>
            {replay.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button className={btn} title="Avanzar vela (Shift+→)" disabled={replay.index >= total - 1} onClick={() => step(1)}>
            <SkipForward className="h-4 w-4" />
          </button>
          <select
            value={replay.speed}
            onChange={(e) => setReplay(paneId, { speed: Number(e.target.value) })}
            className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 py-0.5"
            aria-label="Velocidad"
          >
            {[0.5, 1, 2, 5, 10].map((s) => <option key={s} value={s}>{s}x</option>)}
          </select>
          <span className="px-2 font-mono text-[var(--muted)] compact:px-1 compact:text-[10px]">
            <span className="compact:hidden">{candleTime ? formatDateTime(candleTime, tz) : ''} · </span>{replay.index + 1}/{total}
          </span>
          <button className={btn} title="Ir a una vela al azar" onClick={() => goToRandomBar(paneId, total)}>
            <Shuffle className="h-4 w-4" />
          </button>
          <button className={btn} title="Elegir otra vela" onClick={() => setReplay(paneId, { mode: 'select', playing: false })}>
            <MousePointerClick className="h-4 w-4" />
          </button>
          <button className={btn} title="Salir del replay" onClick={exit}><X className="h-4 w-4" /></button>
        </div>
      </div>
      {panel && createPortal(<PracticeModal paneId={paneId} candles={candles} index={idx} precision={precision} onClose={() => setPanel(false)} />, document.body)}
    </>
  );
}
