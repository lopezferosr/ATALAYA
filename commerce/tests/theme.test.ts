import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { buildThemeFiles, buildThemeZip } from '@/lib/theme/build';
import { templateBrand, templateContent } from '@/lib/generator/templates';
import { contrast, ensureAccessible, paletteFromHue } from '@/lib/color';
import { DEFAULT_BUSINESS } from '@/lib/defaults';
import { fromHtml } from '@/lib/generator/extract';

const product = fromHtml('<html><head><meta property="og:title" content="Botella térmica"></head></html>', 'https://x.example.com/p');
const brand = templateBrand(product);
const content = templateContent(product, brand, { ...DEFAULT_BUSINESS, legalName: 'Mi Negocio SL', email: 'hola@example.com', shippingDays: '3-5 días' });

describe('tema de Shopify', () => {
  const files = buildThemeFiles({ brand, content, email: 'hola@example.com', bundleDiscountsActive: false });

  it('incluye los archivos obligatorios de un tema Online Store 2.0', () => {
    for (const f of ['layout/theme.liquid', 'config/settings_schema.json', 'config/settings_data.json', 'templates/index.json', 'templates/product.json', 'templates/cart.json', 'locales/es.default.json', 'templates/gift_card.liquid']) {
      expect(files[f], f).toBeTruthy();
    }
  });

  it('todas las plantillas JSON son válidas y apuntan a secciones existentes', () => {
    for (const [path, body] of Object.entries(files)) {
      if (!path.endsWith('.json')) continue;
      const data = JSON.parse(body);
      if (path.startsWith('templates/') || path.startsWith('sections/')) {
        for (const s of Object.values<{ type: string }>(data.sections ?? {})) {
          expect(files[`sections/${s.type}.liquid`], `${path} → ${s.type}`).toBeTruthy();
        }
      }
    }
  });

  it('cada sección tiene su bloque schema', () => {
    for (const [path, body] of Object.entries(files)) {
      if (path.startsWith('sections/') && path.endsWith('.liquid')) expect(body, path).toContain('{% schema %}');
    }
  });

  it('genera un ZIP con todos los archivos', async () => {
    const zip = await JSZip.loadAsync(await buildThemeZip({ brand, content, email: 'hola@example.com', bundleDiscountsActive: false }));
    expect(Object.keys(zip.files).filter((f) => !f.endsWith('/')).length).toBe(Object.keys(files).length);
  });
});

describe('paleta accesible', () => {
  it('el texto sobre el fondo cumple contraste AA', () => {
    for (let h = 0; h < 360; h += 45) {
      const p = ensureAccessible(paletteFromHue(h, 'vibrante'));
      expect(contrast(p.text, p.background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('muestra la barra de envío gratis y el stock solo si es real', () => {
    const f = buildThemeFiles({ brand, content, email: 'hola@example.com', bundleDiscountsActive: false, freeShippingThreshold: 40 });
    expect(f['snippets/free-shipping.liquid']).toContain('settings.free_shipping_threshold');
    expect(f['sections/main-cart.liquid']).toContain("render 'free-shipping'");
    expect(JSON.parse(f['config/settings_data.json']).current.free_shipping_threshold).toBe(40);
    expect(f['sections/main-product.liquid']).toContain("inventory_management == 'shopify'");
  });
});
