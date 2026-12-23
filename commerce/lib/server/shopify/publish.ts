import 'server-only';
import fs from 'node:fs/promises';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { detectNiche } from '@/lib/generator/niches';
import { buildThemeFiles, buildThemeZip } from '@/lib/theme/build';
import type { Brand, Pricing, ProductData, StoreContent } from '@/lib/types';
import { HttpError } from '../api';
import { getStore, updateStore, type StoreRow } from '../pipeline';
import { getBusinessInfo } from '../settings';
import { runTask } from '../tasks';
import { assertNoUserErrors, shopifyGraphql } from './admin';

/**
 * Subida a Shopify en dos fases, ambas con tu aprobación explícita desde la interfaz:
 *  1. upload(): crea/actualiza producto (BORRADOR), páginas (ocultas), descuentos de packs y un tema SIN publicar.
 *  2. activate(): pone el producto a la venta, publica las páginas y, si lo pides, publica el tema.
 */

export const PAGE_HANDLES: Record<keyof StoreContent['pages'], { handle: string; suffix?: string }> = {
  about: { handle: 'sobre-nosotros' },
  contact: { handle: 'contacto', suffix: 'contact' },
  shipping: { handle: 'envios' },
  returns: { handle: 'devoluciones' },
  privacy: { handle: 'privacidad' },
  terms: { handle: 'terminos' },
};

const POLICY_TYPES: Partial<Record<keyof StoreContent['pages'], string>> = {
  returns: 'REFUND_POLICY',
  privacy: 'PRIVACY_POLICY',
  shipping: 'SHIPPING_POLICY',
  terms: 'TERMS_OF_SERVICE',
};

export interface PublishCheck {
  ok: boolean;
  blockers: string[];
  warnings: string[];
}

export function checkReadyToUpload(store: StoreRow): PublishCheck {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const content = store.content as StoreContent | null;
  const product = store.product as ProductData | null;
  if (!store.brand) blockers.push('Falta la marca');
  if (!content) blockers.push('Falta el contenido de la tienda');
  if (!store.pricing?.price) blockers.push('Falta el precio de venta');
  if (store.missing?.length) blockers.push('Faltan datos imprescindibles del producto');
  if (product && !product.images.some((i) => i.authorized)) warnings.push('No hay imágenes autorizadas: el producto se creará sin fotos y la tienda mostrará ilustraciones. Añade fotos reales antes de vender.');
  if (content) {
    const text = JSON.stringify(content);
    const todos = text.match(/\[Completa:[^\]]*\]/g)?.length ?? 0;
    if (todos) blockers.push(`Hay ${todos} campos marcados con [Completa: …] en el contenido`);
    if (content.reviewNotes.length) warnings.push(content.reviewNotes.length === 1 ? "1 nota de revisión pendiente de comprobar" : `${content.reviewNotes.length} notas de revisión pendientes de comprobar`);
  }
  return { ok: blockers.length === 0, blockers, warnings };
}

