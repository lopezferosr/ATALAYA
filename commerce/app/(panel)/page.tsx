import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { getDb, schema } from '@/lib/db';
import { getMetrics } from '@/lib/server/metrics';
import { TASK_LABEL } from '@/lib/server/tasks';
import { dateTime, money, pct } from '@/lib/format';
import { Badge, Card, CardHeader, LinkButton, PageHeader, Stat } from '@/components/ui';
import { RevenueChart } from '@/components/RevenueChart';
import { QuickCreate } from '@/components/QuickCreate';
import { Forecast } from '@/components/Forecast';
import { NextSteps, type Step } from '@/components/NextSteps';
import { StoreCard } from '@/components/StoreCard';
import { breakEvenOrders, unitEconomics } from '@/lib/finance';
import { getBusinessInfo, missingBusinessFields } from '@/lib/server/settings';

export const metadata = { title: 'Panel' };

export default async function Dashboard() {
  const db = await getDb();
  const [m, stores, tasks, connections, biz] = await Promise.all([
    getMetrics(30),
    db.select().from(schema.stores).orderBy(desc(schema.stores.updatedAt)).limit(6),
    db.select().from(schema.tasks).orderBy(desc(schema.tasks.startedAt)).limit(8),
    db.select({ id: schema.shopifyConnections.id }).from(schema.shopifyConnections).limit(1),
    getBusinessInfo(),
  ]);
  const c = m.currency;
  // La guía sigue la tienda más avanzada en la que se ha trabajado hace menos.
  const store = stores.find((s) => s.brand && s.content) ?? stores[0];
  const base = store ? `/tiendas/${store.id}` : '/tiendas/nueva';
  const missing = missingBusinessFields(biz);
  const uploaded = !!store?.shopifyProductId;
  const steps: Step[] = [
    { title: 'Crea tu tienda', text: 'Pega un enlace y se generan marca, textos, precio y plan de anuncios.', done: !!(store?.brand && store.content && store.marketing), href: base, cta: 'Crear tienda' },
    { title: 'Completa los datos de tu negocio', text: missing.length ? `Falta: ${missing.join(', ').toLowerCase()}.` : 'Ya aparecen en tus páginas legales.', done: missing.length === 0, href: '/integraciones#negocio', cta: 'Completar datos' },
    { title: 'Añade tus fotos', text: 'Propias o con permiso del proveedor. Mientras tanto se usan ilustraciones.', done: !!store?.product?.images.some((i) => i.authorized), href: `${base}?tab=producto`, cta: 'Añadir fotos' },
    { title: 'Conecta Shopify', text: 'Necesitas una cuenta de Shopify. La conexión se hace una sola vez.', done: connections.length > 0, href: '/integraciones', cta: 'Conectar' },
    { title: 'Sube el borrador', text: 'Se crean el producto, las páginas y el tema, sin hacerlos públicos.', done: uploaded, href: `${base}?tab=publicar`, cta: 'Preparar subida' },
    { title: 'Publica y consigue la primera venta', text: 'Tú das el visto bueno final. Después, sigue la lista de Lanzamiento.', done: m.real.hasOrders, href: `${base}?tab=lanzamiento`, cta: 'Ver lanzamiento' },
  ];
  const ue = store?.pricing?.price && store.pricing.costs.unitCost ? unitEconomics(store.pricing.price, store.pricing.costs) : null;
  const be = ue && store?.pricing ? breakEvenOrders(store.pricing.costs.fixedMonthly, ue.profitPerOrder) : null;
  return (
    <>
      <PageHeader title="Panel de control" description="Pega el enlace de un producto y la plataforma genera marca, tienda y plan de lanzamiento. Tú revisas y apruebas antes de publicar." />

      <QuickCreate />

      {!m.real.hasOrders && <div className="mt-6"><NextSteps steps={steps} storeName={store?.name} /></div>}

      {m.real.hasOrders || !ue || !store?.pricing ? (
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Ventas (30 días)" kind="real" value={m.real.orders} hint={m.real.hasOrders ? `${m.real.units} unidades` : 'Sin pedidos sincronizados'} />
        <Stat label="Ingresos (30 días)" kind="real" value={money(m.real.revenue, c)} hint={`Ticket medio ${money(m.real.aov, c)}`} />
        <Stat label="Gastos registrados" kind="real" value={money(m.real.expenses, c)} hint="Publicidad, apps y otros que anotas" />
        <Stat label="Beneficio estimado" kind="estimacion" value={money(m.estimated.profit, c)} hint="Ingresos − IVA − costes estimados − gastos" />
      </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Precio de venta" kind="estimacion" value={money(store.pricing.price, c)} hint={`Propuesto para ${store.name}`} />
          <Stat label="Beneficio por pedido" kind="estimacion" value={money(ue.profitPerOrder, c)} hint={`Con ${money(ue.cpa, c)} de publicidad por pedido`} />
          <Stat label="Máximo en anuncios por venta" kind="estimacion" value={money(ue.breakEvenCpa, c)} hint="Por encima de esto pierdes dinero" />
          <Stat label="Pedidos para cubrir gastos" kind="estimacion" value={be ?? '—'} hint={be ? `Al mes, con ${money(store.pricing.costs.fixedMonthly, c)} de costes fijos` : 'Con estos costes no se alcanza'} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {!m.real.hasOrders ? <Forecast stores={stores} className="lg:col-span-2" /> : <Card className="lg:col-span-2">
          <CardHeader title="Ingresos por día" description={m.lastSync ? `Datos reales de Shopify · última sincronización ${dateTime(m.lastSync)}` : 'Conecta Shopify y sincroniza pedidos para ver datos reales.'} action={<LinkButton variant="secondary" href="/analitica">Analítica <ArrowRight size={14} /></LinkButton>} />
          <div className="p-5">
            <RevenueChart data={m.byDay} currency={c} />
          </div>
        </Card>}

        <Card>
          <CardHeader title="Alertas de margen" description="Tiendas cuyo precio deja poco margen" />
          <div className="divide-y divide-line">
            {m.alerts.length === 0 ? (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-ink-3"><CheckCircle2 size={16} className="text-ok" /> Ningún producto con margen bajo.</p>
            ) : (
              m.alerts.map((a) => (
                <Link key={a.storeId} href={`/tiendas/${a.storeId}?tab=precios`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-canvas">
                  <span className="flex items-center gap-2 text-sm font-medium"><AlertTriangle size={15} className={a.level === 'negativo' ? 'text-bad' : 'text-warn'} />{a.name}</span>
                  <Badge tone={a.level === 'negativo' ? 'bad' : 'warn'}>{a.level === 'negativo' ? `Pierdes ${money(-a.profitPerOrder, c)}/pedido` : `Margen ${pct(a.contributionPct)}`}</Badge>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Mis tiendas" action={<LinkButton variant="secondary" href="/tiendas">Ver todas</LinkButton>} />
          {stores.length === 0 ? (
            <p className="p-5 text-sm text-ink-3">Pega arriba el enlace de un producto y tu primera tienda aparecerá aquí.</p>
          ) : (
            <div className="grid gap-4 p-5 sm:grid-cols-2">{stores.slice(0, 4).map((s) => <StoreCard key={s.id} store={s} />)}</div>
          )}
        </Card>

        <Card>
          <CardHeader title="Actividad reciente" action={<LinkButton variant="ghost" href="/tareas">Historial</LinkButton>} />
          <ul className="divide-y divide-line">
            {tasks.length === 0 && <li className="px-5 py-6 text-sm text-ink-3">Sin actividad todavía.</li>}
            {tasks.map((t) => (
              <li key={t.id} className="flex gap-3 px-5 py-3">
                {t.status === 'completada' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" /> : t.status === 'error' ? <XCircle size={16} className="mt-0.5 shrink-0 text-bad" /> : <Clock size={16} className="mt-0.5 shrink-0 text-brand" />}
                <div className="min-w-0">
                  <p className="text-[13px] font-medium">{TASK_LABEL[t.type] ?? t.type}</p>
                  <p className="line-clamp-2 text-xs text-ink-3">{t.message}</p>
                  <p className="mt-0.5 text-[11px] text-ink-3">{dateTime(t.startedAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
