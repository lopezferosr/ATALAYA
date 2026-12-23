import * as cheerio from 'cheerio';
import type { ProductData, ProductImage, ProductVariant } from '@/lib/types';

/**
 * Extrae datos públicos de una página de producto sin inventar nada.
 * Orden de preferencia: API pública de Shopify (.js) → JSON-LD (schema.org) → Open Graph / meta → HTML.
 */

type Json = Record<string, unknown>;

const asArray = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/[^\d.,]/g, '');
    if (!cleaned) return undefined;
    // "1.299,00" → 1299.00 · "1,299.00" → 1299.00 · "19,99" → 19.99
    const normalized = /,\d{1,2}$/.test(cleaned) ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned.replace(/,/g, '');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
};

export function cleanText(html: string): string {
  const $ = cheerio.load(`<div>${html}</div>`);
  $('script,style,iframe').remove();
  $('br').replaceWith('\n');
  $('p,li,h1,h2,h3,h4,div').each((_, el) => {
    $(el).append('\n');
  });
  return $.root().text().replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
}

function absolute(src: string, base: string): string | undefined {
  try {
    const u = new URL(src.startsWith('//') ? `https:${src}` : src, base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

function emptyProduct(finalUrl: string): ProductData {
  return {
    title: '',
    description: '',
    images: [],
    options: [],
    variants: [],
    specs: [],
    extraction: { method: [], fetchedAt: new Date().toISOString(), finalUrl, notes: [] },
    origins: {},
  };
}

function pushImages(p: ProductData, urls: (string | undefined)[], base: string) {
  for (const raw of urls) {
    if (!raw) continue;
    const url = absolute(raw, base);
    if (!url || p.images.some((i) => i.url === url)) continue;
    // Las imágenes extraídas NO se marcan como autorizadas: debes confirmar que tienes derechos de uso.
    const img: ProductImage = { url, authorized: false, origin: 'extraido' };
    p.images.push(img);
  }
  if (p.images.length) p.origins.images ??= 'extraido';
}

/** Producto de la API pública de tiendas Shopify: /products/<handle>.js */
export function fromShopifyJs(data: Json, finalUrl: string): ProductData {
  const p = emptyProduct(finalUrl);
  p.extraction.method.push('shopify-product-js');
  p.title = cleanTitle(str(data.title) ?? '');
  p.description = cleanText(String(data.description ?? ''));
  p.sourceBrand = str(data.vendor);
  p.category = str(data.type);
  const options = asArray(data.options as Json[]).map((o) =>
    typeof o === 'string' ? { name: o, values: [] as string[] } : { name: String(o.name), values: asArray(o.values as string[]).map(String) },
  );
  p.options = options.filter((o) => !(o.name === 'Title' && o.values.length <= 1 && o.values[0] === 'Default Title'));
  p.variants = asArray(data.variants as Json[]).map((v): ProductVariant => {
    const opts: Record<string, string> = {};
    options.forEach((o, i) => {
      const val = v[`option${i + 1}`];
      if (typeof val === 'string' && val !== 'Default Title') opts[o.name] = val;
    });
    return {
      title: String(v.title ?? ''),
      options: opts,
      price: typeof v.price === 'number' ? v.price / 100 : num(v.price),
      sku: str(v.sku),
      available: typeof v.available === 'boolean' ? v.available : undefined,
    };
  });
  const prices = p.variants.map((v) => v.price).filter((x): x is number => x != null);
  p.sourcePrice = prices.length ? Math.min(...prices) : typeof data.price === 'number' ? data.price / 100 : undefined;
  pushImages(p, asArray(data.images as string[]), finalUrl);
  p.origins = { ...p.origins, title: 'extraido', description: p.description ? 'extraido' : undefined, variants: 'extraido', sourcePrice: p.sourcePrice != null ? 'extraido' : undefined };
  return p;
}

function findJsonLdProducts($: cheerio.CheerioAPI): Json[] {
  const found: Json[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(visit);
    const obj = node as Json;
    const types = asArray(obj['@type'] as string | string[]).map(String);
    if (types.some((t) => t === 'Product' || t === 'ProductGroup')) found.push(obj);
    if (obj['@graph']) visit(obj['@graph']);
  };
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text();
    try {
      visit(JSON.parse(raw));
    } catch {
      // JSON-LD mal formado: lo ignoramos
    }
  });
  return found;
}

function imageUrls(v: unknown): string[] {
  return asArray(v as unknown[]).flatMap((x) => {
    if (typeof x === 'string') return [x];
    if (x && typeof x === 'object') return [str((x as Json).url) ?? str((x as Json).contentUrl)].filter(Boolean) as string[];
    return [];
  });
}

function offerPrice(offers: unknown): { price?: number; currency?: string } {
  for (const o of asArray(offers as Json[])) {
    if (!o || typeof o !== 'object') continue;
    const price = num(o.price) ?? num(o.lowPrice) ?? num((o.priceSpecification as Json | undefined)?.price);
    const currency = str(o.priceCurrency) ?? str((o.priceSpecification as Json | undefined)?.priceCurrency);
    if (price != null) return { price, currency };
  }
  return {};
}

/** Extrae de HTML (JSON-LD, Open Graph y metaetiquetas). */
export function fromHtml(html: string, finalUrl: string): ProductData {
  const $ = cheerio.load(html);
  const p = emptyProduct(finalUrl);
  const meta = (name: string) => str($(`meta[property="${name}"]`).attr('content')) ?? str($(`meta[name="${name}"]`).attr('content'));

  const ld = findJsonLdProducts($);
  if (ld.length) {
    p.extraction.method.push('json-ld');
    const main = ld[0];
    p.title = str(main.name) ?? '';
    p.description = cleanText(String(main.description ?? ''));
    const brand = main.brand as Json | string | undefined;
    p.sourceBrand = typeof brand === 'string' ? brand : str(brand?.name);
    p.category = str(main.category);
    pushImages(p, imageUrls(main.image), finalUrl);
    const { price, currency } = offerPrice(main.offers);
    p.sourcePrice = price;
    p.currency = currency;
    for (const prop of asArray(main.additionalProperty as Json[])) {
      const label = str(prop?.name);
      const value = str(prop?.value) ?? (prop?.value != null ? String(prop.value) : undefined);
      if (label && value) p.specs.push({ label, value });
    }
    const variants = asArray(main.hasVariant as Json[]);
    for (const v of variants) {
      const vp = offerPrice(v.offers);
      p.variants.push({ title: str(v.name) ?? '', options: {}, price: vp.price, sku: str(v.sku) });
      pushImages(p, imageUrls(v.image), finalUrl);
    }
    p.origins = {
      ...p.origins,
      title: p.title ? 'extraido' : undefined,
      description: p.description ? 'extraido' : undefined,
      sourcePrice: price != null ? 'extraido' : undefined,
      variants: p.variants.length ? 'extraido' : undefined,
      specs: p.specs.length ? 'extraido' : undefined,
    };
  }

  // Open Graph / meta como complemento
  const ogTitle = meta('og:title');
  const ogDesc = meta('og:description') ?? meta('description');
  const ogImages = $('meta[property="og:image"], meta[property="og:image:secure_url"]').map((_, el) => $(el).attr('content')).get();
  const ogPrice = num(meta('product:price:amount') ?? meta('og:price:amount'));
  const ogCurrency = meta('product:price:currency') ?? meta('og:price:currency');
  if (ogTitle || ogImages.length || ogPrice != null) p.extraction.method.push('open-graph');
  if (!p.title && ogTitle) {
    p.title = ogTitle;
    p.origins.title = 'extraido';
  }
  if (!p.description && ogDesc) {
    p.description = ogDesc;
    p.origins.description = 'extraido';
  }
  if (p.sourcePrice == null && ogPrice != null) {
    p.sourcePrice = ogPrice;
    p.origins.sourcePrice = 'extraido';
  }
  p.currency ??= ogCurrency;
  pushImages(p, ogImages, finalUrl);

  // HTML como último recurso (microdatos y título)
  if (!p.title) {
    const h1 = str($('h1').first().text());
    const t = h1 ?? str($('title').first().text());
    if (t) {
      p.title = t;
      p.origins.title = 'extraido';
      p.extraction.method.push('html');
    }
  }
  if (p.sourcePrice == null) {
    const micro = num($('[itemprop="price"]').first().attr('content') ?? $('[itemprop="price"]').first().text());
    if (micro != null) {
      p.sourcePrice = micro;
      p.origins.sourcePrice = 'extraido';
    }
  }
  if (!p.images.length) {
    const imgs = $('img[src]')
      .map((_, el) => $(el).attr('data-src') ?? $(el).attr('src'))
      .get()
      .filter((s) => s && !/logo|icon|sprite|pixel|\.svg|\.gif/i.test(s))
      .slice(0, 8);
    pushImages(p, imgs, finalUrl);
  }
  p.title = cleanTitle(p.title);
  return p;
}

export const MAX_TITLE = 150;

/** Quita el nombre del marketplace y recorta los títulos kilométricos sin partir palabras. */
export function cleanTitle(raw: string): string {
  const t = raw
    .replace(/\s+/g, ' ')
    .replace(/^amazon\.[a-z.]+\s*:\s*/i, '')
    .replace(/\s*[-|–—:]\s*(aliexpress|amazon|ebay|temu|etsy|walmart|alibaba)\b.{0,40}$/i, '')
    .trim();
  if (t.length <= MAX_TITLE) return t;
  const cut = t.slice(0, MAX_TITLE + 1);
  const space = cut.lastIndexOf(' ');
  return cut.slice(0, space > MAX_TITLE / 2 ? space : MAX_TITLE).replace(/[\s,;:|/–—-]+$/, '');
}

/** Detecta bloqueos típicos (captcha, páginas de robot) para avisar en vez de inventar datos. */
export function looksBlocked(html: string, status: number): boolean {
  if (status === 403 || status === 429 || status === 503) return true;
  // Muchas webs normales cargan reCAPTCHA: solo lo consideramos bloqueo si la página es pequeña (una pantalla de verificación).
  if (html.length > 60000) return false;
  return /robot check|are you a human|access denied|enable javascript to continue|cf-chl|just a moment|captcha-delivery|verify you are human/i.test(html.slice(0, 20000));
}

/** Devuelve la URL .js de la API pública de producto si la página parece de una tienda Shopify. */
export function shopifyProductJsUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    const m = u.pathname.match(/\/products\/([^/?#.]+)/);
    if (!m) return null;
    const prefix = u.pathname.slice(0, u.pathname.indexOf('/products/'));
    return `${u.origin}${prefix}/products/${m[1]}.js`;
  } catch {
    return null;
  }
}

/** Datos imprescindibles que faltan para generar la tienda sin inventar información comercial. */
export function essentialMissing(p: ProductData, unitCost: number | undefined): string[] {
  const missing: string[] = [];
  if (!p.title) missing.push('title');
  if (!unitCost || unitCost <= 0) missing.push('unitCost');
  return missing;
}

export { MISSING_LABEL } from '@/lib/labels';
