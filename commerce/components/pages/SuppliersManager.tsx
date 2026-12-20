'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Star, Trash2, Truck } from 'lucide-react';
import { api } from '@/lib/client';
import type { schema } from '@/lib/db/schema-client';
import { Button, Card, CardHeader, EmptyState, Field, Input, Notice, Textarea } from '../ui';

type Supplier = typeof schema.suppliers.$inferSelect;
type Form = Record<'name' | 'contactName' | 'email' | 'phone' | 'website' | 'country' | 'leadTimeDays' | 'shippingDays' | 'minOrderQty' | 'rating' | 'notes', string>;

const EMPTY: Form = { name: '', contactName: '', email: '', phone: '', website: '', country: '', leadTimeDays: '', shippingDays: '', minOrderQty: '', rating: '', notes: '' };

function toForm(s: Supplier): Form {
  const out = { ...EMPTY };
  for (const k of Object.keys(EMPTY) as (keyof Form)[]) out[k] = s[k] == null ? '' : String(s[k]);
  return out;
}

function toPayload(f: Form) {
  const num = (v: string) => (v.trim() === '' ? null : Math.round(Number(v)));
  const str = (v: string) => (v.trim() === '' ? null : v.trim());
  return {
    name: f.name.trim(), contactName: str(f.contactName), email: str(f.email), phone: str(f.phone), website: str(f.website), country: str(f.country),
    leadTimeDays: num(f.leadTimeDays), shippingDays: num(f.shippingDays), minOrderQty: num(f.minOrderQty), rating: num(f.rating), notes: str(f.notes),
  };
}

export function SuppliersManager({ suppliers, stores }: { suppliers: Supplier[]; stores: { id: string; name: string; supplierId: string | null }[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | 'new' | null>(suppliers.length ? null : 'new');
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function open(s?: Supplier) {
    setForm(s ? toForm(s) : EMPTY);
    setEditing(s ? s.id : 'new');
    setError(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (editing === 'new') await api('/api/suppliers', { body: toPayload(form) });
      else await api(`/api/suppliers/${editing}`, { method: 'PUT', body: toPayload(form) });
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function remove(id: string) {
    await api(`/api/suppliers/${id}`, { method: 'DELETE' });
    router.refresh();
  }

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-6">
      {editing ? (
        <Card>
          <CardHeader title={editing === 'new' ? 'Nuevo proveedor' : 'Editar proveedor'} />
          <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nombre *"><Input required value={form.name} onChange={set('name')} /></Field>
            <Field label="Persona de contacto"><Input value={form.contactName} onChange={set('contactName')} /></Field>
            <Field label="País"><Input value={form.country} onChange={set('country')} /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={set('email')} /></Field>
            <Field label="Teléfono"><Input value={form.phone} onChange={set('phone')} /></Field>
            <Field label="Web"><Input type="url" value={form.website} onChange={set('website')} placeholder="https://" /></Field>
            <Field label="Días de preparación"><Input type="number" min="0" value={form.leadTimeDays} onChange={set('leadTimeDays')} /></Field>
            <Field label="Días de envío"><Input type="number" min="0" value={form.shippingDays} onChange={set('shippingDays')} /></Field>
            <Field label="Pedido mínimo (uds.)"><Input type="number" min="0" value={form.minOrderQty} onChange={set('minOrderQty')} /></Field>
            <Field label="Valoración (1–5)"><Input type="number" min="1" max="5" value={form.rating} onChange={set('rating')} /></Field>
            <Field label="Notas" className="sm:col-span-2"><Textarea rows={3} value={form.notes} onChange={set('notes')} placeholder="Condiciones, calidad de muestras, incidencias…" /></Field>
            {error && <Notice tone="bad" className="sm:col-span-2 lg:col-span-3">{error}</Notice>}
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={busy}>Guardar</Button>
              {suppliers.length > 0 && <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>}
            </div>
          </form>
        </Card>
      ) : (
        <Button onClick={() => open()}><Plus size={15} /> Añadir proveedor</Button>
      )}

      {suppliers.length === 0 ? (
        <Card><EmptyState icon={<Truck size={20} />} title="Sin proveedores" text="Registra a tus proveedores para controlar plazos y costes." /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {suppliers.map((s) => {
            const linked = stores.filter((st) => st.supplierId === s.id);
            return (
              <Card key={s.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{s.name}</p>
                    <p className="truncate text-xs text-ink-3">{[s.country, s.contactName].filter(Boolean).join(' · ') || 'Sin datos de contacto'}</p>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => open(s)} className="rounded p-1 text-ink-3 hover:text-ink" aria-label="Editar"><Pencil size={15} /></button>
                    <button type="button" onClick={() => remove(s.id)} className="rounded p-1 text-ink-3 hover:text-bad" aria-label="Eliminar"><Trash2 size={15} /></button>
                  </div>
                </div>
                <dl className="tabular mt-4 grid grid-cols-3 gap-2 text-xs">
                  <div><dt className="text-ink-3">Preparación</dt><dd className="font-medium">{s.leadTimeDays != null ? `${s.leadTimeDays} d` : '—'}</dd></div>
                  <div><dt className="text-ink-3">Envío</dt><dd className="font-medium">{s.shippingDays != null ? `${s.shippingDays} d` : '—'}</dd></div>
                  <div><dt className="text-ink-3">Mínimo</dt><dd className="font-medium">{s.minOrderQty ?? '—'}</dd></div>
                </dl>
                {s.rating ? <p className="mt-3 flex gap-0.5 text-warn" aria-label={`${s.rating} de 5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={13} fill={i < s.rating! ? 'currentColor' : 'none'} />)}</p> : null}
                {(s.email || s.phone || s.website) && (
                  <p className="mt-3 space-x-3 text-xs">
                    {s.email && <a className="text-brand" href={`mailto:${s.email}`}>{s.email}</a>}
                    {s.phone && <span className="text-ink-2">{s.phone}</span>}
                    {s.website && /^https?:\/\//.test(s.website) && <a className="text-brand" href={s.website} target="_blank" rel="noopener noreferrer">Web</a>}
                  </p>
                )}
                {s.notes && <p className="mt-3 line-clamp-3 text-xs text-ink-2">{s.notes}</p>}
                <p className="mt-3 text-xs text-ink-3">{linked.length ? `Tiendas: ${linked.map((l) => l.name).join(', ')}` : 'Sin tiendas asignadas'}</p>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
