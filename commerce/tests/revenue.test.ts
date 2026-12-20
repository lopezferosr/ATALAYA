import { describe, expect, it } from 'vitest';
import { viability } from '@/lib/viability';
import { normalizeChannel, utmLink, slug, platformToChannel } from '@/lib/channels';
import { launchChecklist, launchProgress, shopifyAdminUrl, MANUAL_LAUNCH_IDS } from '@/lib/launch';
import { DEFAULT_COSTS } from '@/lib/defaults';
import type { Pricing } from '@/lib/types';

const pricing = (price: number, unitCost: number, cpa = DEFAULT_COSTS.cpa): Pricing => ({
  currency: 'EUR', price, costs: { ...DEFAULT_COSTS, unitCost, cpa }, origin: 'usuario', rationale: '',
});

describe('viabilidad', () => {
  it('sin precio o coste no da veredicto', () => {
    expect(viability(pricing(0, 5))).toBeNull();
    expect(viability(pricing(30, 0))).toBeNull();
  });
  it('producto con margen amplio es viable', () => {
    const v = viability(pricing(39.95, 6, 10))!;
    expect(v.verdict).toBe('buena');
    expect(v.score).toBeGreaterThanOrEqual(75);
  });
  it('producto que pierde dinero con anuncios es malo', () => {
    const v = viability(pricing(12, 9, 15))!;
    expect(v.verdict).toBe('mala');
    expect(v.factors.find((f) => f.id === 'profit')?.level).toBe('bad');
  });
  it('la puntuación siempre está entre 0 y 100', () => {
    for (const [p, c] of [[10, 9], [20, 5], [60, 4], [100, 99]]) {
      const v = viability(pricing(p, c))!;
      expect(v.score).toBeGreaterThanOrEqual(0);
      expect(v.score).toBeLessThanOrEqual(100);
    }
  });
});

describe('canales y UTM', () => {
  it('prioriza utm_source', () => {
    expect(normalizeChannel({ utmSource: 'tiktok', source: 'google' })).toBe('tiktok');
  });
  it('usa el origen de Shopify y el dominio de referencia', () => {
    expect(normalizeChannel({ source: 'Instagram' })).toBe('instagram');
    expect(normalizeChannel({ referrerUrl: 'https://l.facebook.com/x' })).toBe('facebook');
    expect(normalizeChannel({ referrerUrl: 'https://www.google.com/' })).toBe('google');
  });
  it('sin datos es directo y lo desconocido es otros', () => {
    expect(normalizeChannel({})).toBe('directo');
    expect(normalizeChannel({ source: 'direct' })).toBe('directo');
    expect(normalizeChannel({ referrerUrl: 'https://blog.example.com' })).toBe('otros');
  });
  it('genera enlaces con UTM limpios', () => {
    const u = new URL(utmLink('https://velua.es/products/botella?variant=1', 'tiktok', 'Velua lanzamiento', 'Gancho Nº1'));
    expect(u.searchParams.get('utm_source')).toBe('tiktok');
    expect(u.searchParams.get('utm_medium')).toBe('paid_social');
    expect(u.searchParams.get('utm_campaign')).toBe('velua-lanzamiento');
    expect(u.searchParams.get('utm_content')).toBe('gancho-n-1');
    expect(u.searchParams.get('variant')).toBe('1');
  });
  it('slug quita tildes y símbolos', () => {
    expect(slug('  Árbol & Café!! ')).toBe('arbol-cafe');
  });
  it('traduce la plataforma del anuncio a canal', () => {
    expect(platformToChannel('TikTok')).toBe('tiktok');
    expect(platformToChannel('Instagram')).toBe('instagram');
    expect(platformToChannel('Facebook')).toBe('facebook');
  });
});

describe('lista de lanzamiento', () => {
  const base = {
    status: 'revision' as const, product: null, content: null, businessMissing: ['email'], hasConnection: false,
    viabilityVerdict: null, manual: {}, hasAdSpend: false, hasOrders: false,
  };
  it('incluye todos los pasos manuales y empieza sin progreso', () => {
    const items = launchChecklist(base);
    for (const id of MANUAL_LAUNCH_IDS) expect(items.some((i) => i.id === id), id).toBe(true);
    expect(launchProgress(items).done).toBe(0);
  });
  it('marca los pasos automáticos y manuales', () => {
    const items = launchChecklist({ ...base, status: 'publicada', businessMissing: [], hasConnection: true, viabilityVerdict: 'buena', manual: { payments: true } });
    const done = new Set(items.filter((i) => i.done).map((i) => i.id));
    for (const id of ['business', 'viability', 'connected', 'uploaded', 'published', 'payments']) expect(done.has(id), id).toBe(true);
    expect(done.has('shipping')).toBe(false);
  });
  it('enlaza al admin de Shopify', () => {
    expect(shopifyAdminUrl('velua.myshopify.com', 'settings/payments')).toBe('https://admin.shopify.com/store/velua/settings/payments');
  });
});
