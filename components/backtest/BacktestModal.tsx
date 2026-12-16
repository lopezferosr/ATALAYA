'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Eye, EyeOff, FlaskConical, History, Play } from 'lucide-react';
import { layoutStore, settingsStore, useAllScripts } from '@/hooks/stores';
import { feedStatusStore, indicatorMetaStore } from '@/hooks/ephemeral';
import { getChart } from '@/utils/chartRegistry';
import { runScriptForPane } from '@/services/runScript';
import { DEFAULT_BACKTEST, markersToEvents, runBacktest } from '@/services/backtest';
import type { BacktestOptions, BacktestResult, BtTrade } from '@/services/backtest';
import { createPersistentStore } from '@/utils/persistentStore';
import { formatDateTime, formatNumber, formatPrice } from '@/utils/format';
import { matches, COMPACT_QUERY } from '@/hooks/useMedia';
import { backtestOverlayStore, showBacktestOnChart } from '@/hooks/useBacktestOverlay';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import EquityChart from './EquityChart';
import HistoryReportView from './HistoryReportView';
import { REPORT_TFS, runHistoryReport } from '@/services/historyReport';
import type { TfReport } from '@/services/historyReport';

const field = 'w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs outline-none focus:border-[var(--accent)] compact:py-2 compact:text-[13px]';
const lbl = 'mb-1 block text-[10px] uppercase tracking-wider text-[var(--muted)]';
const GREEN = 'text-[var(--up)]';
const RED = 'text-[var(--down)]';

/** Ajustes del probador (se recuerdan entre visitas) */
const optsStore = createPersistentStore<BacktestOptions>('atalaya:backtest', DEFAULT_BACKTEST, (s, d) => ({ ...d, ...(s as Partial<BacktestOptions>) }));

interface Source { key: string; name: string; code: string; params: Record<string, number | string | boolean>; group: 'chart' | 'mine' | 'scripts' }

const toDateInput = (sec: number) => (sec > 0 ? new Date(sec * 1000).toISOString().slice(0, 10) : '');
const fromDateInput = (v: string, end: boolean) => (v ? Math.floor(Date.parse(`${v}T${end ? '23:59:59' : '00:00:00'}Z`) / 1000) : 0);

