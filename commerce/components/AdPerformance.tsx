import { money, roasFmt } from '@/lib/format';
import { Badge } from './ui';

/** Vista serializable de la rentabilidad publicitaria (ver lib/server/performance.ts). */
export interface StorePerfView {
  storeId: string | null;
  name: string;
  currency: string;
  spend: number;
  orders: number;
  revenue: number;
  cpa: number | null;
  roas: number | null;
  maxCpa: number | null;
  breakEvenRoas: number | null;
  verdict: 'sin_gasto' | 'aprendiendo' | 'escalar' | 'mantener' | 'optimizar' | 'pausar';
  attributedPct: number | null;
  channels: { channel: string; spend: number; orders: number; revenue: number; cpa: number | null; roas: number | null }[];
}

export const VERDICT_UI: Record<StorePerfView['verdict'], { label: string; tone: 'neutral' | 'ok' | 'warn' | 'bad' | 'brand'; text: string }> = {
  sin_gasto: { label: 'Sin gasto', tone: 'neutral', text: 'Registra el gasto en anuncios para medir su rentabilidad.' },
  aprendiendo: { label: 'Aprendiendo', tone: 'brand', text: 'Aún hay pocos datos. Espera a gastar al menos 2 veces tu CPA máximo antes de decidir.' },
  escalar: { label: 'Escalar', tone: 'ok', text: 'El ROAS real supera con holgura el de equilibrio. Sube el presupuesto un 20 % cada 2-3 días mientras aguante.' },
  mantener: { label: 'Mantener', tone: 'ok', text: 'Ganas dinero con poco margen. Mantén el presupuesto y prueba creatividades nuevas.' },
  optimizar: { label: 'Optimizar', tone: 'warn', text: 'Vendes por debajo del equilibrio. Cambia creatividades, ángulo o precio antes de gastar más.' },
  pausar: { label: 'Pausar', tone: 'bad', text: 'Has gastado bastante sin rentabilidad. Pausa y revisa oferta, creatividades y ficha de producto.' },
};

export function AdPerformanceSummary({ p }: { p: StorePerfView }) {
  const v = VERDICT_UI[p.verdict];
  const c = p.currency;
  const cell = (label: string, value: string, sub?: string, bad?: boolean) => (
    <div>
      <p className="text-[11px] text-ink-3">{label}</p>
      <p className={`tabular font-semibold ${bad ? 'text-bad' : ''}`}>{value}</p>
      {sub && <p className="text-[11px] text-ink-3">{sub}</p>}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <Badge tone={v.tone}>{v.label}</Badge>
        <p className="text-xs text-ink-2">{v.text}</p>
      </div>
      <div className="grid grid-cols-3 gap-3 text-sm">
        {cell('Gasto', money(p.spend, c))}
        {cell('Pedidos', String(p.orders))}
        {cell('Ingresos', money(p.revenue, c))}
        {cell('CPA real', p.cpa != null ? money(p.cpa, c) : '—', p.maxCpa != null ? `máx. ${money(p.maxCpa, c)}` : undefined, p.cpa != null && p.maxCpa != null && p.cpa > p.maxCpa)}
        {cell('ROAS real', roasFmt(p.roas), p.breakEvenRoas != null ? `equilibrio ${roasFmt(p.breakEvenRoas)}` : undefined, p.roas != null && p.breakEvenRoas != null && p.roas < p.breakEvenRoas)}
        {cell('Atribuidos', p.attributedPct != null ? `${p.attributedPct} %` : '—', 'pedidos con canal')}
      </div>
    </div>
  );
}
