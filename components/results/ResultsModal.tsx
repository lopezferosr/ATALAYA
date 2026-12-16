'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChartNoAxesColumn, History, Plus, Sparkles, Square } from 'lucide-react';
import type { Timeframe } from '@/types';
import { layoutStore, settingsStore, useAllScripts } from '@/hooks/stores';
import { feedStatusStore, indicatorMetaStore } from '@/hooks/ephemeral';
import { addIndicator, updateIndicator } from '@/hooks/layoutActions';
import { getChart } from '@/utils/chartRegistry';
import { formatNumber } from '@/utils/format';
import { computeTf, createHistoryLoader, REPORT_TFS, runHistoryReport } from '@/services/historyReport';
import type { HistoryLoader, TfResult } from '@/services/historyReport';
import { alreadyApplied, combinable, combine, variantsFor } from '@/utils/myIndicators/variants';
import type { Params, Variant } from '@/utils/myIndicators/variants';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import HistoryReportView from '@/components/backtest/HistoryReportView';

const field = 'w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs outline-none focus:border-[var(--accent)] compact:py-2 compact:text-[13px]';
const lbl = 'mb-1 block text-[10px] uppercase tracking-wider text-[var(--muted)]';
const GREEN = 'text-[var(--up)]';
const RED = 'text-[var(--down)]';
const sgn = (v: number, d = 0) => `${v >= 0 ? '+' : ''}${formatNumber(v, d)}`;
const tone = (v: number) => (v > 0 ? GREEN : v < 0 ? RED : '');
const pfTxt = (r: TfResult) => (r.trades ? (Number.isFinite(r.profitFactor) ? formatNumber(r.profitFactor, 2) : '∞') : '—');
const TF_LABEL: Record<string, string> = { '5m': 'M5', '15m': 'M15', '30m': 'M30', '1h': 'H1', '4h': 'H4', '1D': 'D1' };

interface Source { key: string; scriptId: string; instId: string | null; name: string; code: string; params: Params }
interface Row { v: Variant | null; r: TfResult }

/** Últimos resultados (siguen ahí al cerrar y volver a abrir el apartado, hasta recargar la página) */
const last: {
  report?: { key: string; label: string; rows: TfResult[] };
  improve?: { key: string; tf: Timeframe; rows: Row[] };
} = {};

/**
 * Apartado «Resultados»: cómo le ha ido a un indicador en todo el historial disponible, por
 * temporalidad, y qué ajustes alternativos le habrían ido mejor (comparados con los actuales).
 */
