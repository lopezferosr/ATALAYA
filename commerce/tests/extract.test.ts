import { cleanTitle, MAX_TITLE } from '@/lib/generator/extract';
import { describe, expect, it } from 'vitest';
import { cleanText, essentialMissing, fromHtml, fromShopifyJs, looksBlocked, shopifyProductJsUrl } from '@/lib/generator/extract';

describe('extracción de producto', () => {
  it('lee JSON-LD de schema.org sin inventar datos', () => {
    const html = `<html><head>
      <script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Product', name: 'Botella térmica 500 ml',
        description: 'Acero inoxidable de doble pared.', image: ['https://cdn.example.com/a.jpg'],
        offers: { '@type': 'Offer', price: '19,99', priceCurrency: 'EUR' },
      })}</script></head><body></body></html>`;
    const p = fromHtml(html, 'https://shop.example.com/p/botella');
    expect(p.title).toBe('Botella térmica 500 ml');
    expect(p.sourcePrice).toBe(19.99);
    expect(p.currency).toBe('EUR');
    expect(p.images[0]?.url).toBe('https://cdn.example.com/a.jpg');
    expect(p.images[0]?.authorized).toBe(false);
    expect(p.origins.title).toBe('extraido');
  });

  it('usa Open Graph como alternativa', () => {
    const html = `<html><head><meta property="og:title" content="Lámpara"><meta property="og:image" content="/img/l.jpg"><meta property="product:price:amount" content="1.299,00"></head></html>`;
    const p = fromHtml(html, 'https://tienda.example.com/lampara');
    expect(p.title).toBe('Lámpara');
    expect(p.sourcePrice).toBe(1299);
    expect(p.images[0]?.url).toBe('https://tienda.example.com/img/l.jpg');
  });

  it('lee el JSON público de Shopify con variantes en céntimos', () => {
    const p = fromShopifyJs(
      { title: 'Camiseta', description: '<p>Algodón</p>', price: 2500, images: ['//cdn.shopify.com/x.jpg'], variants: [{ title: 'S', price: 2500, available: true, option1: 'S' }] },
      'https://marca.example.com/products/camiseta',
    );
    expect(p.title).toBe('Camiseta');
    expect(p.sourcePrice).toBe(25);
    expect(p.variants.length).toBe(1);
    expect(p.images[0]?.url.startsWith('https://')).toBe(true);
  });

  it('pide solo lo imprescindible', () => {
    const p = fromHtml('<html></html>', 'https://x.example.com');
    expect(essentialMissing(p, undefined)).toEqual(expect.arrayContaining(['title', 'unitCost']));
  });

  it('utilidades', () => {
    expect(shopifyProductJsUrl('https://m.example.com/products/abc?variant=1')).toBe('https://m.example.com/products/abc.js');
    expect(shopifyProductJsUrl('https://m.example.com/p/abc')).toBeNull();
    expect(looksBlocked('<title>Just a moment...</title>', 403)).toBe(true);
    expect(cleanText('<p>Hola</p><script>alert(1)</script><p>mundo</p>')).not.toContain('alert');
  });
});

describe('títulos largos de marketplaces', () => {
  const long = `${'Humidificador de aire portátil USB con luz LED silencioso para casa y coche '.repeat(5)}- AliExpress 15`;

  it('recorta sin partir palabras y quita el nombre del marketplace', () => {
    const t = cleanTitle(long);
    expect(t.length).toBeLessThanOrEqual(MAX_TITLE);
    expect(long.startsWith(`${t} `)).toBe(true);
    expect(cleanTitle('Lámpara de mesa - AliExpress 15')).toBe('Lámpara de mesa');
    expect(cleanTitle('Amazon.es: Botella térmica 750 ml')).toBe('Botella térmica 750 ml');
    expect(cleanTitle('Botella - 750 ml')).toBe('Botella - 750 ml');
  });

  it('se aplica al leer la página', () => {
    expect(fromHtml(`<meta property="og:title" content="${long}">`, 'https://x.example.com/p').title.length).toBeLessThanOrEqual(MAX_TITLE);
  });
});
