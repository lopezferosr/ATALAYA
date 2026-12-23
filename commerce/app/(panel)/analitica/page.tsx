import Link from 'next/link';
import { getDb, schema } from '@/lib/db';
import { getMetrics } from '@/lib/server/metrics';
import { fetchConversion } from '@/lib/server/shopify/sync';
import { getAdPerformance } from '@/lib/server/performance';
import { channelLabel } from '@/lib/channels';
import { round2 } from '@/lib/finance';
import { desc, gte } from 'drizzle-orm';
import { VERDICT_UI } from '@/components/AdPerformance';
import { money, pct, roasFmt } from '@/lib/format';
import { STATUS_LABEL, type StoreStatus } from '@/lib/types';
import { Badge, Card, CardHeader, EmptyState, Notice, PageHeader, Stat, cx } from '@/components/ui';
import { Forecast } from '@/components/Forecast';
import { RevenueChart } from '@/components/RevenueChart';

export const metadata = { title: 'Analítica' };
const PERIODS = [7, 30, 90];

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const sp = await searchParams;
  const days = PERIODS.includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const db = await getDb();
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const [m, connections, perf, periodOrders, stores] = await Promise.all([
    getMetrics(days),
    db.select().from(schema.shopifyConnections),
    getAdPerformance(days),
    db.select({ channel: schema.orders.channel, total: schema.orders.total, refunded: schema.orders.refunded }).from(schema.orders).where(gte(schema.orders.createdAt, since)),
    db.select({ id: schema.stores.id, name: schema.stores.name, pricing: schema.stores.pricing }).from(schema.stores).orderBy(desc(schema.stores.updatedAt)),
  ]);
  const byChannel = new Map<string, { orders: number; revenue: number }>();
  for (const o of periodOrders) {
    const k = o.channel ?? 'sin_atribuir';
    const cur = byChannel.get(k) ?? { orders: 0, revenue: 0 };
    cur.orders++;
    cur.revenue = round2(cur.revenue + o.total - o.refunded);
    byChannel.set(k, cur);
  }
  const channelRows = [...byChannel.entries()].sort((a, b) => b[1].revenue - a[1].revenue);
  const conversions = await Promise.all(connections.map(async (c) => ({ shop: c.shopDomain, data: await fetchConversion(c.id, days) })));
  const c = m.currency;
  const totalSessions = conversions.reduce((a, x) => a + (x.data?.sessions ?? 0), 0);
  const conv = totalSessions > 0 ? (m.real.orders / totalSessions) * 100 : null;

  return (
    <>
      <PageHeader
        title="Analítica"
        description="Métricas reales de Shopify. Las sesiones y la conversión salen de los informes de Shopify (ShopifyQL) cuando tu plan los incluye."
        action={
          <div className="flex rounded-lg border border-line bg-white p-0.5 text-sm">
            {PERIODS.map((p) => (
              <Link key={p} href={`/analitica?dias=${p}`} className={cx('rounded-md px-3 py-1.5', p === days ? 'bg-ink text-white' : 'text-ink-2 hover:text-ink')}>{p} días</Link>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Pedidos" kind="real" value={m.real.orders} hint={`${m.real.units} unidades`} />
        <Stat label="Ingresos" kind="real" value={money(m.real.revenue, c)} />
        <Stat label="Ticket medio" kind="real" value={money(m.real.aov, c)} />
        <Stat label="Tasa de conversión" kind="real" value={conv == null ? '—' : pct(conv)} hint={totalSessions ? `${totalSessions.toLocaleString('es-ES')} sesiones` : 'Sin datos de sesiones'} />
      </div>

      {!m.real.hasOrders && <Forecast stores={stores} className="mt-6" />}

      {m.real.hasOrders && <Card className="mt-6">
        <CardHeader title="Ingresos por día" description={`Últimos ${days} días`} action={<Badge tone="ok">Real</Badge>} />
        <div className="p-5"><RevenueChart data={m.byDay} currency={c} /></div>
      </Card>}

      <Card className="mt-6">
        <CardHeader title="Rentabilidad de la publicidad" description="Gasto en anuncios que registras en Finanzas frente a pedidos reales. El CPA y el ROAS de equilibrio salen de los costes de cada tienda." action={<Badge tone="ok">Real</Badge>} />
        {perf.length === 0 ? (
          <EmptyState title="Sin gasto en publicidad registrado" text="Registra lo que inviertes en cada canal (Finanzas → Gastos → Publicidad) para saber qué escalar y qué pausar." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabular w-full min-w-[860px] text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Tienda</th><th className="font-medium">Gasto</th><th className="font-medium">Pedidos</th><th className="font-medium">Ingresos</th><th className="font-medium">CPA real / máx.</th><th className="font-medium">ROAS real / equilibrio</th><th className="px-5 text-right font-medium">Decisión</th></tr></thead>
              <tbody className="divide-y divide-line">
                {perf.map((p) => {
                  const v = VERDICT_UI[p.verdict];
                  return (
                    <tr key={p.storeId ?? 'none'}>
                      <td className="px-5 py-2.5 font-medium">{p.storeId ? <Link href={`/tiendas/${p.storeId}?tab=lanzamiento`} className="hover:text-brand">{p.name}</Link> : <span className="text-ink-3">{p.name}</span>}</td>
                      <td>{money(p.spend, p.currency)}</td>
                      <td>{p.orders}</td>
                      <td>{money(p.revenue, p.currency)}</td>
                      <td className={p.cpa != null && p.maxCpa != null && p.cpa > p.maxCpa ? 'text-bad' : ''}>{p.cpa != null ? money(p.cpa, p.currency) : '—'}<span className="text-ink-3"> / {p.maxCpa != null ? money(p.maxCpa, p.currency) : '—'}</span></td>
                      <td className={p.roas != null && p.breakEvenRoas != null && p.roas < p.breakEvenRoas ? 'text-bad' : ''}>{roasFmt(p.roas)}<span className="text-ink-3"> / {roasFmt(p.breakEvenRoas)}</span></td>
                      <td className="px-5 text-right"><Badge tone={v.tone} title={v.text}>{v.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Ventas por canal" description="Según la última visita antes de comprar (atribución de Shopify). Usa los enlaces con UTM de la pestaña Marketing." action={<Badge tone="ok">Real</Badge>} />
          {channelRows.length === 0 ? <p className="p-5 text-sm text-ink-3">Sin pedidos en este periodo.</p> : (
            <table className="tabular w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Canal</th><th className="font-medium">Pedidos</th><th className="px-5 text-right font-medium">Ingresos</th></tr></thead>
              <tbody className="divide-y divide-line">
                {channelRows.map(([k, v]) => (
                  <tr key={k}><td className="px-5 py-2.5">{k === 'sin_atribuir' ? <span className="text-ink-3">Sin atribuir</span> : channelLabel(k)}</td><td>{v.orders}</td><td className="px-5 text-right">{money(v.revenue, c)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card>
          <CardHeader title="Por tienda" description="Ingresos y pedidos de cada marca" />
          {m.byStore.length === 0 ? <p className="p-5 text-sm text-ink-3">Sin datos.</p> : (
            <table className="tabular w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Tienda</th><th className="font-medium">Pedidos</th><th className="font-medium">Ingresos</th><th className="px-5 text-right font-medium">Ticket medio</th></tr></thead>
              <tbody className="divide-y divide-line">
                {m.byStore.map((s) => (
                  <tr key={s.storeId ?? 'otros'}><td className="px-5 py-2.5 font-medium">{s.name}</td><td>{s.orders}</td><td>{money(s.revenue, c)}</td><td className="px-5 text-right">{money(s.orders ? s.revenue / s.orders : 0, c)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card>
          <CardHeader title="Tráfico y conversión" description="Por tienda de Shopify conectada" />
          <div className="divide-y divide-line">
            {conversions.length === 0 && <p className="p-5 text-sm text-ink-3">No hay tiendas de Shopify conectadas. <Link href="/integraciones" className="text-brand">Conectar</Link></p>}
            {conversions.map((x) => (
              <div key={x.shop} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="font-medium">{x.shop}</span>
                {x.data ? <span className="tabular text-ink-2">{x.data.sessions.toLocaleString('es-ES')} sesiones · conversión {pct(x.data.conversionRate)}</span> : <Badge>No disponible</Badge>}
              </div>
            ))}
          </div>
          {conversions.some((x) => !x.data) && (
            <div className="p-5 pt-0"><Notice>Si aparece «No disponible», tu plan de Shopify no ofrece estos informes, la tienda aún no tiene tráfico o falta el permiso read_reports. No mostramos cifras inventadas.</Notice></div>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Estado de las tiendas" />
        <div className="flex flex-wrap gap-3 p-5">
          {Object.keys(m.storesByStatus).length === 0 ? <p className="text-sm text-ink-3">Aún no hay tiendas.</p> : Object.entries(m.storesByStatus).map(([k, v]) => (
            <span key={k} className="rounded-lg border border-line px-3 py-2 text-sm"><span className="tabular font-semibold">{v}</span> <span className="text-ink-2">{STATUS_LABEL[k as StoreStatus] ?? k}</span></span>
          ))}
        </div>
      </Card>
    </>
  );
}
