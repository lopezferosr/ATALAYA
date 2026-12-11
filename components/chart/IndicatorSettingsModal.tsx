'use client';
import { useState } from 'react';
import type { IndicatorInstance, ScriptResult } from '@/types';
import { updateIndicator } from '@/hooks/layoutActions';
import { scriptsStore } from '@/hooks/stores';
import Modal from '@/components/ui/Modal';
import ColorField from '@/components/ui/ColorField';
import Button from '@/components/ui/Button';

interface Props {
  paneIndex: number;
  instance?: IndicatorInstance;
  result?: ScriptResult;
  onClose: () => void;
}

export default function IndicatorSettingsModal({ paneIndex, instance, result, onClose }: Props) {
  const scripts = scriptsStore.use();
  const [params, setParams] = useState<Record<string, number | string | boolean>>(() => {
    const p: Record<string, number | string | boolean> = {};
    result?.inputs.forEach((i) => (p[i.name] = i.value));
    return { ...p, ...(instance?.params ?? {}) };
  });
  const [colors, setColors] = useState<Record<string, string>>(instance?.colors ?? {});
  if (!instance) return null;
  const script = scripts.find((s) => s.id === instance.scriptId);

  const save = () => {
    updateIndicator(paneIndex, instance.id, { params, colors });
    onClose();
  };
  const reset = () => {
    const p: Record<string, number | string | boolean> = {};
    result?.inputs.forEach((i) => (p[i.name] = i.defaultValue));
    setParams(p);
    setColors({});
  };
  const uniquePlots = (result?.plots ?? []).filter((p, i, arr) => arr.findIndex((x) => x.title === p.title) === i);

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
          {(result?.inputs.length ?? 0) === 0 && <p className="text-xs text-[var(--muted)]">Este script no declara inputs. Usa input(&apos;Nombre&apos;, valor) en el código.</p>}
          <div className="space-y-2">
            {result?.inputs.map((inp) => {
              const v = params[inp.name] ?? inp.value;
              return (
                <label key={inp.name} className="flex items-center justify-between gap-3 text-xs">
                  <span>{inp.name}</span>
                  {typeof inp.defaultValue === 'boolean' ? (
                    <input type="checkbox" checked={Boolean(v)} onChange={(e) => setParams({ ...params, [inp.name]: e.target.checked })} className="h-4 w-4 accent-[#2962ff]" />
                  ) : typeof inp.defaultValue === 'number' ? (
                    <input
                      type="number"
                      value={String(v)}
                      step="any"
                      onChange={(e) => setParams({ ...params, [inp.name]: e.target.value === '' ? 0 : Number(e.target.value) })}
                      className="w-28 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-right"
                    />
                  ) : (
                    <input value={String(v)} onChange={(e) => setParams({ ...params, [inp.name]: e.target.value })} className="w-40 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1" />
                  )}
                </label>
              );
            })}
          </div>
        </section>
        <section>
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Estilo</h3>
          {uniquePlots.length === 0 && <p className="text-xs text-[var(--muted)]">Sin plots.</p>}
          {uniquePlots.map((p) => (
            <ColorField key={p.title} label={p.title} value={colors[p.title] ?? p.color} onChange={(c) => setColors({ ...colors, [p.title]: c })} />
          ))}
        </section>
      </div>
    </Modal>
  );
}
