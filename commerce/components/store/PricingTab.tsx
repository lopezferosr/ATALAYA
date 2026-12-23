'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/client';
import { breakEvenOrders, bundlePrice, marginLevel, suggestPrices, unitEconomics } from '@/lib/finance';
import { money, pct } from '@/lib/format';
import type { CostInputs, Pricing, ProductData, StoreContent } from '@/lib/types';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, OriginBadge, cx } from '../ui';
import type { TabProps } from './StoreWorkspace';
import { ViabilityCard } from './ViabilityCard';
import { viability } from '@/lib/viability';
import type { StoreRow } from './types';

const FIELDS: { key: keyof CostInputs; label: string; hint: string; suffix?: string }[] = [
  { key: 'unitCost', label: 'Coste del producto', hint: 'Precio del proveedor por unidad' },
  { key: 'shippingCost', label: 'Coste de envío por pedido', hint: 'Lo que te cuesta enviar' },
  { key: 'shippingCharged', label: 'Envío cobrado al cliente', hint: '0 = envío gratis' },
  { key: 'paymentFeePct', label: 'Comisión de pago', hint: 'Shopify Payments, PayPal…', suffix: '%' },
  { key: 'paymentFeeFixed', label: 'Comisión fija por pedido', hint: 'Parte fija de la pasarela' },
  { key: 'vatPct', label: 'IVA incluido en el precio', hint: 'España: 21 % general', suffix: '%' },
  { key: 'returnRatePct', label: 'Tasa de devoluciones', hint: 'Estimación', suffix: '%' },
  { key: 'otherVariable', label: 'Otros costes por pedido', hint: 'Packaging, apps por pedido…' },
  { key: 'cpa', label: 'Coste de adquisición (CPA)', hint: 'Publicidad por pedido (estimación)' },
  { key: 'fixedMonthly', label: 'Costes fijos mensuales', hint: 'Plan de Shopify, apps, herramientas' },
  { key: 'targetMarginPct', label: 'Margen objetivo', hint: 'Contribución antes de publicidad', suffix: '%' },
];

