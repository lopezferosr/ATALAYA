'use client';
import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { Candle } from '@/types';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import EquityChart from '@/components/backtest/EquityChart';
import { settingsStore } from '@/hooks/stores';
import { formatDateTime, formatNumber, formatPrice } from '@/utils/format';
import {
  balanceOf, closePracticeTrade, deletePracticeTrade, openPnl, practiceSettingsStore, practiceStats, practiceStore,
  resetSession, updatePracticeLevels,
} from '@/hooks/replayTrading';
import type { PracticeSettings } from '@/hooks/replayTrading';

const field = 'w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-[13px] tabular-nums outline-none focus:border-[var(--accent)]';
const lbl = 'mb-1 block text-[10px] uppercase tracking-wider text-[var(--muted)]';
const NONE: { time: number; value: number }[] = [];
const tone = (v: number) => (v > 0 ? 'text-[var(--up)]' : v < 0 ? 'text-[var(--down)]' : '');
const sgn = (v: number, d = 2) => `${v >= 0 ? '+' : ''}${formatNumber(v, d)}`;

const REASON: Record<string, string> = { sl: 'SL', tp: 'TP', be: 'Break Even', manual: 'Cierre manual' };

interface Props {
  paneId: string;
  candles: Candle[];
  index: number;
  precision: number;
  onClose: () => void;
}

