import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { getMetrics } from '@/lib/server/metrics';
import { getCostDefaults, getPreferences } from '@/lib/server/settings';
import { breakEvenOrders, marginLevel, unitEconomics } from '@/lib/finance';
import { money, pct } from '@/lib/format';
import { Badge, Card, CardHeader, EmptyState, Notice, PageHeader, Stat } from '@/components/ui';
import { ExpensesManager } from '@/components/pages/ExpensesManager';
import type { Pricing } from '@/lib/types';

export const metadata = { title: 'Finanzas' };

export default async function FinancePage() {
  const db = await getDb();
  const [m, stores, expenses, defaults, prefs] = await Promise.all([
    getMetrics(30),
    db.select().from(schema.stores).orderBy(desc(schema.stores.updatedAt)),
    db.select().from(schema.expenses).orderBy(desc(schema.expenses.date)).limit(300),
    getCostDefaults(),
    getPreferences(),
  ]);
  const c = m.currency;
  const recurring = expenses.filter((e) => e.recurring).reduce((a, e) => a + e.amount, 0);
  const fixedMonthly = Math.max(recurring, defaults.fixedMonthly);

  const rows = stores
    .map((s) => ({ s, p: s.pricing as Pricing | null }))
    .filter((r): r is { s: typeof r.s; p: Pricing } => !!r.p?.price && !!r.p.costs.unitCost)
    .map(({ s, p }) => {
      const ue = unitEconomics(p.price, p.costs);
      return { s, p, ue, level: marginLevel(ue, prefs.lowMarginPct), be: breakEvenOrders(p.costs.fixedMonthly, ue.profitPerOrder) };
    });

  return (
    <>
      <PageHeader title="Finanzas" description="Ingresos reales de Shopify y gastos que registras, frente a costes estimados con tus supuestos. Cada cifra indica si es real o estimada." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Ingresos netos (30 días)" kind="real" value={money(m.real.revenue, c)} hint={m.real.refunded ? `Reembolsado ${money(m.real.refunded, c)}` : 'Después de reembolsos'} />
        <Stat label="Gastos registrados (30 días)" kind="real" value={money(m.real.expenses, c)} hint="Lo que anotas abajo" />
        <Stat label="Costes variables estimados" kind="estimacion" value={money(m.estimated.cogs + m.estimated.shippingCost + m.estimated.fees, c)} hint="Producto + envío + comisiones" />
        <Stat label="Beneficio estimado" kind="estimacion" value={money(m.estimated.profit, c)} hint="Ingresos − IVA − costes − gastos" />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Economía unitaria por tienda"
          description={`Estimación con los costes de cada tienda. Alerta si el margen de contribución baja del ${prefs.lowMarginPct} % (cámbialo en Integraciones).`}
          action={<Badge tone="warn">Estimación</Badge>}
        />
        {rows.length === 0 ? (
          <EmptyState title="Sin tiendas con precio y coste" text="Cuando completes la pestaña Precios de una tienda, verás aquí su margen y su punto de equilibrio." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabular w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="px-5 py-2.5 font-medium">Tienda</th>
                  <th className="font-medium">Precio</th>
                  <th className="font-medium">Coste variable</th>
                  <th className="font-medium">Margen contrib.</th>
                  <th className="font-medium">CPA supuesto</th>
                  <th className="font-medium">Beneficio/pedido</th>
                  <th className="font-medium">ROAS mínimo</th>
                  <th className="px-5 text-right font-medium">Pedidos/mes para cubrir fijos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ s, p, ue, level, be }) => (
                  <tr key={s.id}>
                    <td className="px-5 py-2.5"><Link href={`/tiendas/${s.id}?tab=precios`} className="font-medium hover:text-brand">{s.name}</Link></td>
                    <td>{money(p.price, p.currency)}</td>
                    <td>{money(ue.variableCosts, p.currency)}</td>
                    <td><Badge tone={level === 'ok' ? 'ok' : level === 'bajo' ? 'warn' : 'bad'}>{pct(ue.contributionPct)}</Badge></td>
                    <td>{money(ue.cpa, p.currency)}</td>
                    <td className={ue.profitPerOrder < 0 ? 'text-bad' : ''}>{money(ue.profitPerOrder, p.currency)}</td>
                    <td>{Number.isFinite(ue.breakEvenRoas) ? `${ue.breakEvenRoas.toFixed(2)}×` : '—'}</td>
                    <td className="px-5 text-right">{be ?? <span className="text-bad">No se alcanza</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-line p-5">
          <Notice>
            Costes fijos mensuales que usamos como referencia: <strong>{money(fixedMonthly, c)}</strong> (el mayor entre tus gastos recurrentes registrados, {money(recurring, c)}, y el supuesto por defecto, {money(defaults.fixedMonthly, c)}). El punto de equilibrio de cada tienda usa los fijos de su pestaña Precios.
          </Notice>
        </div>
      </Card>

      <ExpensesManager expenses={expenses} stores={stores.map((s) => ({ id: s.id, name: s.name }))} currency={c} />
    </>
  );
}
