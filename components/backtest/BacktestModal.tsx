'use client';
import { useMemo, useState } from 'react';
import { FlaskConical, Play } from 'lucide-react';
import { layoutStore, scriptsStore } from '@/hooks/stores';
import { indicatorMetaStore } from '@/hooks/ephemeral';
import { getChart } from '@/utils/chartRegistry';
import { scriptRunner } from '@/services/scriptRunner';
import { markersToSignals, runBacktest } from '@/services/backtest';
import type { BacktestOptions, BacktestResult } from '@/services/backtest';
import { formatDateTime, formatNumber } from '@/utils/format';
import { settingsStore } from '@/hooks/stores';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import EquityChart from './EquityChart';

const field = 'w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs outline-none focus:border-[var(--accent)]';
const lbl = 'mb-1 block text-[10px] uppercase tracking-wider text-[var(--muted)]';

interface Source { key: string; name: string; code: string; params: Record<string, number | string | boolean>; onChart: boolean }

export default function BacktestModal({ onClose }: { onClose: () => void }) {
  const layout = layoutStore.use();
  const meta = indicatorMetaStore.use();
  const scripts = scriptsStore.use();
  const pane = layout.panes[layout.activePane];
  const tz = settingsStore.use().timezone;

  const sources: Source[] = useMemo(() => {
    const onChart = pane.indicators
      .filter((i) => meta[i.id])
      .map((i) => ({ key: i.id, name: meta[i.id].name, code: meta[i.id].code, params: meta[i.id].params, onChart: true }));
    const others = scripts
      .filter((s) => !pane.indicators.some((i) => i.scriptId === s.id))
      .map((s) => ({ key: s.id, name: s.name, code: s.code, params: {}, onChart: false }));
    return [...onChart, ...others];
  }, [pane.indicators, meta, scripts]);

  const [srcKey, setSrcKey] = useState<string>('');
  const src = sources.find((s) => s.key === srcKey) ?? sources[0];
  const [opts, setOpts] = useState<BacktestOptions>({ capital: 10000, sizePct: 100, commissionPct: 0.05, mode: 'both', stopPct: 0, takePct: 0, fill: 'nextOpen' });
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const set = <K extends keyof BacktestOptions>(k: K, v: BacktestOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));
  const num = (k: 'capital' | 'sizePct' | 'commissionPct' | 'stopPct' | 'takePct') => (
    <input className={`${field} font-mono`} inputMode="decimal" value={String(opts[k])} onChange={(e) => set(k, Math.max(0, Number(e.target.value.replace(',', '.')) || 0))} />
  );

  const run = async () => {
    if (!src) return;
    const chart = getChart(pane.id);
    const candles = chart?.candles() ?? [];
    if (candles.length < 20) { setError('El gráfico activo aún no tiene datos suficientes.'); return; }
    setRunning(true);
    setError(null);
    try {
      const r = await scriptRunner.run(src.code, candles, src.params);
      if (r.error) { setError(r.error); setResult(null); return; }
      const signals = markersToSignals(r.markers);
      if (signals.length === 0) {
        setError('Este script no genera señales. Usa buy(i) y sell(i) para marcar entradas y salidas.');
        setResult(null);
        return;
      }
      setResult(runBacktest(candles, signals, opts));
    } finally {
      setRunning(false);
    }
  };

  const s = result?.stats;
  const money = (v: number) => `${v >= 0 ? '+' : ''}${formatNumber(v, 2)}`;
  const tone = (v: number) => (v > 0 ? 'text-[#22ab94]' : v < 0 ? 'text-[#f7525f]' : '');

  return (
    <Modal title="Probador de estrategias" onClose={onClose} width="max-w-4xl">
      <div className="grid gap-4 p-4 md:grid-cols-[240px_1fr]">
        <div className="space-y-3 text-xs">
          <label className="block">
            <span className={lbl}>Estrategia ({pane.symbol} {pane.timeframe})</span>
            <select className={field} value={src?.key ?? ''} onChange={(e) => setSrcKey(e.target.value)}>
              {sources.some((x) => x.onChart) && (
                <optgroup label="En el gráfico">
                  {sources.filter((x) => x.onChart).map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
                </optgroup>
              )}
              <optgroup label="Mis scripts">
                {sources.filter((x) => !x.onChart).map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
              </optgroup>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label><span className={lbl}>Capital</span>{num('capital')}</label>
            <label><span className={lbl}>Tamaño %</span>{num('sizePct')}</label>
            <label><span className={lbl}>Comisión %</span>{num('commissionPct')}</label>
            <label>
              <span className={lbl}>Dirección</span>
              <select className={field} value={opts.mode} onChange={(e) => set('mode', e.target.value as BacktestOptions['mode'])}>
                <option value="both">Ambas</option>
                <option value="long">Sólo largos</option>
                <option value="short">Sólo cortos</option>
              </select>
            </label>
            <label><span className={lbl}>Stop %</span>{num('stopPct')}</label>
            <label><span className={lbl}>Objetivo %</span>{num('takePct')}</label>
          </div>
          <label className="block">
            <span className={lbl}>Ejecución</span>
            <select className={field} value={opts.fill} onChange={(e) => set('fill', e.target.value as BacktestOptions['fill'])}>
              <option value="nextOpen">Apertura de la vela siguiente</option>
              <option value="close">Cierre de la vela de la señal</option>
            </select>
          </label>
          <p className="text-[10.5px] leading-snug text-[var(--muted)]">
            buy() abre largo o cierra corto; sell() cierra largo o abre corto. Stop/objetivo 0 = desactivados. Con las velas del gráfico activo.
          </p>
          <Button variant="primary" className="w-full" onClick={run} disabled={!src || running}>
            <Play className="h-3.5 w-3.5" /> {running ? 'Calculando…' : 'Ejecutar backtest'}
          </Button>
        </div>

        <div className="min-w-0 space-y-3">
          {error && <div className="rounded-md bg-[#f7525f]/10 px-3 py-2 text-xs text-[#f7525f]">{error}</div>}
          {!result && !error && (
            <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center text-xs text-[var(--muted)]">
              <FlaskConical className="h-6 w-6" />
              Elige una estrategia que use buy() y sell() y pulsa «Ejecutar backtest».
            </div>
          )}
          {result && s && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Kpi label="Beneficio neto" value={money(s.netProfit)} sub={`${money(s.netPct)} %`} cls={tone(s.netProfit)} />
                <Kpi label="Operaciones" value={String(s.trades)} sub={`${formatNumber(s.winRate, 1)} % ganadoras`} />
                <Kpi label="Profit factor" value={Number.isFinite(s.profitFactor) ? formatNumber(s.profitFactor, 2) : '∞'} cls={s.profitFactor >= 1 ? 'text-[#22ab94]' : 'text-[#f7525f]'} />
                <Kpi label="Drawdown máx." value={`-${formatNumber(s.maxDrawdownPct, 2)} %`} sub={formatNumber(-s.maxDrawdown, 2)} cls="text-[#f7525f]" />
                <Kpi label="Media por operación" value={money(s.avgTrade)} cls={tone(s.avgTrade)} />
                <Kpi label="Ganancia / pérdida media" value={`${formatNumber(s.avgWin, 2)} / ${formatNumber(s.avgLoss, 2)}`} />
                <Kpi label="Velas por operación" value={formatNumber(s.avgBars, 1)} />
                <Kpi label="Comprar y mantener" value={`${money(s.buyHoldPct)} %`} cls={tone(s.buyHoldPct)} sub={`comisiones ${formatNumber(s.commissions, 2)}`} />
              </div>
              <div className="rounded-lg border border-[var(--border)] p-2">
                <EquityChart equity={result.equity} buyHold={result.buyHold} />
              </div>
              <div className="max-h-64 overflow-auto rounded-lg border border-[var(--border)]">
                <table className="w-full text-[11px] tabular-nums">
                  <thead className="sticky top-0 bg-[var(--elev)] text-[10px] uppercase tracking-wider text-[var(--muted)]">
                    <tr>
                      <th className="px-2 py-1.5 text-left">#</th>
                      <th className="px-2 py-1.5 text-left">Tipo</th>
                      <th className="px-2 py-1.5 text-left">Entrada</th>
                      <th className="px-2 py-1.5 text-left">Salida</th>
                      <th className="px-2 py-1.5 text-right">Resultado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.trades.slice().reverse().map((t, k) => (
                      <tr key={k} className="border-t border-[var(--border)]">
                        <td className="px-2 py-1 text-[var(--muted)]">{result.trades.length - k}</td>
                        <td className={`px-2 py-1 ${t.side === 'long' ? 'text-[#22ab94]' : 'text-[#f7525f]'}`}>{t.side === 'long' ? 'Largo' : 'Corto'}</td>
                        <td className="px-2 py-1">{formatDateTime(t.entryTime, tz)} · <span className="font-mono">{t.entryPrice.toPrecision(6)}</span></td>
                        <td className="px-2 py-1">{formatDateTime(t.exitTime, tz)} · <span className="font-mono">{t.exitPrice.toPrecision(6)}</span> <span className="text-[var(--muted)]">({t.reason})</span></td>
                        <td className={`px-2 py-1 text-right font-mono ${tone(t.pnl)}`}>{money(t.pnl)} ({money(t.pnlPct)} %)</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Kpi({ label, value, sub, cls = '' }: { label: string; value: string; sub?: string; cls?: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div className={`mt-0.5 font-mono text-sm font-semibold ${cls}`}>{value}</div>
      {sub && <div className="text-[10.5px] text-[var(--muted)]">{sub}</div>}
    </div>
  );
}