export default function ResultsModal({ onClose }: { onClose: () => void }) {
  const layout = layoutStore.use();
  const meta = indicatorMetaStore.use();
  const all = useAllScripts();
  const tz = settingsStore.use().timezone;
  const paneIndex = layout.activePane;
  const pane = layout.panes[paneIndex];

  const sources: Source[] = useMemo(() => {
    const onChart = pane.indicators
      .filter((i) => meta[i.id])
      .map((i) => ({ key: i.id, scriptId: i.scriptId, instId: i.id, name: meta[i.id].name, code: meta[i.id].code, params: meta[i.id].params }));
    const used = new Set(pane.indicators.map((i) => i.scriptId));
    const others = all.filter((s) => !used.has(s.id) && (!s.builtin || s.category === 'Mis indicadores'))
      .map((s) => ({ key: s.id, scriptId: s.id, instId: null, name: s.name, code: s.code, params: {} }));
    // primero los que dan señales conocidas (los de Rubén)
    const rank = (s: Source) => (variantsFor(s.scriptId, s.name).length ? 0 : 1);
    return [...onChart.sort((a, b) => rank(a) - rank(b)), ...others.sort((a, b) => rank(a) - rank(b))];
  }, [pane.indicators, meta, all]);

  const [srcKey, setSrcKey] = useState('');
  const src = sources.find((s) => s.key === srcKey) ?? sources[0];
  const variants = src ? variantsFor(src.scriptId, src.name) : [];
  const [tab, setTab] = useState<'tf' | 'improve'>('tf');
  const [spreadPips, setSpreadPips] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ done: number; total: number; what: string } | null>(null);
  const defTf: Timeframe = (REPORT_TFS as string[]).includes(pane.timeframe) ? (pane.timeframe as Timeframe) : '1h';
  const [tf, setTf] = useState<Timeframe>(last.improve?.tf ?? defTf);
  const keyOf = (s?: Source) => `${s?.key}|${pane.symbol}|${JSON.stringify(s?.params ?? {})}|${spreadPips}`;
  const [report, setReport] = useState<{ label: string; rows: TfResult[] } | null>(() => (last.report && src && last.report.key === keyOf(src) ? last.report : null));
  const [rows, setRows] = useState<Row[] | null>(() => (last.improve && src && last.improve.key === keyOf(src) ? last.improve.rows : null));
  const [applied, setApplied] = useState<string | null>(null);
  const stop = useRef(false);
  const loaderRef = useRef<{ key: string; load: HistoryLoader } | null>(null);
  useEffect(() => () => { stop.current = true; }, []);

  const env = () => {
    const chart = getChart(pane.id);
    const feed = chart?.feed?.();
    if (!feed) return null;
    const synthetic = feedStatusStore.get()[pane.id]?.feed === 'synthetic';
    const lk = `${feed.sym.symbol}|${synthetic}`;
    if (loaderRef.current?.key !== lk) loaderRef.current = { key: lk, load: createHistoryLoader(feed.sym, feed.cfg, synthetic) };
    return { feed, precision: chart?.precision?.() ?? 2, load: loaderRef.current.load };
  };

  const pick = (k: string) => { setSrcKey(k); setReport(null); setRows(null); setError(null); setApplied(null); };

  const runTf = async (params: Params, label: string) => {
    if (!src) return;
    const e = env();
    if (!e) { setError('El gráfico activo aún no está listo.'); return; }
    setTab('tf'); setError(null); setReport({ label, rows: [] }); stop.current = false;
    setBusy({ done: 0, total: REPORT_TFS.length, what: 'temporalidades' });
    try {
      const r = await runHistoryReport({
        code: src.code, params, sym: e.feed.sym, cfg: e.feed.cfg, precision: e.precision, spreadPips, loader: e.load,
        signal: { get aborted() { return stop.current; } } as AbortSignal,
        onProgress: (done, total, partial) => { setBusy({ done, total, what: 'temporalidades' }); setReport({ label, rows: partial }); },
      });
      setReport({ label, rows: r });
      if (label === src.name) last.report = { key: keyOf(src), label, rows: r };
    } finally { setBusy(null); }
  };

  const runImprove = async () => {
    if (!src) return;
    const e = env();
    if (!e) { setError('El gráfico activo aún no está listo.'); return; }
    const list = variants.filter((v) => !alreadyApplied(src.params, v));
    setError(null); setApplied(null); stop.current = false;
    const out: Row[] = [];
    const calc = async (v: Variant | null) => {
      const r = await computeTf(e.load, { code: src.code, params: { ...src.params, ...(v?.params ?? {}) }, sym: e.feed.sym, precision: e.precision, tf, spreadPips });
      out.push({ v, r });
      setRows([...out]);
      return r;
    };
    let total = list.length + 1;
    setRows([]);
    setBusy({ done: 0, total, what: 'variantes' });
    try {
      const base = await calc(null);
      if (base.error) { setError(base.error); return; }
      for (const v of list) {
        if (stop.current) return;
        await calc(v);
        setBusy({ done: out.length, total, what: 'variantes' });
      }
      // las que mejoran por separado se prueban juntas (2 y 3 mejores que no tocan los mismos ajustes)
      const better = out.filter((x) => x.v && !x.r.error && x.r.pips > base.pips && x.r.trades >= 5).sort((a, b) => b.r.pips - a.r.pips).map((x) => x.v!);
      const combos: Variant[] = [];
      for (const n of [2, 3]) {
        const pickN: Variant[] = [];
        for (const v of better) { if (combinable([...pickN, v])) pickN.push(v); if (pickN.length === n) break; }
        if (pickN.length === n) combos.push(combine(pickN));
      }
      total += combos.length;
      for (const v of combos) {
        if (stop.current) return;
        await calc(v);
        setBusy({ done: out.length, total, what: 'variantes' });
      }
      last.improve = { key: keyOf(src), tf, rows: out };
    } finally { setBusy(null); }
  };

  const apply = (v: Variant) => {
    if (!src) return;
    const params = { ...src.params, ...v.params };
    if (src.instId) updateIndicator(paneIndex, src.instId, { params });
    else {
      const id = addIndicator(paneIndex, src.scriptId);
      updateIndicator(paneIndex, id, { params });
    }
    setApplied(v.id);
    setRows(null);
    last.improve = undefined;
  };

  const base = rows?.find((x) => !x.v)?.r;
  const sorted = rows ? [...rows].sort((a, b) => (a.r.error ? 1 : 0) - (b.r.error ? 1 : 0) || b.r.pips - a.r.pips) : [];
  // recomendada: gana al original en total y también en la parte reciente, con un mínimo de operaciones
  const rec = base && !busy ? sorted.find((x) => x.v && !x.r.error && x.r.pips > base.pips && x.r.last.pips >= base.last.pips && x.r.trades >= Math.max(5, base.trades * 0.3)) : undefined;

  return (
    <Modal title="Resultados" onClose={onClose} width="max-w-5xl">
      <div className="space-y-3 p-4 compact:p-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_150px]">
          <label className="block">
            <span className={lbl}>Indicador · {pane.symbol}</span>
            <select className={field} value={src?.key ?? ''} onChange={(e) => pick(e.target.value)}>
              {sources.some((s) => s.instId) && (
                <optgroup label="En el gráfico (con tus ajustes)">
                  {sources.filter((s) => s.instId).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                </optgroup>
              )}
              {sources.some((s) => !s.instId) && (
                <optgroup label="Sin añadir (ajustes por defecto)">
                  {sources.filter((s) => !s.instId).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                </optgroup>
              )}
            </select>
          </label>
          <label className="block">
            <span className={lbl}>Spread por operación (pips)</span>
            <input className={`${field} tabular-nums`} inputMode="decimal" defaultValue={String(spreadPips)}
              onChange={(e) => { const v = Number(e.target.value.replace(',', '.')); if (Number.isFinite(v) && v >= 0) setSpreadPips(v); }} />
          </label>
        </div>

        <div className="flex gap-1 rounded-lg bg-[var(--hover)] p-1">
          {([['tf', 'Por temporalidad', History], ['improve', 'Mejorar ajustes', Sparkles]] as const).map(([k, l, I]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium compact:py-2 compact:text-[13px] ${tab === k ? 'bg-[var(--elev)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)]'}`}>
              <I className="h-3.5 w-3.5" /> {l}
            </button>
          ))}
        </div>

        {error && <div className="rounded-md bg-[var(--down)]/10 px-3 py-2 text-xs text-[var(--down)]">{error}</div>}
        {applied && (
          <div className="flex items-center gap-2 rounded-md bg-[var(--up)]/10 px-3 py-2 text-xs text-[var(--up)]">
            <Check className="h-4 w-4 shrink-0" /> Ajustes aplicados al indicador del gráfico. Puedes deshacerlo desde sus ajustes (rueda del indicador).
          </div>
        )}

        {tab === 'tf' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" className="py-2 compact:w-full compact:py-3 compact:text-[13px]" disabled={!src || !!busy} onClick={() => src && runTf(src.params, src.name)}>
                <History className="h-3.5 w-3.5" /> {busy?.what === 'temporalidades' ? `Calculando ${busy.done}/${busy.total}…` : 'Calcular todo el histórico (M5 a D1)'}
              </Button>
              {busy && <Button className="py-2 compact:w-full compact:py-3" onClick={() => { stop.current = true; }}><Square className="h-3 w-3" /> Parar</Button>}
            </div>
            {report ? (
              <HistoryReportView report={report.rows} running={!!busy} name={report.label} symbol={pane.symbol} tz={tz} />
            ) : (
              <Empty icon={ChartNoAxesColumn} text="Elige un indicador y pulsa «Calcular». Se descarga todo el historial disponible de cada temporalidad y se simulan sus operaciones, sin repintado." />
            )}
          </div>
        )}

        {tab === 'improve' && (
          <div className="space-y-3">
            {variants.length === 0 ? (
              <Empty icon={Sparkles} text="Las mejoras automáticas están disponibles para tus indicadores «Smart Trading System» y «EMA RSI ADX». Elige uno arriba." />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[var(--muted)]">Temporalidad:</span>
                  {REPORT_TFS.map((t) => (
                    <button key={t} disabled={!!busy} onClick={() => setTf(t)}
                      className={`rounded-md px-2.5 py-1 text-xs tabular-nums compact:px-3 compact:py-1.5 ${tf === t ? 'bg-[var(--accent)] text-white' : 'bg-[var(--hover)] text-[var(--muted)]'}`}>
                      {TF_LABEL[t]}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary" className="py-2 compact:w-full compact:py-3 compact:text-[13px]" disabled={!src || !!busy} onClick={runImprove}>
                    <Sparkles className="h-3.5 w-3.5" /> {busy?.what === 'variantes' ? `Probando ${busy.done}/${busy.total}…` : `Buscar mejores ajustes en ${TF_LABEL[tf]}`}
                  </Button>
                  {busy && <Button className="py-2 compact:w-full compact:py-3" onClick={() => { stop.current = true; }}><Square className="h-3 w-3" /> Parar</Button>}
                </div>
                <p className="text-[11px] leading-snug text-[var(--muted)]">
                  Compara tus ajustes actuales con {variants.length} alternativas (opciones que ya tiene el indicador) sobre todo el historial de {TF_LABEL[tf]}, y después junta las que mejoran.
                  El indicador original no cambia: solo se aplican si tú lo pides.
                </p>

                {rows && rows.length > 0 && base && (
                  <>
                    {rec && !busy && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/8 px-3 py-2 text-xs">
                        <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <span className="min-w-0 flex-1">
                          Recomendada: <b>{rec.v!.name}</b> · {sgn(rec.r.pips)} pips frente a {sgn(base.pips)} con tus ajustes ({sgn(rec.r.pips - base.pips)}), y también mejora en lo más reciente.
                        </span>
                        <Button variant="primary" className="py-1.5 compact:w-full compact:py-2.5" onClick={() => apply(rec.v!)}>
                          {src?.instId ? <><Check className="h-3.5 w-3.5" /> Aplicar al gráfico</> : <><Plus className="h-3.5 w-3.5" /> Añadir al gráfico así</>}
                        </Button>
                      </div>
                    )}
                    {!rec && !busy && (
                      <div className="rounded-md bg-[var(--hover)] px-3 py-2 text-xs">
                        Ninguna alternativa mejora a tus ajustes de forma consistente en {TF_LABEL[tf]}: mejor dejarlos como están (prueba otra temporalidad).
                      </div>
                    )}
                    <ImproveTable rows={sorted} base={base} recId={rec?.v?.id} onApply={apply} onAllTf={(v) => src && runTf({ ...src.params, ...v.params }, `${src.name} · ${v.name}`)} canApply={!busy} onChart={!!src?.instId} />
                  </>
                )}
                {!rows && <Empty icon={Sparkles} text="Pulsa «Buscar mejores ajustes». Tarda alrededor de un minuto: cada alternativa se calcula sobre todo el historial." />}
              </>
            )}
            <p className="text-[10.5px] leading-snug text-[var(--muted)]">
              «Antes» es el 70 % más antiguo del historial y «Reciente» el 30 % final. Una mejora que solo funciona en lo antiguo suele ser casualidad: fíjate en que «Reciente» también mejore.
              Resultados pasados no garantizan resultados futuros.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Empty({ icon: I, text }: { icon: typeof History; text: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border)] px-6 text-center text-xs text-[var(--muted)]">
      <I className="h-6 w-6" /> {text}
    </div>
  );
}

function ImproveTable({ rows, base, recId, onApply, onAllTf, canApply, onChart }: {
  rows: Row[]; base: TfResult; recId?: string; onApply: (v: Variant) => void; onAllTf: (v: Variant) => void; canApply: boolean; onChart: boolean;
}) {
  const name = (x: Row) => (x.v ? x.v.name : 'Tus ajustes actuales');
  const delta = (x: Row) => (x.v && !x.r.error ? <span className={`text-[10.5px] ${tone(x.r.pips - base.pips)}`}>{sgn(x.r.pips - base.pips)} vs. actuales</span> : null);
  const actions = (x: Row) => x.v && !x.r.error && (
    <div className="flex gap-1">
      <button disabled={!canApply} onClick={() => onAllTf(x.v!)} className="rounded px-1.5 py-1 text-[11px] text-[var(--accent)] hover:bg-[var(--hover)] disabled:opacity-40 compact:py-1.5">Todas las TF</button>
      <button disabled={!canApply} onClick={() => onApply(x.v!)} className="rounded px-1.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--hover)] disabled:opacity-40 compact:py-1.5">{onChart ? 'Aplicar' : 'Añadir'}</button>
    </div>
  );
  const rowCls = (x: Row) => (!x.v ? 'bg-[var(--hover)]' : x.v.id === recId ? 'bg-[var(--accent)]/8' : '');
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-[var(--border)] phone:hidden">
        <table className="w-full text-xs tabular-nums">
          <thead className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
            <tr className="border-b border-[var(--border)]">
              <th className="px-2 py-1.5 text-left">Ajustes</th>
              <th className="px-2 py-1.5 text-right">Ops</th>
              <th className="px-2 py-1.5 text-right">Acierto</th>
              <th className="px-2 py-1.5 text-right">Pips netos</th>
              <th className="px-2 py-1.5 text-right">Factor</th>
              <th className="px-2 py-1.5 text-right">DD máx.</th>
              <th className="px-2 py-1.5 text-right">Antes</th>
              <th className="px-2 py-1.5 text-right">Reciente</th>
              <th className="px-2 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.v?.id ?? 'base'} className={`border-b border-[var(--border)] last:border-0 ${rowCls(x)}`}>
                <td className="max-w-72 px-2 py-1.5">
                  <div className="font-medium">{name(x)}{x.v?.id === recId && <span className="ml-1.5 rounded bg-[var(--accent)] px-1 py-px text-[9.5px] font-semibold text-white">RECOMENDADA</span>}</div>
                  <div className="truncate text-[10.5px] text-[var(--muted)]" title={x.v?.desc}>{x.v ? x.v.desc : 'Como lo tienes ahora'}</div>
                </td>
                {x.r.error ? <td colSpan={8} className="px-2 py-1.5 text-[var(--down)]">{x.r.error}</td> : (
                  <>
                    <td className="px-2 py-1.5 text-right">{x.r.trades}</td>
                    <td className="px-2 py-1.5 text-right">{x.r.trades ? `${formatNumber(x.r.winRate, 1)} %` : '—'}</td>
                    <td className="px-2 py-1.5 text-right"><div className={`font-semibold ${tone(x.r.pips)}`}>{x.r.trades ? sgn(x.r.pips) : '—'}</div>{delta(x)}</td>
                    <td className={`px-2 py-1.5 text-right ${x.r.trades ? (x.r.profitFactor >= 1 ? GREEN : RED) : ''}`}>{pfTxt(x.r)}</td>
                    <td className="px-2 py-1.5 text-right text-[var(--down)]">{x.r.trades ? `-${formatNumber(x.r.maxDdPips, 0)}` : '—'}</td>
                    <td className={`px-2 py-1.5 text-right ${tone(x.r.first.pips)}`}>{x.r.first.trades ? sgn(x.r.first.pips) : '—'}</td>
                    <td className={`px-2 py-1.5 text-right ${tone(x.r.last.pips)}`}>{x.r.last.trades ? sgn(x.r.last.pips) : '—'}</td>
                    <td className="px-2 py-1.5 text-right">{actions(x)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="hidden space-y-2 phone:block">
        {rows.map((x) => (
          <div key={x.v?.id ?? 'base'} className={`rounded-lg border border-[var(--border)] p-2.5 text-[13px] ${rowCls(x)}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold">{name(x)}</div>
                {x.v?.id === recId && <span className="rounded bg-[var(--accent)] px-1 py-px text-[9.5px] font-semibold text-white">RECOMENDADA</span>}
                <div className="text-[11px] text-[var(--muted)]">{x.v ? x.v.desc : 'Como lo tienes ahora'}</div>
              </div>
              {!x.r.error && <div className="shrink-0 text-right"><div className={`font-semibold tabular-nums ${tone(x.r.pips)}`}>{x.r.trades ? `${sgn(x.r.pips)} pips` : 'sin ops'}</div>{delta(x)}</div>}
            </div>
            {x.r.error ? <div className="text-xs text-[var(--down)]">{x.r.error}</div> : (
              <div className="mt-1.5 grid grid-cols-4 gap-1 text-xs tabular-nums">
                <div><div className="text-[10px] text-[var(--muted)]">Ops</div>{x.r.trades}</div>
                <div><div className="text-[10px] text-[var(--muted)]">Acierto</div>{x.r.trades ? `${formatNumber(x.r.winRate, 0)} %` : '—'}</div>
                <div><div className="text-[10px] text-[var(--muted)]">Factor</div>{pfTxt(x.r)}</div>
                <div><div className="text-[10px] text-[var(--muted)]">Reciente</div><span className={tone(x.r.last.pips)}>{x.r.last.trades ? sgn(x.r.last.pips) : '—'}</span></div>
              </div>
            )}
            {actions(x) && <div className="mt-1.5 flex justify-end border-t border-[var(--border)] pt-1.5">{actions(x)}</div>}
          </div>
        ))}
      </div>
    </>
  );
}