async function stagedUpload(connectionId: string, file: { filename: string; mimeType: string; data: Buffer; resource: 'IMAGE' | 'THEME' | 'FILE' }) {
  const staged = await shopifyGraphql<{
    stagedUploadsCreate: { stagedTargets: { url: string; resourceUrl: string; parameters: { name: string; value: string }[] }[]; userErrors: { field: string[]; message: string }[] };
  }>(
    connectionId,
    `mutation staged($input: [StagedUploadInput!]!) { stagedUploadsCreate(input: $input) { stagedTargets { url resourceUrl parameters { name value } } userErrors { field message } } }`,
    { input: [{ filename: file.filename, mimeType: file.mimeType, resource: file.resource, httpMethod: 'POST', fileSize: String(file.data.byteLength) }] },
  );
  assertNoUserErrors(staged.stagedUploadsCreate, 'Subida de archivo');
  const target = staged.stagedUploadsCreate.stagedTargets[0];
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([new Uint8Array(file.data)], { type: file.mimeType }), file.filename);
  const res = await fetch(target.url, { method: 'POST', body: form, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new HttpError(502, `No se pudo subir ${file.filename} a Shopify (${res.status})`);
  return target.resourceUrl;
}

/** Imágenes autorizadas → fuentes que Shopify puede descargar (URL pública o subida temporal). */
async function imageSources(connectionId: string, product: ProductData, alt: string) {
  const db = await getDb();
  const out: { originalSource: string; alt: string; contentType: 'IMAGE' }[] = [];
  for (const img of product.images.filter((i) => i.authorized).slice(0, 20)) {
    if (img.url.startsWith('/api/uploads/')) {
      const id = img.url.split('/').pop()!;
      const up = await db.query.uploads.findFirst({ where: eq(schema.uploads.id, id) });
      if (!up) continue;
      const data = await fs.readFile(up.path);
      const resourceUrl = await stagedUpload(connectionId, { filename: up.filename, mimeType: up.mimeType, data, resource: 'IMAGE' });
      out.push({ originalSource: resourceUrl, alt: img.alt || alt, contentType: 'IMAGE' });
    } else {
      out.push({ originalSource: img.url, alt: img.alt || alt, contentType: 'IMAGE' });
    }
  }
  return out;
}

async function upsertProduct(store: StoreRow, connectionId: string) {
  const product = store.product as ProductData;
  const content = store.content as StoreContent;
  const brand = store.brand as Brand;
  const pricing = store.pricing as Pricing;
  const files = await imageSources(connectionId, product, content.product.title);
  const hasOptions = product.options.length > 0 && product.variants.length > 1;
  const productOptions = hasOptions
    ? product.options.map((o) => ({ name: o.name, values: (o.values.length ? o.values : [...new Set(product.variants.map((v) => v.options[o.name]).filter(Boolean))]).map((name) => ({ name })) }))
    : [{ name: 'Title', values: [{ name: 'Default Title' }] }];
  const variants = hasOptions
    ? product.variants
        .filter((v) => product.options.every((o) => v.options[o.name]))
        .slice(0, 100)
        .map((v) => ({
          optionValues: product.options.map((o) => ({ optionName: o.name, name: v.options[o.name] })),
          price: pricing.price.toFixed(2),
          inventoryItem: { cost: pricing.costs.unitCost.toFixed(2), tracked: true },
          inventoryPolicy: 'DENY',
        }))
    : [{ optionValues: [{ optionName: 'Title', name: 'Default Title' }], price: pricing.price.toFixed(2), inventoryItem: { cost: pricing.costs.unitCost.toFixed(2), tracked: true }, inventoryPolicy: 'DENY' }];

  const input: Record<string, unknown> = {
    title: content.product.title,
    descriptionHtml: content.product.descriptionHtml,
    vendor: brand.name,
    productType: product.category ?? '',
    handle: content.seo.handle,
    status: store.status === 'publicada' ? 'ACTIVE' : 'DRAFT',
    tags: ['atalaya-commerce'],
    seo: { title: content.seo.title, description: content.seo.description },
    productOptions,
    variants,
  };
  if (files.length) input.files = files;
  const data = await shopifyGraphql<{ productSet: { product: { id: string; handle: string } | null; userErrors: { field: string[]; message: string }[] } }>(
    connectionId,
    `mutation setProduct($input: ProductSetInput!, $identifier: ProductSetIdentifiers) {
      productSet(synchronous: true, input: $input, identifier: $identifier) { product { id handle } userErrors { field message } }
    }`,
    { input, identifier: store.shopifyProductId && store.connectionId === connectionId ? { id: store.shopifyProductId } : null },
  );
  assertNoUserErrors(data.productSet, 'Producto');
  if (!data.productSet.product) throw new HttpError(502, 'Shopify no devolvió el producto creado');
  return data.productSet.product.id;
}

async function upsertPages(store: StoreRow, connectionId: string, publish: boolean) {
  const content = store.content as StoreContent;
  const ids: Record<string, string> = { ...(store.connectionId === connectionId ? store.shopifyPageIds ?? {} : {}) };
  for (const [key, meta] of Object.entries(PAGE_HANDLES) as [keyof StoreContent['pages'], { handle: string; suffix?: string }][]) {
    const page = content.pages[key];
    const fields = { title: page.title, body: page.body, isPublished: publish, templateSuffix: meta.suffix ?? null };
    if (ids[key]) {
      const r = await shopifyGraphql<{ pageUpdate: { page: { id: string } | null; userErrors: { field: string[]; message: string }[] } }>(
        connectionId,
        `mutation updPage($id: ID!, $page: PageUpdateInput!) { pageUpdate(id: $id, page: $page) { page { id } userErrors { field message } } }`,
        { id: ids[key], page: fields },
      );
      if (!r.pageUpdate.userErrors.length) continue;
    }
    const existing = await shopifyGraphql<{ pages: { nodes: { id: string }[] } }>(connectionId, `query findPage($q: String!) { pages(first: 1, query: $q) { nodes { id } } }`, { q: `handle:${meta.handle}` });
    if (existing.pages.nodes[0]) {
      const r = await shopifyGraphql<{ pageUpdate: { page: { id: string } | null; userErrors: { field: string[]; message: string }[] } }>(
        connectionId,
        `mutation updPage($id: ID!, $page: PageUpdateInput!) { pageUpdate(id: $id, page: $page) { page { id } userErrors { field message } } }`,
        { id: existing.pages.nodes[0].id, page: fields },
      );
      assertNoUserErrors(r.pageUpdate, `Página ${page.title}`);
      ids[key] = existing.pages.nodes[0].id;
      continue;
    }
    const r = await shopifyGraphql<{ pageCreate: { page: { id: string } | null; userErrors: { field: string[]; message: string }[] } }>(
      connectionId,
      `mutation newPage($page: PageCreateInput!) { pageCreate(page: $page) { page { id } userErrors { field message } } }`,
      { page: { ...fields, handle: meta.handle } },
    );
    assertNoUserErrors(r.pageCreate, `Página ${page.title}`);
    ids[key] = r.pageCreate.page!.id;
  }
  return ids;
}

async function updatePolicies(store: StoreRow, connectionId: string) {
  const content = store.content as StoreContent;
  for (const [key, type] of Object.entries(POLICY_TYPES) as [keyof StoreContent['pages'], string][]) {
    const r = await shopifyGraphql<{ shopPolicyUpdate: { userErrors: { field: string[]; message: string }[] } }>(
      connectionId,
      `mutation policy($p: ShopPolicyInput!) { shopPolicyUpdate(shopPolicy: $p) { shopPolicy { id } userErrors { field message } } }`,
      { p: { type, body: content.pages[key].body } },
    );
    assertNoUserErrors(r.shopPolicyUpdate, `Política ${content.pages[key].title}`);
  }
}

/** Crea descuentos automáticos REALES para los packs (p. ej. -10 % desde 2 unidades). */
async function upsertBundleDiscounts(store: StoreRow, connectionId: string, productId: string, existing: Record<string, string>) {
  const content = store.content as StoreContent;
  const brand = store.brand as Brand;
  const ids: Record<string, string> = {};
  for (const b of content.bundles.filter((x) => x.discountPct > 0 && x.quantity > 1)) {
    const key = `discount_${b.quantity}`;
    if (existing[key]) {
      ids[key] = existing[key];
      continue;
    }
    const r = await shopifyGraphql<{ discountAutomaticBasicCreate: { automaticDiscountNode: { id: string } | null; userErrors: { field: string[]; message: string }[] } }>(
      connectionId,
      `mutation bundle($d: DiscountAutomaticBasicInput!) { discountAutomaticBasicCreate(automaticBasicDiscount: $d) { automaticDiscountNode { id } userErrors { field message } } }`,
      {
        d: {
          title: `${brand.name} · ${b.name} (-${b.discountPct}%)`,
          startsAt: new Date().toISOString(),
          minimumRequirement: { quantity: { greaterThanOrEqualToQuantity: String(b.quantity) } },
          customerGets: { value: { percentage: b.discountPct / 100 }, items: { products: { productsToAdd: [productId] } } },
        },
      },
    );
    assertNoUserErrors(r.discountAutomaticBasicCreate, `Descuento ${b.name}`);
    ids[key] = r.discountAutomaticBasicCreate.automaticDiscountNode!.id;
  }
  return ids;
}

async function uploadTheme(store: StoreRow, connectionId: string, bundleDiscountsActive: boolean): Promise<{ themeId: string | null; note?: string }> {
  const biz = await getBusinessInfo();
  const input = { brand: store.brand as Brand, content: store.content as StoreContent, email: biz.email, niche: detectNiche(store.product as ProductData).id, bundleDiscountsActive, freeShippingThreshold: biz.freeShippingThreshold };
  // Si ya existe nuestro tema, actualizamos sus archivos de texto.
  if (store.shopifyThemeId && store.connectionId === connectionId) {
    try {
      const files = Object.entries(buildThemeFiles(input)).map(([filename, value]) => ({ filename, body: { type: 'TEXT', value } }));
      for (let i = 0; i < files.length; i += 40) {
        const r = await shopifyGraphql<{ themeFilesUpsert: { userErrors: { field: string[]; message: string }[] } }>(
          connectionId,
          `mutation upsert($themeId: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) { themeFilesUpsert(themeId: $themeId, files: $files) { upsertedThemeFiles { filename } userErrors { field message } } }`,
          { themeId: store.shopifyThemeId, files: files.slice(i, i + 40) },
        );
        assertNoUserErrors(r.themeFilesUpsert, 'Tema');
      }
      return { themeId: store.shopifyThemeId };
    } catch (err) {
      return { themeId: store.shopifyThemeId, note: `No se pudo actualizar el tema por API (${(err as Error).message}). Descarga el ZIP y súbelo a mano.` };
    }
  }
  try {
    const zip = await buildThemeZip(input);
    const brand = store.brand as Brand;
    const resourceUrl = await stagedUpload(connectionId, { filename: `${brand.name.toLowerCase().replace(/\W+/g, '-')}-theme.zip`, mimeType: 'application/zip', data: zip, resource: 'THEME' });
    const r = await shopifyGraphql<{ themeCreate: { theme: { id: string } | null; userErrors: { field: string[]; message: string }[] } }>(
      connectionId,
      `mutation theme($source: URL!, $name: String!) { themeCreate(source: $source, name: $name, role: UNPUBLISHED) { theme { id name role } userErrors { field message } } }`,
      { source: resourceUrl, name: `${brand.name} · Atalaya Commerce` },
    );
    assertNoUserErrors(r.themeCreate, 'Tema');
    return { themeId: r.themeCreate.theme?.id ?? null };
  } catch (err) {
    return { themeId: null, note: `El tema no se pudo instalar por API (${(err as Error).message}). Descarga el ZIP desde la plataforma y súbelo en Tienda online → Temas → Añadir tema → Subir archivo ZIP.` };
  }
}

export interface UploadOptions {
  connectionId: string;
  updatePolicies: boolean;
}

export async function uploadToShopify(storeId: string, opts: UploadOptions) {
  const store = await getStore(storeId);
  const check = checkReadyToUpload(store);
  if (!check.ok) throw new HttpError(409, 'La tienda no está lista para subir', { blockers: check.blockers });
  const db = await getDb();
  const conn = await db.query.shopifyConnections.findFirst({ where: eq(schema.shopifyConnections.id, opts.connectionId) });
  if (!conn) throw new HttpError(404, 'Conexión de Shopify no encontrada');

  return runTask('publish', storeId, `Subiendo a ${conn.shopDomain} (sin publicar)`, async () => {
    const notes: string[] = [];
    const productId = await upsertProduct(store, opts.connectionId);
    const previous = store.connectionId === opts.connectionId ? store.shopifyPageIds ?? {} : {};
    let discountIds: Record<string, string> = {};
    try {
      discountIds = await upsertBundleDiscounts(store, opts.connectionId, productId, previous);
    } catch (err) {
      notes.push(`Los descuentos de los packs no se crearon (${(err as Error).message}); el tema no mostrará ahorro en los packs.`);
    }
    const bundleDiscountsActive = Object.keys(discountIds).length > 0;
    const pageIds = await upsertPages(store, opts.connectionId, store.status === 'publicada');
    if (opts.updatePolicies) await updatePolicies(store, opts.connectionId);
    const theme = await uploadTheme(store, opts.connectionId, bundleDiscountsActive);
    if (theme.note) notes.push(theme.note);
    await updateStore(storeId, {
      connectionId: opts.connectionId,
      shopifyProductId: productId,
      shopifyThemeId: theme.themeId,
      shopifyPageIds: { ...pageIds, ...discountIds },
      status: store.status === 'publicada' ? 'publicada' : 'subida',
    });
    return {
      result: { productId, themeId: theme.themeId, notes, shop: conn.shopDomain },
      summary: `Subida a ${conn.shopDomain}: producto en borrador, ${Object.keys(pageIds).length} páginas${theme.themeId ? ', tema sin publicar' : ''}`,
      detail: { notes },
    };
  });
}

/** Publicación real: SOLO se llama tras tu confirmación explícita en la interfaz. */
export async function activateOnShopify(storeId: string, opts: { publishTheme: boolean }) {
  const store = await getStore(storeId);
  if (!store.connectionId || !store.shopifyProductId) throw new HttpError(409, 'Primero sube la tienda a Shopify');
  const connectionId = store.connectionId;
  return runTask('activate', storeId, 'Publicando la tienda en Shopify', async () => {
    const r = await shopifyGraphql<{ productUpdate: { userErrors: { field: string[]; message: string }[] } }>(
      connectionId,
      `mutation activate($p: ProductUpdateInput!) { productUpdate(product: $p) { product { id status } userErrors { field message } } }`,
      { p: { id: store.shopifyProductId, status: 'ACTIVE' } },
    );
    assertNoUserErrors(r.productUpdate, 'Activar producto');
    const pubs = await shopifyGraphql<{ publications: { nodes: { id: string; name: string }[] } }>(connectionId, `{ publications(first: 20) { nodes { id name } } }`);
    const online = pubs.publications.nodes.find((p) => /online store|tienda online/i.test(p.name));
    if (online) {
      const pr = await shopifyGraphql<{ publishablePublish: { userErrors: { field: string[]; message: string }[] } }>(
        connectionId,
        `mutation pub($id: ID!, $input: [PublicationInput!]!) { publishablePublish(id: $id, input: $input) { userErrors { field message } } }`,
        { id: store.shopifyProductId, input: [{ publicationId: online.id }] },
      );
      assertNoUserErrors(pr.publishablePublish, 'Publicar en la tienda online');
    }
    for (const [key, id] of Object.entries(store.shopifyPageIds ?? {})) {
      if (key.startsWith('discount_')) continue;
      await shopifyGraphql(connectionId, `mutation pubPage($id: ID!) { pageUpdate(id: $id, page: { isPublished: true }) { page { id } userErrors { field message } } }`, { id });
    }
    if (opts.publishTheme && store.shopifyThemeId) {
      const t = await shopifyGraphql<{ themePublish: { userErrors: { field: string[]; message: string }[] } }>(
        connectionId,
        `mutation pubTheme($id: ID!) { themePublish(id: $id) { theme { id role } userErrors { field message } } }`,
        { id: store.shopifyThemeId },
      );
      assertNoUserErrors(t.themePublish, 'Publicar tema');
    }
    await updateStore(storeId, { status: 'publicada', publishedAt: new Date().toISOString() });
    return { result: { ok: true }, summary: `Tienda publicada${opts.publishTheme ? ' con el tema nuevo' : ''}` };
  });
}
