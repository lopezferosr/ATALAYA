'use client';
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { PaneState, ScriptSize, ScriptTable } from '@/types';
import type { LocalResult } from '@/hooks/useIndicatorEngine';
import type { ChartRefs } from './chartRefs';
import { useCompact } from '@/hooks/useMedia';

const SIZE_PX: Record<ScriptSize, number> = { tiny: 9.5, small: 11, normal: 12.5, large: 14, huge: 17, auto: 11 };

interface Props {
  pane: PaneState;
  results: Record<string, LocalResult>;
  refs: ChartRefs;
}

/**
 * Paneles de los scripts (table.new): se dibujan en HTML encima del gráfico,
 * en la esquina que pida el script. Se pueden plegar tocando la cabecera
 * (en el móvil empiezan plegados para no tapar las velas).
 */
export default function ScriptTables({ pane, results, refs }: Props) {
  const compact = useCompact();
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [inset, setInset] = useState({ right: 64, bottom: 28 });

  useEffect(() => {
    const chart = refs.chart;
    if (!chart) return;
    try {
      const right = chart.priceScale('right').width();
      const bottom = chart.timeScale().height();
      setInset((p) => (p.right === right && p.bottom === bottom ? p : { right, bottom }));
    } catch {
      /* gráfico aún sin dimensiones */
    }
  }, [results, refs]);

  const items: { key: string; t: ScriptTable }[] = [];
  for (const inst of pane.indicators) {
    if (!inst.visible) continue;
    results[inst.id]?.result.tables?.forEach((t, k) => items.push({ key: `${inst.id}:${k}`, t }));
  }
  if (items.length === 0) return null;

  // varios paneles en la misma esquina se apilan
  const byPos = new Map<string, typeof items>();
  items.forEach((it) => byPos.set(it.t.position, [...(byPos.get(it.t.position) ?? []), it]));

  return (
    <>
      {[...byPos.entries()].map(([pos, list]) => {
        const [v, h] = pos.split('_');
        const style: React.CSSProperties = { maxWidth: `calc(100% - ${inset.right + 16}px)` };
        if (v === 'top') style.top = h === 'left' ? 64 : 6;
        else if (v === 'bottom') style.bottom = inset.bottom + 6;
        else style.top = '40%';
        if (h === 'left') style.left = 8;
        else if (h === 'right') style.right = inset.right + 6;
        else { style.left = '50%'; style.transform = 'translateX(-50%)'; }
        return (
          <div key={pos} className="pointer-events-none absolute z-10 flex flex-col gap-1.5" style={style}>
            {list.map(({ key, t }) => {
              const collapsed = toggled[key] ?? compact;
              const rows = collapsed ? t.rows.slice(0, 1) : t.rows;
              return (
                <div
                  key={key}
                  className="pointer-events-auto max-h-[70vh] overflow-auto rounded-md shadow-sm backdrop-blur-sm"
                  style={{ background: t.bgColor ?? 'rgba(20,23,31,0.85)', border: `1px solid ${t.frameColor ?? 'rgba(120,123,134,0.35)'}` }}
                >
                  <table className="border-collapse leading-tight">
                    <tbody>
                      {rows.map((row, r) => (
                        <tr
                          key={r}
                          onClick={r === 0 ? () => setToggled((s) => ({ ...s, [key]: !collapsed })) : undefined}
                          className={r === 0 ? 'cursor-pointer select-none' : ''}
                          title={r === 0 ? (collapsed ? 'Desplegar panel' : 'Plegar panel') : undefined}
                        >
                          {row.map((c, k) => (
                            <td
                              key={k}
                              className="whitespace-nowrap px-1.5 py-[2px]"
                              style={{
                                color: c?.color ?? '#d1d4dc',
                                background: c?.bg ?? undefined,
                                fontSize: SIZE_PX[c?.size ?? 'small'],
                                textAlign: c?.align ?? (k === 0 ? 'left' : 'right'),
                              }}
                            >
                              {c?.text ?? ''}
                              {r === 0 && k === row.length - 1 && (
                                collapsed
                                  ? <ChevronDown className="ml-1 inline h-3 w-3 opacity-70" />
                                  : <ChevronUp className="ml-1 inline h-3 w-3 opacity-70" />
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
