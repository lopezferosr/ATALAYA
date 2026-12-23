'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/client';
import { money } from '@/lib/format';
import { AD_CHANNELS, channelLabel } from '@/lib/channels';
import type { schema } from '@/lib/db/schema-client';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Notice, Select } from '../ui';

type Expense = typeof schema.expenses.$inferSelect;
const CATEGORIES = ['Publicidad', 'Apps y software', 'Plan de Shopify', 'Muestras y stock', 'Diseño y contenido', 'Logística', 'Otros'];

export function ExpensesManager({ expenses, stores, currency }: { expenses: Expense[]; stores: { id: string; name: string }[]; currency: string }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ category: CATEGORIES[0], description: '', amount: '', date: today, storeId: '', recurring: false, channel: 'tiktok' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const names = Object.fromEntries(stores.map((s) => [s.id, s.name]));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/expenses', { body: { ...form, amount: Number(form.amount), storeId: form.storeId || null, description: form.description || null, channel: form.category === 'Publicidad' ? form.channel : null } });
      setForm({ ...form, description: '', amount: '' });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function remove(id: string) {
    await api(`/api/expenses/${id}`, { method: 'DELETE' });
    router.refresh();
  }

  return (
    <Card className="mt-6">
      <CardHeader title="Gastos" description="Anota lo que pagas (publicidad por canal y tienda, apps, muestras…). Son datos reales tuyos: entran en el beneficio y en la rentabilidad de la publicidad." />
      <form onSubmit={add} className="grid gap-3 border-b border-line p-5 sm:grid-cols-2 lg:grid-cols-6">
        <Field label="Categoría"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        {form.category === 'Publicidad' && (
          <Field label="Canal"><Select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>{AD_CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
        )}
        <Field label="Descripción" className={form.category === 'Publicidad' ? '' : 'lg:col-span-2'}><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Ej.: campaña de prueba TikTok" /></Field>
        <Field label={`Importe (${currency})`}><Input type="number" min="0.01" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="Fecha"><Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        <Field label="Tienda"><Select value={form.storeId} onChange={(e) => setForm({ ...form, storeId: e.target.value })}><option value="">General</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <label className="flex items-center gap-2 text-sm text-ink-2 lg:col-span-5"><input type="checkbox" checked={form.recurring} onChange={(e) => setForm({ ...form, recurring: e.target.checked })} /> Gasto mensual recurrente (cuenta como coste fijo)</label>
        <Button type="submit" disabled={busy}><Plus size={15} /> Añadir gasto</Button>
        {error && <Notice tone="bad" className="sm:col-span-2 lg:col-span-6">{error}</Notice>}
      </form>
      {expenses.length === 0 ? (
        <EmptyState title="Sin gastos registrados" text="Los gastos que añadas aparecerán aquí." />
      ) : (
        <table className="tabular w-full text-sm">
          <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Fecha</th><th className="font-medium">Categoría</th><th className="font-medium">Descripción</th><th className="font-medium">Tienda</th><th className="font-medium">Importe</th><th className="px-5" /></tr></thead>
          <tbody className="divide-y divide-line">
            {expenses.map((e) => (
              <tr key={e.id}>
                <td className="px-5 py-2.5 text-ink-2">{e.date}</td>
                <td>{e.category}{e.channel ? <span className="text-ink-3"> · {channelLabel(e.channel)}</span> : null} {e.recurring && <Badge tone="brand">Mensual</Badge>}</td>
                <td className="text-ink-2">{e.description ?? '—'}</td>
                <td className="text-ink-2">{e.storeId ? names[e.storeId] ?? '—' : 'General'}</td>
                <td>{money(e.amount, currency)}</td>
                <td className="px-5 text-right"><button type="button" onClick={() => remove(e.id)} className="text-ink-3 hover:text-bad" aria-label="Eliminar gasto"><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
