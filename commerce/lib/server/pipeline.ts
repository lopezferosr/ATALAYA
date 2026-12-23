import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';
import { buildLogoSvg, FONT_PAIRS } from '@/lib/brandkit';
import { ensureAccessible, isHex, readableOn } from '@/lib/color';
import { suggestPrices } from '@/lib/finance';
import { essentialMissing } from '@/lib/generator/extract';
import { BrandSchema, ContentSchema, MarketingSchema, ResearchSchema } from '@/lib/generator/schemas';
import { brandPrompt, contentPrompt, marketingPrompt, researchPrompt, researchStructurePrompt, SYSTEM } from '@/lib/generator/prompts';
import { localizeOptions, looksSpanish } from '@/lib/generator/niches';
import { fillPlaceholders, legalPages, outdatedTexts, slugify, templateBrand, templateContent, templateMarketing, templateResearch } from '@/lib/generator/templates';
import type { Brand, CostInputs, Marketing, Pricing, ProductData, Research, StoreContent } from '@/lib/types';
import { sanitizeHtml } from '@/lib/sanitize';
import { aiAvailable, generateStructured, webResearch } from './ai';
import { extractProduct } from './extractProduct';
import { getBusinessInfo, getCostDefaults, getPreferences } from './settings';
import { runTask } from './tasks';
import { HttpError } from './api';

export const STEPS = ['research', 'brand', 'content', 'pricing', 'marketing'] as const;
export type Step = (typeof STEPS)[number];

export type StoreRow = typeof schema.stores.$inferSelect;

export async function findStore(id: string): Promise<StoreRow | null> {
  const db = await getDb();
  const store = await db.query.stores.findFirst({ where: eq(schema.stores.id, id) });
  return store ? completeStore(store) : null;
}

export async function getStore(id: string): Promise<StoreRow> {
  const store = await findStore(id);
  if (!store) throw new HttpError(404, 'Tienda no encontrada');
  return store;
}

/**
 * Pone al día una tienda ya generada: rellena los huecos del modo plantilla y las páginas legales cuando el dueño
 * completa los datos del negocio. No toca lo que haya escrito él ni lo que haya redactado la IA.
 */