export default function BacktestModal({ onClose }: { onClose: () => void }) {
  const layout = layoutStore.use();
  const meta = indicatorMetaStore.use();
  const all = useAllScripts();
  const pane = layout.panes[layout.activePane];
  const tz = settingsStore.use().timezone;
  const opts = optsStore.use();
  const overlay = backtestOverlayStore.use()[pane.id];

  const sources: Source[] = useMemo(() => {
    const onChart = pane.indicators
      .filter((i) => meta[i.id])
      .map((i) => ({ key: i.id, name: meta[i.id].name, code: meta[i.id].code, params: meta[i.id].params, group: 'chart' as const }));
    const used = new Set(pane.indicators.map((i) => i.scriptId));
    const mine = all.filter((s) => s.builtin && s.category === 'Mis indicadores' && !used.has(s.id))
      .map((s) => ({ key: s.id, name: s.name, code: s.code, params: {}, group: 'mine' as const }));
    const scripts = all.filter((s) => !s.builtin && !used.has(s.id))
      .map((s) => ({ key: s.id, name: s.name, code: s.code, params: {}, group: 'scripts' as const }));
    return [...onChart, ...mine, ...scripts];
  }, [pane.indicators, meta, all]);

  const [srcKey, setSrcKey] = useState<string>('');
  const src = sources.find((s) => s.key === srcKey) ?? sources[0];
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState<'summary' | 'trades' | 'monthly'>('summary');
  const [showSettings, setShowSettings] = useState(true);
  const [precision, setPrecision] = useState(2);
  const [report, setReport] = useState<TfReport[] | null>(null);
  const [reportProg, setReportProg] = useState<{ done: number; total: number } | null>(null);
  const [spreadPips, setSpreadPips] = useState(3);

  useEffect(() => { setPrecision(getChart(pane.id)?.precision?.() ?? 2); }, [pane.id]);

  const set = <K extends keyof BacktestOptions>(k: K, v: BacktestOptions[K]) => optsStore.set((o) => ({ ...o, [k]: v }));
  const num = (k: 'capital' | 'sizeValue' | 'commissionPct' | 'spread' | 'stopValue' | 'takeValue') => (
    <input
      className={`${field} tabular-nums`}
      inputMode="decimal"
      defaultValue={String(opts[k])}
      key={`${k}-${opts[k] === 0 ? 'z' : 'v'}`}
      onChange={(e) => {
        const n = Number(e.target.value.replace(',', '.'));
        if (Number.isFinite(n) && n >= 0) set(k, n);
      }}
    />
  );

  const run = async () => {
    if (!src) return;
    const chart = getChart(pane.id);
    const candles = chart?.candles() ?? [];
    if (candles.length < 50) { setError('El gráfico activo aún no tiene datos suficientes.'); return; }
    setRunning(true);
    setError(null);
    setNote(null);
    setReport(null);
    try {
      const r = await runScriptForPane(pane.id, src.code, candles, src.params);
      if (r.error) { setError(r.error); setResult(null); return; }
      const scriptEvents = r.strategy ?? [];
      const events = scriptEvents.length ? scriptEvents : markersToEvents(r.markers);
      if (events.length === 0) {
        setError('Este indicador no da señales de compra o venta. Para probarlo, el script debe usar buy(i) / sell(i) o strategy.entry(...).');
        setResult(null);
        return;
      }
      const res = runBacktest(candles, events, opts);
      setResult(res);
      setTab('summary');
      const notes: string[] = [];
      if (scriptEvents.length && opts.exitMode === 'script') notes.push('Usa las entradas, SL, TP y salidas parciales del propio indicador.');
      if (res.skippedNoStop > 0) notes.push(`${res.skippedNoStop} señales sin SL no se operaron (el tamaño por riesgo necesita SL: pon un SL del probador o usa «% del saldo»).`);
      setNote(notes.join(' ') || null);
      showBacktestOnChart(pane.id, pane.symbol, pane.timeframe, res.trades);
      if (matches(COMPACT_QUERY)) setShowSettings(false);
    } finally {
      setRunning(false);
    }
  };

  // Todo el historial que da el proveedor, en varias temporalidades (cálculo desde cero, sin repintado)
  const runReport = async () => {
    if (!src) return;
    const chart = getChart(pane.id);
    const feed = chart?.feed?.();
    if (!feed) { setError('El gráfico activo aún no está listo.'); return; }
    setError(null);
    setNote(null);
    setResult(null);
    setReport([]);
    setReportProg({ done: 0, total: REPORT_TFS.length });
    if (matches(COMPACT_QUERY)) setShowSettings(false);
    try {
      const r = await runHistoryReport({
        code: src.code, params: src.params, sym: feed.sym, cfg: feed.cfg, precision: chart?.precision?.() ?? 2, spreadPips,
        useSynthetic: feedStatusStore.get()[pane.id]?.feed === 'synthetic',
        onProgress: (done, total, partial) => { setReportProg({ done, total }); setReport(partial); },
      });
      setReport(r);
    } finally {
      setReportProg(null);
    }
  };

  const goTo = (t: BtTrade) => {
    const c = getChart(pane.id);
    if (!c) return;
    if (!overlay) showBacktestOnChart(pane.id, pane.symbol, pane.timeframe, result?.trades ?? []);
    c.chart.timeScale().setVisibleLogicalRange({ from: t.entryIndex - 60, to: t.exitIndex + 25 });
    onClose();
  };

  const s = result?.stats;
  const money = (v: number) => `${v >= 0 ? '+' : ''}${formatNumber(v, 2)}`;
  const tone = (v: number) => (v > 0 ? GREEN : v < 0 ? RED : '');
  const pf = (v: number) => (Number.isFinite(v) ? formatNumber(v, 2) : '∞');
  const allowCustom = opts.exitMode === 'custom';

  return (
    <Modal title="Probador de estrategias" onClose={onClose} width="max-w-5xl">
      <div className="grid gap-4 p-4 md:grid-cols-[270px_1fr] compact:p-3">
        <div className="space-y-3 text-xs">
          <label className="block">
            <span className={lbl}>Estrategia · {pane.symbol} {pane.timeframe}</span>
            <select className={field} value={src?.key ?? ''} onChange={(e) => setSrcKey(e.target.value)}>
              {(['chart', 'mine', 'scripts'] as const).map((g) => sources.some((x) => x.group === g) && (
                <optgroup key={g} label={g === 'chart' ? 'En el gráfico (con tus ajustes)' : g === 'mine' ? 'Mis indicadores' : 'Mis scripts'}>
                  {sources.filter((x) => x.group === g).map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>

          <button className="flex w-full items-center justify-between rounded-md px-1 py-1 text-[11px] font-semibold text-[var(--muted)] md:hidden" onClick={() => setShowSettings((v) => !v)}>
            Ajustes <ChevronDown className={`h-4 w-4 transition-transform ${showSettings ? 'rotate-180' : ''}`} />
          </button>
          <div className={`space-y-3 ${showSettings ? '' : 'max-md:hidden'}`}>
            <div className="grid grid-cols-2 gap-2">
              <label><span className={lbl}>Capital</span>{num('capital')}</label>
              <label>
                <span className={lbl}>Dirección</span>
                <select className={field} value={opts.mode} onChange={(e) => set('mode', e.target.value as BacktestOptions['mode'])}>
                  <option value="both">Ambas</option>
                  <option value="long">Sólo compras</option>
                  <option value="short">Sólo ventas</option>
                </select>
              </label>
              <label>
                <span className={lbl}>Tamaño</span>
                <select className={field} value={opts.sizeMode} onChange={(e) => set('sizeMode', e.target.value as BacktestOptions['sizeMode'])}>
                  <option value="risk">% arriesgado</option>
                  <option value="pct">% del saldo</option>
                  <option value="qty">Unidades fijas</option>
                </select>
              </label>
              <label><span className={lbl}>{opts.sizeMode === 'qty' ? 'Unidades' : '%'}</span>{num('sizeValue')}</label>
              <label><span className={lbl}>Comisión % (lado)</span>{num('commissionPct')}</label>
              <label><span className={lbl}>Spread (precio)</span>{num('spread')}</label>
            </div>

            <label className="block">
              <span className={lbl}>Stop Loss y Take Profit</span>
              <select className={field} value={opts.exitMode} onChange={(e) => set('exitMode', e.target.value as BacktestOptions['exitMode'])}>
                <option value="script">Los del indicador (si los tiene)</option>
                <option value="custom">Los míos (abajo)</option>
              </select>
            </label>
            <div className={`grid grid-cols-2 gap-2 ${allowCustom ? '' : 'opacity-60'}`}>
              <label>
                <span className={lbl}>SL</span>
                <select className={field} value={opts.stopType} onChange={(e) => set('stopType', e.target.value as BacktestOptions['stopType'])}>
                  <option value="atr">× ATR(14)</option>
                  <option value="pct">% del precio</option>
                  <option value="none">Sin SL</option>
                </select>
              </label>
              <label><span className={lbl}>Valor SL</span>{num('stopValue')}</label>
              <label>
                <span className={lbl}>TP</span>
                <select className={field} value={opts.takeType} onChange={(e) => set('takeType', e.target.value as BacktestOptions['takeType'])}>
                  <option value="rr">× riesgo (R)</option>
                  <option value="atr">× ATR(14)</option>
                  <option value="pct">% del precio</option>
                  <option value="none">Sin TP</option>
                </select>
              </label>
              <label><span className={lbl}>Valor TP</span>{num('takeValue')}</label>
            </div>
            {!allowCustom && <p className="-mt-1 text-[10.5px] text-[var(--muted)]">Se usan sólo si el indicador no trae SL/TP (buy/sell simples).</p>}

            <div className="grid grid-cols-2 gap-2">
              <label><span className={lbl}>Desde</span><input type="date" className={field} value={toDateInput(opts.from)} onChange={(e) => set('from', fromDateInput(e.target.value, false))} /></label>
              <label><span className={lbl}>Hasta</span><input type="date" className={field} value={toDateInput(opts.to)} onChange={(e) => set('to', fromDateInput(e.target.value, true))} /></label>
            </div>
            <label className="block">
              <span className={lbl}>Ejecución de señales simples</span>
              <select className={field} value={opts.fill} onChange={(e) => set('fill', e.target.value as BacktestOptions['fill'])}>
                <option value="nextOpen">Apertura de la vela siguiente</option>
                <option value="close">Cierre de la vela de la señal</option>
              </select>
            </label>
          </div>

          <Button variant="primary" className="w-full py-2 compact:py-3 compact:text-[13px]" onClick={run} disabled={!src || running}>
            <Play className="h-3.5 w-3.5" /> {running ? 'Calculando…' : 'Ejecutar backtest'}
          </Button>
          <div className="space-y-1.5 rounded-lg border border-[var(--border)] p-2">
            <Button className="w-full py-2 compact:py-3 compact:text-[13px]" onClick={runReport} disabled={!src || running || !!reportProg}>
              <History className="h-3.5 w-3.5" /> {reportProg ? `Calculando ${reportProg.done}/${reportProg.total}…` : 'Todo el histórico · todas las temporalidades'}
            </Button>
            <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
              Spread por operación (pips)
              <input className={`${field} w-16 tabular-nums`} inputMode="decimal" defaultValue="3"
                onChange={(e) => { const v = Number(e.target.value.replace(',', '.')); if (Number.isFinite(v) && v >= 0) setSpreadPips(v); }} />
            </label>
          </div>
          <p className="text-[10.5px] leading-snug text-[var(--muted)]">
            Con las velas cargadas en el gráfico activo. Si una vela toca SL y TP a la vez, cuenta el SL. Resultados pasados no garantizan resultados futuros.
          </p>
        </div>

        <div className="min-w-0 space-y-3">
          {error && <div className="rounded-md bg-[var(--down)]/10 px-3 py-2 text-xs text-[var(--down)]">{error}</div>}
          {note && <div className="rounded-md bg-[var(--hover)] px-3 py-2 text-[11px] text-[var(--muted)]">{note}</div>}
          {report && <HistoryReportView report={report} running={!!reportProg} name={src?.name ?? ''} symbol={pane.symbol} tz={tz} />}
          {!result && !error && !report && (
            <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center text-xs text-[var(--muted)]">
              <FlaskConical className="h-6 w-6" />
              Elige un indicador con señales (por ejemplo tus «Mis indicadores») y pulsa «Ejecutar backtest».
            </div>
          )}
          {result && s && (
            <>
              <div className="flex items-center gap-1">
                {([['summary', 'Resumen'], ['trades', `Operaciones (${s.trades})`], ['monthly', 'Por mes']] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setTab(k)} className={`rounded-md px-3 py-1.5 text-xs compact:py-2 ${tab === k ? 'bg-[var(--hover)] font-semibold text-[var(--text)]' : 'text-[var(--muted)]'}`}>{l}</button>
                ))}
                <button
                  className="ml-auto flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] text-[var(--accent)] hover:bg-[var(--hover)] compact:py-2"
                  onClick={() => showBacktestOnChart(pane.id, pane.symbol, pane.timeframe, overlay ? null : result.trades)}
                  title="Marcar las operaciones en el gráfico"
                >
                  {overlay ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span className="phone:hidden">{overlay ? 'Quitar del gráfico' : 'Ver en el gráfico'}</span>
                </button>
              </div>
              <div className="text-[10.5px] text-[var(--muted)]">
                {formatDateTime(result.range.from, tz, false)} → {formatDateTime(result.range.to, tz, false)} · {result.signals} señales
              </div>

              {tab === 'summary' && (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Kpi label="Beneficio neto" value={money(s.netProfit)} sub={`${money(s.netPct)} %`} cls={tone(s.netProfit)} />
                    <Kpi label="% de acierto" value={`${formatNumber(s.winRate, 1)} %`} sub={`${s.wins} de ${s.trades} operaciones`} />
                    <Kpi label="Factor de beneficio" value={pf(s.profitFactor)} cls={s.trades ? (s.profitFactor >= 1 ? GREEN : RED) : ''} />
                    <Kpi label="Drawdown máx." value={`-${formatNumber(s.maxDrawdownPct, 2)} %`} sub={formatNumber(-s.maxDrawdown, 2)} cls={RED} />
                    <Kpi label="R medio" value={s.avgR !== null ? `${s.avgR >= 0 ? '+' : ''}${formatNumber(s.avgR, 2)}R` : '—'} sub={s.totalR !== null ? `Total ${s.totalR >= 0 ? '+' : ''}${formatNumber(s.totalR, 1)}R` : 'sin SL'} cls={s.avgR !== null ? tone(s.avgR) : ''} />
                    <Kpi label="Media por operación" value={money(s.avgTrade)} cls={tone(s.avgTrade)} />
                    <Kpi label="Ganancia / pérdida media" value={`${formatNumber(s.avgWin, 2)} / ${formatNumber(s.avgLoss, 2)}`} sub={s.winLossRatio ? `ratio ${formatNumber(s.winLossRatio, 2)}` : undefined} />
                    <Kpi label="Comprar y mantener" value={`${money(s.buyHoldPct)} %`} cls={tone(s.buyHoldPct)} />
                  </div>
                  <div className="rounded-lg border border-[var(--border)] p-2">
                    <EquityChart equity={result.equity} buyHold={result.buyHold} drawdown={result.drawdown} />
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
                    <table className="w-full text-[11px] tabular-nums">
                      <thead className="bg-[var(--elev)] text-[10px] uppercase tracking-wider text-[var(--muted)]">
                        <tr><th className="px-2 py-1.5 text-left" /><th className="px-2 py-1.5 text-right">Todas</th><th className="px-2 py-1.5 text-right">Compras</th><th className="px-2 py-1.5 text-right">Ventas</th></tr>
                      </thead>
                      <tbody>
                        <Row label="Operaciones" a={String(s.trades)} b={String(s.long.trades)} c={String(s.short.trades)} />
                        <Row label="% de acierto" a={`${formatNumber(s.winRate, 1)} %`} b={`${formatNumber(s.long.winRate, 1)} %`} c={`${formatNumber(s.short.winRate, 1)} %`} />
                        <Row label="Beneficio neto" a={money(s.netProfit)} b={money(s.long.net)} c={money(s.short.net)} tones={[tone(s.netProfit), tone(s.long.net), tone(s.short.net)]} />
                        <Row label="Factor de beneficio" a={pf(s.profitFactor)} b={pf(s.long.profitFactor)} c={pf(s.short.profitFactor)} />
                        <Row label="Mayor ganancia / pérdida" a={`${formatNumber(s.largestWin, 0)} / ${formatNumber(s.largestLoss, 0)}`} b="" c="" />
                        <Row label="Racha perdedora máx." a={String(s.maxConsecLosses)} b="" c="" />
                        <Row label="Velas por operación" a={formatNumber(s.avgBars, 1)} b="" c="" />
                        <Row label="Comisiones + spread" a={formatNumber(s.costs, 2)} b="" c="" />
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {tab === 'trades' && (
                <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
                  {result.trades.length === 0 && <p className="px-3 py-4 text-center text-[var(--muted)]">Ninguna operación en el periodo.</p>}
                  {result.trades.slice().reverse().slice(0, 500).map((t, k) => (
                    <button key={k} onClick={() => goTo(t)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[11px] hover:bg-[var(--hover)]">
                      <span className="w-7 shrink-0 text-[var(--muted)]">{result.trades.length - k}</span>
                      <span className={`shrink-0 rounded px-1 text-[10px] font-bold text-white ${t.side === 'long' ? 'bg-[var(--up)]' : 'bg-[var(--down)]'}`}>{t.side === 'long' ? 'COMPRA' : 'VENTA'}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate tabular-nums">{formatPrice(t.entryPrice, precision)} → {formatPrice(t.exitPrice, precision)} <span className="font-sans text-[var(--muted)]">· {t.exits.length > 1 ? t.exits.map((x) => x.reason).join(' + ') : t.reason}</span></span>
                        <span className="block truncate text-[10.5px] text-[var(--muted)]">{formatDateTime(t.entryTime, tz)} · {t.bars} velas</span>
                      </span>
                      <span className={`shrink-0 text-right tabular-nums ${tone(t.pnl)}`}>
                        <span className="block font-semibold">{t.r !== null ? `${t.r >= 0 ? '+' : ''}${t.r.toFixed(2)}R` : `${money(t.pnlPct)} %`}</span>
                        <span className="block text-[10.5px]">{money(t.pnl)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {tab === 'monthly' && (
                <div className="overflow-hidden rounded-lg border border-[var(--border)]">
                  {result.monthly.length === 0 && <p className="px-3 py-4 text-center text-[var(--muted)]">Sin operaciones cerradas.</p>}
                  {result.monthly.slice().reverse().map((m) => (
                    <div key={m.month} className="flex items-center gap-3 border-t border-[var(--border)] px-3 py-1.5 text-[11px] first:border-t-0">
                      <span className="w-16 tabular-nums text-[var(--muted)]">{m.month}</span>
                      <div className="relative h-2 flex-1 rounded bg-[var(--hover)]">
                        <div className={`absolute top-0 h-2 rounded ${m.pnl >= 0 ? 'left-1/2 bg-[var(--up)]' : 'right-1/2 bg-[var(--down)]'}`} style={{ width: `${Math.min(50, Math.abs(m.pct) * 2.5)}%` }} />
                      </div>
                      <span className={`w-28 text-right tabular-nums ${tone(m.pnl)}`}>{money(m.pnl)} ({money(m.pct)} %)</span>
                    </div>
                  ))}
                </div>
              )}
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
      <div className={`mt-0.5 tabular-nums text-sm font-semibold ${cls}`}>{value}</div>
      {sub && <div className="text-[10.5px] text-[var(--muted)]">{sub}</div>}
    </div>
  );
}

function Row({ label, a, b, c, tones = ['', '', ''] }: { label: string; a: string; b: string; c: string; tones?: string[] }) {
  return (
    <tr className="border-t border-[var(--border)]">
      <td className="px-2 py-1 text-[var(--muted)]">{label}</td>
      <td className={`px-2 py-1 text-right tabular-nums ${tones[0]}`}>{a}</td>
      <td className={`px-2 py-1 text-right tabular-nums ${tones[1]}`}>{b}</td>
      <td className={`px-2 py-1 text-right tabular-nums ${tones[2]}`}>{c}</td>
    </tr>
  );
}
