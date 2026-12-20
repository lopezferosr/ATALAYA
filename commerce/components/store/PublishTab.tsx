'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, CloudUpload, Download, Loader2, Rocket, ShieldAlert, XCircle } from 'lucide-react';
import { api } from '@/lib/client';
import { Button, Card, CardHeader, Field, Input, Notice, Select } from '../ui';
import type { TabProps } from './StoreWorkspace';
import type { StoreRow } from './types';

interface Check {
  ok: boolean;
  blockers: string[];
  warnings: string[];
}

export function PublishTab({ store, setStore, props }: TabProps) {
  const [check, setCheck] = useState<Check | null>(null);
  const [connectionId, setConnectionId] = useState(store.connectionId ?? props.connections[0]?.id ?? '');
  const [approved, setApproved] = useState(false);
  const [policies, setPolicies] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'ok' | 'bad' | 'warn'; text: string; notes?: string[] } | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [publishTheme, setPublishTheme] = useState(false);

  useEffect(() => {
    api<Check>(`/api/stores/${store.id}/publish`).then(setCheck).catch(() => null);
  }, [store.id, store.updatedAt]);

  const shop = props.connections.find((c) => c.id === (store.connectionId ?? connectionId));

  async function upload() {
    setBusy(true);
    setResult(null);
    try {
      const r = await api<{ notes: string[]; shop: string }>(`/api/stores/${store.id}/publish`, { body: { connectionId, updatePolicies: policies, approved: true } });
      setStore(await api<StoreRow>(`/api/stores/${store.id}`));
      setResult({ tone: r.notes.length ? 'warn' : 'ok', text: `Subida a ${r.shop} completada. El producto está en borrador y el tema sin publicar: nada es visible para tus clientes todavía.`, notes: r.notes });
      setApproved(false);
    } catch (e) {
      setResult({ tone: 'bad', text: (e as Error).message });
    }
    setBusy(false);
  }

  async function activate() {
    setBusy(true);
    setResult(null);
    try {
      await api(`/api/stores/${store.id}/activate`, { body: { confirmText, publishTheme } });
      setStore(await api<StoreRow>(`/api/stores/${store.id}`));
      setResult({ tone: 'ok', text: 'Tienda publicada. El producto ya está a la venta en tu tienda online.' });
    } catch (e) {
      setResult({ tone: 'bad', text: (e as Error).message });
    }
    setBusy(false);
  }

  const uploaded = !!store.shopifyProductId;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Revisión antes de subir" />
          <div className="space-y-2 p-5">
            {!check && <p className="text-sm text-ink-3">Comprobando…</p>}
            {check?.blockers.map((b) => <p key={b} className="flex items-start gap-2 text-sm"><XCircle size={16} className="mt-0.5 shrink-0 text-bad" />{b}</p>)}
            {check?.warnings.map((w) => <p key={w} className="flex items-start gap-2 text-sm"><ShieldAlert size={16} className="mt-0.5 shrink-0 text-warn" />{w}</p>)}
            {check?.ok && <p className="flex items-center gap-2 text-sm"><CheckCircle2 size={16} className="text-ok" />Todo listo para subir.</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title="1 · Subir a Shopify sin publicar" description="Crea o actualiza el producto en borrador, las páginas ocultas, los descuentos reales de los packs y un tema nuevo sin publicar." />
          <div className="space-y-4 p-5">
            {props.connections.length === 0 ? (
              <Notice tone="warn">No hay ninguna tienda de Shopify conectada. <Link href="/integraciones" className="font-medium underline">Conéctala en Integraciones</Link>.</Notice>
            ) : (
              <>
                <Field label="Tienda de Shopify">
                  <Select value={connectionId} onChange={(e) => setConnectionId(e.target.value)}>
                    {props.connections.map((c) => <option key={c.id} value={c.id}>{c.shopName ? `${c.shopName} (${c.shopDomain})` : c.shopDomain}</option>)}
                  </Select>
                </Field>
                <label className="flex items-start gap-2.5 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={policies} onChange={(e) => setPolicies(e.target.checked)} />
                  <span>Sustituir también las políticas legales de la tienda (devoluciones, privacidad, envíos y términos). <span className="text-ink-3">Desmárcalo si ya tienes políticas que quieres conservar.</span></span>
                </label>
                <label className="flex items-start gap-2.5 rounded-lg border border-line bg-canvas p-3 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={approved} onChange={(e) => setApproved(e.target.checked)} />
                  <span>He revisado el contenido, las imágenes tienen permiso de uso y apruebo subirlo a Shopify <strong>sin publicarlo</strong>.</span>
                </label>
                <Button onClick={upload} disabled={!approved || busy || !check?.ok || !connectionId}>
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <CloudUpload size={15} />} {uploaded ? 'Actualizar en Shopify' : 'Subir a Shopify'}
                </Button>
              </>
            )}
          </div>
        </Card>

        <Card className={uploaded ? '' : 'opacity-60'}>
          <CardHeader title="2 · Publicar" description="Pone el producto a la venta en la tienda online y publica las páginas. Esto sí lo ven tus clientes." />
          <div className="space-y-4 p-5">
            {!uploaded && <p className="text-sm text-ink-3">Disponible después de subir la tienda.</p>}
            {uploaded && store.status === 'publicada' && <Notice tone="ok">Esta tienda ya está publicada. Puedes seguir editando y usar «Actualizar en Shopify».</Notice>}
            {uploaded && store.status !== 'publicada' && (
              <>
                <label className="flex items-start gap-2.5 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={publishTheme} onChange={(e) => setPublishTheme(e.target.checked)} disabled={!store.shopifyThemeId} />
                  <span>Publicar también el tema generado y sustituir el tema actual de la tienda.{!store.shopifyThemeId && <span className="text-ink-3"> (El tema no se instaló por API: súbelo a mano con el ZIP.)</span>}</span>
                </label>
                <Field label={<>Para confirmar, escribe el nombre de la marca: <strong>{store.name}</strong></>}>
                  <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={store.name} />
                </Field>
                <Notice tone="warn">Antes de publicar en Shopify: configura pagos, envíos e impuestos y quita la contraseña de la tienda cuando quieras abrirla al público.</Notice>
                <Button variant="danger" onClick={activate} disabled={busy || confirmText.trim().toLowerCase() !== store.name.trim().toLowerCase()}>
                  <Rocket size={15} /> Publicar tienda
                </Button>
              </>
            )}
          </div>
        </Card>
        {result && (
          <Notice tone={result.tone}>
            {result.text}
            {result.notes && result.notes.length > 0 && <ul className="mt-2 list-disc pl-5">{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          </Notice>
        )}
      </div>

      <div className="space-y-4">
        <Card className="p-5">
          <h3 className="text-sm font-semibold">Estado en Shopify</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink-3">Tienda</dt><dd className="font-medium">{shop?.shopDomain ?? '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-3">Producto</dt><dd>{store.shopifyProductId ? (store.status === 'publicada' ? 'Activo' : 'Borrador') : '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-3">Tema</dt><dd>{store.shopifyThemeId ? 'Instalado' : '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-3">Páginas</dt><dd>{Object.keys(store.shopifyPageIds ?? {}).filter((k) => !k.startsWith('discount_')).length || '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-3">Descuentos de packs</dt><dd>{Object.keys(store.shopifyPageIds ?? {}).filter((k) => k.startsWith('discount_')).length || '—'}</dd></div>
          </dl>
          {shop && store.shopifyProductId && (
            <a className="mt-4 block text-sm font-medium text-brand hover:underline" href={`https://${shop.shopDomain}/admin/products/${store.shopifyProductId.split('/').pop()}`} target="_blank" rel="noreferrer noopener">Abrir el producto en Shopify →</a>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="text-sm font-semibold">Instalación manual del tema</h3>
          <p className="mt-1 text-sm text-ink-3">Si tu app no tiene permiso para instalar temas, descarga el ZIP y súbelo en Shopify: Tienda online → Temas → Añadir tema → Subir archivo ZIP.</p>
          <a href={`/api/stores/${store.id}/theme`} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-medium hover:bg-canvas"><Download size={14} /> Descargar tema</a>
        </Card>
      </div>
    </div>
  );
}