async function completeStore(store: StoreRow): Promise<StoreRow> {
  const { brand, content, research, marketing } = store;
  const product = store.product as ProductData | null;
  if (!product?.title || !brand || !content || store.status === 'generando') return store;
  const biz = await getBusinessInfo();
  const template = content.origin === 'plantilla';
  const fromSource = (field: 'title' | 'description') => (product.origins?.[field] === 'usuario' ? '' : product[field] ?? '');
  const sourceText = `${fromSource('description')} ${looksSpanish(product.title) ? '' : fromSource('title')}`;
  const patch: Partial<StoreRow> = {};

  let nextBrand = brand;
  if (brand.origin === 'plantilla') {
    const fresh = templateBrand(product);
    nextBrand = { ...brand, ...fillPlaceholders({ tagline: brand.tagline, mission: brand.mission }, { tagline: fresh.tagline, mission: fresh.mission }, { sourceText }) };
    if (JSON.stringify(nextBrand) !== JSON.stringify(brand)) patch.brand = nextBrand;
  }
  let nextContent: StoreContent;
  if (template) {
    const fresh = templateContent(product, nextBrand, biz);
    const { reviewNotes, ...editable } = fresh;
    nextContent = { ...content, ...fillPlaceholders<Partial<StoreContent>>(content, editable, { sourceText, outdated: [...outdatedTexts(product, nextBrand, fresh), ...(looksSpanish(product.title) || product.origins?.title === 'usuario' ? [] : [product.title])] }) };
    // Las notas solo se renuevan si el contenido ha cambiado, para no recuperar las que el dueño ya revisó.
    if (JSON.stringify(nextContent) !== JSON.stringify(content)) nextContent.reviewNotes = reviewNotes;
  } else {
    nextContent = { ...content, pages: fillPlaceholders(content.pages, legalPages(biz, nextBrand.name)) };
    if (biz.shippingDays && /\[Completa:/.test(content.product.shippingNote)) nextContent.product = { ...content.product, shippingNote: `Envío en ${biz.shippingDays}` };
  }
  if (JSON.stringify(nextContent) !== JSON.stringify(content)) patch.content = nextContent;
  if (research?.origin === 'plantilla') {
    const next = fillPlaceholders(research, templateResearch(product), { sourceText });
    if (JSON.stringify(next) !== JSON.stringify(research)) patch.research = next;
  }
  if (marketing?.origin === 'plantilla') {
    const next = fillPlaceholders(marketing, templateMarketing(product, nextBrand, nextContent, marketing.launch.totalBudget, marketing.launch.days), { sourceText });
    if (JSON.stringify(next) !== JSON.stringify(marketing)) patch.marketing = next;
  }
  if (!store.shopifyProductId) {
    const localized = localizeOptions(product);
    if (localized !== product) patch.product = localized;
  }
  if (!Object.keys(patch).length) return store;
  const db = await getDb();
  // Sin tocar updatedAt: no es un cambio hecho por el dueño.
  await db.update(schema.stores).set(patch).where(eq(schema.stores.id, store.id));
  return { ...store, ...patch };
}

export async function updateStore(id: string, patch: Partial<StoreRow>) {
  const db = await getDb();
  await db.update(schema.stores).set({ ...patch, updatedAt: new Date().toISOString() }).where(eq(schema.stores.id, id));
}

/** Paso 1: crear la tienda y analizar el enlace. */
export async function createFromUrl(url: string, unitCost?: number): Promise<StoreRow> {
  const db = await getDb();
  const id = newId('s_');
  const costs = await getCostDefaults();
  const prefs = await getPreferences();
  await db.insert(schema.stores).values({ id, name: 'Nueva tienda', status: 'generando', sourceUrl: url });

  let product: ProductData;
  try {
    product = await runTask('extract', id, `Analizando ${new URL(url).hostname}`, async () => {
      const p = await extractProduct(url);
      return { result: localizeOptions(p), summary: `Producto analizado: ${p.title || 'sin nombre'} (${p.images.length} imágenes, ${p.variants.length} variantes)`, detail: { method: p.extraction.method, notes: p.extraction.notes } };
    });
  } catch (err) {
    // Si la web no responde, seguimos con un producto vacío y pedimos los datos imprescindibles.
    product = {
      title: '',
      description: '',
      images: [],
      options: [],
      variants: [],
      specs: [],
      extraction: { method: [], fetchedAt: new Date().toISOString(), finalUrl: url, notes: [`No se pudo leer la página: ${err instanceof Error ? err.message : String(err)}`] },
      origins: {},
    };
  }
  const pricing: Pricing = {
    currency: product.currency || prefs.currency,
    price: 0,
    costs: { ...costs, unitCost: unitCost && unitCost > 0 ? unitCost : 0 },
    origin: 'estimacion',
    rationale: '',
  };
  const missing = essentialMissing(product, pricing.costs.unitCost);
  await updateStore(id, {
    name: product.title ? product.title.slice(0, 80) : 'Nueva tienda',
    product,
    pricing,
    missing,
    status: missing.length ? 'faltan_datos' : 'borrador',
  });
  return getStore(id);
}

/** Completa los datos imprescindibles que faltaban. */
export async function provideMissing(id: string, data: { title?: string; description?: string; unitCost?: number; imageUrls?: string[] }) {
  const store = await getStore(id);
  const product = { ...(store.product as ProductData) };
  const pricing = { ...(store.pricing as Pricing) };
  if (data.title) {
    product.title = data.title.trim();
    product.origins = { ...product.origins, title: 'usuario' };
  }
  if (data.description) {
    product.description = data.description.trim();
    product.origins = { ...product.origins, description: 'usuario' };
  }
  if (data.unitCost && data.unitCost > 0) pricing.costs = { ...pricing.costs, unitCost: data.unitCost };
  for (const url of data.imageUrls ?? []) {
    if (!product.images.some((i) => i.url === url)) product.images.push({ url, authorized: true, origin: 'usuario' });
  }
  const missing = essentialMissing(product, pricing.costs.unitCost);
  await updateStore(id, { product, pricing, missing, name: store.name === 'Nueva tienda' && product.title ? product.title.slice(0, 80) : store.name, status: missing.length ? 'faltan_datos' : 'borrador' });
  return getStore(id);
}

function brandFromAi(ai: Awaited<ReturnType<typeof generateStructured<typeof BrandSchema>>>): Brand {
  const pair = FONT_PAIRS.find((f) => f.id === ai.fontPairId) ?? FONT_PAIRS[0];
  const p = ai.palette;
  const palette = ensureAccessible({
    primary: isHex(p.primary) ? p.primary : '#1f2937',
    primaryText: readableOn(isHex(p.primary) ? p.primary : '#1f2937'),
    accent: isHex(p.accent) ? p.accent : '#f59e0b',
    background: isHex(p.background) ? p.background : '#ffffff',
    surface: isHex(p.surface) ? p.surface : '#f5f5f4',
    text: isHex(p.text) ? p.text : '#111827',
    muted: isHex(p.muted) ? p.muted : '#6b7280',
    border: isHex(p.border) ? p.border : '#e5e7eb',
  });
  const name = ai.chosenName.trim();
  return {
    origin: 'ia',
    name,
    nameOptions: ai.nameOptions,
    tagline: ai.tagline,
    mission: ai.mission,
    voice: ai.voice,
    palette,
    fonts: { heading: pair.heading, body: pair.body },
    logo: { style: ai.logoStyle, symbol: ai.logoSymbol, svg: buildLogoSvg({ name, style: ai.logoStyle, symbol: ai.logoSymbol, palette, font: pair.heading }) },
    radius: Math.max(0, Math.min(24, Math.round(ai.radius))),
  };
}

/** Ejecuta un paso del generador. Usa IA si hay clave; si no, el modo plantilla. */
export async function runStep(id: string, step: Step, opts: { budget?: number; days?: number } = {}): Promise<StoreRow> {
  const store = await getStore(id);
  if (store.missing?.length) throw new HttpError(409, 'Faltan datos imprescindibles del producto', { missing: store.missing });
  const product = store.product as ProductData;
  const useAi = await aiAvailable();
  const prefs = await getPreferences();
  const biz = await getBusinessInfo();
  const market = `${biz.country || 'España'} (idioma ${prefs.language === 'es' ? 'español' : prefs.language}, moneda ${prefs.currency})`;
  await updateStore(id, { status: 'generando' });

  try {
    if (step === 'research') {
      const research = await runTask('research', id, useAi ? 'Investigando cliente y competencia' : 'Análisis de mercado (plantilla)', async () => {
        if (!useAi) return { result: templateResearch(product), summary: 'Análisis de plantilla generado (sin IA)' };
        let notes = '';
        let sources: Research['sources'] = [];
        if (prefs.aiWebResearch) {
          const web = await webResearch(SYSTEM, researchPrompt(product, market));
          notes = web.notes;
          sources = web.sources;
        }
        const ai = await generateStructured(ResearchSchema, SYSTEM, researchStructurePrompt(product, notes, market), { effort: 'medium' });
        const r: Research = {
          origin: 'ia',
          ...ai,
          competitors: ai.competitors.map((c) => ({ ...c, url: c.url || undefined })),
          sources,
          disclaimer: sources.length
            ? 'Investigación con búsqueda web: revisa las fuentes. Precios y competidores pueden cambiar; trátalo como estimación.'
            : 'Análisis de IA sin búsqueda web: son hipótesis a validar.',
        };
        return { result: r, summary: `Investigación lista (${r.competitors.length} competidores, ${sources.length} fuentes)` };
      });
      await updateStore(id, { research });
    }

    if (step === 'brand') {
      const brand = await runTask('brand', id, 'Creando marca, logotipo y paleta', async () => {
        if (!useAi) return { result: templateBrand(product), summary: 'Marca de plantilla creada' };
        const ai = await generateStructured(BrandSchema, SYSTEM, brandPrompt(product, store.research ?? null), { effort: 'medium' });
        const b = brandFromAi(ai);
        return { result: b, summary: `Marca creada: ${b.name}` };
      });
      await updateStore(id, { brand, name: brand.name });
    }

    if (step === 'pricing') {
      const pricing = await runTask('pricing', id, 'Calculando precios y márgenes', async () => {
        const current = store.pricing as Pricing;
        const scenarios = suggestPrices(current.costs);
        const rec = scenarios[1];
        const p: Pricing = {
          ...current,
          price: rec.price,
          compareAtPrice: null,
          origin: 'estimacion',
          rationale: `Precio para un margen de contribución del ${current.costs.targetMarginPct}% antes de publicidad. CPA máximo de equilibrio: ${rec.economics.breakEvenCpa} ${current.currency}. ${product.sourcePrice != null ? `Referencia en la web de origen: ${product.sourcePrice} ${product.currency ?? ''}.` : ''}`,
        };
        return { result: p, summary: `Precio recomendado: ${p.price} ${p.currency}` };
      });
      await updateStore(id, { pricing });
    }

    if (step === 'content') {
      if (!store.brand) throw new HttpError(409, 'Genera primero la marca');
      const content = await runTask('content', id, 'Escribiendo la tienda (portada, producto, FAQ, páginas)', async () => {
        const brand = store.brand as Brand;
        const pages = legalPages(biz, brand.name);
        if (!useAi) return { result: templateContent(product, brand, biz), summary: 'Contenido de plantilla generado' };
        const ai = await generateStructured(ContentSchema, SYSTEM, contentPrompt(product, store.research ?? null, brand, store.pricing ?? null, biz), { effort: 'medium' });
        const c: StoreContent = {
          origin: 'ia',
          seo: { ...ai.seo, handle: slugify(ai.seo.handle || ai.product.title) || 'producto' },
          announcement: ai.announcement,
          home: ai.home,
          product: { ...ai.product, descriptionHtml: sanitizeHtml(ai.product.descriptionHtml), shippingNote: biz.shippingDays ? `Envío en ${biz.shippingDays}` : '[Completa: plazo de envío]' },
          bundles: ai.bundles.map((b) => ({ ...b, discountPct: Math.max(0, Math.min(50, b.discountPct)) })),
          crossSell: ai.crossSell,
          pages: { ...pages, about: { title: `Sobre ${brand.name}`, body: sanitizeHtml(ai.aboutHtml) } },
          reviewNotes: [...ai.reviewNotes, 'Los textos legales son una base: revísalos con un profesional.'],
        };
        return { result: c, summary: 'Contenido de la tienda generado' };
      });
      await updateStore(id, { content });
    }

    if (step === 'marketing') {
      if (!store.brand || !store.content) throw new HttpError(409, 'Genera primero la marca y el contenido');
      const budget = opts.budget ?? store.marketing?.launch.totalBudget ?? 600;
      const days = opts.days ?? store.marketing?.launch.days ?? 30;
      const marketing = await runTask('marketing', id, 'Preparando anuncios, emails y plan de lanzamiento', async () => {
        const brand = store.brand as Brand;
        const content = store.content as StoreContent;
        if (!useAi) return { result: templateMarketing(product, brand, content, budget, days), summary: 'Plan de marketing de plantilla' };
        const ai = await generateStructured(MarketingSchema, SYSTEM, marketingPrompt(product, store.research ?? null, brand, content, store.pricing ?? null, budget, days), { effort: 'medium' });
        const m: Marketing = {
          origin: 'ia',
          ads: ai.ads,
          ugc: ai.ugc,
          copies: ai.copies,
          calendar: ai.calendar,
          emails: ai.emails,
          seo: ai.seo,
          experiments: ai.experiments,
          launch: { totalBudget: budget, days, phases: ai.launchPhases, notes: ai.launchNotes },
        };
        return { result: m, summary: `Plan de marketing listo (${m.ads.length} anuncios, ${m.emails.length} emails)` };
      });
      await updateStore(id, { marketing });
    }

    const fresh = await getStore(id);
    const complete = !!(fresh.research && fresh.brand && fresh.content && fresh.pricing?.price && fresh.marketing);
    const before = store.status === 'generando' || store.status === 'error' ? 'subida' : store.status;
    await updateStore(id, { status: fresh.shopifyProductId ? before : complete ? 'revision' : 'borrador' });
    return getStore(id);
  } catch (err) {
    await updateStore(id, { status: 'error' });
    throw err;
  }
}

export async function updateCosts(id: string, costs: CostInputs, price?: number) {
  const store = await getStore(id);
  const pricing = { ...(store.pricing as Pricing), costs };
  if (price != null) {
    pricing.price = price;
    pricing.origin = 'usuario';
  }
  const missing = essentialMissing(store.product as ProductData, costs.unitCost);
  await updateStore(id, { pricing, missing, status: missing.length ? 'faltan_datos' : store.status === 'faltan_datos' ? 'borrador' : store.status });
  return getStore(id);
}
