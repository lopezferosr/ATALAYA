'use client';
import { useState } from 'react';
import { Eye, EyeOff, Settings2, Trash2, AlertCircle } from 'lucide-react';
import type { Candle, PaneState, SymbolInfo } from '@/types';
import { scriptsStore, useAllScripts } from '@/hooks/stores';
import { TEMPLATE_SCRIPTS } from '@/utils/scriptTemplates';
import { removeIndicator, shownOnTf, updateIndicator } from '@/hooks/layoutActions';
import { tfShortLabel } from '@/utils/timeframes';
import { formatPrice } from '@/utils/format';
import type { LocalResult } from '@/hooks/useIndicatorEngine';
import IndicatorSettingsModal from './IndicatorSettingsModal';

interface Props {
  pane: PaneState;
  paneIndex: number;
  sym: SymbolInfo;
  candle?: Candle;
  prev?: Candle;
  precision: number;
  results: Record<string, LocalResult>;
  hoverIndex: number | null;
  source: string;
}

export default function ChartLegend({ pane, paneIndex, sym, candle, prev, precision, results, hoverIndex, source }: Props) {
  const scripts = useAllScripts();
  const [editing, setEditing] = useState<string | null>(null);
  const up = candle ? candle.close >= candle.open : true;
  const col = up ? 'text-[var(--up)]' : 'text-[var(--down)]';
  const chg = candle && prev ? ((candle.close - prev.close) / prev.close) * 100 : null;

  return (
    <>
      <div className="pointer-events-none absolute left-2 top-1.5 z-10 flex max-w-[calc(100%-90px)] flex-col gap-0.5 text-[11.5px]">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="text-[13px] font-semibold tracking-tight text-[var(--text)]">{sym.symbol}</span>
          <span className="text-[var(--muted)] phone:hidden">· {pane.timeframe} · {source}</span>
          {candle && (
            <span className="flex gap-2.5 tabular-nums">
              <span className="text-[var(--muted)] phone:hidden">O<span className={col}>{formatPrice(candle.open, precision)}</span></span>
              <span className="text-[var(--muted)] phone:hidden">H<span className={col}>{formatPrice(candle.high, precision)}</span></span>
              <span className="text-[var(--muted)] phone:hidden">L<span className={col}>{formatPrice(candle.low, precision)}</span></span>
              <span className="text-[var(--muted)]">C<span className={col}>{formatPrice(candle.close, precision)}</span></span>
              {chg !== null && <span className={col}>{chg >= 0 ? '+' : ''}{chg.toFixed(2)}%</span>}
            </span>
          )}
        </div>
        {pane.indicators.map((inst) => {
          const script = scripts.find((s) => s.id === inst.scriptId);
          const onTf = shownOnTf(inst, pane.timeframe);
          const r = onTf ? results[inst.id]?.result : undefined;
          const idx = hoverIndex !== null && r && r.plots[0] && hoverIndex < r.plots[0].data.length ? hoverIndex : (r?.plots[0]?.data.length ?? 1) - 1;
          return (
            <div key={inst.id} className="group pointer-events-auto flex w-fit items-center gap-1.5 rounded px-1 py-0.5 hover:bg-[var(--hover)]">
              {script ? (
                <span className={`${inst.visible && onTf ? 'text-[var(--text)]' : 'text-[var(--muted)]'} ${inst.visible ? '' : 'line-through'}`}>
                  {script.name}
                  {!onTf && (
                    <span className="ml-1 text-[10.5px]" title="Este indicador no se calcula en esta temporalidad (cámbialo en sus ajustes)">
                      · {inst.tfs?.length ? `solo ${inst.tfs.map(tfShortLabel).join(', ')}` : `oculto en ${tfShortLabel(pane.timeframe)}`}
                    </span>
                  )}
                </span>
              ) : (
                <MissingScript scriptId={inst.scriptId} />
              )}
              {r && r.inputs.length > 0 && r.inputs.length <= 6 && (
                <span className="text-[var(--muted)] phone:hidden">{r.inputs.map((i) => String(i.value)).join(', ')}</span>
              )}
              {inst.visible && r?.plots.filter((p) => !p.hidden).slice(0, 4).map((p, k) => {
                const v = p.data[idx];
                return (
                  <span key={k} className="tabular-nums" style={{ color: inst.colors[p.title] ?? p.color }}>
                    {v === null || v === undefined ? '—' : formatPrice(v, p.pane === 'main' ? precision : 2)}
                  </span>
                );
              })}
              {r?.error && (
                <span className="flex items-center gap-0.5 text-[var(--down)]" title={r.error}>
                  <AlertCircle className="h-3 w-3" /> error
                </span>
              )}
              <span className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
                <button className="rounded p-0.5 compact:p-1.5 hover:bg-[var(--hover)]" title={inst.visible ? 'Ocultar' : 'Mostrar'} onClick={() => updateIndicator(paneIndex, inst.id, { visible: !inst.visible })}>
                  {inst.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button className="rounded p-0.5 compact:p-1.5 hover:bg-[var(--hover)]" title="Parámetros y colores" onClick={() => setEditing(inst.id)}>
                  <Settings2 className="h-3.5 w-3.5" />
                </button>
                <button className="rounded p-0.5 compact:p-1.5 hover:bg-[var(--hover)] hover:text-[var(--down)]" title="Eliminar" onClick={() => removeIndicator(paneIndex, inst.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
          );
        })}
      </div>
      {editing && (
        <IndicatorSettingsModal
          paneIndex={paneIndex}
          timeframe={pane.timeframe}
          instance={pane.indicators.find((i) => i.id === editing)}
          result={results[editing]?.result}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

/**
 * Indicador cuyo script no está en este dispositivo. No se borra del gráfico: si existe en otro
 * dispositivo llega con la sincronización, y si es una plantilla se puede restaurar aquí mismo.
 */
function MissingScript({ scriptId }: { scriptId: string }) {
  const tpl = TEMPLATE_SCRIPTS.find((t) => t.id === scriptId);
  if (tpl) {
    return (
      <span className="flex items-center gap-1 text-[var(--muted)]">
        {tpl.name}
        <button
          className="rounded px-1 text-[var(--accent)] hover:underline"
          title="Volver a añadir esta plantilla a tus scripts"
          onClick={() => scriptsStore.set((l) => [...l.filter((s) => s.id !== tpl.id), { ...tpl, updatedAt: Date.now() }])}
        >
          restaurar
        </button>
      </span>
    );
  }
  const builtin = scriptId.startsWith('ind-');
  return (
    <span
      className="flex items-center gap-1 text-[var(--muted)]"
      title={builtin
        ? 'Este indicador es de una versión más nueva de Atalaya. Recarga la página para actualizar.'
        : 'Este script no está en este dispositivo. Si lo tienes en otro, aparecerá al sincronizar con tu cuenta.'}
    >
      <AlertCircle className="h-3 w-3" />
      {builtin ? 'Indicador no disponible · recarga la página' : 'Script no encontrado en este dispositivo'}
    </span>
  );
}
