'use client';
import { useState } from 'react';
import type { IndicatorInstance, ScriptInputDef, ScriptResult, Timeframe } from '@/types';
import { ChevronDown } from 'lucide-react';
import { shownOnTf, updateIndicator } from '@/hooks/layoutActions';
import { uiStore, useAllScripts } from '@/hooks/stores';
import { TIMEFRAMES, compareTf, tfShortLabel } from '@/utils/timeframes';
import Modal from '@/components/ui/Modal';
import ColorField from '@/components/ui/ColorField';
import Button from '@/components/ui/Button';

interface Props {
  paneIndex: number;
  /** temporalidad actual del gráfico */
  timeframe: Timeframe;
  instance?: IndicatorInstance;
  result?: ScriptResult;
  onClose: () => void;
}

export default function IndicatorSettingsModal({ paneIndex, timeframe, instance, result, onClose }: Props) {
  const scripts = useAllScripts();
  const [params, setParams] = useState<Record<string, number | string | boolean>>(() => {
    const p: Record<string, number | string | boolean> = {};
    result?.inputs.forEach((i) => (p[i.name] = i.value));
    return { ...p, ...(instance?.params ?? {}) };
  });
  const [colors, setColors] = useState<Record<string, string>>(instance?.colors ?? {});
  const ui = uiStore.use();
  // [] = todas; si no, la lista de temporalidades en las que se ve
  const [tfs, setTfs] = useState<Timeframe[]>(() => {
    if (!instance || (!instance.tfs?.length && !instance.notTfs?.length)) return [];
    return choicesFor(instance.tfs ?? [], ui.customTimeframes ?? [], timeframe).filter((tf) => shownOnTf(instance, tf));
  });
  if (!instance) return null;
  const script = scripts.find((s) => s.id === instance.scriptId);

  const save = () => {
    // los parámetros solo se guardan si el indicador se ha calculado (si no, no conocemos sus inputs)
    updateIndicator(paneIndex, instance.id, result ? { params, colors, tfs, notTfs: [] } : { tfs, notTfs: [] });
    onClose();
  };
  const reset = () => {
    const p: Record<string, number | string | boolean> = {};
    result?.inputs.forEach((i) => (p[i.name] = i.defaultValue));
    setParams(p);
    setColors({});
    setTfs([]);
  };
  const tfChoices = choicesFor(tfs, ui.customTimeframes ?? [], timeframe);
  const toggleTf = (tf: Timeframe) => setTfs((l) => {
    // desde «Todas», desmarcar una = todas menos esa
    const cur = l.length === 0 ? tfChoices : l;
    const next = cur.includes(tf) ? cur.filter((x) => x !== tf) : [...cur, tf].sort(compareTf);
    return next.length === tfChoices.length ? [] : next;
  });
  const uniquePlots = (result?.plots ?? []).filter((p) => !p.hidden).filter((p, i, arr) => arr.findIndex((x) => x.title === p.title) === i);

  return (
    <Modal
      title={`Configuración · ${script?.name ?? 'Indicador'}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={reset}>Restablecer</Button>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>Aplicar</Button>
        </>
      }
    >
      <div className="space-y-5 p-4">
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Parámetros</h3>
          {!result && <p className="text-xs text-[var(--muted)]">Este indicador está oculto en {tfShortLabel(timeframe)}. Cambia a una temporalidad donde se vea para editar sus parámetros.</p>}
          {result && (result.inputs.length ?? 0) === 0 && <p className="text-xs text-[var(--muted)]">Este script no declara inputs. Usa input(&apos;Nombre&apos;, valor) en el código.</p>}
          <InputsForm inputs={result?.inputs ?? []} params={params} onChange={(name, v) => setParams((p) => ({ ...p, [name]: v }))} />
        </section>
        <section>
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Visible en temporalidades</h3>
          <p className="mb-2 text-xs text-[var(--muted)]">
            Elige en qué temporalidades se calcula y se ve. Sin ninguna marcada, se ve en todas. Puedes añadir el mismo indicador
            varias veces con ajustes distintos para cada temporalidad.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTfs([])}
              className={`rounded-md px-2.5 py-1 text-xs compact:py-1.5 ${tfs.length === 0 ? 'bg-[var(--accent)] text-white' : 'bg-[var(--hover)] text-[var(--muted)]'}`}
            >
              Todas
            </button>
            {tfChoices.map((tf) => (
              <button
                type="button"
                key={tf}
                onClick={() => toggleTf(tf)}
                className={`rounded-md px-2.5 py-1 text-xs tabular-nums compact:py-1.5 ${tfs.length === 0 || tfs.includes(tf) ? 'bg-[var(--accent)] text-white' : 'bg-[var(--hover)] text-[var(--muted)]'}`}
              >
                {tfShortLabel(tf)}
              </button>
            ))}
          </div>
        </section>
        {result && <section>
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Estilo</h3>
          {uniquePlots.length === 0 && <p className="text-xs text-[var(--muted)]">Sin plots.</p>}
          {uniquePlots.map((p) => (
            <ColorField key={p.title} label={p.title} value={colors[p.title] ?? p.color} onChange={(c) => setColors({ ...colors, [p.title]: c })} />
          ))}
        </section>}
      </div>
    </Modal>
  );
}

/** Temporalidades que se ofrecen: las integradas, M25, las personalizadas, la actual y las ya elegidas */
function choicesFor(sel: Timeframe[], custom: Timeframe[], current: Timeframe): Timeframe[] {
  return [...new Set<Timeframe>([...TIMEFRAMES, '25m', ...custom, current, ...sel])].sort(compareTf);
}

type Val = number | string | boolean;
const inputCls = 'rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 compact:py-1.5';

/** Un input: casilla, número, lista, color, sesión, fecha… según su tipo */
function InputField({ inp, value, onChange }: { inp: ScriptInputDef; value: Val; onChange: (v: Val) => void }) {
  const label = inp.name;
  if (typeof inp.defaultValue === 'boolean') {
    return (
      <label className="flex min-w-0 flex-1 items-start gap-2 text-xs" title={inp.tooltip}>
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
        <span className="min-w-0">{label}</span>
      </label>
    );
  }
  let field;
  if (inp.options) {
    field = (
      <select value={String(value)} onChange={(e) => onChange(e.target.value)} className={`${inputCls} max-w-[11rem]`}>
        {inp.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (inp.kind === 'color') {
    const hex = /^#[0-9a-f]{6}$/i.test(String(value)) ? String(value) : '#000000';
    field = <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} className="h-7 w-10 cursor-pointer rounded border border-[var(--border)] bg-transparent p-0" />;
  } else if (inp.kind === 'time' && typeof inp.defaultValue === 'number') {
    const iso = new Date(Number(value) * 1000).toISOString().slice(0, 16);
    field = (
      <input type="datetime-local" value={iso} onChange={(e) => onChange(Math.round(Date.parse(e.target.value + 'Z') / 1000) || 0)} className={`${inputCls} w-48`} title="Hora UTC" />
    );
  } else if (typeof inp.defaultValue === 'number') {
    field = (
      <input
        type="number"
        inputMode="decimal"
        value={String(value)}
        step={inp.step ?? (inp.kind === 'int' ? 1 : 'any')}
        min={inp.min}
        max={inp.max}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        className={`${inputCls} w-24 text-right`}
      />
    );
  } else {
    field = (
      <input
        value={String(value)}
        placeholder={inp.kind === 'session' ? 'HHMM-HHMM' : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} ${inp.kind === 'session' ? 'w-28 font-mono' : 'w-40'}`}
      />
    );
  }
  return (
    <label className="flex min-w-0 flex-1 items-center justify-between gap-3 text-xs" title={inp.tooltip}>
      {label && <span className="min-w-0">{label}</span>}
      {field}
    </label>
  );
}

