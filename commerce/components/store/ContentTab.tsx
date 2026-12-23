'use client';

import { useState } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import type { StoreContent } from '@/lib/types';
import { Button, Card, EmptyState, Field, Input, Notice, OriginBadge, Textarea, cx } from '../ui';
import { ListEditor } from './ListEditor';
import type { TabProps } from './StoreWorkspace';

const ICONS = ['truck', 'shield', 'sparkles', 'leaf', 'heart', 'clock', 'refresh', 'star'].map((v) => ({ value: v, label: v }));
const PAGE_NAMES: Record<keyof StoreContent['pages'], string> = { about: 'Sobre nosotros', contact: 'Contacto', shipping: 'Envíos', returns: 'Devoluciones', privacy: 'Privacidad', terms: 'Términos' };

function Section({ title, description, children, defaultOpen = false }: { title: string; description?: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card>
      <button className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <span className="block text-[15px] font-semibold">{title}</span>
          {description && <span className="block text-sm text-ink-3">{description}</span>}
        </span>
        <ChevronDown size={18} className={cx('text-ink-3 transition', open && 'rotate-180')} />
      </button>
      {open && <div className="space-y-4 border-t border-line p-5">{children}</div>}
    </Card>
  );
}

export function ContentTab({ store, save, goTo }: TabProps) {
  const [c, setC] = useState<StoreContent | null>(store.content as StoreContent | null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  if (!c) return <Card><EmptyState title="Aún no hay contenido" text="Genera la tienda desde la pestaña Generación." action={<button className="text-sm font-medium text-brand" onClick={() => goTo('generar')}>Ir a Generación</button>} /></Card>;

  const set = <K extends keyof StoreContent>(k: K, v: StoreContent[K]) => setC({ ...c, [k]: v });
  const home = (k: keyof StoreContent['home'], v: unknown) => setC({ ...c, home: { ...c.home, [k]: v } });
  const prod = (k: keyof StoreContent['product'], v: unknown) => setC({ ...c, product: { ...c.product, [k]: v } });
  const todos = JSON.stringify(c).match(/\[Completa:[^\]]*\]/g)?.length ?? 0;

  async function persist() {
    setSaving(true);
    setMsg(null);
    try {
      await save({ content: c });
      setMsg({ tone: 'ok', text: 'Contenido guardado. La vista previa ya muestra los cambios.' });
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    }
    setSaving(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <OriginBadge origin={c.origin} />
        {todos > 0 && <span className="inline-flex items-center gap-1.5 text-sm text-warn"><AlertTriangle size={15} /> {todos} campos por completar (marcados con [Completa: …])</span>}
      </div>
      {c.reviewNotes.length > 0 && (
        <Notice tone="warn">
          <p className="mb-1 font-medium">Verifica antes de publicar</p>
          <ul className="list-disc space-y-0.5 pl-5">{c.reviewNotes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </Notice>
      )}

      <Section title="Portada" description="Primera pantalla, propuestas de valor e historia" defaultOpen>
        <Field label="Barra de anuncio" hint="Solo datos ciertos: plazos, devoluciones, envío."><Input value={c.announcement} onChange={(e) => set('announcement', e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Titular"><Input value={c.home.heroTitle} onChange={(e) => home('heroTitle', e.target.value)} /></Field>
          <Field label="Botón"><Input value={c.home.heroCta} onChange={(e) => home('heroCta', e.target.value)} /></Field>
        </div>
        <Field label="Subtítulo"><Textarea rows={2} value={c.home.heroSubtitle} onChange={(e) => home('heroSubtitle', e.target.value)} /></Field>
        <p className="text-[13px] font-medium text-ink-2">Propuestas de valor</p>
        <ListEditor items={c.home.valueProps} fields={[{ key: 'title', label: 'Título' }, { key: 'text', label: 'Texto', width: '2fr' }, { key: 'icon', label: 'Icono', type: 'select', options: ICONS, width: '120px' }]} onChange={(v) => home('valueProps', v)} newItem={() => ({ title: '', text: '', icon: 'sparkles' })} max={4} />
        <p className="text-[13px] font-medium text-ink-2">Bloques destacados (texto junto a una imagen)</p>
        <ListEditor items={c.home.highlights ?? []} fields={[{ key: 'title', label: 'Título' }, { key: 'text', label: 'Texto', width: '2fr', multiline: true }]} onChange={(v) => home('highlights', v)} newItem={() => ({ title: '', text: '' })} max={4} />
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <Field label="Título de la historia"><Input value={c.home.storyTitle} onChange={(e) => home('storyTitle', e.target.value)} /></Field>
          <Field label="Historia de marca"><Textarea rows={3} value={c.home.storyText} onChange={(e) => home('storyText', e.target.value)} /></Field>
        </div>
      </Section>

      <Section title="Página de producto" description="Textos orientados a conversión, sin promesas sin verificar" defaultOpen>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título del producto"><Input value={c.product.title} onChange={(e) => prod('title', e.target.value)} /></Field>
          <Field label="Subtítulo"><Input value={c.product.subtitle} onChange={(e) => prod('subtitle', e.target.value)} /></Field>
        </div>
        <Field label="Descripción (HTML sencillo)"><Textarea rows={6} className="font-mono text-[13px]" value={c.product.descriptionHtml} onChange={(e) => prod('descriptionHtml', e.target.value)} /></Field>
        <p className="text-[13px] font-medium text-ink-2">Beneficios</p>
        <ListEditor items={c.product.benefits} fields={[{ key: 'title', label: 'Beneficio' }, { key: 'text', label: 'Explicación', width: '2fr', multiline: true }]} onChange={(v) => prod('benefits', v)} newItem={() => ({ title: '', text: '' })} max={8} />
        <p className="text-[13px] font-medium text-ink-2">Características</p>
        <ListEditor items={c.product.features} fields={[{ key: 'label', label: 'Característica' }, { key: 'value', label: 'Valor', width: '2fr' }]} onChange={(v) => prod('features', v)} newItem={() => ({ label: '', value: '' })} />
        <p className="text-[13px] font-medium text-ink-2">Guía de uso</p>
        <ListEditor items={c.product.howTo} fields={[{ key: 'step', label: 'Paso' }, { key: 'text', label: 'Instrucción', width: '2fr', multiline: true }]} onChange={(v) => prod('howTo', v)} newItem={() => ({ step: `Paso ${c.product.howTo.length + 1}`, text: '' })} max={6} />
        <p className="text-[13px] font-medium text-ink-2">Preguntas frecuentes</p>
        <ListEditor items={c.product.faq} fields={[{ key: 'q', label: 'Pregunta' }, { key: 'a', label: 'Respuesta', width: '2fr', multiline: true }]} onChange={(v) => prod('faq', v)} newItem={() => ({ q: '', a: '' })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Garantía" hint="Basada en tu política real de devoluciones."><Input value={c.product.guarantee} onChange={(e) => prod('guarantee', e.target.value)} /></Field>
          <Field label="Nota de envío"><Input value={c.product.shippingNote} onChange={(e) => prod('shippingNote', e.target.value)} /></Field>
        </div>
        <Field label="Qué incluye (uno por línea)" hint="Solo lo que conste en el producto."><Textarea rows={3} value={c.product.whatsInTheBox.join('\n')} onChange={(e) => prod('whatsInTheBox', e.target.value.split('\n').filter(Boolean))} /></Field>
      </Section>

      <Section title="Packs y venta cruzada" description="Los descuentos de los packs se crean como descuentos automáticos reales en Shopify">
        <ListEditor
          items={c.bundles as unknown as Record<string, unknown>[]}
          fields={[{ key: 'name', label: 'Nombre' }, { key: 'quantity', label: 'Unidades', type: 'number', width: '100px' }, { key: 'discountPct', label: 'Descuento %', type: 'number', width: '110px' }, { key: 'highlight', label: 'Etiqueta (opcional)' }]}
          onChange={(v) => set('bundles', v as unknown as StoreContent['bundles'])}
          newItem={() => ({ name: '', quantity: c.bundles.length + 1, discountPct: 0, highlight: '' })}
          max={4}
        />
        <p className="text-xs text-ink-3">Revisa en la pestaña Precios que el margen de cada pack siga siendo positivo.</p>
        <p className="text-[13px] font-medium text-ink-2">Ideas de venta cruzada</p>
        <ListEditor items={c.crossSell} fields={[{ key: 'title', label: 'Complemento' }, { key: 'text', label: 'Por qué', width: '2fr' }]} onChange={(v) => set('crossSell', v)} newItem={() => ({ title: '', text: '' })} max={6} />
      </Section>

      <Section title="SEO básico">
        <Field label={`Título SEO (${c.seo.title.length}/60)`}><Input value={c.seo.title} onChange={(e) => set('seo', { ...c.seo, title: e.target.value })} /></Field>
        <Field label={`Meta descripción (${c.seo.description.length}/155)`}><Textarea rows={2} value={c.seo.description} onChange={(e) => set('seo', { ...c.seo, description: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="URL del producto (handle)"><Input value={c.seo.handle} onChange={(e) => set('seo', { ...c.seo, handle: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} /></Field>
          <Field label="Palabras clave" hint="Separadas por comas"><Input value={c.seo.keywords.join(', ')} onChange={(e) => set('seo', { ...c.seo, keywords: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
        </div>
      </Section>

      <Section title="Páginas: contacto, envíos, devoluciones y privacidad" description="Generadas con los datos reales de tu negocio. Revísalas con un profesional.">
        {(Object.keys(PAGE_NAMES) as (keyof StoreContent['pages'])[]).map((k) => (
          <div key={k} className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-[220px_1fr]">
            <Field label={PAGE_NAMES[k]}><Input value={c.pages[k].title} onChange={(e) => set('pages', { ...c.pages, [k]: { ...c.pages[k], title: e.target.value } })} /></Field>
            <Field label="Contenido (HTML)"><Textarea rows={5} className="font-mono text-[12.5px]" value={c.pages[k].body} onChange={(e) => set('pages', { ...c.pages, [k]: { ...c.pages[k], body: e.target.value } })} /></Field>
          </div>
        ))}
      </Section>

      <div className="sticky bottom-0 -mx-8 max-sm:-mx-4 flex items-center gap-3 border-t border-line bg-canvas/95 px-8 max-sm:px-4 py-3 backdrop-blur">
        <Button onClick={persist} disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</Button>
        <Button variant="secondary" onClick={async () => { await persist(); goTo('vista'); }}>Guardar y ver vista previa</Button>
        {msg && <Notice tone={msg.tone} className="py-1.5">{msg.text}</Notice>}
      </div>
    </div>
  );
}
