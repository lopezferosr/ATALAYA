'use client';

import { ExternalLink } from 'lucide-react';
import type { Research } from '@/lib/types';
import { Badge, Card, CardHeader, EmptyState, Notice, OriginBadge } from '../ui';
import type { TabProps } from './StoreWorkspace';

function List({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}

export function ResearchTab({ store, goTo }: TabProps) {
  const r = store.research as Research | null;
  if (!r) return <Card><EmptyState title="Aún no hay investigación" text="Genérala desde la pestaña Generación." action={<button className="text-sm font-medium text-brand" onClick={() => goTo('generar')}>Ir a Generación</button>} /></Card>;
  return (
    <div className="space-y-6">
      <Notice tone="warn" className="flex items-center gap-2"><OriginBadge origin="estimacion" /> {r.disclaimer}</Notice>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Cliente ideal" action={<OriginBadge origin={r.origin} />} />
          <div className="space-y-4 p-5">
            <p className="text-sm font-medium">{r.audience.primary}</p>
            {r.audience.segments.map((s) => (
              <div key={s.name} className="rounded-lg border border-line p-3.5">
                <p className="text-sm font-semibold">{s.name}</p>
                <p className="mt-0.5 text-sm text-ink-3">{s.description}</p>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <div><p className="mb-1 text-xs font-medium text-ink-3">Motivaciones</p><List items={s.motivations} /></div>
                  <div><p className="mb-1 text-xs font-medium text-ink-3">Objeciones</p><List items={s.objections} /></div>
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Necesidades y oportunidades" />
          <div className="space-y-5 p-5">
            <div><p className="mb-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">Necesidades</p><List items={r.needs} /></div>
            <div><p className="mb-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">Frustraciones</p><List items={r.painPoints} /></div>
            <div><p className="mb-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">Diferenciación</p><List items={r.differentiation} /></div>
            <div><p className="mb-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">Posicionamiento de precio</p><p className="text-sm text-ink-2">{r.pricePositioning}</p></div>
            <div><p className="mb-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">Riesgos</p><List items={r.risks} /></div>
          </div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Competencia y alternativas" description="Úsalo como punto de partida: comprueba precios y propuestas en sus webs." />
        {r.competitors.length === 0 ? (
          <p className="p-5 text-sm text-ink-3">Sin competidores identificados (modo plantilla o sin búsqueda web).</p>
        ) : (
          <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {r.competitors.map((c) => (
              <div key={c.name} className="rounded-lg border border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{c.name}</p>
                  {c.priceRange && <Badge>{c.priceRange}</Badge>}
                </div>
                {c.url && <a href={c.url} target="_blank" rel="noreferrer noopener" className="mt-0.5 inline-flex items-center gap-1 text-xs text-brand">{c.url.replace(/^https?:\/\//, '').slice(0, 40)} <ExternalLink size={10} /></a>}
                <p className="mt-2 text-sm text-ink-2">{c.positioning}</p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div><p className="mb-1 font-medium text-ok">Fortalezas</p><ul className="space-y-0.5 text-ink-3">{c.strengths.map((s) => <li key={s}>· {s}</li>)}</ul></div>
                  <div><p className="mb-1 font-medium text-bad">Debilidades</p><ul className="space-y-0.5 text-ink-3">{c.weaknesses.map((s) => <li key={s}>· {s}</li>)}</ul></div>
                </div>
              </div>
            ))}
          </div>
        )}
        {r.sources.length > 0 && (
          <div className="border-t border-line p-5">
            <p className="mb-2 text-xs font-semibold tracking-wide text-ink-3 uppercase">Fuentes consultadas</p>
            <ul className="grid gap-1 text-sm sm:grid-cols-2">
              {r.sources.map((s) => <li key={s.url} className="truncate"><a className="text-brand hover:underline" href={s.url} target="_blank" rel="noreferrer noopener">{s.title || s.url}</a></li>)}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
