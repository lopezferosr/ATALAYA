'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Download, ExternalLink, Trash2 } from 'lucide-react';
import { api } from '@/lib/client';
import type { StoreStatus } from '@/lib/types';
import { Button, StatusBadge, cx } from '../ui';
import { BrandMark } from '../BrandMark';
import type { StoreRow } from './types';
import { GenerateTab } from './GenerateTab';
import { ResearchTab } from './ResearchTab';
import { BrandTab } from './BrandTab';
import { ProductTab } from './ProductTab';
import { ContentTab } from './ContentTab';
import { PreviewTab } from './PreviewTab';
import { PricingTab } from './PricingTab';
import { MarketingTab } from './MarketingTab';
import { PublishTab } from './PublishTab';
import { LaunchTab } from './LaunchTab';

export interface WorkspaceProps {
  initial: StoreRow;
  connections: { id: string; shopDomain: string; shopName: string | null }[];
  suppliers: { id: string; name: string }[];
  aiEnabled: boolean;
  webResearch: boolean;
  lowMarginPct: number;
  businessMissing: string[];
}

export interface TabProps {
  store: StoreRow;
  setStore: (s: StoreRow) => void;
  save: (patch: Record<string, unknown>) => Promise<StoreRow>;
  props: WorkspaceProps;
  goTo: (tab: TabId) => void;
}

const TABS = [
  { id: 'generar', label: 'Generación' },
  { id: 'producto', label: 'Producto' },
  { id: 'investigacion', label: 'Investigación' },
  { id: 'marca', label: 'Marca' },
  { id: 'contenido', label: 'Editor' },
  { id: 'vista', label: 'Vista previa' },
  { id: 'precios', label: 'Precios' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'publicar', label: 'Publicar' },
  { id: 'lanzamiento', label: 'Lanzamiento' },
] as const;
export type TabId = (typeof TABS)[number]['id'];

export function StoreWorkspace(props: WorkspaceProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [store, setStore] = useState(props.initial);
  const initialTab = (params.get('tab') as TabId) || (props.initial.status === 'subida' || props.initial.status === 'publicada' ? 'lanzamiento' : props.initial.status === 'revision' ? 'vista' : 'generar');
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === initialTab) ? initialTab : 'generar');

  const save = useCallback(
    async (patch: Record<string, unknown>) => {
      const next = await api<StoreRow>(`/api/stores/${store.id}`, { method: 'PATCH', body: patch });
      setStore(next);
      return next;
    },
    [store.id],
  );

  async function remove() {
    if (!confirm(`¿Eliminar «${store.name}» de la plataforma? No borra nada en Shopify.`)) return;
    await api(`/api/stores/${store.id}`, { method: 'DELETE' });
    router.push('/tiendas');
  }

  const goTo = (t: TabId) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', t);
    url.searchParams.delete('generar');
    window.history.replaceState(null, '', url);
  };
  const tabProps: TabProps = { store, setStore, save, props, goTo };

  return (
    <>
      <Link href="/tiendas" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><ArrowLeft size={14} /> Mis tiendas</Link>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark store={store} size={44} />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-2xl font-semibold tracking-tight">{store.name}</h1>
              <StatusBadge status={store.status as StoreStatus} />
            </div>
            <a href={store.sourceUrl} target="_blank" rel="noreferrer noopener" className="inline-flex max-w-xl items-center gap-1 truncate text-xs text-ink-3 hover:text-ink">
              {store.sourceUrl} <ExternalLink size={11} />
            </a>
          </div>
        </div>
        <div className="flex gap-2">
          {store.brand && store.content && (
            <a href={`/api/stores/${store.id}/theme`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-medium hover:bg-canvas">
              <Download size={15} /> Tema (.zip)
            </a>
          )}
          <Button variant="ghost" onClick={remove} aria-label="Eliminar tienda" title="Eliminar tienda"><Trash2 size={16} /></Button>
        </div>
      </div>

      <div className="sticky top-0 z-10 -mx-8 max-sm:-mx-4 mb-6 border-b border-line bg-canvas/90 px-8 max-sm:px-4 backdrop-blur" role="tablist">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => goTo(t.id)}
              className={cx('relative h-11 shrink-0 px-3 text-sm transition', tab === t.id ? 'font-medium text-ink' : 'text-ink-3 hover:text-ink')}
            >
              {t.label}
              {tab === t.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" />}
            </button>
          ))}
        </div>
      </div>

      <div className="animate-fade-in" key={tab}>
        {tab === 'generar' && <GenerateTab {...tabProps} autoStart={params.get('generar') === '1'} />}
        {tab === 'producto' && <ProductTab {...tabProps} />}
        {tab === 'investigacion' && <ResearchTab {...tabProps} />}
        {tab === 'marca' && <BrandTab {...tabProps} />}
        {tab === 'contenido' && <ContentTab {...tabProps} />}
        {tab === 'vista' && <PreviewTab {...tabProps} />}
        {tab === 'precios' && <PricingTab {...tabProps} />}
        {tab === 'marketing' && <MarketingTab {...tabProps} />}
        {tab === 'publicar' && <PublishTab {...tabProps} />}
        {tab === 'lanzamiento' && <LaunchTab {...tabProps} />}
      </div>
    </>
  );
}
