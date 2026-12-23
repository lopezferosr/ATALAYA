'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, Loader2, Play, RotateCcw, XCircle } from 'lucide-react';
import { api } from '@/lib/client';
import { MISSING_LABEL } from '@/lib/labels';
import type { Pricing, ProductData } from '@/lib/types';
import { Button, Card, CardHeader, Field, Input, Notice, Textarea } from '../ui';
import type { TabProps } from './StoreWorkspace';
import type { StoreRow } from './types';

const ORDER = [
  { step: 'research', label: 'Investigación de cliente y competencia', has: (s: StoreRow) => !!s.research },
  { step: 'brand', label: 'Marca, logotipo y paleta', has: (s: StoreRow) => !!s.brand },
  { step: 'pricing', label: 'Precio y márgenes', has: (s: StoreRow) => !!s.pricing?.price },
  { step: 'content', label: 'Tienda: portada, producto, FAQ y páginas', has: (s: StoreRow) => !!s.content },
  { step: 'marketing', label: 'Marketing y plan de lanzamiento', has: (s: StoreRow) => !!s.marketing },
] as const;

type RunState = Record<string, 'idle' | 'running' | 'done' | 'error'>;

export function GenerateTab({ store, setStore, props, goTo, autoStart }: TabProps & { autoStart?: boolean }) {
  const [run, setRun] = useState<RunState>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const product = store.product as ProductData | null;
  const missing = store.missing ?? [];

  async function runSteps(steps: string[]) {
    setBusy(true);
    setError('');
    let current = store;
    for (const step of steps) {
      setRun((r) => ({ ...r, [step]: 'running' }));
      try {
        current = await api<StoreRow>(`/api/stores/${store.id}/step`, { body: { step } });
        setStore(current);
        setRun((r) => ({ ...r, [step]: 'done' }));
      } catch (err) {
        setRun((r) => ({ ...r, [step]: 'error' }));
        setError((err as Error).message);
        setBusy(false);
        return;
      }
    }
    setBusy(false);
  }

  const pending = ORDER.filter((o) => !o.has(store)).map((o) => o.step);

  useEffect(() => {
    if (autoStart && !started.current && !missing.length && pending.length === ORDER.length) {
      started.current = true;
      void runSteps(pending);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, missing.length]);

  const allDone = pending.length === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {missing.length > 0 && <MissingForm store={store} setStore={setStore} onDone={(s) => { if (autoStart && !started.current) { started.current = true; setStore(s); void runStepsFrom(s); } }} />}

        <Card>
          <CardHeader
            title="Generador de tienda"
            description={props.aiEnabled ? `Con IA de Claude${props.webResearch ? ' y búsqueda web real' : ''}.` : 'Modo plantilla (sin IA): estructura completa con tus datos y campos marcados para completar.'}
            action={
              <Button onClick={() => runSteps(pending.length ? pending : ORDER.map((o) => o.step))} disabled={busy || missing.length > 0}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
                {pending.length === ORDER.length ? 'Generar todo' : pending.length ? 'Continuar' : 'Regenerar todo'}
              </Button>
            }
          />
          <ul className="divide-y divide-line">
            {ORDER.map((o) => {
              const state = run[o.step] ?? (o.has(store) ? 'done' : 'idle');
              return (
                <li key={o.step} className="flex items-center gap-3 px-5 py-3.5">
                  {state === 'running' ? <Loader2 size={18} className="animate-spin text-brand" /> : state === 'done' ? <CheckCircle2 size={18} className="text-ok" /> : state === 'error' ? <XCircle size={18} className="text-bad" /> : <Circle size={18} className="text-ink-3/50" />}
                  <span className="flex-1 text-sm">{o.label}</span>
                  {state === 'running' && <span className="text-xs text-ink-3">Trabajando… puede tardar un minuto</span>}
                  {state !== 'running' && (
                    <Button variant="ghost" className="h-8 px-2.5 text-xs" disabled={busy || missing.length > 0} onClick={() => runSteps([o.step])}>
                      <RotateCcw size={13} /> {o.has(store) ? 'Regenerar' : 'Generar'}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          {error && <Notice tone="bad" className="m-5 mt-0">{error}</Notice>}
        </Card>

        {allDone && (
          <Notice tone="ok">
            Tienda generada. Siguiente paso: <button className="font-medium underline" onClick={() => goTo('vista')}>revisa la vista previa</button>, ajusta lo que quieras en el <button className="font-medium underline" onClick={() => goTo('contenido')}>editor</button> y después <button className="font-medium underline" onClick={() => goTo('publicar')}>súbela a Shopify</button>.
          </Notice>
        )}
      </div>

      <div className="space-y-4">
        <Card className="p-5">
          <h3 className="text-sm font-semibold">Datos del producto</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <Row k="Nombre" v={product?.title || '—'} />
            <Row k="Imágenes" v={`${product?.images.length ?? 0} (${product?.images.filter((i) => i.authorized).length ?? 0} autorizadas)`} />
            <Row k="Variantes" v={String(product?.variants.length ?? 0)} />
            <Row k="Precio en origen" v={product?.sourcePrice != null ? `${product.sourcePrice} ${product.currency ?? ''}` : '—'} />
            <Row k="Tu coste" v={(store.pricing as Pricing | null)?.costs.unitCost ? `${(store.pricing as Pricing).costs.unitCost}` : 'Pendiente'} />
            <Row k="Método" v={product?.extraction.method.join(', ') || '—'} />
          </dl>
          {product?.extraction.notes.map((n) => <Notice key={n} tone="warn" className="mt-3 text-xs">{n}</Notice>)}
          <Button variant="secondary" className="mt-4 w-full" onClick={() => goTo('producto')}>Revisar producto e imágenes</Button>
        </Card>
        {props.businessMissing.length > 0 && (
          <Notice tone="warn">
            Para las páginas de envíos, devoluciones y privacidad faltan datos de tu negocio: {props.businessMissing.join(', ')}. Complétalos en <Link href="/integraciones#negocio" className="underline">Integraciones → Negocio</Link> y regenera el contenido.
          </Notice>
        )}
      </div>
    </div>
  );

  async function runStepsFrom(s: StoreRow) {
    const steps = ORDER.filter((o) => !o.has(s)).map((o) => o.step);
    await runSteps(steps);
  }
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-3">{k}</dt>
      <dd className="truncate text-right font-medium">{v}</dd>
    </div>
  );
}

function MissingForm({ store, setStore, onDone }: { store: StoreRow; setStore: (s: StoreRow) => void; onDone: (s: StoreRow) => void }) {
  const missing = store.missing ?? [];
  const product = store.product as ProductData;
  const [title, setTitle] = useState(product.title);
  const [description, setDescription] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const s = await api<StoreRow>(`/api/stores/${store.id}/missing`, {
        body: { ...(missing.includes('title') ? { title: title || undefined, description: description || undefined } : {}), unitCost: unitCost ? Number(unitCost.replace(',', '.')) : undefined },
      });
      setStore(s);
      if (!s.missing?.length) onDone(s);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <Card className="border-amber-200">
      <CardHeader title="Necesitamos un par de datos" description={`Solo lo imprescindible para no inventar información: ${missing.map((m) => MISSING_LABEL[m] ?? m).join(' y ').toLowerCase()}.`} />
      <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-2">
        {missing.includes('title') && (
          <Field label="Nombre del producto" className="sm:col-span-2"><Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Botella térmica de acero 750 ml" /></Field>
        )}
        {missing.includes('title') && (
          <Field label="Descripción o características (opcional)" hint="Pega lo que sepas del producto: materiales, medidas, uso…" className="sm:col-span-2">
            <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        )}
        {missing.includes('unitCost') && (
          <Field label="Coste unitario del producto" hint="Lo que te cobra el proveedor por unidad (sin envío al cliente). Se usa para calcular el precio y los márgenes.">
            <Input required inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Ej.: 7,40" />
          </Field>
        )}
        <div className="flex items-end sm:col-span-2">
          <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar y continuar'}</Button>
        </div>
        {error && <Notice tone="bad" className="sm:col-span-2">{error}</Notice>}
      </form>
    </Card>
  );
}
