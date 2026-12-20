'use client';

import { useState } from 'react';
import { Copy, Link2, Loader2, RotateCcw } from 'lucide-react';
import { CHANNELS, platformToChannel, slug, utmLink, type ChannelId } from '@/lib/channels';
import { api } from '@/lib/client';
import { allocate, unitEconomics } from '@/lib/finance';
import { money } from '@/lib/format';
import type { Brand, Marketing, Pricing, StoreContent } from '@/lib/types';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Notice, OriginBadge, cx } from '../ui';
import type { TabProps } from './StoreWorkspace';
import type { StoreRow } from './types';

const SECTIONS = [
  ['ads', 'Ideas de anuncios'],
  ['links', 'Enlaces con UTM'],
  ['ugc', 'Guiones UGC'],
  ['copies', 'Textos publicitarios'],
  ['calendar', 'Calendario'],
  ['emails', 'Emails'],
  ['seo', 'SEO'],
  ['experiments', 'Experimentos A/B'],
  ['launch', 'Plan de lanzamiento'],
] as const;

function CopyButton({ text, label = 'Copiar', icon }: { text: string; label?: string; icon?: React.ReactNode }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-ink-3 hover:bg-canvas hover:text-ink" onClick={() => { void navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }}>
      {icon ?? <Copy size={12} />} {ok ? 'Copiado' : label}
    </button>
  );
}