/** Operación abierta, resultados de la sesión de práctica y ajustes */
export default function PracticeModal({ paneId, candles, index, precision, onClose }: Props) {
  const tz = settingsStore.use().timezone;
  const settings = practiceSettingsStore.use();
  const session = practiceStore.use()[paneId];
  const trades = useMemo(() => session?.trades ?? [], [session]);
  const stats = useMemo(() => practiceStats(trades, settings.capital), [trades, settings.capital]);
  const open = trades.find((t) => t.status === 'open');
  const closed = trades.filter((t) => t.status === 'closed').slice().reverse();
  const price = candles[index]?.close ?? 0;
  const balance = balanceOf(trades, settings.capital);

  const [sl, setSl] = useState('');
  const [tp, setTp] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => {
    setSl(open ? open.stop.toFixed(precision) : '');
    setTp(open ? open.target.toFixed(precision) : '');
    setErr(null);
  }, [open?.id, open?.stop, open?.target, precision]); // eslint-disable-line react-hooks/exhaustive-deps

  const setNum = (k: keyof Omit<PracticeSettings, 'toJournal'>, v: string) => {
    const n = Number(v.replace(',', '.'));
    if (Number.isFinite(n) && n >= 0) practiceSettingsStore.set((s) => ({ ...s, [k]: n }));
  };
  const applyLevels = () => {
    if (!open) return;
    const s = Number(sl.replace(',', '.'));
    const t = Number(tp.replace(',', '.'));
    if (!(s > 0) || !(t > 0)) { setErr('Escribe un SL y un TP válidos'); return; }
    setErr(updatePracticeLevels(paneId, open.id, { stop: s, target: t }, price));
  };

  return (
    <Modal title="Práctica en replay" onClose={onClose} width="max-w-2xl">
      <div className="space-y-4 p-4 text-xs">
        {/* Operación abierta */}
        {open && (
          <section className="space-y-2 rounded-lg border border-[var(--border)] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${open.side === 'long' ? 'bg-[var(--up)]' : 'bg-[var(--down)]'}`}>{open.side === 'long' ? 'LARGO' : 'CORTO'}</span>
                <span className="tabular-nums">Entrada {formatPrice(open.entry, precision)}</span>
              </span>
              <span className={`tabular-nums text-sm font-semibold ${tone(openPnl(open, price))}`}>{sgn(openPnl(open, price))}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label><span className={lbl}>Stop Loss</span><input className={field} inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} /></label>
              <label><span className={lbl}>Take Profit</span><input className={field} inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} /></label>
            </div>
            {err && <div className="text-[11px] text-[var(--down)]">{err}</div>}
            <div className="flex gap-2">
              <Button className="flex-1 py-2" onClick={applyLevels}>Guardar SL / TP</Button>
              <Button className="flex-1 py-2" variant="danger" onClick={() => closePracticeTrade(paneId, open.id, candles, index)}>Cerrar a mercado</Button>
            </div>
          </section>
        )}

        {/* Resumen */}
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Resultados de la sesión</h3>
            <span className="tabular-nums text-[var(--muted)]">Saldo {formatNumber(balance, 2)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Kpi label="Resultado" value={sgn(stats.net)} sub={`${sgn(stats.netPct)} %`} cls={tone(stats.net)} />
            <Kpi label="Operaciones" value={String(stats.trades)} sub={`${stats.wins} ganadas · ${stats.losses} perdidas`} />
            <Kpi label="% de acierto" value={`${formatNumber(stats.winRate, 1)} %`} />
            <Kpi label="Factor de beneficio" value={Number.isFinite(stats.profitFactor) ? formatNumber(stats.profitFactor, 2) : '∞'} cls={stats.trades ? (stats.profitFactor >= 1 ? 'text-[var(--up)]' : 'text-[var(--down)]') : ''} />
            <Kpi label="R medio" value={`${sgn(stats.avgR)}R`} sub={`Total ${sgn(stats.totalR)}R`} cls={tone(stats.avgR)} />
            <Kpi label="Mejor / peor" value={`${sgn(stats.bestR, 1)} / ${sgn(stats.worstR, 1)}R`} />
            <Kpi label="Drawdown máx." value={`-${formatNumber(stats.maxDrawdownPct, 2)} %`} cls={stats.maxDrawdownPct > 0 ? 'text-[var(--down)]' : ''} />
            <Kpi label="Racha perdedora" value={String(stats.maxLosingStreak)} />
          </div>
          {stats.equity.length > 1 && (
            <div className="mt-2 rounded-lg border border-[var(--border)] p-2">
              <EquityChart equity={stats.equity} buyHold={NONE} />
            </div>
          )}
        </section>

        {/* Operaciones */}
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Operaciones cerradas ({closed.length})</h3>
          {closed.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--border)] px-3 py-4 text-center text-[var(--muted)]">
              Pulsa «Comprar» o «Vender» en la barra del replay y avanza velas: el SL y el TP se cierran solos.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
              {closed.map((t, k) => (
                <div key={t.id} className="flex items-center gap-2 px-3 py-2">
                  <span className="w-5 text-[var(--muted)]">{closed.length - k}</span>
                  <span className={`rounded px-1 text-[10px] font-bold text-white ${t.side === 'long' ? 'bg-[var(--up)]' : 'bg-[var(--down)]'}`}>{t.side === 'long' ? 'L' : 'C'}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate tabular-nums">{formatPrice(t.entry, precision)} → {formatPrice(t.exitPrice ?? 0, precision)} <span className="font-sans text-[var(--muted)]">({REASON[t.reason ?? 'manual']})</span></div>
                    <div className="truncate text-[10.5px] text-[var(--muted)]">{formatDateTime(t.entryTime, tz)} · {(t.exitIndex ?? t.entryIndex) - t.entryIndex} velas</div>
                  </div>
                  <div className={`text-right tabular-nums ${tone(t.pnl ?? 0)}`}>
                    <div className="font-semibold">{sgn(t.r ?? 0)}R</div>
                    <div className="text-[10.5px]">{sgn(t.pnl ?? 0)}</div>
                  </div>
                  <button aria-label="Borrar operación" className="rounded p-2 text-[var(--muted)] hover:text-[var(--down)]" onClick={() => deletePracticeTrade(paneId, t.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Ajustes */}
        <section className="space-y-2 rounded-lg border border-[var(--border)] p-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Ajustes de las órdenes</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label><span className={lbl}>Capital</span><input className={field} inputMode="decimal" defaultValue={settings.capital} onChange={(e) => setNum('capital', e.target.value)} /></label>
            <label><span className={lbl}>Riesgo %</span><input className={field} inputMode="decimal" defaultValue={settings.riskPct} onChange={(e) => setNum('riskPct', e.target.value)} /></label>
            <label><span className={lbl}>SL (× ATR)</span><input className={field} inputMode="decimal" defaultValue={settings.slAtr} onChange={(e) => setNum('slAtr', e.target.value)} /></label>
            <label><span className={lbl}>TP (× riesgo)</span><input className={field} inputMode="decimal" defaultValue={settings.rr} onChange={(e) => setNum('rr', e.target.value)} /></label>
          </div>
          <p className="text-[10.5px] leading-snug text-[var(--muted)]">
            Cada orden se abre al cierre de la vela que ves, con el SL a {formatNumber(settings.slAtr, 1)} veces el ATR(14) y el TP a {formatNumber(settings.rr, 1)}R.
            Arriesga el {formatNumber(settings.riskPct, 1)} % del saldo. Si una vela toca SL y TP a la vez, cuenta el SL. Puedes cambiar el SL/TP de la operación abierta arriba.
          </p>
          <label className="flex items-center gap-2 py-1">
            <input type="checkbox" className="h-4 w-4" checked={settings.toJournal} onChange={(e) => practiceSettingsStore.set((s) => ({ ...s, toJournal: e.target.checked }))} />
            Guardar cada operación cerrada en el diario (con captura)
          </label>
          <Button
            variant={confirmReset ? 'danger' : 'outline'}
            className="w-full py-2"
            onClick={() => {
              if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 2500); return; }
              resetSession(paneId, index);
              setConfirmReset(false);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> {confirmReset ? '¿Borrar todas las operaciones de la sesión?' : 'Nueva sesión'}
          </Button>
        </section>
      </div>
    </Modal>
  );
}

function Kpi({ label, value, sub, cls = '' }: { label: string; value: string; sub?: string; cls?: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div className={`mt-0.5 tabular-nums text-sm font-semibold ${cls}`}>{value}</div>
      {sub && <div className="text-[10.5px] text-[var(--muted)]">{sub}</div>}
    </div>
  );
}
