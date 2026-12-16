'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChartNoAxesColumn, Filter, History, Plus, Sparkles, Square } from 'lucide-react';
import type { Timeframe } from '@/types';
import { layoutStore, settingsStore, useAllScripts } from '@/hooks/stores';
import { feedStatusStore, indicatorMetaStore } from '@/hooks/ephemeral';
import { addIndicator, shownOnTf, updateIndicator } from '@/hooks/layoutActions';
import { getChart } from '@/utils/chartRegistry';
import { createPersistentStore } from '@/utils/persistentStore';
import { formatNumber } from '@/utils/format';
import { breakdown, computeTf, createHistoryLoader, moneyStats, REPORT_TFS, runHistoryReport, tfLabel } from '@/services/historyReport';
import type { HistoryLoader, MoneyStats, TfResult } from '@/services/historyReport';
import { alreadyApplied, combinable, combine, DAY_CODES, DAY_NAMES, variantsFor, XF } from '@/utils/myIndicators/variants';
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

/** Capital, riesgo y spread del apartado (se recuerdan) */
export interface ResultsPrefs { capital: number; riskPct: number; spreadPips: number }
export const resultsPrefsStore = createPersistentStore<ResultsPrefs>('atalaya:results', { capital: 10_000, riskPct: 1, spreadPips: 3 },
  (s, d) => ({ ...d, ...(s as Partial<ResultsPrefs>) }));

interface Source { key: string; scriptId: string; instId: string | null; name: string; code: string; params: Params }
interface Row { v: Variant | null; r: TfResult }

/** Últimos resultados (siguen ahí al cerrar y volver a abrir el apartado, hasta recargar la página) */
const last: {
  report?: { key: string; label: string; rows: TfResult[] };
  improve?: { key: string; tf: Timeframe; rows: Row[] };
} = {};

/** Diferencia de la zona horaria elegida respecto a UTC, ahora */
function tzOffsetHours(tz: string): number {
  try {
    const d = new Date();
    const zone = tz === 'local' || tz === 'exchange' ? undefined : tz;
    const loc = new Date(d.toLocaleString('en-US', { timeZone: zone }));
    const utc = new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }));
    return Math.round((loc.getTime() - utc.getTime()) / 3_600_000);
  } catch { return 0; }
}

/**
 * Apartado «Resultados»: cómo le ha ido a un indicador en todo el historial disponible, por
 * temporalidad, y qué ajustes alternativos le habrían dado más ganancia (comparados con los actuales).
 */