export function MarketingTab({ store, setStore, save, goTo, props }: TabProps) {
  const m = store.marketing as Marketing | null;
  const pricing = store.pricing as Pricing;
  const [section, setSection] = useState<(typeof SECTIONS)[number][0]>('ads');
  const defaultDomain = (props.connections.find((c) => c.id === store.connectionId) ?? props.connections[0])?.shopDomain ?? '';
  const [domain, setDomain] = useState(defaultDomain);
  const handle = (store.content as StoreContent | null)?.seo.handle || slug(store.name);
  const brandName = (store.brand as Brand | null)?.name ?? store.name;
  const cleanDomain = domain.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const productUrl = cleanDomain ? `https://${cleanDomain}/products/${handle}` : '';
  const link = (channel: ChannelId, content?: string) => (productUrl ? utmLink(productUrl, channel, `${brandName}-lanzamiento`, content) : '');
  const [budget, setBudget] = useState(m?.launch.totalBudget ?? 600);
  const [days, setDays] = useState(m?.launch.days ?? 30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!m) return <Card><EmptyState title="Aún no hay plan de marketing" text="Genéralo desde la pestaña Generación." action={<button className="text-sm font-medium text-brand" onClick={() => goTo('generar')}>Ir a Generación</button>} /></Card>;
  const c = pricing.currency;
  const ue = pricing.price ? unitEconomics(pricing.price, pricing.costs) : null;

  async function regenerate() {
    setBusy(true);
    setError('');
    try {
      setStore(await api<StoreRow>(`/api/stores/${store.id}/step`, { body: { step: 'marketing', budget, days } }));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function saveBudget() {
    await save({ marketing: { ...m, launch: { ...m!.launch, totalBudget: budget, days } } });
  }

  const phaseAmounts = allocate(budget, m.launch.phases.map((p) => p.budgetSharePct));

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav className="space-y-0.5 lg:sticky lg:top-16 lg:self-start">
        {SECTIONS.map(([id, label]) => (
          <button key={id} onClick={() => setSection(id)} className={cx('block w-full rounded-lg px-3 py-2 text-left text-sm', section === id ? 'bg-white font-medium shadow-sm ring-1 ring-line' : 'text-ink-2 hover:bg-white/60')}>{label}</button>
        ))}
        <div className="pt-3"><OriginBadge origin={m.origin} /></div>
        <Button variant="secondary" className="mt-3 w-full" onClick={regenerate} disabled={busy}>{busy ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} Regenerar plan</Button>
        {error && <Notice tone="bad" className="mt-2 text-xs">{error}</Notice>}
      </nav>

      <div className="space-y-4">
        <Notice tone="brand">Son propuestas para que tú las lances. La plataforma nunca activa campañas ni gasta presupuesto.</Notice>

        {section === 'ads' && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {m.ads.map((a, i) => (
              <Card key={i} className="p-5">
                <div className="flex items-center justify-between"><Badge tone="brand">{a.platform}</Badge><span className="text-xs text-ink-3">{a.format}</span></div>
                <p className="mt-3 text-xs font-medium tracking-wide text-ink-3 uppercase">{a.angle}</p>
                <p className="mt-1 font-semibold">“{a.hook}”</p>
                <p className="mt-2 text-sm text-ink-2">{a.concept}</p>
                <p className="mt-3 text-sm"><span className="text-ink-3">CTA:</span> {a.cta}</p>
                {productUrl && <div className="mt-3 border-t border-line pt-2"><CopyButton text={link(platformToChannel(a.platform), a.angle)} label="Copiar enlace con UTM" icon={<Link2 size={12} />} /></div>}
              </Card>
            ))}
          </div>
        )}

        {section === 'links' && (
          <Card>
            <CardHeader title="Enlaces con UTM" description="Usa un enlace distinto en cada canal. Shopify guarda de dónde viene cada venta y la plataforma te muestra el CPA y el ROAS reales por canal en Analítica." />
            <div className="space-y-4 p-5">
              <Field label="Dominio de la tienda" hint="Tu dominio propio si lo tienes conectado; si no, el de myshopify.com.">
                <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="tu-tienda.myshopify.com o tumarca.com" />
              </Field>
              {!productUrl ? (
                <p className="text-sm text-ink-3">Escribe el dominio para generar los enlaces.</p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {CHANNELS.filter((c) => c.utmSource).map((c) => (
                    <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="w-32 shrink-0 text-sm font-medium">{c.label}</span>
                      <code className="min-w-0 flex-1 truncate text-xs text-ink-2">{link(c.id)}</code>
                      <CopyButton text={link(c.id)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        )}

        {section === 'ugc' && m.ugc.map((u, i) => (
          <Card key={i}>
            <CardHeader title={u.title} description={`${u.duration} · Gancho: “${u.hook}”`} action={<CopyButton text={u.scenes.map((s, j) => `${j + 1}. [${s.shot}] ${s.voiceover}`).join('\n')} />} />
            <ol className="divide-y divide-line">
              {u.scenes.map((s, j) => (
                <li key={j} className="grid gap-1 px-5 py-3 sm:grid-cols-[40px_1fr_1.4fr]">
                  <span className="text-sm font-semibold text-ink-3">{j + 1}</span>
                  <span className="text-sm text-ink-2">{s.shot}</span>
                  <span className="text-sm">{s.voiceover}</span>
                </li>
              ))}
            </ol>
            <div className="border-t border-line px-5 py-3 text-sm"><span className="font-medium">CTA:</span> {u.cta} <p className="mt-1 text-ink-3">{u.creatorBrief}</p></div>
          </Card>
        ))}

        {section === 'copies' && (
          <div className="grid gap-4 md:grid-cols-2">
            {m.copies.map((x, i) => (
              <Card key={i} className="p-5">
                <div className="flex items-center justify-between"><Badge>{x.angle}</Badge><CopyButton text={`${x.primaryText}\n\n${x.headline}\n${x.description}`} /></div>
                <p className="mt-3 text-sm whitespace-pre-line">{x.primaryText}</p>
                <p className="mt-3 font-semibold">{x.headline}</p>
                <p className="text-sm text-ink-3">{x.description}</p>
              </Card>
            ))}
          </div>
        )}

        {section === 'calendar' && (
          <Card>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-ink-3"><th className="px-5 py-2.5 font-medium">Día</th><th className="font-medium">Canal</th><th className="font-medium">Formato</th><th className="font-medium">Tema</th><th className="px-5 font-medium">Objetivo</th></tr></thead>
              <tbody className="divide-y divide-line">
                {m.calendar.map((d) => <tr key={d.day}><td className="tabular px-5 py-2">{d.day}</td><td>{d.channel}</td><td className="text-ink-2">{d.format}</td><td>{d.topic}</td><td className="px-5 text-ink-3">{d.goal}</td></tr>)}
              </tbody>
            </table>
          </Card>
        )}

        {section === 'emails' && (['bienvenida', 'carrito'] as const).map((flow) => (
          <div key={flow}>
            <h3 className="mb-2 text-sm font-semibold">{flow === 'bienvenida' ? 'Serie de bienvenida' : 'Recuperación de carrito'}</h3>
            <div className="grid gap-4 md:grid-cols-3">
              {m.emails.filter((e) => e.flow === flow).sort((a, b) => a.order - b.order).map((e) => (
                <Card key={`${flow}${e.order}`} className="p-5">
                  <div className="flex items-center justify-between"><Badge>Email {e.order} · {e.sendAfter}</Badge><CopyButton text={`Asunto: ${e.subject}\nPreencabezado: ${e.preview}\n\n${e.body}`} /></div>
                  <p className="mt-3 font-semibold">{e.subject}</p>
                  <p className="text-xs text-ink-3">{e.preview}</p>
                  <p className="mt-3 text-sm whitespace-pre-line text-ink-2">{e.body}</p>
                </Card>
              ))}
            </div>
          </div>
        ))}

        {section === 'seo' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="lg:col-span-2">
              <CardHeader title="Palabras clave" description="Intención de búsqueda y página destino. Valida volúmenes con tu herramienta SEO." />
              <table className="w-full text-sm"><tbody className="divide-y divide-line">
                {m.seo.keywords.map((k) => <tr key={k.term}><td className="px-5 py-2 font-medium">{k.term}</td><td className="text-ink-2">{k.intent}</td><td className="px-5 text-ink-3">{k.page}</td></tr>)}
              </tbody></table>
            </Card>
            <Card className="p-5"><h3 className="text-sm font-semibold">Ideas de contenido</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">{m.seo.contentIdeas.map((x) => <li key={x}>{x}</li>)}</ul></Card>
            <Card className="p-5"><h3 className="text-sm font-semibold">SEO técnico</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">{m.seo.technical.map((x) => <li key={x}>{x}</li>)}</ul></Card>
          </div>
        )}

        {section === 'experiments' && (
          <div className="grid gap-4 md:grid-cols-2">
            {m.experiments.map((x) => (
              <Card key={x.name} className="p-5">
                <div className="flex items-center justify-between"><p className="font-semibold">{x.name}</p><Badge tone={x.priority === 'alta' ? 'brand' : 'neutral'}>Prioridad {x.priority}</Badge></div>
                <p className="mt-2 text-sm"><span className="text-ink-3">Hipótesis:</span> {x.hypothesis}</p>
                <p className="mt-1 text-sm"><span className="text-ink-3">Cambio:</span> {x.change}</p>
                <p className="mt-1 text-sm"><span className="text-ink-3">Métrica:</span> {x.metric} · <span className="text-ink-3">Muestra:</span> {x.minimumSample}</p>
              </Card>
            ))}
          </div>
        )}

        {section === 'launch' && (
          <>
            <Card className="p-5">
              <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto_auto]">
                <Field label={`Presupuesto total (${c})`}><Input type="number" min={0} step={10} value={budget} onChange={(e) => setBudget(Number(e.target.value))} /></Field>
                <Field label="Duración (días)"><Input type="number" min={7} max={120} value={days} onChange={(e) => setDays(Number(e.target.value))} /></Field>
                <Button variant="secondary" onClick={saveBudget}>Guardar</Button>
                <Button onClick={regenerate} disabled={busy}>Replanificar</Button>
              </div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-lg bg-canvas p-3"><p className="text-xs text-ink-3">Gasto diario medio</p><p className="tabular font-semibold">{money(budget / Math.max(1, days), c)}</p></div>
                <div className="rounded-lg bg-canvas p-3"><p className="text-xs text-ink-3">CPA máximo de equilibrio</p><p className="tabular font-semibold">{ue ? money(ue.breakEvenCpa, c) : '—'}</p></div>
                <div className="rounded-lg bg-canvas p-3"><p className="text-xs text-ink-3">Pedidos para no perder dinero</p><p className="tabular font-semibold">{ue && ue.breakEvenCpa > 0 ? Math.ceil(budget / ue.breakEvenCpa) : '—'}</p></div>
              </div>
              <p className="mt-2 text-xs text-ink-3">Estimación con tus supuestos de la pestaña Precios.</p>
            </Card>
            {m.launch.phases.map((p, i) => (
              <Card key={p.name}>
                <CardHeader title={`${i + 1}. ${p.name}`} description={`Días ${p.days} · ${p.objective}`} action={<div className="text-right"><p className="tabular font-semibold">{money(phaseAmounts[i], c)}</p><p className="text-xs text-ink-3">{p.budgetSharePct} % del total</p></div>} />
                <div className="grid gap-5 p-5 md:grid-cols-3">
                  <div><p className="mb-1.5 text-xs font-medium text-ink-3">Acciones</p><ul className="list-disc space-y-1 pl-5 text-sm">{p.actions.map((a) => <li key={a}>{a}</li>)}</ul></div>
                  <div><p className="mb-1.5 text-xs font-medium text-ink-3">Reparto por canal</p>
                    <ul className="space-y-1 text-sm">{p.channels.map((ch, j) => <li key={ch.channel} className="flex justify-between"><span>{ch.channel}</span><span className="tabular text-ink-2">{money(allocate(phaseAmounts[i], p.channels.map((x) => x.sharePct))[j], c)}</span></li>)}</ul>
                  </div>
                  <div><p className="mb-1.5 text-xs font-medium text-ink-3">KPIs</p><div className="flex flex-wrap gap-1.5">{p.kpis.map((k) => <Badge key={k}>{k}</Badge>)}</div></div>
                </div>
              </Card>
            ))}
            {m.launch.notes.length > 0 && <Notice>{m.launch.notes.join(' ')}</Notice>}
          </>
        )}
      </div>
    </div>
  );
}
