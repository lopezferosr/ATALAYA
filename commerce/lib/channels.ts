/** Canales de venta y publicidad. Se usan para los enlaces con UTM, la atribución de pedidos y el gasto por canal. */

export const CHANNELS = [
  { id: 'tiktok', label: 'TikTok', utmSource: 'tiktok', utmMedium: 'paid_social' },
  { id: 'instagram', label: 'Instagram', utmSource: 'instagram', utmMedium: 'paid_social' },
  { id: 'facebook', label: 'Facebook', utmSource: 'facebook', utmMedium: 'paid_social' },
  { id: 'google', label: 'Google', utmSource: 'google', utmMedium: 'cpc' },
  { id: 'email', label: 'Email', utmSource: 'email', utmMedium: 'email' },
  { id: 'influencer', label: 'Creadores / UGC', utmSource: 'creator', utmMedium: 'influencer' },
  { id: 'directo', label: 'Directo', utmSource: '', utmMedium: '' },
  { id: 'otros', label: 'Otros', utmSource: '', utmMedium: '' },
] as const;

export type ChannelId = (typeof CHANNELS)[number]['id'];

/** Canales donde se puede invertir en publicidad (para registrar el gasto). */
export const AD_CHANNELS = CHANNELS.filter((c) => !['directo', 'otros', 'email'].includes(c.id));

export const channelLabel = (id: string | null | undefined) => CHANNELS.find((c) => c.id === id)?.label ?? 'Sin atribuir';

const RULES: [ChannelId, RegExp][] = [
  ['tiktok', /tiktok/i],
  ['instagram', /instagram|\big\b/i],
  ['facebook', /facebook|\bfb\b|\bmeta\b/i],
  ['google', /google|gclid|adwords|youtube/i],
  ['email', /e-?mail|newsletter|klaviyo|shopify_email|mailchimp/i],
  ['influencer', /creator|influencer|ugc/i],
];

/**
 * Convierte la información de la última visita (Shopify) en un canal.
 * Prioridad: utm_source → origen detectado por Shopify → dominio de referencia.
 */
export function normalizeChannel(input: { utmSource?: string | null; source?: string | null; referrerUrl?: string | null }): ChannelId {
  for (const v of [input.utmSource, input.source, input.referrerUrl]) {
    if (!v) continue;
    const hit = RULES.find(([, re]) => re.test(v));
    if (hit) return hit[0];
  }
  const s = `${input.source ?? ''}`.toLowerCase();
  if (!input.utmSource && !input.referrerUrl && (s === '' || s === 'direct' || s === 'directo' || s === 'unknown')) return 'directo';
  return 'otros';
}

/** Enlace de producto con parámetros UTM para medir qué anuncio vende. */
export function utmLink(base: string, channel: ChannelId, campaign: string, content?: string): string {
  const c = CHANNELS.find((x) => x.id === channel)!;
  const url = new URL(base);
  if (c.utmSource) url.searchParams.set('utm_source', c.utmSource);
  if (c.utmMedium) url.searchParams.set('utm_medium', c.utmMedium);
  url.searchParams.set('utm_campaign', slug(campaign));
  if (content) url.searchParams.set('utm_content', slug(content));
  return url.toString();
}

export function slug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/** Canal de un anuncio sugerido (TikTok/Instagram/Facebook) → id de canal. */
export const platformToChannel = (p: string): ChannelId => (p.toLowerCase().includes('tiktok') ? 'tiktok' : p.toLowerCase().includes('insta') ? 'instagram' : p.toLowerCase().includes('face') ? 'facebook' : 'otros');