export function PricingTab({ store, setStore, props }: TabProps) {
  const pricing = store.pricing as Pricing;
  const product = store.product as ProductData;
  const content = store.content as StoreContent | null;
  const [costs, setCosts] = useState<CostInputs>(pricing.costs);
  const [price, setPrice] = useState<number>(pricing.price || 0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const c = pricing.currency;

  const scenarios = useMemo(() => (costs.unitCost > 0 ? suggestPrices(costs) : []), [costs]);
  const ue = useMemo(() => unitEconomics(price, costs), [price, costs]);
  const level = marginLevel(ue, props.lowMarginPct);
  const be = breakEvenOrders(costs.fixedMonthly, ue.profitPerOrder);

  async function persist() {
    setSaving(true);
    setMsg(null);
    try {
      const s = await api<StoreRow>(`/api/stores/${store.id}/costs`, { method: 'PUT', body: { costs, price: price > 0 ? price : undefined } });
      setStore(s);
      setMsg({ tone: 'ok', text: 'Precio y costes guardados' });
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    }
    setSaving(false);
  }

  const rows: [string, number, string?][] = [
    ['Ingreso neto (sin IVA)', ue.netRevenue],
    ['− Coste del producto', -ue.productCost],
    ['− Envío', -ue.shippingCost],
    ['− Comisiones de pago', -ue.paymentFees],
    ['− Devoluciones (prorrateo)', -ue.returnsCost],
    ['− Otros variables', -ue.otherVariable],
    ['= Margen de contribución', ue.contribution, 'font-semibold'],
    ['− Publicidad (CPA)', -ue.cpa],
    ['= Beneficio por pedido', ue.profitPerOrder, 'font-semibold text-base'],
  ];

  return (
    <div className="space-y-6">
      <Notice tone="warn" className="flex items-center gap-2"><OriginBadge origin="estimacion" /> Todos los cálculos usan tus supuestos. Contrástalos con pedidos reales en Analítica cuando empieces a vender.</Notice>
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <Card>
          <CardHeader title="Costes" description={product.sourcePrice != null ? `Precio en la web de origen: ${product.sourcePrice} ${product.currency ?? ''} (no es necesariamente tu coste).` : undefined} />
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map((f) => (
              <Field key={f.key} label={`${f.label}${f.suffix ? ` (${f.suffix})` : ''}`} hint={f.hint}>
                <Input type="number" step="0.01" min={0} value={Number.isFinite(costs[f.key]) ? costs[f.key] : 0} onChange={(e) => setCosts({ ...costs, [f.key]: Number(e.target.value) })} />
              </Field>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Precio de venta</h3>
              <OriginBadge origin={pricing.origin} />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Input type="number" step="0.01" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="h-11 text-lg font-semibold" />
              <span className="text-sm text-ink-3">{c}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {scenarios.map((s) => (
                <button key={s.label} onClick={() => setPrice(s.price)} className={cx('rounded-lg border p-2.5 text-left transition hover:border-brand', s.price === price ? 'border-brand bg-brand-soft' : 'border-line')}>
                  <span className="block text-[11px] text-ink-3">{s.label}</span>
                  <span className="tabular block font-semibold">{money(s.price, c)}</span>
                  <span className="block text-[11px] text-ink-3">{pct(s.economics.contributionPct)} margen</span>
                </button>
              ))}
            </div>
            {pricing.rationale && <p className="mt-3 text-xs text-ink-3">{pricing.rationale}</p>}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Beneficio estimado por pedido</h3>
              {level === 'ok' ? <Badge tone="ok"><CheckCircle2 size={12} /> Margen sano</Badge> : <Badge tone={level === 'negativo' ? 'bad' : 'warn'}><AlertTriangle size={12} /> {level === 'negativo' ? 'Pierdes dinero' : 'Margen bajo'}</Badge>}
            </div>
            <dl className="tabular space-y-1.5 text-sm">
              {rows.map(([k, v, cls]) => (
                <div key={k} className={cx('flex justify-between', cls, k.startsWith('=') && 'border-t border-line pt-1.5')}>
                  <dt className={k.startsWith('=') ? '' : 'text-ink-3'}>{k}</dt>
                  <dd className={v < 0 && k.startsWith('=') ? 'text-bad' : ''}>{money(v, c)}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <Metric label="Margen de contribución" value={pct(ue.contributionPct)} />
              <Metric label="CPA máximo de equilibrio" value={money(ue.breakEvenCpa, c)} />
              <Metric label="ROAS de equilibrio" value={Number.isFinite(ue.breakEvenRoas) ? `${ue.breakEvenRoas.toFixed(2)}x` : '—'} />
              <Metric label="Punto de equilibrio" value={be != null ? `${be} pedidos/mes` : 'No se alcanza'} />
            </div>
          </Card>
        </div>
      </div>

      <ViabilityCard v={viability({ ...pricing, price, costs })} />

      {content && content.bundles.length > 1 && price > 0 && (
        <Card>
          <CardHeader title="Margen por pack" description="Los packs aumentan el ticket medio; comprueba que el descuento no se coma el margen." />
          <table className="tabular w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Pack</th><th className="font-medium">Precio</th><th className="font-medium">Margen contrib.</th><th className="px-5 text-right font-medium">Beneficio tras CPA</th></tr></thead>
            <tbody className="divide-y divide-line">
              {content.bundles.map((b) => {
                const total = bundlePrice(price, b.quantity, b.discountPct);
                const e = unitEconomics(total / b.quantity, costs, b.quantity);
                return (
                  <tr key={b.name}>
                    <td className="px-5 py-2.5">{b.name}{b.discountPct > 0 && <span className="text-ink-3"> (−{b.discountPct} %)</span>}</td>
                    <td>{money(total, c)}</td>
                    <td>{pct(e.contributionPct)}</td>
                    <td className={cx('px-5 text-right', e.profitPerOrder < 0 && 'text-bad')}>{money(e.profitPerOrder, c)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <div className="flex items-center gap-3">
        <Button onClick={persist} disabled={saving}>{saving ? 'Guardando…' : 'Guardar precio y costes'}</Button>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-ink-3">{label}</p>
      <p className="tabular font-semibold">{value}</p>
    </div>
  );
}
