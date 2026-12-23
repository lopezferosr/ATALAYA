'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, ExternalLink, KeyRound, Link2, Loader2, Trash2 } from 'lucide-react';
import { api, dateTime } from '@/lib/client';
import type { BusinessInfo, CostInputs } from '@/lib/types';
import type { Preferences } from '@/lib/defaults';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, Select } from '../ui';

type SecretInfo = { configured: boolean; source: 'env' | 'db' | null; hint: string | null };
interface Connection { id: string; shopDomain: string; shopName: string | null; authType: 'oauth' | 'client_credentials'; scopes: string | null; currency: string | null; updatedAt: string }

interface Props {
  business: BusinessInfo;
  businessMissing: string[];
  costs: CostInputs;
  preferences: Preferences;
  secrets: Record<string, SecretInfo>;
  connections: Connection[];
  shopify: { redirectUri: string; appUrl: string; scopes: string };
  appUrlConfigured: boolean;
}

const SECRET_META: { key: string; label: string; help: React.ReactNode; placeholder: string }[] = [
  { key: 'anthropicApiKey', label: 'Clave de la API de Claude (Anthropic)', placeholder: 'sk-ant-…', help: <>Para investigar, crear la marca y redactar. Créala en <a className="text-brand" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">la consola de Claude → API keys</a>. Sin ella, la plataforma funciona en modo plantilla.</> },
  { key: 'pexelsApiKey', label: 'Clave de Pexels (opcional)', placeholder: 'Clave de Pexels', help: <>Fotos de ambiente con licencia libre. Gratis en <a className="text-brand" href="https://www.pexels.com/api/" target="_blank" rel="noopener noreferrer">pexels.com/api</a>.</> },
  { key: 'shopifyClientId', label: 'Shopify: Client ID', placeholder: 'Client ID de tu app', help: 'Del Dev Dashboard de Shopify → tu app → Settings.' },
  { key: 'shopifyClientSecret', label: 'Shopify: Client secret', placeholder: 'Client secret de tu app', help: 'Mismo sitio que el Client ID. Nunca sale del servidor.' },
];

function CopyField({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <Input readOnly value={value} className="font-mono text-xs" />
        <Button type="button" variant="secondary" aria-label={`Copiar ${label}`} onClick={async () => { await navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? <Check size={15} /> : <Copy size={15} />}</Button>
      </div>
    </Field>
  );
}

function useSaver() {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; msg: { tone: 'ok' | 'bad'; text: string } | null }>({ busy: false, msg: null });
  async function save(payload: unknown, okText = 'Guardado') {
    setState({ busy: true, msg: null });
    try {
      await api('/api/settings', { method: 'PUT', body: payload });
      setState({ busy: false, msg: { tone: 'ok', text: okText } });
      router.refresh();
      return true;
    } catch (e) {
      setState({ busy: false, msg: { tone: 'bad', text: (e as Error).message } });
      return false;
    }
  }
  return { ...state, save };
}

export function IntegrationsView(props: Props) {
  return (
    <div className="space-y-6">
      <ShopifyCard {...props} />
      <SecretsCard secrets={props.secrets} />
      <BusinessCard business={props.business} missing={props.businessMissing} />
      <CostsCard costs={props.costs} currency={props.preferences.currency} />
      <PreferencesCard preferences={props.preferences} />
    </div>
  );
}

function ShopifyCard({ connections, shopify, secrets, appUrlConfigured }: Props) {
  const router = useRouter();
  const [shop, setShop] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const credsReady = secrets.shopifyClientId?.configured && secrets.shopifyClientSecret?.configured;
  const validShop = /^[a-z0-9][a-z0-9-]*(\.myshopify\.com)?$/i.test(shop.trim());

  async function connectDirect() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ name?: string }>('/api/shopify/connect', { body: { shop } });
      setMsg({ tone: 'ok', text: `Conectada ${r.name ?? shop}` });
      setShop('');
      router.refresh();
    } catch (e) {
      setMsg({ tone: 'bad', text: `${(e as Error).message}. Si la tienda no es de tu organización del Dev Dashboard, usa «Conectar con OAuth».` });
    }
    setBusy(false);
  }

  async function remove(id: string) {
    await api(`/api/shopify/connections/${id}`, { method: 'DELETE' });
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Shopify" description="Conexión oficial mediante una app del Dev Dashboard de Shopify (Admin API). Nada se publica sin tu aprobación." />
      <div className="grid gap-6 p-5 lg:grid-cols-2">
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Tiendas conectadas</h3>
          {connections.length === 0 ? <p className="text-sm text-ink-3">Ninguna todavía.</p> : (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {connections.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.shopName ?? c.shopDomain}</p>
                    <p className="truncate text-xs text-ink-3">{c.shopDomain} · {c.authType === 'oauth' ? 'OAuth' : 'Client credentials'}{c.currency ? ` · ${c.currency}` : ''} · {dateTime(c.updatedAt)}</p>
                  </div>
                  <button type="button" onClick={() => remove(c.id)} className="text-ink-3 hover:text-bad" aria-label="Desconectar"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
          )}
          <Field label="Dominio de la tienda" hint="Ejemplo: mi-tienda.myshopify.com">
            <Input value={shop} onChange={(e) => setShop(e.target.value)} placeholder="mi-tienda.myshopify.com" />
          </Field>
          {!credsReady && <Notice tone="warn">Primero guarda el Client ID y el Client secret de tu app en «Credenciales».</Notice>}
          <div className="flex flex-wrap gap-2">
            <a
              href={validShop && credsReady ? `/api/shopify/install?shop=${encodeURIComponent(shop.trim())}` : undefined}
              aria-disabled={!validShop || !credsReady}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${validShop && credsReady ? 'bg-ink text-white hover:bg-ink/90' : 'pointer-events-none bg-black/[.06] text-ink-3'}`}
            >
              <Link2 size={15} /> Conectar con OAuth
            </a>
            <Button variant="secondary" disabled={!validShop || !credsReady || busy} onClick={connectDirect}>{busy ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />} Conexión directa (misma organización)</Button>
          </div>
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        </div>

        <div className="space-y-4 rounded-lg bg-canvas p-4">
          <h3 className="text-sm font-semibold">Cómo crear la app en Shopify (una vez)</h3>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
            <li>Entra en el <a className="text-brand" href="https://dev.shopify.com/dashboard/" target="_blank" rel="noopener noreferrer">Dev Dashboard de Shopify <ExternalLink size={12} className="inline" /></a> → <em>Apps</em> → <em>Create app</em> → <em>Start from Dev Dashboard</em>.</li>
            <li>En <em>Versions</em>, pega la <em>App URL</em>, la URL de redirección en <em>Allowed redirection URL(s)</em> y los <em>Scopes</em> de abajo. Pulsa <em>Release</em>.</li>
            <li>En <em>Settings</em>, copia el <em>Client ID</em> y el <em>Client secret</em> y guárdalos aquí, en «Credenciales».</li>
            <li>Si la tienda es de tu misma organización, usa «Conexión directa» (tras instalar la app desde la tarjeta <em>Installs</em>). Si no, usa «Conectar con OAuth».</li>
            <li>Opcional, para ver las ventas por canal: en <em>Settings</em> → <em>Access requests</em> → <em>Protected customer data access</em> → <em>Manage</em>, marca los datos de cliente (sin nombre, dirección, email ni teléfono) y pulsa <em>Request access</em>.</li>
          </ol>
          {!appUrlConfigured && <Notice tone="warn">Define APP_URL en el servidor con la dirección pública HTTPS de la plataforma: Shopify exige que la Redirect URL coincida exactamente.</Notice>}
          <CopyField label="App URL" value={shopify.appUrl} />
          <CopyField label="Redirect URL" value={shopify.redirectUri} />
          <CopyField label="Scopes" value={shopify.scopes} />
        </div>
      </div>
    </Card>
  );
}

function SecretsCard({ secrets }: { secrets: Record<string, SecretInfo> }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const s = useSaver();
  const dirty = Object.values(values).some((v) => v.trim());

  async function saveAll() {
    const payload = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim()));
    if (await s.save({ secrets: payload }, 'Credenciales guardadas y cifradas')) setValues({});
  }

  return (
    <Card id="credenciales">
      <CardHeader title="Credenciales" description="Se cifran con AES-256-GCM usando APP_SECRET. Las variables de entorno del servidor tienen prioridad." />
      <div className="grid gap-5 p-5 md:grid-cols-2">
        {SECRET_META.map((m) => {
          const st = secrets[m.key];
          return (
            <Field
              key={m.key}
              label={<span className="flex items-center gap-2">{m.label} {st?.configured ? <Badge tone="ok">{st.source === 'env' ? 'Variable de entorno' : 'Guardada'}</Badge> : <Badge>Sin configurar</Badge>}</span>}
              hint={m.help}
            >
              <div className="flex gap-2">
                <Input
                  type={m.key === 'shopifyClientId' ? 'text' : 'password'}
                  autoComplete="off"
                  disabled={st?.source === 'env'}
                  value={values[m.key] ?? ''}
                  onChange={(e) => setValues({ ...values, [m.key]: e.target.value })}
                  placeholder={st?.hint ?? m.placeholder}
                />
                {st?.source === 'db' && <Button type="button" variant="secondary" aria-label="Borrar" onClick={() => s.save({ secrets: { [m.key]: null } }, 'Credencial eliminada')}><Trash2 size={15} /></Button>}
              </div>
            </Field>
          );
        })}
      </div>
      <div className="flex items-center gap-3 border-t border-line px-5 py-4">
        <Button disabled={!dirty || s.busy} onClick={saveAll}>Guardar credenciales</Button>
        {s.msg && <span className={`text-sm ${s.msg.tone === 'ok' ? 'text-ok' : 'text-bad'}`}>{s.msg.text}</span>}
      </div>
    </Card>
  );
}

function BusinessCard({ business, missing }: { business: BusinessInfo; missing: string[] }) {
  const [b, setB] = useState(business);
  const s = useSaver();
  const set = (k: keyof BusinessInfo) => (e: React.ChangeEvent<HTMLInputElement>) => setB({ ...b, [k]: k === 'returnDays' || k === 'freeShippingThreshold' ? Number(e.target.value) : e.target.value });
  return (
    <Card id="negocio">
      <CardHeader title="Datos del negocio" description="Se usan en las páginas legales, de contacto y de envíos de cada tienda. Son datos reales tuyos: la plataforma no los inventa." />
      {missing.length > 0 && <div className="px-5 pt-5"><Notice tone="warn">Imprescindible para publicar: {missing.join(', ')}.</Notice></div>}
      <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nombre legal o comercial *"><Input value={b.legalName} onChange={set('legalName')} /></Field>
        <Field label="NIF / CIF / VAT"><Input value={b.vatId} onChange={set('vatId')} /></Field>
        <Field label="Email de atención *"><Input type="email" value={b.email} onChange={set('email')} /></Field>
        <Field label="Teléfono"><Input value={b.phone} onChange={set('phone')} /></Field>
        <Field label="Dirección" className="lg:col-span-2"><Input value={b.address} onChange={set('address')} /></Field>
        <Field label="País"><Input value={b.country} onChange={set('country')} /></Field>
        <Field label="Zonas de envío"><Input value={b.shippingZones} onChange={set('shippingZones')} placeholder="España peninsular, Baleares…" /></Field>
        <Field label="Plazo de preparación"><Input value={b.processingDays} onChange={set('processingDays')} placeholder="1-2 días laborables" /></Field>
        <Field label="Plazo de entrega *"><Input value={b.shippingDays} onChange={set('shippingDays')} placeholder="3-7 días laborables" /></Field>
        <Field label="Días para devoluciones *" hint="Mínimo legal en la UE: 14 días."><Input type="number" min={14} value={b.returnDays} onChange={set('returnDays')} /></Field>
        <Field label="Envío de las devoluciones *" hint="Quién lo paga si el producto no tiene ningún defecto."><Select value={b.returnShippingPaidBy ?? ''} onChange={(e) => setB({ ...b, returnShippingPaidBy: e.target.value as BusinessInfo['returnShippingPaidBy'] })}><option value="">Elige una opción</option><option value="cliente">Lo paga el cliente</option><option value="tienda">Lo pago yo</option></Select></Field>
        <Field label="Envío gratis a partir de" hint="0 = sin envío gratis. Configura la misma tarifa en Shopify: la tienda muestra una barra de progreso en el carrito."><Input type="number" min={0} step="1" value={b.freeShippingThreshold ?? 0} onChange={set('freeShippingThreshold')} /></Field>
      </div>
      <div className="flex items-center gap-3 border-t border-line px-5 py-4">
        <Button disabled={s.busy} onClick={() => s.save({ business: b })}>Guardar datos del negocio</Button>
        {s.msg && <span className={`text-sm ${s.msg.tone === 'ok' ? 'text-ok' : 'text-bad'}`}>{s.msg.text}</span>}
      </div>
    </Card>
  );
}

const COST_FIELDS: { k: keyof CostInputs; label: string; unit: 'money' | '%'; hint?: string }[] = [
  { k: 'shippingCost', label: 'Coste de envío por pedido', unit: 'money' },
  { k: 'shippingCharged', label: 'Envío cobrado al cliente', unit: 'money', hint: '0 = envío gratis' },
  { k: 'paymentFeePct', label: 'Comisión de pago', unit: '%' },
  { k: 'paymentFeeFixed', label: 'Comisión fija por pago', unit: 'money' },
  { k: 'vatPct', label: 'IVA incluido en el precio', unit: '%' },
  { k: 'returnRatePct', label: 'Tasa de devoluciones', unit: '%' },
  { k: 'otherVariable', label: 'Otros costes por pedido', unit: 'money', hint: 'Packaging, apps por pedido…' },
  { k: 'cpa', label: 'Coste de adquisición (CPA)', unit: 'money', hint: 'Publicidad por pedido' },
  { k: 'fixedMonthly', label: 'Costes fijos mensuales', unit: 'money', hint: 'Plan de Shopify, apps…' },
  { k: 'targetMarginPct', label: 'Margen de contribución objetivo', unit: '%' },
];

function CostsCard({ costs, currency }: { costs: CostInputs; currency: string }) {
  const [c, setC] = useState(costs);
  const s = useSaver();
  return (
    <Card id="costes">
      <CardHeader title="Costes por defecto" description="Supuestos para cada tienda nueva (puedes ajustarlos en su pestaña Precios). Los cálculos con ellos se marcan como estimación." action={<Badge tone="warn">Estimación</Badge>} />
      <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
        {COST_FIELDS.map((f) => (
          <Field key={f.k} label={`${f.label} (${f.unit === '%' ? '%' : currency})`} hint={f.hint}>
            <Input type="number" min={0} step="0.01" value={c[f.k]} onChange={(e) => setC({ ...c, [f.k]: Number(e.target.value) })} />
          </Field>
        ))}
      </div>
      <div className="flex items-center gap-3 border-t border-line px-5 py-4">
        <Button disabled={s.busy} onClick={() => s.save({ costs: c })}>Guardar costes</Button>
        {s.msg && <span className={`text-sm ${s.msg.tone === 'ok' ? 'text-ok' : 'text-bad'}`}>{s.msg.text}</span>}
      </div>
    </Card>
  );
}

function PreferencesCard({ preferences }: { preferences: Preferences }) {
  const [p, setP] = useState(preferences);
  const s = useSaver();
  return (
    <Card id="preferencias">
      <CardHeader title="Preferencias" />
      <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Moneda"><Select value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value })}>{['EUR', 'USD', 'GBP', 'MXN', 'COP', 'ARS', 'CLP'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Modelo de IA" hint="Claude Opus 5.5 por defecto."><Input value={p.aiModel} onChange={(e) => setP({ ...p, aiModel: e.target.value })} /></Field>
        <Field label="Alerta de margen bajo (%)" hint="Avisa si el margen de contribución baja de este valor."><Input type="number" min={0} max={90} value={p.lowMarginPct} onChange={(e) => setP({ ...p, lowMarginPct: Number(e.target.value) })} /></Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-2"><input type="checkbox" checked={p.aiWebResearch} onChange={(e) => setP({ ...p, aiWebResearch: e.target.checked })} /> Investigar competencia en la web</label>
      </div>
      <div className="flex items-center gap-3 border-t border-line px-5 py-4">
        <Button disabled={s.busy} onClick={() => s.save({ preferences: p })}>Guardar preferencias</Button>
        {s.msg && <span className={`text-sm ${s.msg.tone === 'ok' ? 'text-ok' : 'text-bad'}`}>{s.msg.text}</span>}
      </div>
    </Card>
  );
}