export default function ResultsModal({ onClose }: { onClose: () => void }) {
  const layout = layoutStore.use();
  const meta = indicatorMetaStore.use();
  const all = useAllScripts();
  const tz = settingsStore.use().timezone;
  const prefs = resultsPrefsStore.use();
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
  const { capital, riskPct, spreadPips } = prefs;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ done: number; total: number; what: string } | null>(null);
  const defTf: Timeframe = (REPORT_TFS as string[]).includes(pane.timeframe) ? (pane.timeframe as Timeframe) : '1h';
  const [tf, setTf] = useState<Timeframe>(last.improve?.tf ?? defTf);
  const keyOf = (s?: Source) => `${s?.key}|${pane.symbol}|${JSON.stringify(s?.params ?? {})}|${spreadPips}`;
  const [report, setReport] = useState<{ label: string; rows: TfResult[] } | null>(() => (last.report && src && last.report.key === keyOf(src) ? last.report : null));
  const [rows, setRows] = useState<Row[] | null>(() => (last.improve && src && last.improve.key === keyOf(src) ? last.improve.rows : null));
  const [detail, setDetail] = useState<string | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  // aplicar como copia solo para la temporalidad elegida (las demás siguen con sus ajustes)
  const [onlyTf, setOnlyTf] = useState(false);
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
  type Env = NonNullable<ReturnType<typeof env>>;

  const showDetail = (id: string) => {
    setDetail(id);
    setTimeout(() => document.getElementById('results-breakdown')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const pick = (k: string) => { setSrcKey(k); setReport(null); setRows(null); setError(null); setApplied(null); setDetail(null); };
  const setPref = (k: keyof ResultsPrefs, v: number) => resultsPrefsStore.set((p) => ({ ...p, [k]: v }));
  const money = (r: TfResult) => moneyStats(r, capital, riskPct);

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

  // Calcula una variante y la añade a la tabla
  const calcInto = async (e: Env, s: Source, out: Row[], v: Variant | null) => {
    const r = await computeTf(e.load, { code: s.code, params: { ...s.params, ...(v?.params ?? {}) }, sym: e.feed.sym, precision: e.precision, tf, spreadPips });
    out.push({ v, r });
    setRows([...out]);
    return r;
  };

  const runImprove = async () => {
    if (!src) return;
    const e = env();
    if (!e) { setError('El gráfico activo aún no está listo.'); return; }
    const list = variants.filter((v) => !alreadyApplied(src.params, v));
    setError(null); setApplied(null); setDetail(null); stop.current = false;
    const out: Row[] = [];
    let total = list.length + 1;
    setRows([]);
    setBusy({ done: 0, total, what: 'variantes' });
    const score = (r: TfResult) => (r.error ? -Infinity : money(r).retPct);
    try {
      const base = await calcInto(e, src, out, null);
      if (base.error) { setError(base.error); return; }
      for (const v of list) {
        if (stop.current) return;
        await calcInto(e, src, out, v);
        setBusy({ done: out.length, total, what: 'variantes' });
      }
      // Selección hacia delante: parte de la mejor y le va sumando las que también mejoran por
      // separado, quedándose con cada suma solo si gana más
      const better = out.filter((x) => x.v && score(x.r) > score(base) && x.r.trades >= 5).sort((a, b) => score(b.r) - score(a.r));
      if (better.length > 1) {
        let set = [better[0].v!];
        let bestScore = score(better[0].r);
        const cands = better.slice(1, 7);
        total += cands.length;
        for (const cand of cands) {
          if (stop.current) return;
          if (!combinable([...set, cand.v!])) { total--; setBusy({ done: out.length, total, what: 'variantes' }); continue; }
          const r = await calcInto(e, src, out, combine([...set, cand.v!]));
          setBusy({ done: out.length, total, what: 'variantes' });
          if (score(r) > bestScore) { set = [...set, cand.v!]; bestScore = score(r); }
        }
      }
      last.improve = { key: keyOf(src), tf, rows: out };
    } finally { setBusy(null); }
  };

  // Prueba una variante extra (filtro de horas/días/dirección) y la añade a la tabla
  const runExtra = async (v: Variant) => {
    const e = env();
    if (!e || !rows || !src) return;
    stop.current = false;
    const out = rows.filter((x) => x.v?.id !== v.id);
    setBusy({ done: 0, total: 1, what: 'filtro' });
    try {
      await calcInto(e, src, out, v);
      setDetail(v.id);
      last.improve = { key: keyOf(src), tf, rows: out };
    } finally { setBusy(null); }
  };

  const apply = (v: Variant) => {
    if (!src) return;
    const params = { ...src.params, ...v.params };
    const inst = src.instId ? pane.indicators.find((i) => i.id === src.instId) : undefined;
    if (inst && (!onlyTf || (inst.tfs?.length === 1 && inst.tfs[0] === tf))) updateIndicator(paneIndex, inst.id, { params });
    else {
      if (inst && onlyTf && shownOnTf(inst, tf)) {
        // el original deja de verse en esta temporalidad; la copia la sustituye
        if (inst.tfs?.length) updateIndicator(paneIndex, inst.id, { tfs: inst.tfs.filter((x) => x !== tf) });
        else updateIndicator(paneIndex, inst.id, { notTfs: [...(inst.notTfs ?? []), tf] });
      }
      const id = addIndicator(paneIndex, src.scriptId);
      updateIndicator(paneIndex, id, onlyTf ? { params, tfs: [tf] } : { params });
    }
    setApplied(v.id);
    setRows(null);
    last.improve = undefined;
  };

  const base = rows?.find((x) => !x.v)?.r;
  const ms = new Map<Row, MoneyStats>((rows ?? []).map((x) => [x, money(x.r)]));
  const sorted = rows ? [...rows].sort((a, b) => (a.r.error ? 1 : 0) - (b.r.error ? 1 : 0) || ms.get(b)!.retPct - ms.get(a)!.retPct) : [];
  const baseM = base ? money(base) : null;
  // recomendada: gana más que tus ajustes en total y también en la parte reciente, con un mínimo de operaciones
  const rec = base && baseM && !busy ? sorted.find((x) => x.v && !x.r.error && ms.get(x)!.retPct > baseM.retPct && ms.get(x)!.rLast >= baseM.rLast && x.r.trades >= Math.max(5, base.trades * 0.3)) : undefined;
  const detailRow = rows?.find((x) => (x.v?.id ?? 'base') === detail) ?? rows?.find((x) => !x.v);

  return (
    <Modal title="Resultados" onClose={onClose} width="max-w-5xl">
      <div className="space-y-3 p-4 compact:p-3">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-[1fr_110px_90px_90px]">
          <label className="col-span-3 block sm:col-span-1">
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
          <NumField label="Capital" value={capital} onChange={(v) => setPref('capital', v)} />
          <NumField label="Riesgo % / op." value={riskPct} onChange={(v) => v <= 20 && setPref('riskPct', v)} />
          <NumField label="Spread pips" value={spreadPips} onChange={(v) => setPref('spreadPips', v)} />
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
                <History className="h-3.5 w-3.5" /> {busy?.what === 'temporalidades' ? `Calculando ${busy.done}/${busy.total}…` : 'Calcular todo el histórico (M3 a D1)'}
              </Button>
              {busy && <Button className="py-2 compact:w-full compact:py-3" onClick={() => { stop.current = true; }}><Square className="h-3 w-3" /> Parar</Button>}
            </div>
            {report ? (
              <HistoryReportView report={report.rows} running={!!busy} name={report.label} symbol={pane.symbol} tz={tz} money={{ capital, riskPct }} />
            ) : (
              <Empty icon={ChartNoAxesColumn} text="Elige un indicador y pulsa «Calcular». Se descarga todo el historial disponible de cada temporalidad y se simulan sus operaciones, sin repintado." />
            )}
          </div>
        )}

        {tab === 'improve' && (
          <div className="space-y-3">
            {variants.length === 0 ? (
              <Empty icon={Sparkles} text="Las mejoras automáticas están disponibles para los indicadores de «Mis indicadores» (Smart Trading, EMA RSI ADX, Ruptura de Londres, Pullback de tendencia y Reversión a la media). Elige uno arriba." />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[var(--muted)]">Temporalidad:</span>
                  {REPORT_TFS.map((t) => (
                    <button key={t} disabled={!!busy} onClick={() => setTf(t)}
                      className={`rounded-md px-2.5 py-1 text-xs tabular-nums compact:px-3 compact:py-1.5 ${tf === t ? 'bg-[var(--accent)] text-white' : 'bg-[var(--hover)] text-[var(--muted)]'}`}>
                      {tfLabel(t)}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary" className="py-2 compact:w-full compact:py-3 compact:text-[13px]" disabled={!src || !!busy} onClick={runImprove}>
                    <Sparkles className="h-3.5 w-3.5" /> {busy?.what === 'variantes' ? `Probando ${busy.done}/${busy.total}…` : busy?.what === 'filtro' ? 'Probando el filtro…' : `Buscar los ajustes que más ganan en ${tfLabel(tf)}`}
                  </Button>
                  {busy && <Button className="py-2 compact:w-full compact:py-3" onClick={() => { stop.current = true; }}><Square className="h-3 w-3" /> Parar</Button>}
                </div>
                <label className="flex items-start gap-2 text-xs">
                  <input type="checkbox" checked={onlyTf} onChange={(e) => setOnlyTf(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                  <span>
                    Al aplicar, usar estos ajustes <b>solo en {tfLabel(tf)}</b>: se añade una copia del indicador que solo se ve en {tfLabel(tf)}
                    y el original sigue igual en las demás temporalidades.
                  </span>
                </label>
                <p className="text-[11px] leading-snug text-[var(--muted)]">
                  Compara tus ajustes con {variants.length} alternativas (opciones que ya tiene el indicador) sobre todo el historial de {tfLabel(tf)} y después las va juntando mientras sigan sumando.
                  La ganancia es arriesgando un {formatNumber(riskPct, 1)} % del saldo por operación (lote según la distancia al SL), con interés compuesto. El indicador no cambia: solo se aplican si tú lo pides.
                </p>

                {rows && rows.length > 0 && base && baseM && (
                  <>
                    {rec && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/8 px-3 py-2 text-xs">
                        <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <span className="min-w-0 flex-1">
                          Recomendada: <b>{rec.v!.name}</b> · {sgn(ms.get(rec)!.retPct, 1)} % ({sgn(ms.get(rec)!.final - capital, 0)}) frente a {sgn(baseM.retPct, 1)} % con tus ajustes, y también gana más en lo más reciente.
                        </span>
                        <Button variant="primary" className="py-1.5 compact:w-full compact:py-2.5" onClick={() => apply(rec.v!)}>
                          {src?.instId ? <><Check className="h-3.5 w-3.5" /> Aplicar al gráfico</> : <><Plus className="h-3.5 w-3.5" /> Añadir al gráfico así</>}
                        </Button>
                      </div>
                    )}
                    {!rec && !busy && (
                      <div className="rounded-md bg-[var(--hover)] px-3 py-2 text-xs">
                        Ninguna alternativa gana más que tus ajustes de forma consistente en {tfLabel(tf)}: mejor dejarlos como están (prueba otra temporalidad o los filtros del desglose).
                      </div>
                    )}
                    <ImproveTable rows={sorted} ms={ms} capital={capital} base={baseM} recId={rec?.v?.id} detailId={detailRow?.v?.id ?? 'base'}
                      onApply={apply} onDetail={(x) => showDetail(x.v?.id ?? 'base')}
                      onAllTf={(v) => src && runTf({ ...src.params, ...v.params }, `${src.name} · ${v.name}`)} canApply={!busy} onChart={!!src?.instId} />
                    {detailRow && !detailRow.r.error && !busy && (
                      <Breakdown row={detailRow} tz={tz} busy={!!busy} onTry={runExtra} />
                    )}
                  </>
                )}
                {!rows && <Empty icon={Sparkles} text="Pulsa «Buscar». Tarda uno o dos minutos: cada alternativa se calcula sobre todo el historial." />}
              </>
            )}
            <p className="text-[10.5px] leading-snug text-[var(--muted)]">
              «Antes» es el 70 % más antiguo del historial y «Reciente» el 30 % final, en R (veces lo arriesgado). Una mejora que solo funciona en lo antiguo suele ser casualidad:
              por eso solo se recomienda si «Reciente» también mejora. Resultados pasados no garantizan resultados futuros.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className={lbl}>{label}</span>
      <input className={`${field} tabular-nums`} inputMode="decimal" defaultValue={String(value)}
        onChange={(e) => { const v = Number(e.target.value.replace(',', '.')); if (Number.isFinite(v) && v >= 0) onChange(v); }} />
    </label>
  );
}

function Empty({ icon: I, text }: { icon: typeof History; text: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border)] px-6 text-center text-xs text-[var(--muted)]">
      <I className="h-6 w-6" /> {text}
    </div>
  );
}

function ImproveTable({ rows, ms, capital, base, recId, detailId, onApply, onAllTf, onDetail, canApply, onChart }: {
  rows: Row[]; ms: Map<Row, MoneyStats>; capital: number; base: MoneyStats; recId?: string; detailId: string;
  onApply: (v: Variant) => void; onAllTf: (v: Variant) => void; onDetail: (x: Row) => void; canApply: boolean; onChart: boolean;
}) {
  const name = (x: Row) => (x.v ? x.v.name : 'Tus ajustes actuales');
  const delta = (x: Row) => (x.v && !x.r.error ? <div className={`text-[10.5px] ${tone(ms.get(x)!.retPct - base.retPct)}`}>{sgn(ms.get(x)!.retPct - base.retPct, 1)} pts vs. actuales</div> : null);
  const actions = (x: Row) => !x.r.error && (
    <div className="flex justify-end gap-1">
      <button onClick={() => onDetail(x)} className={`rounded px-1.5 py-1 text-[11px] hover:bg-[var(--hover)] compact:py-1.5 ${(x.v?.id ?? 'base') === detailId ? 'font-semibold text-[var(--text)]' : 'text-[var(--accent)]'}`}>Desglose</button>
      {x.v && <button disabled={!canApply} onClick={() => onAllTf(x.v!)} className="rounded px-1.5 py-1 text-[11px] text-[var(--accent)] hover:bg-[var(--hover)] disabled:opacity-40 compact:py-1.5">Todas las TF</button>}
      {x.v && <button disabled={!canApply} onClick={() => onApply(x.v!)} className="rounded px-1.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--hover)] disabled:opacity-40 compact:py-1.5">{onChart ? 'Aplicar' : 'Añadir'}</button>}
    </div>
  );
  const rowCls = (x: Row) => (!x.v ? 'bg-[var(--hover)]' : x.v.id === recId ? 'bg-[var(--accent)]/8' : '');
  const R = (v: number) => `${v >= 0 ? '+' : ''}${formatNumber(v, 1)}R`;
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-[var(--border)] phone:hidden">
        <table className="w-full text-xs tabular-nums">
          <thead className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
            <tr className="border-b border-[var(--border)]">
              <th className="px-2 py-1.5 text-left">Ajustes</th>
              <th className="px-2 py-1.5 text-right">Ops</th>
              <th className="px-2 py-1.5 text-right">Acierto</th>
              <th className="px-2 py-1.5 text-right">Pips</th>
              <th className="px-2 py-1.5 text-right">Ganancia</th>
              <th className="px-2 py-1.5 text-right">DD máx.</th>
              <th className="px-2 py-1.5 text-right">Antes</th>
              <th className="px-2 py-1.5 text-right">Reciente</th>
              <th className="px-2 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => {
              const m = ms.get(x)!;
              return (
                <tr key={x.v?.id ?? 'base'} className={`border-b border-[var(--border)] last:border-0 ${rowCls(x)}`}>
                  <td className="max-w-64 px-2 py-1.5">
                    <div className="font-medium">{name(x)}{x.v?.id === recId && <span className="ml-1.5 rounded bg-[var(--accent)] px-1 py-px text-[9.5px] font-semibold text-white">RECOMENDADA</span>}</div>
                    <div className="truncate text-[10.5px] text-[var(--muted)]" title={x.v?.desc}>{x.v ? x.v.desc : 'Como lo tienes ahora'}</div>
                  </td>
                  {x.r.error ? <td colSpan={8} className="px-2 py-1.5 text-[var(--down)]">{x.r.error}</td> : (
                    <>
                      <td className="px-2 py-1.5 text-right">{x.r.trades}</td>
                      <td className="px-2 py-1.5 text-right">{x.r.trades ? `${formatNumber(x.r.winRate, 1)} %` : '—'}</td>
                      <td className={`px-2 py-1.5 text-right ${tone(x.r.pips)}`}>{x.r.trades ? sgn(x.r.pips) : '—'}</td>
                      <td className="px-2 py-1.5 text-right">
                        <div className={`font-semibold ${tone(m.retPct)}`}>{x.r.trades ? `${sgn(m.retPct, 1)} %` : '—'}</div>
                        <div className="text-[10.5px] text-[var(--muted)]">{x.r.trades ? sgn(m.final - capital) : ''}</div>
                        {delta(x)}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--down)]">{x.r.trades ? `-${formatNumber(m.maxDdPct, 1)} %` : '—'}</td>
                      <td className={`px-2 py-1.5 text-right ${tone(m.rFirst)}`}>{x.r.first.trades ? R(m.rFirst) : '—'}</td>
                      <td className={`px-2 py-1.5 text-right ${tone(m.rLast)}`}>{x.r.last.trades ? R(m.rLast) : '—'}</td>
                      <td className="px-2 py-1.5 text-right">{actions(x)}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="hidden space-y-2 phone:block">
        {rows.map((x) => {
          const m = ms.get(x)!;
          return (
            <div key={x.v?.id ?? 'base'} className={`rounded-lg border border-[var(--border)] p-2.5 text-[13px] ${rowCls(x)}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold">{name(x)}</div>
                  {x.v?.id === recId && <span className="rounded bg-[var(--accent)] px-1 py-px text-[9.5px] font-semibold text-white">RECOMENDADA</span>}
                  <div className="text-[11px] text-[var(--muted)]">{x.v ? x.v.desc : 'Como lo tienes ahora'}</div>
                </div>
                {!x.r.error && (
                  <div className="shrink-0 text-right">
                    <div className={`font-semibold tabular-nums ${tone(m.retPct)}`}>{x.r.trades ? `${sgn(m.retPct, 1)} %` : 'sin ops'}</div>
                    {delta(x)}
                  </div>
                )}
              </div>
              {x.r.error ? <div className="text-xs text-[var(--down)]">{x.r.error}</div> : (
                <div className="mt-1.5 grid grid-cols-4 gap-1 text-xs tabular-nums">
                  <div><div className="text-[10px] text-[var(--muted)]">Ops</div>{x.r.trades}</div>
                  <div><div className="text-[10px] text-[var(--muted)]">Pips</div><span className={tone(x.r.pips)}>{x.r.trades ? sgn(x.r.pips) : '—'}</span></div>
                  <div><div className="text-[10px] text-[var(--muted)]">DD máx.</div><span className="text-[var(--down)]">{x.r.trades ? `-${formatNumber(m.maxDdPct, 0)} %` : '—'}</span></div>
                  <div><div className="text-[10px] text-[var(--muted)]">Reciente</div><span className={tone(m.rLast)}>{x.r.last.trades ? R(m.rLast) : '—'}</span></div>
                </div>
              )}
              {actions(x) && <div className="mt-1.5 border-t border-[var(--border)] pt-1.5">{actions(x)}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Dónde gana y dónde pierde (hora, día, compras/ventas) y filtros sugeridos para quitar lo que pierde */
function Breakdown({ row, tz, busy, onTry }: { row: Row; tz: string; busy: boolean; onTry: (v: Variant) => void }) {
  const off = tzOffsetHours(tz);
  const list = row.r.list;
  // lo que pierde se elige SOLO con el 70 % antiguo: así «Reciente» sirve de prueba limpia del filtro
  const old = list.filter((t) => t.t < row.r.splitTime);
  const hours = breakdown(list, 'hour'), days = breakdown(list, 'day'), dirs = breakdown(list, 'dir');
  const badH = breakdown(old, 'hour').filter((b) => b.trades >= 3 && b.r < 0).sort((a, b) => a.r - b.r).slice(0, 8).map((b) => b.key).sort((a, b) => a - b);
  const badD = breakdown(old, 'day').filter((b) => b.trades >= 5 && b.r < 0).map((b) => b.key);
  const od = breakdown(old, 'dir');
  const dirR = (d: number) => od.find((b) => b.key === d)?.r ?? 0;
  const onlyDir = dirR(1) > 0 && dirR(-1) < 0 ? 'Solo compras' : dirR(-1) > 0 && dirR(1) < 0 ? 'Solo ventas' : null;
  const baseParams = row.v?.params ?? {};
  const isFilter = !!row.v?.id.startsWith('xf-');
  const mk = (id: string, what: string, p: Params): Variant => ({
    id: `xf-${id}-${row.v?.id ?? 'base'}`, name: `${row.v ? row.v.name : 'Tus ajustes'} + ${what}`, desc: 'Filtro sacado solo del 70 % antiguo del historial', params: { ...baseParams, ...p },
  });
  const parts: { id: string; what: string; p: Params }[] = [];
  if (badH.length) parts.push({ id: 'h', what: `sin las horas que pierden (${badH.join(', ')} UTC)`, p: { [XF.hours]: badH.join(',') } });
  if (badD.length && badD.length < 5) parts.push({ id: 'd', what: `sin ${badD.map((d) => DAY_NAMES[d].toLowerCase()).join(', ')}`, p: { [XF.days]: badD.map((d) => DAY_CODES[d]).join(',') } });
  if (onlyDir) parts.push({ id: 'dir', what: onlyDir.toLowerCase(), p: { [XF.dir]: onlyDir } });
  const sugg = parts.map((x) => mk(x.id, x.what, x.p));
  if (parts.length > 1) sugg.push(mk('all', 'todos esos filtros', Object.assign({}, ...parts.map((x) => x.p))));
  const two = (h: number) => String(h).padStart(2, '0');
  const hourLabel = (h: number) => `${two(h)} h UTC${off ? ` · ${two((h + off + 24) % 24)} h tuya` : ''}`;
  const maxAbs = Math.max(1, ...hours.map((b) => Math.abs(b.r)));

  return (
    <div id="results-breakdown" className="scroll-mt-2 space-y-2 rounded-lg border border-[var(--border)] p-3">
      <div className="flex items-center gap-2 text-sm font-semibold"><Filter className="h-4 w-4" /> Desglose · {row.v ? row.v.name : 'tus ajustes actuales'}</div>
      <div className="grid gap-3 md:grid-cols-[1fr_230px]">
        <div>
          <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--muted)]">Por hora de la señal · en R (veces lo arriesgado)</div>
          <div className="space-y-0.5">
            {hours.map((b) => (
              <div key={b.key} className="flex items-center gap-2 text-[11px] tabular-nums">
                <span className={`w-32 shrink-0 ${badH.includes(b.key) ? 'font-semibold text-[var(--down)]' : 'text-[var(--muted)]'}`}>{hourLabel(b.key)}</span>
                <div className="relative h-2 flex-1 rounded bg-[var(--hover)]">
                  <div className={`absolute top-0 h-2 rounded ${b.r >= 0 ? 'left-1/2 bg-[var(--up)]' : 'right-1/2 bg-[var(--down)]'}`} style={{ width: `${(Math.abs(b.r) / maxAbs) * 50}%` }} />
                </div>
                <span className={`w-12 text-right ${tone(b.r)}`}>{sgn(b.r, 1)}R</span>
                <span className="w-10 text-right text-[var(--muted)]">{b.trades} op</span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--muted)]">Por día</div>
            {days.map((b) => (
              <div key={b.key} className="flex justify-between text-[11px] tabular-nums">
                <span className={badD.includes(b.key) ? 'font-semibold text-[var(--down)]' : 'text-[var(--muted)]'}>{DAY_NAMES[b.key]}</span>
                <span><span className={tone(b.r)}>{sgn(b.r, 1)}R</span> <span className="text-[var(--muted)]">· {b.trades} op</span></span>
              </div>
            ))}
          </div>
          <div>
            <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--muted)]">Compras / ventas</div>
            {dirs.map((b) => (
              <div key={b.key} className="flex justify-between text-[11px] tabular-nums">
                <span className="text-[var(--muted)]">{b.key === 1 ? 'Compras' : 'Ventas'}</span>
                <span><span className={tone(b.r)}>{sgn(b.r, 1)}R</span> <span className="text-[var(--muted)]">· {b.trades} op · {b.trades ? formatNumber((100 * b.wins) / b.trades, 0) : 0} %</span></span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {!isFilter && (sugg.length > 0 ? (
        <div className="space-y-1.5 border-t border-[var(--border)] pt-2">
          <div className="text-[11px] text-[var(--muted)]">
            Filtros sugeridos (en rojo, lo que perdía en el 70 % antiguo). Al probarlos se añaden a la tabla y ves si también ganan en lo reciente:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {sugg.map((s) => (
              <Button key={s.id} className="py-1.5 text-left compact:w-full compact:py-2.5" disabled={busy} onClick={() => onTry(s)}>
                <Filter className="h-3.5 w-3.5 shrink-0" /> Probar {s.name.split(' + ').slice(-1)[0]}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="border-t border-[var(--border)] pt-2 text-[11px] text-[var(--muted)]">No hay horas, días ni dirección que pierdan de forma clara: no hace falta filtrar.</div>
      ))}
    </div>
  );
}
