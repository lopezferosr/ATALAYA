import { describe, expect, it } from 'vitest';
import { DEFAULT_BUSINESS } from '@/lib/defaults';
import { fromHtml } from '@/lib/generator/extract';
import { detectNiche, extractFacts, GENERAL, localizeOptions, NICHES } from '@/lib/generator/niches';
import { commercialTitle, fillPlaceholders, legalPages, outdatedTexts, templateBrand, templateContent, templateMarketing, templateResearch } from '@/lib/generator/templates';
import { forecast } from '@/lib/forecast';
import { DEFAULT_COSTS } from '@/lib/defaults';
import { artAssetName, ART_SCENES, buildArt } from '@/lib/theme/art';
import { buildThemeFiles } from '@/lib/theme/build';
import type { ProductData } from '@/lib/types';

const make = (title: string, description = ''): ProductData => ({ ...fromHtml(`<html><head><meta property="og:title" content="${title}"></head></html>`, 'https://x.example.com/p'), title, description });
const FULL = { ...DEFAULT_BUSINESS, legalName: 'Mi Negocio SL', email: 'hola@example.com', shippingDays: '3-5 días', returnShippingPaidBy: 'cliente' as const };

describe('tipo de producto', () => {
  it.each([
    ["Men's Wool Runner", 'calzado'], ['Zapatillas de lona', 'calzado'], ['Sudadera con capucha', 'ropa'], ['Botella térmica', 'cocina'], ['Humidificador USB de escritorio con luz LED', 'ambiente'], ['Lámpara de mesa', 'hogar'],
    ['Cama para perros', 'mascotas'], ['Auriculares inalámbricos', 'tecnologia'], ['Mochila urbana', 'viaje'], ['Esterilla de yoga', 'deporte'], ['Anillo de plata', 'joyeria'], ['Compresor de aire portátil para coche con linterna LED y luz de emergencia', 'motor'], ['Objeto Zyx', 'general'],
  ])('%s → %s', (title, id) => expect(detectNiche(make(title)).id).toBe(id));

  it('solo recoge datos que la página afirma', () => {
    expect(extractFacts('Upper made of merino wool. Machine washable. 100% leather-free, no cotton.')).toEqual([{ label: 'Material', value: 'Lana merina' }, { label: 'Cuidado', value: 'Apto para lavadora' }]);
  });

  it('traduce el nombre de las opciones también en las variantes', () => {
    const p = localizeOptions({ ...make('x'), options: [{ name: 'Size', values: ['M'] }], variants: [{ title: 'M', options: { Size: 'M' } }] });
    expect(p.options[0].name).toBe('Talla');
    expect(p.variants[0].options).toEqual({ Talla: 'M' });
  });
});

describe('modo plantilla', () => {
  const source = 'The most comfortable shoe you will ever wear for your daily walks. Guaranteed to last ten years of heavy use.';

  it.each([...NICHES, GENERAL].map((n) => [n.id, n.noun]))('%s: portada, producto y marketing salen completos y sin copiar el origen', (_id, noun) => {
    const p = make(noun, source);
    const brand = templateBrand(p);
    const c = templateContent(p, brand, DEFAULT_BUSINESS);
    const visible = JSON.stringify([brand.tagline, brand.mission, c.home, c.product, c.crossSell, c.seo, templateMarketing(p, brand, c, 500, 30), templateResearch(p)]);
    expect(visible).not.toContain('[Completa:');
    expect(visible).not.toContain('most comfortable');
    expect(visible).not.toContain('ten years');
    expect(c.seo.description.length).toBeLessThanOrEqual(155);
    expect(c.home.highlights).toHaveLength(3);
  });

  it('pide los datos legales que faltan y los rellena cuando existen', () => {
    expect(JSON.stringify(legalPages(DEFAULT_BUSINESS, 'Marca'))).toContain('[Completa:');
    expect(legalPages(FULL, 'Marca').returns.body).not.toContain('[Completa:');
    expect(legalPages(FULL, 'Marca').returns.body).toContain('a cargo del cliente');
  });

  it('no usa un título en otro idioma', () => {
    expect(commercialTitle(make("Men's Wool Runner"), 'Nuvela')).toBe('Zapatillas Nuvela');
    expect(commercialTitle(make('Lámpara de mesa'), 'Nuvela')).toBe('Lámpara de mesa');
  });
});

