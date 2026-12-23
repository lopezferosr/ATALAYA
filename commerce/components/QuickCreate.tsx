'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Link2, Sparkles } from 'lucide-react';
import { api } from '@/lib/client';
import { Button, Card, Notice } from './ui';

/** Campo principal: pegar enlace → crear tienda → ir al asistente de generación. */
export function QuickCreate() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const store = await api<{ id: string }>('/api/stores', { body: { url: url.trim() } });
      router.push(`/tiendas/${store.id}?generar=1`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="bg-[radial-gradient(1200px_200px_at_0%_0%,#eef1ff,transparent)] p-6">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-brand-ink"><Sparkles size={16} /> Crear nueva tienda</div>
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Link2 size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Pega aquí la URL del producto (Shopify, Amazon, AliExpress, tu proveedor…)"
              className="h-12 w-full rounded-xl border border-line bg-white pr-4 pl-10 text-[15px] shadow-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15"
              aria-label="URL del producto"
            />
          </div>
          <Button type="submit" disabled={busy || !url} className="h-12 rounded-xl px-6 text-[15px]">{busy ? 'Analizando el producto…' : 'Generar tienda'}</Button>
        </form>
        <p className="mt-2.5 text-xs text-ink-3">Se leen solo datos públicos de la página. Nada se publica en Shopify sin tu aprobación.</p>
        {error && <Notice tone="bad" className="mt-3">{error}</Notice>}
      </div>
    </Card>
  );
}
