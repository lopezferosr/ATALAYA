import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Store, XCircle } from 'lucide-react';
import { getDb, schema } from '@/lib/db';
import { getMetrics } from '@/lib/server/metrics';
import { TASK_LABEL } from '@/lib/server/tasks';
import { dateTime, money, pct } from '@/lib/format';
import { Badge, Card, CardHeader, EmptyState, LinkButton, PageHeader, Stat, StatusBadge } from '@/components/ui';
import { RevenueChart } from '@/components/RevenueChart';
import { QuickCreate } from '@/components/QuickCreate';
import { BrandMark } from '@/components/BrandMark';
import type { StoreStatus } from '@/lib/types';

export const metadata = { title: 'Panel' };

export default async function Dashboard() {
  const db = await getDb();
  const [m, stores, tasks] = await Promise.all([
    getMetrics(30),
    db.select().from(schema.stores).orderBy(desc(schema.stores.updatedAt)).limit(6),
    db.select().from(schema.tasks).orderBy(desc(schema.tasks.startedAt)).limit(8),
  ]);
  const c = m.currency;
  return (
    <>
      <PageHeader title="Panel de control" description="Pega el enlace de un producto y la plataforma genera marca, tienda y plan de lanzamiento. Tú revisas y apruebas antes de publicar." />

      <QuickCreate />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Ventas (30 días)" kind="real" value={m.real.orders} hint={m.real.hasOrders ? `${m.real.units} unidades` : 'Sin pedidos sincronizados'} />
        <Stat label="Ingresos (30 días)" kind="real" value={money(m.real.revenue, c)} hint={`Ticket medio ${money(m.real.aov, c)}`} />
        <Stat label="Gastos registrados" kind="real" value={money(m.real.expenses, c)} hint="Publicidad, apps y otros que anotas" />
        <Stat label="Beneficio estimado" kind="estimacion" value={money(m.estimated.profit, c)} hint="Ingresos − IVA − costes estimados − gastos" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Ingresos por día" description={m.lastSync ? `Datos reales de Shopify · última sincronización ${dateTime(m.lastSync)}` : 'Conecta Shopify y sincroniza pedidos para ver datos reales.'} action={<LinkButton variant="secondary" href="/analitica">Analítica <ArrowRight size={14} /></LinkButton>} />
          <div className="p-5">
            {m.real.hasOrders ? <RevenueChart data={m.byDay} currency={c} /> : <EmptyState title="Todavía no hay ventas" text="Cuando publiques tu tienda y entren pedidos, sincronízalos desde Pedidos e inventario." />}
          </div>
        </Card>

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

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Mis tiendas" action={<LinkButton variant="secondary" href="/tiendas">Ver todas</LinkButton>} />
          {stores.length === 0 ? (
            <EmptyState icon={<Store size={20} />} title="Aún no has creado ninguna tienda" text="Pega arriba el enlace de un producto para empezar." />
          ) : (
            <ul className="divide-y divide-line">
              {stores.map((s) => (
                <li key={s.id}>
                  <Link href={`/tiendas/${s.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-canvas">
                    <BrandMark store={s} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{s.name}</p>
                      <p className="truncate text-xs text-ink-3">{new URL(s.sourceUrl).hostname}</p>
                    </div>
                    <span className="tabular hidden text-sm text-ink-2 sm:block">{s.pricing?.price ? money(s.pricing.price, s.pricing.currency) : '—'}</span>
                    <StatusBadge status={s.status as StoreStatus} />
                  </Link>
                </li>
              ))}
            </ul>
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
