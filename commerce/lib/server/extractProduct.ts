import 'server-only';
import { safeFetch } from './safeFetch';
import { fromHtml, fromShopifyJs, looksBlocked, shopifyProductJsUrl } from '@/lib/generator/extract';
import type { ProductData } from '@/lib/types';

export async function extractProduct(url: string): Promise<ProductData> {
  const jsUrl = shopifyProductJsUrl(url);
  if (jsUrl) {
    try {
      const res = await safeFetch(jsUrl, { accept: 'application/json' });
      if (res.status === 200 && res.contentType.includes('json')) {
        const p = fromShopifyJs(JSON.parse(res.text), url);
        if (p.title) return p;
      }
    } catch {
      // no es Shopify o la API no responde: seguimos con el HTML
    }
  }
  const res = await safeFetch(url);
  const p = fromHtml(res.text, res.url);
  if (res.status >= 400) p.extraction.notes.push(`La página respondió con el código ${res.status}.`);
  if (looksBlocked(res.text, res.status)) {
    p.extraction.notes.push('La web parece bloquear el acceso automático (captcha o protección anti-robots). Completa los datos a mano.');
  }
  if (!p.extraction.method.length) p.extraction.notes.push('No se encontraron datos estructurados del producto en la página.');
  return p;
}
