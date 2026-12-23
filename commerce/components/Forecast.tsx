import Link from 'next/link';
import { forecast } from '@/lib/forecast';
import { money } from '@/lib/format';
import type { Pricing } from '@/lib/types';
import { Badge, Card, CardHeader, cx } from './ui';

export interface ForecastStore {
  id: string;
  name: string;
  pricing: Pricing | null;
}

/** Previsión a 30 días de una tienda. Se enseña mientras no hay ventas reales y nunca se mezcla con ellas. */
export function Forecast({ stores, className }: { stores: ForecastStore[]; className?: string }) {
  const store = stores.find((s) => s.pricing?.price && s.pricing.costs.unitCost);
  if (!store?.pricing) {
    return (
      <Card className={className}>
        <CardHeader title="Cuánto podrías ganar" description="Previsión a 30 días con tus costes" action={<Badge tone="warn">Estimación</Badge>} />
        <p className="p-5 text-sm text-ink-3">Crea una tienda e indica el coste del producto: aquí verás ingresos, gasto en anuncios y beneficio con distintos ritmos de venta.</p>
      </Card>
    );
  }
  const p = store.pricing;
  const rows = forecast(p);
  const max = Math.max(...rows.map((r) => r.revenue), 1);
  return (
    <Card className={className}>
      <CardHeader title={`Cuánto podrías ganar con ${store.name}`} description="Aún no hay ventas. Esto es lo que saldría en 30 días con tus costes actuales." action={<Badge tone="warn">Estimación</Badge>} />
      <div className="overflow-x-auto p-5">
        <table className="tabular w-full min-w-[520px] text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-3"><th className="pb-2 font-medium">Ritmo</th><th className="w-[38%] pb-2 font-medium">Ingresos</th><th className="pb-2 text-right font-medium">Anuncios</th><th className="pb-2 text-right font-medium">Beneficio</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.ordersPerDay} className="border-t border-line">
                <td className="py-3 pr-3">{r.ordersPerDay} {r.ordersPerDay === 1 ? 'pedido' : 'pedidos'} al día</td>
                <td className="py-3">
                  <span className="flex items-center gap-3">
                    <span className="h-2.5 rounded-r-[4px] bg-chart" style={{ width: `${(r.revenue / max) * 55}%` }} aria-hidden="true" />
                    {money(r.revenue, p.currency)}
                  </span>
                </td>
                <td className="py-3 text-right text-ink-2">{money(r.adSpend, p.currency)}</td>
                <td className={cx('py-3 text-right font-semibold', r.profit < 0 && 'text-bad')}>{money(r.profit, p.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-ink-3">
          Supone {money(p.costs.cpa, p.currency)} de publicidad por pedido y {money(p.costs.fixedMonthly, p.currency)} de costes fijos al mes, con el IVA ya descontado. No es una promesa de ventas. <Link href={`/tiendas/${store.id}?tab=precios`} className="font-medium text-brand">Cambiar los supuestos</Link>
        </p>
      </div>
    </Card>
  );
}
