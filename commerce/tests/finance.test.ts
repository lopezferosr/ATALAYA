import { describe, expect, it } from 'vitest';
import { allocate, breakEvenOrders, bundlePrice, charmPrice, marginLevel, priceForMargin, suggestPrices, unitEconomics } from '@/lib/finance';
import { DEFAULT_COSTS } from '@/lib/defaults';

const costs = { ...DEFAULT_COSTS, unitCost: 8 };

describe('economía unitaria', () => {
  it('descuenta el IVA del ingreso y suma todos los costes variables', () => {
    const ue = unitEconomics(29.95, costs);
    expect(ue.netRevenue).toBeCloseTo(29.95 / 1.21, 2);
    expect(ue.variableCosts).toBeCloseTo(ue.productCost + ue.shippingCost + ue.paymentFees + ue.returnsCost + ue.otherVariable, 1);
    expect(ue.profitPerOrder).toBeCloseTo(ue.contribution - costs.cpa, 2);
    expect(ue.breakEvenCpa).toBe(ue.contribution);
  });

  it('ROAS mínimo infinito cuando no hay margen', () => {
    expect(unitEconomics(5, costs).breakEvenRoas).toBe(Infinity);
  });

  it('encuentra el precio que da el margen objetivo', () => {
    const price = priceForMargin(costs, 60);
    expect(unitEconomics(price, costs).contributionPct).toBeGreaterThanOrEqual(59.9);
    expect(unitEconomics(price - 0.5, costs).contributionPct).toBeLessThan(60);
  });

  it('propone tres escenarios ordenados de menor a mayor precio', () => {
    const s = suggestPrices(costs);
    expect(s.map((x) => x.label)).toEqual(['Competitivo', 'Recomendado', 'Premium']);
    expect(s[0].price).toBeLessThan(s[1].price);
    expect(s[1].price).toBeLessThan(s[2].price);
  });

  it('redondeo psicológico', () => {
    expect(charmPrice(23.4)).toBe(23.95);
    expect(charmPrice(8.2)).toBe(8.95);
    expect(charmPrice(112)).toBe(114);
    expect(charmPrice(0)).toBe(0);
  });

  it('punto de equilibrio y niveles de margen', () => {
    expect(breakEvenOrders(60, 6)).toBe(10);
    expect(breakEvenOrders(60, 0)).toBeNull();
    expect(marginLevel(unitEconomics(5, costs), 25)).toBe('negativo');
    expect(marginLevel(unitEconomics(priceForMargin(costs, 70), costs), 25)).toBe('ok');
  });

  it('packs y reparto de presupuesto sin perder céntimos', () => {
    expect(bundlePrice(20, 2, 10)).toBe(36);
    const parts = allocate(100, [1, 1, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
  });
});
