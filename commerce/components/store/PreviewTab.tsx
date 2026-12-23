'use client';

import { useState } from 'react';
import { Monitor, RefreshCw, Smartphone } from 'lucide-react';
import { Button, Card, EmptyState, Notice, cx } from '../ui';
import type { TabProps } from './StoreWorkspace';

const PAGES = [
  { id: 'home', label: 'Inicio' },
  { id: 'product', label: 'Producto' },
  { id: 'cart', label: 'Carrito' },
  { id: 'contact', label: 'Contacto' },
  { id: 'shipping', label: 'Envíos' },
  { id: 'returns', label: 'Devoluciones' },
  { id: 'privacy', label: 'Privacidad' },
];

export function PreviewTab({ store, goTo }: TabProps) {
  const [page, setPage] = useState('home');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [nonce, setNonce] = useState(0);
  const images = store.product?.images ?? [];
  const onlySourcePhotos = images.length > 0 && !images.some((i) => i.authorized);
  const [photos, setPhotos] = useState(true);
  const showPhotos = onlySourcePhotos && photos;
  if (!store.brand || !store.content) return <Card><EmptyState title="La vista previa estará lista cuando generes marca y contenido" action={<button className="text-sm font-medium text-brand" onClick={() => goTo('generar')}>Ir a Generación</button>} /></Card>;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-white p-1">
          {PAGES.map((p) => (
            <button key={p.id} onClick={() => setPage(p.id)} className={cx('h-8 rounded-md px-3 text-sm', page === p.id ? 'bg-ink text-white' : 'text-ink-2 hover:bg-canvas')}>{p.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-line bg-white p-1">
            <button onClick={() => setDevice('desktop')} className={cx('grid h-8 w-9 place-items-center rounded-md', device === 'desktop' ? 'bg-canvas text-ink' : 'text-ink-3')} aria-label="Escritorio"><Monitor size={16} /></button>
            <button onClick={() => setDevice('mobile')} className={cx('grid h-8 w-9 place-items-center rounded-md', device === 'mobile' ? 'bg-canvas text-ink' : 'text-ink-3')} aria-label="Móvil"><Smartphone size={16} /></button>
          </div>
          <Button variant="secondary" onClick={() => setNonce((n) => n + 1)}><RefreshCw size={14} /> Recargar</Button>
          <Button onClick={() => goTo('contenido')}>Editar</Button>
        </div>
      </div>
      {!images.some((i) => i.authorized) && (
        <Notice tone="brand" className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span>{showPhotos ? 'Ves las fotos del enlace solo para hacerte una idea: no son tuyas y no se subirán a Shopify.' : 'Las ilustraciones ocupan el lugar de tus fotos. Así se subiría la tienda ahora mismo.'} <button className="font-medium underline underline-offset-2" onClick={() => goTo('producto')}>Añadir fotos</button></span>
          {onlySourcePhotos && <button className="rounded-md border border-indigo-200 bg-white px-3 py-1.5 text-[13px] font-medium" onClick={() => setPhotos((v) => !v)}>{showPhotos ? 'Ver como se subiría' : 'Ver con las fotos del enlace'}</button>}
        </Notice>
      )}
      <div className="grid place-items-center rounded-2xl border border-line bg-[repeating-linear-gradient(45deg,#f3f4f6,#f3f4f6_10px,#f6f7f9_10px,#f6f7f9_20px)] p-4">
        <iframe
          key={`${page}-${nonce}-${showPhotos}`}
          title="Vista previa de la tienda"
          src={`/preview/${store.id}?p=${page}${showPhotos ? '&fotos=1' : ''}`}
          className={cx('rounded-xl border border-line bg-white shadow-xl transition-all', device === 'mobile' ? 'h-[760px] w-[390px]' : 'h-[780px] w-full')}
        />
      </div>
      <p className="mt-3 text-xs text-ink-3">Vista previa con la misma maqueta y estilos que el tema de Shopify. El carrito y los pagos reales funcionan en Shopify tras publicar.</p>
    </div>
  );
}
