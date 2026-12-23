'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Loader2, MessageSquareText } from 'lucide-react';
import { api } from '@/lib/client';
import { dateTime } from '@/lib/format';
import type { schema } from '@/lib/db/schema-client';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Notice, OriginBadge, Select, Textarea } from '../ui';

type Reply = typeof schema.supportReplies.$inferSelect;
interface Result { intent: string; sentiment?: string; reply: string; needsHuman?: boolean; missingInfo: string[]; origin?: 'ia' | 'plantilla' }

const INTENT: Record<string, string> = {
  estado_pedido: 'Estado del pedido', devolucion: 'Devolución', cambio: 'Cambio', producto_defectuoso: 'Producto defectuoso',
  pregunta_producto: 'Pregunta sobre el producto', envio: 'Envío', pago: 'Pago', cancelacion: 'Cancelación', otro: 'Otro',
};

export function SupportAssistant({ stores, history, ai }: { stores: { id: string; name: string }[]; history: Reply[]; ai: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [storeId, setStoreId] = useState(stores[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);

  async function suggest(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<Result>('/api/support', { body: { message, storeId: storeId || null } });
      setResult(r);
      setDraft(r.reply);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function copy() {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        <Card>
          <CardHeader title="Mensaje del cliente" description={ai ? 'Respuesta redactada con IA usando la FAQ y las políticas de la tienda.' : 'Sin clave de IA: se usan plantillas con tus políticas. Añade la clave en Integraciones para respuestas personalizadas.'} />
          <form onSubmit={suggest} className="space-y-4 p-5">
            <Field label="Tienda">
              <Select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
                <option value="">Sin tienda concreta</option>
                {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Mensaje" hint="No pegues datos de pago. Puedes quitar nombres y direcciones: no hacen falta para sugerir la respuesta.">
              <Textarea rows={6} required minLength={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hola, pedí hace 6 días y todavía no me ha llegado…" />
            </Field>
            {error && <Notice tone="bad">{error}</Notice>}
            <Button type="submit" disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : <MessageSquareText size={15} />} Sugerir respuesta</Button>
          </form>
        </Card>

        {result && (
          <Card className="animate-fade-in">
            <CardHeader
              title="Respuesta sugerida"
              description="Revísala y edítala antes de enviarla desde tu correo o desde Shopify Inbox."
              action={<div className="flex gap-2"><Badge>{INTENT[result.intent] ?? result.intent}</Badge>{result.sentiment === 'molesto' && <Badge tone="warn">Cliente molesto</Badge>}<OriginBadge origin={result.origin} /></div>}
            />
            <div className="space-y-4 p-5">
              {result.needsHuman && <Notice tone="warn">Este caso conviene revisarlo personalmente antes de responder (reclamación, posible incidencia o decisión comercial).</Notice>}
              {result.missingInfo.length > 0 && <Notice>Datos que necesitas antes de enviar: {result.missingInfo.join(', ')}.</Notice>}
              <Textarea rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} />
              <Button variant="secondary" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copiada' : 'Copiar respuesta'}</Button>
            </div>
          </Card>
        )}
      </div>

      <Card className="lg:col-span-2">
        <CardHeader title="Historial" description="Últimas sugerencias generadas" />
        {history.length === 0 ? <EmptyState title="Sin historial" /> : (
          <ul className="max-h-[640px] divide-y divide-line overflow-y-auto">
            {history.map((h) => (
              <li key={h.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-2"><Badge>{INTENT[h.intent ?? 'otro'] ?? h.intent}</Badge><span className="text-xs text-ink-3">{dateTime(h.createdAt)}</span></div>
                <p className="mt-2 line-clamp-2 text-sm text-ink-2">{h.customerMessage}</p>
                <button type="button" className="mt-1 text-xs font-medium text-brand" onClick={() => { setResult({ intent: h.intent ?? 'otro', reply: h.suggestion, missingInfo: [] }); setDraft(h.suggestion); setMessage(h.customerMessage); }}>Ver respuesta</button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