/** Formulario de inputs agrupado por secciones plegables y filas «inline», como en TradingView */
function InputsForm({ inputs, params, onChange }: { inputs: ScriptInputDef[]; params: Record<string, Val>; onChange: (name: string, v: Val) => void }) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  if (inputs.length === 0) return null;
  const groups: { name: string; rows: ScriptInputDef[][] }[] = [];
  for (const inp of inputs) {
    const gname = inp.group ?? '';
    let g = groups.find((x) => x.name === gname);
    if (!g) groups.push((g = { name: gname, rows: [] }));
    const lastRow = g.rows[g.rows.length - 1];
    if (inp.inline && lastRow && lastRow[0].inline === inp.inline) lastRow.push(inp);
    else g.rows.push([inp]);
  }
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.name || '_'}>
          {g.name && (
            <button
              type="button"
              onClick={() => setClosed((c) => ({ ...c, [g.name]: !c[g.name] }))}
              className="mb-1.5 flex w-full items-center justify-between border-b border-[var(--border)] pb-1 text-left text-[11.5px] font-semibold text-[var(--text)]"
            >
              {g.name}
              <ChevronDown className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform ${closed[g.name] ? '-rotate-90' : ''}`} />
            </button>
          )}
          {!closed[g.name] && (
            <div className="space-y-2">
              {g.rows.map((row) => (
                <div key={row.map((r) => r.name).join('|')} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {row.map((inp) => (
                    <InputField key={inp.name} inp={inp} value={params[inp.name] ?? inp.value} onChange={(v) => onChange(inp.name, v)} />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
