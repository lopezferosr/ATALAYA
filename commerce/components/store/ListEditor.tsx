'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button, Input, Textarea } from '../ui';

export interface FieldDef<T> {
  key: keyof T & string;
  label: string;
  multiline?: boolean;
  type?: 'text' | 'number' | 'select';
  options?: { value: string; label: string }[];
  width?: string;
}

/** Editor genérico de listas (beneficios, FAQ, pasos, packs…). */
export function ListEditor<T extends Record<string, unknown>>({ items, fields, onChange, newItem, addLabel = 'Añadir', max = 20 }: { items: T[]; fields: FieldDef<T>[]; onChange: (items: T[]) => void; newItem: () => T; addLabel?: string; max?: number }) {
  const set = (i: number, key: keyof T, value: unknown) => onChange(items.map((it, j) => (j === i ? { ...it, [key]: value } : it)));
  const move = (i: number, d: number) => {
    const next = [...items];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div className="space-y-2.5">
      {items.map((item, i) => (
        <div key={i} className="group flex gap-2 rounded-lg border border-line bg-white p-3">
          <div className="grid flex-1 gap-2" style={{ gridTemplateColumns: fields.map((f) => f.width ?? '1fr').join(' ') }}>
            {fields.map((f) =>
              f.multiline ? (
                <Textarea key={f.key} aria-label={f.label} placeholder={f.label} rows={2} value={String(item[f.key] ?? '')} onChange={(e) => set(i, f.key, e.target.value)} />
              ) : f.type === 'select' ? (
                <select key={f.key} aria-label={f.label} className="h-9 rounded-lg border border-line bg-white px-2 text-sm" value={String(item[f.key] ?? '')} onChange={(e) => set(i, f.key, e.target.value)}>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <Input key={f.key} aria-label={f.label} placeholder={f.label} type={f.type === 'number' ? 'number' : 'text'} value={String(item[f.key] ?? '')} onChange={(e) => set(i, f.key, f.type === 'number' ? Number(e.target.value) : e.target.value)} />
              ),
            )}
          </div>
          <div className="flex flex-col gap-1 opacity-60 transition group-hover:opacity-100">
            <button type="button" className="rounded p-1 hover:bg-canvas disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp size={14} /></button>
            <button type="button" className="rounded p-1 hover:bg-canvas disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Bajar"><ArrowDown size={14} /></button>
            <button type="button" className="rounded p-1 text-bad hover:bg-red-50" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Eliminar"><Trash2 size={14} /></button>
          </div>
        </div>
      ))}
      {items.length < max && (
        <Button type="button" variant="secondary" onClick={() => onChange([...items, newItem()])}><Plus size={14} /> {addLabel}</Button>
      )}
    </div>
  );
}
