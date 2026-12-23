import { breakEvenOrders, unitEconomics } from './finance';
import type { Pricing } from './types';

/**
 * Viabilidad del producto ANTES de invertir en publicidad. Es una estimación con tus supuestos de costes:
 * no predice ventas, solo dice si los números permiten ganar dinero con anuncios de pago.
 */

export type Level = 'ok' | 'warn' | 'bad';

export interface ViabilityFactor {
  id: string;
  label: string;
  value: string;
  level: Level;
  advice: string;
}

export interface Viability {
  score: number; // 0-100
  verdict: 'buena' | 'ajustada' | 'mala';
  summary: string;
  factors: ViabilityFactor[];
}

const fmt = (n: number, currency: string) => new Intl.NumberFormat('es-ES', { style: 'currency', currency }).format(n);
const dec = (n: number, d: number) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const POINTS: Record<Level, number> = { ok: 1, warn: 0.5, bad: 0 };

export function viability(p: Pricing): Viability | null {
  if (!p.price || !p.costs.unitCost) return null;
  const c = p.costs;
  const ue = unitEconomics(p.price, c);
  const be = breakEvenOrders(c.fixedMonthly, ue.profitPerOrder);
  const markup = p.price / c.unitCost;

  const factors: (ViabilityFactor & { weight: number })[] = [
    {
      id: 'margin',
      weight: 3,
      label: 'Margen de contribución',
      value: `${ue.contributionPct.toFixed(0)} %`,
      level: ue.contributionPct >= 50 ? 'ok' : ue.contributionPct >= 35 ? 'warn' : 'bad',
      advice: ue.contributionPct >= 50 ? 'Deja espacio para pagar publicidad.' : 'Con menos del 50 % cuesta pagar anuncios. Sube el precio, crea packs o negocia el coste.',
    },
    {
      id: 'profit',
      weight: 3,
      label: 'Beneficio por pedido tras publicidad',
      value: fmt(ue.profitPerOrder, p.currency),
      level: ue.profitPerOrder >= ue.netRevenue * 0.1 ? 'ok' : ue.profitPerOrder > 0 ? 'warn' : 'bad',
      advice: ue.profitPerOrder > 0 ? `Con un CPA de ${fmt(c.cpa, p.currency)} ganas dinero en cada pedido.` : `Con un CPA de ${fmt(c.cpa, p.currency)} pierdes dinero. Tu CPA máximo es ${fmt(ue.breakEvenCpa, p.currency)}.`,
    },
    {
      id: 'roas',
      weight: 2,
      label: 'ROAS mínimo para no perder',
      value: Number.isFinite(ue.breakEvenRoas) ? `${dec(ue.breakEvenRoas, 2)}×` : '—',
      level: ue.breakEvenRoas <= 2 ? 'ok' : ue.breakEvenRoas <= 3 ? 'warn' : 'bad',
      advice: ue.breakEvenRoas <= 2 ? 'Un ROAS de equilibrio bajo hace la publicidad más fácil.' : 'Necesitas anuncios muy eficientes. Prioriza contenido orgánico y UGC.',
    },
    {
      id: 'markup',
      weight: 1,
      label: 'Precio frente al coste',
      value: `${dec(markup, 1)}×`,
      level: markup >= 3 ? 'ok' : markup >= 2 ? 'warn' : 'bad',
      advice: markup >= 3 ? 'Multiplicador sano para ecommerce con anuncios.' : 'Lo habitual para vender con anuncios es al menos ×3 sobre el coste.',
    },
    {
      id: 'ticket',
      weight: 1,
      label: 'Ticket',
      value: fmt(p.price, p.currency),
      level: p.price >= 25 ? 'ok' : p.price >= 15 ? 'warn' : 'bad',
      advice: p.price >= 25 ? 'Ticket suficiente para absorber envío y comisiones.' : 'Con tickets bajos el envío y las comisiones se comen el margen. Ofrece packs.',
    },
    {
      id: 'breakeven',
      weight: 1,
      label: 'Pedidos al mes para cubrir fijos',
      value: be == null ? 'No se alcanza' : String(be),
      level: be != null && be <= 30 ? 'ok' : be != null && be <= 100 ? 'warn' : 'bad',
      advice: be == null ? 'Sin beneficio por pedido no se cubren los costes fijos.' : `Con ${be} pedidos al mes cubres ${fmt(c.fixedMonthly, p.currency)} de costes fijos.`,
    },
  ];

  const total = factors.reduce((a, f) => a + f.weight, 0);
  const score = Math.round((factors.reduce((a, f) => a + f.weight * POINTS[f.level], 0) / total) * 100);
  const hardFail = factors.some((f) => (f.id === 'profit' || f.id === 'margin') && f.level === 'bad');
  const verdict: Viability['verdict'] = hardFail || score < 45 ? 'mala' : score < 75 ? 'ajustada' : 'buena';
  const summary =
    verdict === 'buena'
      ? 'Los números permiten vender con publicidad de pago. Valida con un presupuesto pequeño.'
      : verdict === 'ajustada'
        ? 'Se puede vender, pero con poco margen de error. Mejora los puntos en amarillo antes de invertir fuerte.'
        : 'Con estos supuestos perderías dinero con anuncios. Cambia precio, coste o canal antes de lanzar.';
  return { score, verdict, summary, factors: factors.map((f) => ({ id: f.id, label: f.label, value: f.value, level: f.level, advice: f.advice })) };
}
