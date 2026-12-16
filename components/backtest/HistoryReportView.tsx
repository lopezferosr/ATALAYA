'use client';
import type { TimezoneId } from '@/types';
import type { TfReport } from '@/services/historyReport';
import { moneyStats, tfLabel } from '@/services/historyReport';
import type { TfResult } from '@/services/historyReport';
import { formatDateTime, formatNumber } from '@/utils/format';

const GREEN = 'text-[var(--up)]';
const RED = 'text-[var(--down)]';
const sgn = (v: number, d = 0) => `${v >= 0 ? '+' : ''}${formatNumber(v, d)}`;
const tone = (v: number) => (v > 0 ? GREEN : v < 0 ? RED : '');

/** Tabla de resultados del indicador por temporalidad sobre todo el historial disponible */
export default function HistoryReportView({ report, running, name, symbol, tz, money }: {
  report: TfReport[]; running: boolean; name: string; symbol: string; tz: TimezoneId;
  /** con capital y % de riesgo: añade la ganancia en dinero (interés compuesto) */
  money?: { capital: number; riskPct: number };
}) {
  const m = (r: TfReport) => (money && 'list' in r ? moneyStats(r as TfResult, money.capital, money.riskPct) : null);
  const ok = report.filter((r) => !r.error && r.trades > 0);
  const total = ok.reduce((a, r) => a + r.pips, 0);
  const best = ok.length ? ok.reduce((a, r) => (r.pips > a.pips ? r : a)) : null;
  return (
    <div className="space-y-2">
      <div>
        <div className="text-sm font-semibold">{name} · {symbol} · todo el histórico</div>
        <div className="text-[10.5px] text-[var(--muted)]">
          Cada temporalidad con todas las velas que da el proveedor (hasta 20 000), señales solo al cierre de vela y sin repintado.
          Pips netos con el spread descontado. 1 pip del oro = 0,10.
        </div>
      </div>

      {/* escritorio: tabla */}
      <div className="overflow-x-auto rounded-lg border border-[var(--border)] phone:hidden">
        <table className="w-full text-xs tabular-nums">
          <thead className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
            <tr className="border-b border-[var(--border)]">
              <th className="px-2 py-1.5 text-left">TF</th>
              <th className="px-2 py-1.5 text-left">Historial</th>
              <th className="px-2 py-1.5 text-right">Ops</th>
              <th className="px-2 py-1.5 text-right">Acierto</th>
              <th className="px-2 py-1.5 text-right">Pips netos</th>
              <th className="px-2 py-1.5 text-right">Media</th>
              <th className="px-2 py-1.5 text-right">Factor</th>
              <th className="px-2 py-1.5 text-right">DD máx.</th>
              {money && <th className="px-2 py-1.5 text-right">Ganancia ({formatNumber(money.riskPct, 1)} %/op)</th>}
            </tr>
          </thead>
          <tbody>
            {report.map((r) => (
              <tr key={r.tf} className="border-b border-[var(--border)] last:border-0">
                <td className="px-2 py-1.5 font-semibold">{tfLabel(r.tf)}</td>
                {r.error ? (
                  <td colSpan={money ? 8 : 7} className="px-2 py-1.5 text-[var(--down)]">{r.error}</td>
                ) : (
                  <>
                    <td className="px-2 py-1.5 text-[var(--muted)]">
                      {formatDateTime(r.from, tz, false)} → {formatDateTime(r.to, tz, false)}
                      <span className="ml-1 text-[10px]">({formatNumber(r.bars, 0)} velas{r.synthetic ? ', datos de ejemplo' : ''})</span>
                    </td>
                    <td className="px-2 py-1.5 text-right">{r.trades}</td>
                    <td className="px-2 py-1.5 text-right">{r.trades ? `${formatNumber(r.winRate, 1)} %` : '—'}</td>
                    <td className={`px-2 py-1.5 text-right font-semibold ${tone(r.pips)}`}>{r.trades ? sgn(r.pips) : '—'}</td>
                    <td className={`px-2 py-1.5 text-right ${tone(r.avgPips)}`}>{r.trades ? sgn(r.avgPips, 1) : '—'}</td>
                    <td className={`px-2 py-1.5 text-right ${r.trades ? (r.profitFactor >= 1 ? GREEN : RED) : ''}`}>{r.trades ? (Number.isFinite(r.profitFactor) ? formatNumber(r.profitFactor, 2) : '∞') : '—'}</td>
                    <td className="px-2 py-1.5 text-right text-[var(--down)]">{r.trades ? `-${formatNumber(r.maxDdPips, 0)}` : '—'}</td>
                    {money && (() => { const k = m(r); return (
                      <td className="px-2 py-1.5 text-right">
                        {k && r.trades ? <><span className={`font-semibold ${tone(k.retPct)}`}>{sgn(k.retPct, 1)} %</span> <span className="text-[10.5px] text-[var(--muted)]">DD -{formatNumber(k.maxDdPct, 1)} %</span></> : '—'}
                      </td>
                    ); })()}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* móvil: tarjetas */}
      <div className="hidden space-y-2 phone:block">
        {report.map((r) => (
          <div key={r.tf} className="rounded-lg border border-[var(--border)] p-2.5 text-[13px]">
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">{tfLabel(r.tf)}</span>
              {!r.error && (
                <span className="text-right">
                  <span className={`font-semibold tabular-nums ${tone(r.pips)}`}>{r.trades ? `${sgn(r.pips)} pips` : 'sin operaciones'}</span>
                  {(() => { const k = m(r); return k && r.trades ? <span className={`ml-2 text-xs tabular-nums ${tone(k.retPct)}`}>{sgn(k.retPct, 1)} %</span> : null; })()}
                </span>
              )}
            </div>
            {r.error ? (
              <div className="text-xs text-[var(--down)]">{r.error}</div>
            ) : (
              <>
                <div className="mt-1 grid grid-cols-3 gap-1 text-xs tabular-nums">
                  <div><div className="text-[10px] text-[var(--muted)]">Ops</div>{r.trades}</div>
                  <div><div className="text-[10px] text-[var(--muted)]">Acierto</div>{r.trades ? `${formatNumber(r.winRate, 1)} %` : '—'}</div>
                  <div><div className="text-[10px] text-[var(--muted)]">Factor</div>{r.trades ? (Number.isFinite(r.profitFactor) ? formatNumber(r.profitFactor, 2) : '∞') : '—'}</div>
                  <div><div className="text-[10px] text-[var(--muted)]">Media</div><span className={tone(r.avgPips)}>{r.trades ? sgn(r.avgPips, 1) : '—'}</span></div>
                  <div><div className="text-[10px] text-[var(--muted)]">DD máx.</div><span className="text-[var(--down)]">{r.trades ? `-${formatNumber(r.maxDdPips, 0)}` : '—'}</span></div>
                  <div><div className="text-[10px] text-[var(--muted)]">Velas</div>{formatNumber(r.bars, 0)}</div>
                </div>
                <div className="mt-1 text-[10.5px] text-[var(--muted)]">{formatDateTime(r.from, tz, false)} → {formatDateTime(r.to, tz, false)}{r.synthetic ? ' · datos de ejemplo' : ''}</div>
              </>
            )}
          </div>
        ))}
      </div>

      {running && <div className="text-xs text-[var(--muted)]">Calculando las demás temporalidades… (descarga y cálculo pueden tardar un poco)</div>}
      {!running && ok.length > 0 && (
        <div className="rounded-md bg-[var(--hover)] px-3 py-2 text-xs">
          Suma de todas las temporalidades: <b className={tone(total)}>{sgn(total)} pips</b>
          {best && <> · Mejor: <b>{tfLabel(best.tf)}</b> ({sgn(best.pips)} pips, {formatNumber(best.winRate, 1)} % de acierto)</>}
        </div>
      )}
      <p className="text-[10.5px] leading-snug text-[var(--muted)]">
        Simulación con los datos gratuitos disponibles (Yahoo: M3 unos 30 días, M5-M30 unos 60 días, H1 y H4 unos 2 años, D1 todo). Resultados pasados no garantizan resultados futuros.
      </p>
    </div>
  );
}
