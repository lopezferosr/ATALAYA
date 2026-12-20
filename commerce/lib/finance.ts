import type { CostInputs } from './types';

/**
 * Economía unitaria. Todo son cálculos deterministas sobre tus supuestos:
 * el resultado es una ESTIMACIÓN hasta que lo contrastes con pedidos reales.
 */

export const round2 = (n: number) => Math.round(n * 100) / 100;

export interface UnitEconomics {
  price: number;
  netRevenue: number; // precio + envío cobrado, sin IVA
  vat: number;
  productCost: number;
  shippingCost: number;
  paymentFees: number;
  returnsCost: number;
  otherVariable: number;
  variableCosts: number;
  contribution: number; // margen de contribución antes de publicidad
  contributionPct: number; // sobre ingreso neto
  cpa: number;
  profitPerOrder: number; // después de CPA
  profitPct: number;
  breakEvenCpa: number; // CPA máximo sin perder dinero
  breakEvenRoas: number; // ROAS mínimo (ingreso bruto / gasto) para no perder
  grossMarginPct: number; // (neto - coste producto) / neto
}

export function unitEconomics(price: number, c: CostInputs, quantity = 1): UnitEconomics {
  const gross = price * quantity + c.shippingCharged;
  const netRevenue = gross / (1 + c.vatPct / 100);
  const vat = gross - netRevenue;
  const productCost = c.unitCost * quantity;
  const paymentFees = gross * (c.paymentFeePct / 100) + c.paymentFeeFixed;
  // Devoluciones: perdemos el envío de ida y otro de vuelta y recuperamos el producto (supuesto conservador).
  const returnsCost = (c.returnRatePct / 100) * (c.shippingCost * 2 + paymentFees);
  const variableCosts = productCost + c.shippingCost + paymentFees + returnsCost + c.otherVariable;
  const contribution = netRevenue - variableCosts;
  const profitPerOrder = contribution - c.cpa;
  return {
    price,
    netRevenue: round2(netRevenue),
    vat: round2(vat),
    productCost: round2(productCost),
    shippingCost: round2(c.shippingCost),
    paymentFees: round2(paymentFees),
    returnsCost: round2(returnsCost),
    otherVariable: round2(c.otherVariable),
    variableCosts: round2(variableCosts),
    contribution: round2(contribution),
    contributionPct: netRevenue > 0 ? round2((contribution / netRevenue) * 100) : 0,
    cpa: c.cpa,
    profitPerOrder: round2(profitPerOrder),
    profitPct: netRevenue > 0 ? round2((profitPerOrder / netRevenue) * 100) : 0,
    breakEvenCpa: round2(Math.max(0, contribution)),
    breakEvenRoas: contribution > 0 ? round2(gross / contribution) : Infinity,
    grossMarginPct: netRevenue > 0 ? round2(((netRevenue - productCost) / netRevenue) * 100) : 0,
  };
}

/** Pedidos al mes necesarios para cubrir los costes fijos. */
export function breakEvenOrders(fixedMonthly: number, profitPerOrder: number): number | null {
  if (profitPerOrder <= 0) return null;
  return Math.ceil(fixedMonthly / profitPerOrder);
}

/** Redondeo psicológico: 23.4 → 24.95 ; 8.2 → 8.95 ; 112 → 114.95 → (≥100) 119. */
export function charmPrice(n: number): number {
  if (n <= 0) return 0;
  if (n < 10) return Math.ceil(n) - 0.05;
  if (n < 100) return Math.ceil(n) - 0.05;
  return Math.ceil(n / 5) * 5 - 1;
}

/**
 * Precio que consigue el margen de contribución objetivo (antes de publicidad)
 * sobre el ingreso neto. Se resuelve numéricamente porque las comisiones dependen del precio.
 */
export function priceForMargin(c: CostInputs, targetPct = c.targetMarginPct): number {
  if (c.unitCost <= 0) return 0;
  let lo = 0.01;
  let hi = Math.max(10, c.unitCost * 50);
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const ue = unitEconomics(mid, c);
    if (ue.contributionPct < targetPct) lo = mid;
    else hi = mid;
  }
  return round2(hi);
}

export interface PriceSuggestion {
  label: string;
  price: number;
  economics: UnitEconomics;
}

/** Tres escenarios de precio con su economía unitaria. */
export function suggestPrices(c: CostInputs): PriceSuggestion[] {
  const targets = [
    { label: 'Competitivo', pct: Math.max(10, c.targetMarginPct - 15) },
    { label: 'Recomendado', pct: c.targetMarginPct },
    { label: 'Premium', pct: Math.min(90, c.targetMarginPct + 10) },
  ];
  return targets.map((t) => {
    const price = charmPrice(priceForMargin(c, t.pct));
    return { label: t.label, price, economics: unitEconomics(price, c) };
  });
}

/** Precio de un paquete con descuento real sobre el precio unitario. */
export function bundlePrice(unitPrice: number, quantity: number, discountPct: number): number {
  return round2(unitPrice * quantity * (1 - discountPct / 100));
}

export type MarginLevel = 'ok' | 'bajo' | 'negativo';

export function marginLevel(ue: UnitEconomics, lowPct: number): MarginLevel {
  if (ue.profitPerOrder < 0) return 'negativo';
  if (ue.contributionPct < lowPct) return 'bajo';
  return 'ok';
}

/** Reparte un presupuesto por porcentajes, cuadrando el redondeo en el último elemento. */
export function allocate(total: number, shares: number[]): number[] {
  const sum = shares.reduce((a, b) => a + b, 0) || 1;
  const out = shares.map((s) => Math.floor(((total * s) / sum) * 100) / 100);
  const diff = round2(total - out.reduce((a, b) => a + b, 0));
  if (out.length) out[out.length - 1] = round2(out[out.length - 1] + diff);
  return out;
}
