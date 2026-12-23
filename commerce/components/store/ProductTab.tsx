'use client';

import { useState } from 'react';
import { ImagePlus, Search, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { api } from '@/lib/client';
import type { ProductData, ProductImage } from '@/lib/types';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, OriginBadge, Select, Textarea } from '../ui';
import { ListEditor } from './ListEditor';
import type { TabProps } from './StoreWorkspace';

export function ProductTab({ store, save, props }: TabProps) {
  const [p, setP] = useState<ProductData>(store.product as ProductData);
  const [supplierId, setSupplierId] = useState(store.supplierId ?? '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<{ id: number; url: string; thumb: string; alt: string; credit: string }[]>([]);
  const [newUrl, setNewUrl] = useState('');

  const setImages = (images: ProductImage[]) => setP({ ...p, images });

  async function persist() {
    setSaving(true);
    setMsg(null);
    try {
      await save({ product: p, supplierId: supplierId || null });
      setMsg({ tone: 'ok', text: 'Cambios guardados' });
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    }
    setSaving(false);
  }

  async function upload(files: FileList | null) {
    if (!files) return;
    const added: ProductImage[] = [];
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('storeId', store.id);
      const res = await fetch('/api/uploads', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ tone: 'bad', text: data.error });
        continue;
      }
      added.push({ url: data.url, authorized: true, origin: 'usuario', alt: '' });
    }
    setImages([...p.images, ...added]);
  }

  async function searchPexels(e: React.FormEvent) {
    e.preventDefault();
    try {
      setResults(await api(`/api/pexels?q=${encodeURIComponent(q)}`));
    } catch (err) {
      setMsg({ tone: 'bad', text: (err as Error).message });
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Imágenes"
          description="Solo se suben a Shopify las imágenes que marques como autorizadas. Usa fotos de tu proveedor solo si te ha dado permiso, fotos propias o bancos con licencia."
          action={<Badge tone="ok"><ShieldCheck size={12} /> {p.images.filter((i) => i.authorized).length} autorizadas</Badge>}
        />
        <div className="p-5">
          {p.images.length === 0 && <p className="mb-4 text-sm text-ink-3">No hay imágenes. Sube las tuyas o busca fotos con licencia.</p>}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {p.images.map((img, i) => (
              <div key={img.url} className={`overflow-hidden rounded-xl border-2 bg-white ${img.authorized ? 'border-ok/60' : 'border-line'}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.alt || ''} className="aspect-square w-full bg-canvas object-cover" loading="lazy" referrerPolicy="no-referrer" />
                <div className="space-y-2 p-2.5">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input type="checkbox" checked={img.authorized} onChange={(e) => setImages(p.images.map((x, j) => (j === i ? { ...x, authorized: e.target.checked } : x)))} />
                    Tengo derechos de uso
                  </label>
                  <input className="w-full rounded border border-line px-2 py-1 text-xs" placeholder="Texto alternativo (SEO)" value={img.alt ?? ''} onChange={(e) => setImages(p.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
                  <div className="flex items-center justify-between">
                    <OriginBadge origin={img.origin} />
                    <button className="rounded p-1 text-bad hover:bg-red-50" onClick={() => setImages(p.images.filter((_, j) => j !== i))} aria-label="Quitar imagen"><Trash2 size={13} /></button>
                  </div>
                  {img.credit && <p className="text-[10px] text-ink-3">{img.credit}</p>}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-canvas px-4 py-5 text-sm text-ink-2 hover:border-brand hover:text-brand">
              <Upload size={16} /> Subir imágenes propias
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="sr-only" onChange={(e) => upload(e.target.files)} />
            </label>
            <form onSubmit={(e) => { e.preventDefault(); if (newUrl) { setImages([...p.images, { url: newUrl, authorized: false, origin: 'usuario' }]); setNewUrl(''); } }} className="flex gap-2">
              <Input type="url" placeholder="Añadir imagen por URL" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} />
              <Button variant="secondary" type="submit"><ImagePlus size={15} /></Button>
            </form>
            <form onSubmit={searchPexels} className="flex gap-2">
              <Input placeholder="Buscar fotos con licencia (Pexels)" value={q} onChange={(e) => setQ(e.target.value)} />
              <Button variant="secondary" type="submit"><Search size={15} /></Button>
            </form>
          </div>
          {results.length > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {results.map((r) => (
                <button key={r.id} className="group relative overflow-hidden rounded-lg" title={r.credit} onClick={() => { setImages([...p.images, { url: r.url, alt: r.alt, authorized: true, origin: 'usuario', credit: r.credit }]); setResults(results.filter((x) => x.id !== r.id)); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.thumb} alt={r.alt} className="aspect-square w-full object-cover transition group-hover:scale-105" />
                  <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1.5 py-1 text-[10px] text-white opacity-0 group-hover:opacity-100">Añadir · {r.credit}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Datos del producto" description="Esta es la única fuente de hechos para los textos. Corrige o completa lo que haga falta." />
        <div className="grid gap-4 p-5 lg:grid-cols-2">
          <Field label={<span className="flex items-center gap-2">Nombre <OriginBadge origin={p.origins.title} /></span>}>
            <Input value={p.title} onChange={(e) => setP({ ...p, title: e.target.value, origins: { ...p.origins, title: 'usuario' } })} />
          </Field>
          <Field label="Categoría"><Input value={p.category ?? ''} onChange={(e) => setP({ ...p, category: e.target.value })} /></Field>
          <Field label={<span className="flex items-center gap-2">Descripción de origen <OriginBadge origin={p.origins.description} /></span>} className="lg:col-span-2">
            <Textarea rows={6} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value, origins: { ...p.origins, description: 'usuario' } })} />
          </Field>
          <div className="lg:col-span-2">
            <p className="mb-1.5 flex items-center gap-2 text-[13px] font-medium text-ink-2">Especificaciones <OriginBadge origin={p.origins.specs} /></p>
            <ListEditor items={p.specs} fields={[{ key: 'label', label: 'Característica', width: '1fr' }, { key: 'value', label: 'Valor', width: '2fr' }]} onChange={(specs) => setP({ ...p, specs, origins: { ...p.origins, specs: 'usuario' } })} newItem={() => ({ label: '', value: '' })} addLabel="Añadir especificación" />
          </div>
          <Field label="Proveedor" hint="Gestiona tus proveedores en la sección Proveedores.">
            <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Sin asignar</option>
              {props.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </div>
        {p.variants.length > 0 && (
          <div className="border-t border-line p-5">
            <p className="mb-2 flex items-center gap-2 text-[13px] font-medium text-ink-2">Variantes detectadas <OriginBadge origin={p.origins.variants} /></p>
            <div className="flex flex-wrap gap-2">
              {p.variants.slice(0, 40).map((v, i) => <Badge key={i}>{v.title}{v.price != null ? ` · ${v.price}` : ''}</Badge>)}
            </div>
            <p className="mt-2 text-xs text-ink-3">En Shopify todas las variantes se crean con tu precio de venta; puedes ajustarlas después.</p>
          </div>
        )}
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={persist} disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</Button>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      </div>
    </div>
  );
}