describe('tiendas ya generadas', () => {
  it('rellena huecos y textos copiados sin tocar lo escrito por el dueño', () => {
    const old = { a: '[Completa: algo]', b: 'Lo escribí yo', c: 'The softest fabric you can find', list: [{ title: 'Mío', text: 'ok' }, { title: '[Completa: x]', text: '' }], extra: undefined as string | undefined };
    const fresh = { a: 'Nuevo', b: 'Otro', c: 'Texto original', list: [{ title: 'Uno', text: '1' }, { title: 'Dos', text: '2' }], extra: 'Añadido' };
    expect(fillPlaceholders(old, fresh, { sourceText: 'The softest fabric you can find. Buy now.' })).toEqual({
      a: 'Nuevo', b: 'Lo escribí yo', c: 'Texto original', list: [{ title: 'Mío', text: 'ok' }, { title: 'Uno', text: '1' }, { title: 'Dos', text: '2' }], extra: 'Añadido',
    });
  });

  it('nunca pierde elementos de una lista, aunque no tengan título propio', () => {
    const p = make('Humidificador de escritorio');
    const brand = templateBrand(p);
    const fresh = templateMarketing(p, brand, templateContent(p, brand, FULL), 500, 30);
    const own = 'Lo escribí yo';
    const old = {
      ...fresh,
      emails: fresh.emails.map((e, i) => (i === 2 ? { ...e, body: 'x [Completa: plazo]' } : i === 1 ? { ...e, body: own } : i === 5 ? { ...e, preview: 'Tu carrito caduca pronto' } : e)),
      launch: { ...fresh.launch, notes: ['[Completa: a]', '[Completa: b]', own] },
    };
    const after = fillPlaceholders(old, fresh);
    expect(after.emails.map((e) => `${e.flow}${e.order}`)).toEqual(fresh.emails.map((e) => `${e.flow}${e.order}`));
    expect(after.emails[1].body).toBe(own);
    expect(after.emails[2]).toEqual(fresh.emails[2]);
    expect(after.emails[5]).toEqual(fresh.emails[5]);
    expect(after.launch.notes).toContain(own);
    expect(after.launch.notes.length).toBeGreaterThanOrEqual(3);
  });

  it('retira «El más elegido» sin borrar el pack', () => {
    const packs = [{ name: '1 unidad', quantity: 1 }, { name: 'Pack de 2', quantity: 2, highlight: 'El más elegido' }];
    expect(fillPlaceholders(packs, [{ name: '1 unidad', quantity: 1 }])).toEqual([packs[0], { ...packs[1], highlight: '' }]);
  });

  it('actualiza las frases provisionales al completar el negocio y después no cambia nada más', () => {
    const p = make('Botella térmica');
    const brand = templateBrand(p);
    const before = templateContent(p, brand, DEFAULT_BUSINESS);
    const fresh = templateContent(p, brand, FULL);
    const outdated = outdatedTexts(p, brand, fresh);
    const after = fillPlaceholders(before, fresh, { outdated });
    expect(after.product.shippingNote).toBe('Envío en 3-5 días');
    expect(JSON.stringify(after)).not.toContain('[Completa:');
    expect(after.product.faq).toHaveLength(before.product.faq.length);
    expect(fillPlaceholders(after, fresh, { outdated })).toEqual(after);
  });
});

describe('tema sin fotos', () => {
  const p = make('Botella térmica');
  const brand = templateBrand(p);
  const files = buildThemeFiles({ brand, content: templateContent(p, brand, FULL), email: '', bundleDiscountsActive: false, niche: 'cocina' });

  it('incluye las ilustraciones que usan las secciones', () => {
    for (let i = 0; i < ART_SCENES; i++) expect(files[`assets/${artAssetName(i)}`]).toBe(buildArt('cocina', brand.palette, i));
    expect(files['sections/hero.liquid']).toContain(artAssetName(0));
    expect(JSON.stringify(files)).not.toContain('placeholder_svg_tag');
  });

  it('las tiendas antiguas sin bloques destacados siguen generando un tema válido', () => {
    const c = templateContent(p, brand, FULL);
    delete c.home.highlights;
    const index = JSON.parse(buildThemeFiles({ brand, content: c, email: '', bundleDiscountsActive: false })['templates/index.json']);
    expect(index.order.every((k: string) => index.sections[k])).toBe(true);
    expect(index.order).not.toContain('highlights');
  });
});

it('la previsión descuenta los costes fijos', () => {
  const [row] = forecast({ currency: 'EUR', price: 50, costs: { ...DEFAULT_COSTS, unitCost: 10, fixedMonthly: 60 }, origin: 'estimacion', rationale: '' }, [1]);
  expect(row.revenue).toBe(1500);
  expect(row.adSpend).toBe(360);
  expect(row.profit).toBeLessThan(row.revenue - row.adSpend - 60);
});
