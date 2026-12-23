'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Boxes, Loader2, RefreshCw } from 'lucide-react';
import { api } from '@/lib/client';
import { dateTime, money } from '@/lib/format';
import type { schema } from '@/lib/db/schema-client';
import { Badge, Button, Card, CardHeader, EmptyState, LinkButton, Notice, Select } from '../ui';

type Order = typeof schema.orders.$inferSelect;
interface Inv { productId: string; product: string; variant: string; sku: string | null; available: number | null; unitCost: number | null; price: number }

export function OrdersView({ orders, connections, storeNames }: { orders: Order[]; connections: { id: string; shopDomain: string }[]; storeNames: Record<string, string> }) {
  const router = useRouter();
  const [conn, setConn] = useState(connections[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [inv, setInv] = useState<Inv[] | null>(null);

  if (!connections.length) {
    return (
      <Card>
        <EmptyState icon={<Boxes size={20} />} title="Conecta tu tienda de Shopify" text="Los pedidos y el inventario se leen de Shopify con permisos de solo lectura." action={<LinkButton href="/integraciones">Conectar Shopify</LinkButton>} />
        <ul className="grid gap-px border-t border-line bg-line sm:grid-cols-3">
          {[
            ['Pedidos', 'Fecha, artículos, estado del pago y del envío, y total de cada pedido.'],
            ['Inventario', 'Unidades disponibles por variante, con aviso cuando quedan pocas.'],
            ['Origen de cada venta', 'De qué anuncio o canal viene, para saber cuál te da dinero.'],
          ].map(([title, text]) => (
            <li key={title} className="bg-white p-5"><p className="text-sm font-medium">{title}</p><p className="mt-1 text-[13px] text-ink-3">{text}</p></li>
          ))}
        </ul>
      </Card>
    );
  }

  async function sync() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ synced: number }>('/api/shopify/sync', { body: { connectionId: conn, days: 90 } });
      setMsg({ tone: 'ok', text: `${r.synced} pedidos sincronizados` });
      router.refresh();
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    }
    setBusy(false);
  }

  async function loadInventory() {
    setBusy(true);
    try {
      setInv(await api<Inv[]>(`/api/shopify/inventory?connectionId=${conn}`));
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    }
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={conn} onChange={(e) => setConn(e.target.value)} className="w-auto">{connections.map((c) => <option key={c.id} value={c.id}>{c.shopDomain}</option>)}</Select>
        <Button onClick={sync} disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Sincronizar pedidos (90 días)</Button>
        <Button variant="secondary" onClick={loadInventory} disabled={busy}>Ver inventario</Button>
        {msg && <Notice tone={msg.tone} className="py-1.5">{msg.text}</Notice>}
      </div>

      {inv && (
        <Card>
          <CardHeader title="Inventario en Shopify" description="Productos creados por la plataforma (etiqueta atalaya-commerce)." action={<Badge tone="ok">Real</Badge>} />
          {inv.length === 0 ? <p className="p-5 text-sm text-ink-3">No hay productos de la plataforma en esta tienda.</p> : (
            <table className="tabular w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Producto</th><th className="font-medium">Variante</th><th className="font-medium">SKU</th><th className="font-medium">Precio</th><th className="font-medium">Coste</th><th className="px-5 text-right font-medium">Disponible</th></tr></thead>
              <tbody className="divide-y divide-line">
                {inv.map((r, i) => (
                  <tr key={i}><td className="px-5 py-2">{r.product}</td><td className="text-ink-2">{r.variant}</td><td className="text-ink-3">{r.sku ?? '—'}</td><td>{money(r.price)}</td><td>{r.unitCost != null ? money(r.unitCost) : '—'}</td>
                    <td className="px-5 text-right">{r.available == null ? '—' : <Badge tone={r.available <= 0 ? 'bad' : r.available < 10 ? 'warn' : 'ok'}>{r.available}</Badge>}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <Card>
        <CardHeader title="Pedidos" description={`${orders.length} pedidos sincronizados`} action={<Badge tone="ok">Real</Badge>} />
        {orders.length === 0 ? <EmptyState title="Sin pedidos sincronizados" text="Pulsa «Sincronizar pedidos» para traerlos desde Shopify." /> : (
          <table className="tabular w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Pedido</th><th className="font-medium">Fecha</th><th className="font-medium">Tienda</th><th className="font-medium">Artículos</th><th className="font-medium">Pago</th><th className="font-medium">Envío</th><th className="px-5 text-right font-medium">Total</th></tr></thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-5 py-2.5 font-medium">{o.name}</td>
                  <td className="text-ink-2">{dateTime(o.createdAt)}</td>
                  <td className="text-ink-2">{o.storeId ? storeNames[o.storeId] ?? '—' : '—'}</td>
                  <td>{o.itemsCount}</td>
                  <td><Badge tone={o.financialStatus === 'PAID' ? 'ok' : o.financialStatus?.includes('REFUND') ? 'bad' : 'neutral'}>{o.financialStatus ?? '—'}</Badge></td>
                  <td><Badge tone={o.fulfillmentStatus === 'FULFILLED' ? 'ok' : 'warn'}>{o.fulfillmentStatus ?? '—'}</Badge></td>
                  <td className="px-5 text-right">{money(o.total, o.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
