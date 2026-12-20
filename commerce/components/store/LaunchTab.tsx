'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, ExternalLink, Loader2, Rocket } from 'lucide-react';
import { api } from '@/lib/client';
import { money, roasFmt } from '@/lib/format';
import { shopifyAdminUrl, type LaunchItem } from '@/lib/launch';
import { channelLabel } from '@/lib/channels';
import type { Viability } from '@/lib/viability';
import { Badge, Card, CardHeader, Notice, cx } from '../ui';
import type { TabProps } from './StoreWorkspace';
import { ViabilityCard } from './ViabilityCard';
import { AdPerformanceSummary, type StorePerfView } from '../AdPerformance';

interface LaunchData {
  items: LaunchItem[];
  progress: { done: number; total: number; pct: number };
  viability: Viability | null;
  performance: StorePerfView | null;
  shopDomain: string | null;
}

const GROUPS: LaunchItem['group'][] = ['Tienda', 'Shopify', 'Captación'];

export function LaunchTab({ store }: TabProps) {
  const [data, setData] = useState<LaunchData | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<LaunchData>(`/api/stores/${store.id}/launch`).then(setData, (e) => setError((e as Error).message));
  }, [store.id, store.status, store.updatedAt]);

  async function toggle(item: LaunchItem) {
    if (item.auto) return;
    setBusy(item.id);
    try {
      setData(await api<LaunchData>(`/api/stores/${store.id}/launch`, { method: 'PUT', body: { item: item.id, done: !item.done } }));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <p className="flex items-center gap-2 text-sm text-ink-3"><Loader2 size={15} className="animate-spin" /> Cargando…</p>;
  const next = data.items.find((i) => !i.done);

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-brand-soft text-brand"><Rocket size={18} /></div>
            <div>
              <h2 className="font-semibold">Camino a la primera venta</h2>
              <p className="text-sm text-ink-3">{data.progress.done} de {data.progress.total} pasos completados{next ? <> · Siguiente: <strong className="text-ink">{next.title}</strong></> : ' · ¡Todo listo!'}</p>
            </div>
          </div>
          <span className="tabular text-2xl font-semibold">{data.progress.pct} %</span>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/[.06]" role="progressbar" aria-valuenow={data.progress.pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${data.progress.pct}%` }} />
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          {GROUPS.map((g) => (
            <Card key={g}>
              <CardHeader title={g === 'Tienda' ? 'Tienda lista para vender' : g === 'Shopify' ? 'Configuración en Shopify' : 'Captación de clientes'} />
              <ul className="divide-y divide-line">
                {data.items.filter((i) => i.group === g).map((i) => (
                  <li key={i.id} className={cx('flex items-start gap-3 px-5 py-3.5', next?.id === i.id && 'bg-brand-soft/40')}>
                    <button
                      type="button"
                      onClick={() => toggle(i)}
                      disabled={i.auto || busy === i.id}
                      aria-pressed={i.done}
                      aria-label={i.auto ? `${i.title}: se comprueba automáticamente` : `Marcar «${i.title}» como ${i.done ? 'pendiente' : 'hecho'}`}
                      className={cx('mt-0.5 shrink-0', !i.auto && 'cursor-pointer hover:opacity-80')}
                    >
                      {busy === i.id ? <Loader2 size={18} className="animate-spin text-ink-3" /> : i.done ? <CheckCircle2 size={18} className="text-ok" /> : <Circle size={18} className="text-ink-3" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={cx('text-sm font-medium', i.done && 'text-ink-2')}>{i.title}</p>
                      <p className="text-xs text-ink-3">{i.help}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {i.auto ? <Badge>Automático</Badge> : null}
                      {i.adminPath && data.shopDomain && (
                        <a href={shopifyAdminUrl(data.shopDomain, i.adminPath)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-brand">Abrir en Shopify <ExternalLink size={11} /></a>
                      )}
                      {i.link && !i.done && <Link href={i.link.href} className="text-xs font-medium text-brand">{i.link.label}</Link>}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>

        <div className="space-y-6">
          <ViabilityCard v={data.viability} compact />
          <Card>
            <CardHeader title="Rentabilidad de la publicidad" description="Últimos 30 días: gasto que registras frente a pedidos reales de Shopify." action={<Badge tone="ok">Real</Badge>} />
            <div className="p-5">
              {data.performance && (data.performance.spend > 0 || data.performance.orders > 0) ? (
                <AdPerformanceSummary p={data.performance} />
              ) : (
                <p className="text-sm text-ink-3">Cuando registres gasto en anuncios para esta tienda (Finanzas → Gastos → Publicidad) y entren pedidos, verás aquí el CPA y el ROAS reales y si conviene escalar o pausar.</p>
              )}
              {data.performance?.channels.length ? (
                <table className="tabular mt-4 w-full text-xs">
                  <thead><tr className="text-left text-ink-3"><th className="py-1 font-medium">Canal</th><th className="font-medium">Gasto</th><th className="font-medium">Pedidos</th><th className="text-right font-medium">ROAS</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {data.performance.channels.map((c) => (
                      <tr key={c.channel}><td className="py-1.5">{c.channel === 'sin_canal' ? 'Sin canal' : channelLabel(c.channel)}</td><td>{money(c.spend, data.performance!.currency)}</td><td>{c.orders}</td><td className="text-right">{roasFmt(c.roas)}</td></tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
