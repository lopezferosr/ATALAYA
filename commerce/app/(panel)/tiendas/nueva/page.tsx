import { PageHeader, Card } from '@/components/ui';
import { QuickCreate } from '@/components/QuickCreate';
import { PLAYBOOK } from '@/lib/knowledge/playbook';
import { aiAvailable } from '@/lib/server/ai';
import { Notice } from '@/components/ui';
import Link from 'next/link';

export const metadata = { title: 'Nueva tienda' };

const STEPS = [
  ['Análisis del enlace', 'Nombre, descripción, imágenes, variantes y precio publicados en la página. Si algo falta, te lo pedimos.'],
  ['Investigación', 'Cliente ideal, necesidades, objeciones, competencia y oportunidades de diferenciación.'],
  ['Marca', 'Nombre original, eslogan, tono, paleta accesible, tipografía y logotipo.'],
  ['Precios', 'Precio recomendado según tus costes, margen objetivo, CPA y ROAS de equilibrio.'],
  ['Tienda', 'Portada, ficha de producto, FAQ, guía de uso, packs, venta cruzada, SEO y páginas legales.'],
  ['Marketing', 'Anuncios, guiones UGC, emails, calendario, SEO, experimentos y plan de lanzamiento.'],
];

export default async function NewStorePage() {
  const ai = await aiAvailable();
  return (
    <>
      <PageHeader title="Crear nueva tienda" description="Pegar enlace → generar marca y tienda → revisar → publicar en Shopify." />
      {!ai && (
        <Notice tone="warn" className="mb-4">
          Sin clave de la API de Claude la plataforma funciona en <strong>modo plantilla</strong>: genera la estructura completa con tus datos y marca lo que debes completar. Añade la clave en <Link className="underline" href="/integraciones">Integraciones</Link> para investigación con búsqueda web y textos de IA.
        </Notice>
      )}
      <QuickCreate />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-semibold">Qué hace el generador</h2>
          <ol className="mt-4 space-y-4">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">{i + 1}</span>
                <div><p className="text-sm font-medium">{t}</p><p className="text-sm text-ink-3">{d}</p></div>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="p-6">
          <h2 className="font-semibold">Principios que aplica</h2>
          <p className="mt-1 text-sm text-ink-3">Extraídos de estrategias públicas de marcas DTC que han escalado. Se aplican como principios: nunca se copian marcas, fotos ni textos.</p>
          <ul className="mt-4 grid gap-2.5">
            {PLAYBOOK.slice(0, 10).map((p) => (
              <li key={p.id} className="text-sm"><span className="font-medium">{p.title}.</span> <span className="text-ink-3">{p.rule}</span></li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
