import { round2, unitEconomics } from './finance';
import type { Pricing } from './types';

export interface ForecastRow {
  ordersPerDay: number;
  orders: number;
  revenue: number;
  adSpend: number;
  profit: number;
}

/** Qué pasaría en 30 días con distintos ritmos de venta, según los costes de la tienda. Siempre es una estimación. */
export function forecast(p: Pricing, pace: number[] = [1, 3, 5]): ForecastRow[] {
  const ue = unitEconomics(p.price, p.costs);
  return pace.map((ordersPerDay) => {
    const orders = ordersPerDay * 30;
    return {
      ordersPerDay,
      orders,
      revenue: round2(orders * (p.price + p.costs.shippingCharged)),
      adSpend: round2(orders * p.costs.cpa),
      profit: round2(orders * ue.profitPerOrder - p.costs.fixedMonthly),
    };
  });
}
