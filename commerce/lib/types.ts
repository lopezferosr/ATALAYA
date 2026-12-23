/**
 * Tipos de dominio de la plataforma.
 *
 * Regla de oro: cada dato comercial lleva su origen para poder distinguir
 * lo real (extraído o introducido por ti) de lo estimado o generado.
 */

export type Origin =
  | 'extraido' // leído de la página del producto
  | 'usuario' // introducido o confirmado por ti
  | 'ia' // generado por IA (texto creativo)
  | 'plantilla' // generado por plantilla sin IA
  | 'estimacion' // cálculo o hipótesis que hay que validar
  | 'shopify'; // dato real sincronizado desde Shopify

export type StoreStatus =
  | 'borrador'
  | 'faltan_datos'
  | 'generando'
  | 'revision'
  | 'subida' // creada en Shopify sin publicar
  | 'publicada'
  | 'error';

export const STATUS_LABEL: Record<StoreStatus, string> = {
  borrador: 'Borrador',
  faltan_datos: 'Faltan datos',
  generando: 'Generando',
  revision: 'En revisión',
  subida: 'En Shopify (sin publicar)',
  publicada: 'Publicada',
  error: 'Error',
};

export interface ProductImage {
  url: string;
  alt?: string;
  /** Solo se suben a Shopify las imágenes marcadas como autorizadas. */
  authorized: boolean;
  origin: Origin;
  credit?: string; // atribución (p. ej. Pexels)
}

export interface ProductVariant {
  title: string;
  options: Record<string, string>;
  price?: number;
  sku?: string;
  available?: boolean;
}

export interface ProductData {
  title: string;
  description: string;
  images: ProductImage[];
  options: { name: string; values: string[] }[];
  variants: ProductVariant[];
  /** Precio que aparece en la página de origen (no es tu coste salvo que lo confirmes). */
  sourcePrice?: number;
  currency?: string;
  sourceBrand?: string;
  category?: string;
  specs: { label: string; value: string }[];
  extraction: {
    method: string[];
    fetchedAt: string;
    finalUrl: string;
    notes: string[];
  };
  /** Origen de cada campo principal. */
  origins: Partial<Record<'title' | 'description' | 'images' | 'variants' | 'sourcePrice' | 'specs', Origin>>;
}

export interface Competitor {
  name: string;
  url?: string;
  positioning: string;
  priceRange?: string;
  strengths: string[];
  weaknesses: string[];
}

export interface Research {
  origin: Origin;
  audience: {
    primary: string;
    segments: { name: string; description: string; motivations: string[]; objections: string[] }[];
  };
  needs: string[];
  painPoints: string[];
  competitors: Competitor[];
  differentiation: string[];
  pricePositioning: string;
  risks: string[];
  sources: { title: string; url: string }[];
  disclaimer: string;
}

export interface Palette {
  primary: string;
  primaryText: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
}

export interface Brand {
  origin: Origin;
  name: string;
  nameOptions: { name: string; rationale: string }[];
  tagline: string;
  mission: string;
  voice: { tone: string[]; do: string[]; dont: string[] };
  palette: Palette;
  fonts: { heading: string; body: string };
  logo: { style: 'monograma' | 'wordmark' | 'simbolo'; symbol: 'circulo' | 'hoja' | 'onda' | 'rombo' | 'arco' | 'estrella'; svg: string };
  radius: number; // px de redondeo de la interfaz de la tienda
}

export interface Section<T> {
  enabled: boolean;
  data: T;
}

export interface Bundle {
  name: string;
  quantity: number;
  /** % de descuento real que aplicarás (0 = sin descuento). Nunca se muestra un precio tachado inventado. */
  discountPct: number;
  highlight?: string;
}

export interface Policy {
  title: string;
  body: string; // HTML sencillo
}

export interface StoreContent {
  origin: Origin;
  seo: { title: string; description: string; keywords: string[]; handle: string };
  announcement: string;
  home: {
    heroTitle: string;
    heroSubtitle: string;
    heroCta: string;
    valueProps: { title: string; text: string; icon: string }[];
    /** Bloques de imagen y texto alternos. Opcional: las tiendas antiguas no lo tienen. */
    highlights?: { title: string; text: string }[];
    storyTitle: string;
    storyText: string;
  };
  product: {
    title: string;
    subtitle: string;
    descriptionHtml: string;
    benefits: { title: string; text: string }[];
    features: { label: string; value: string }[];
    howTo: { step: string; text: string }[];
    faq: { q: string; a: string }[];
    guarantee: string;
    shippingNote: string;
    whatsInTheBox: string[];
  };
  bundles: Bundle[];
  crossSell: { title: string; text: string }[];
  pages: {
    about: Policy;
    contact: Policy;
    shipping: Policy;
    returns: Policy;
    privacy: Policy;
    terms: Policy;
  };
  /** Avisos de contenido que debes verificar antes de publicar. */
  reviewNotes: string[];
}

export interface CostInputs {
  /** Coste unitario del producto (lo que pagas al proveedor). Imprescindible. */
  unitCost: number;
  /** Coste de envío al cliente por pedido. */
  shippingCost: number;
  /** Lo que cobras al cliente por el envío (0 = envío gratis). */
  shippingCharged: number;
  paymentFeePct: number;
  paymentFeeFixed: number;
  /** IVA incluido en el precio de venta (%). */
  vatPct: number;
  /** Tasa de devoluciones esperada (%). */
  returnRatePct: number;
  /** Otros costes variables por pedido (packaging, apps por pedido…). */
  otherVariable: number;
  /** Coste de adquisición por pedido estimado (CPA). */
  cpa: number;
  /** Costes fijos mensuales (suscripción Shopify, apps, herramientas…). */
  fixedMonthly: number;
  targetMarginPct: number;
}

export interface Pricing {
  currency: string;
  price: number;
  compareAtPrice?: number | null; // solo si es un precio anterior real
  costs: CostInputs;
  origin: Origin;
  rationale: string;
}

export interface AdIdea {
  platform: 'TikTok' | 'Instagram' | 'Facebook';
  format: string;
  angle: string;
  hook: string;
  concept: string;
  cta: string;
}

export interface UgcScript {
  title: string;
  duration: string;
  hook: string;
  scenes: { shot: string; voiceover: string }[];
  cta: string;
  creatorBrief: string;
}

export interface AdCopy {
  angle: string;
  primaryText: string;
  headline: string;
  description: string;
}

export interface CalendarItem {
  day: number;
  channel: string;
  format: string;
  topic: string;
  goal: string;
}

export interface EmailTemplate {
  flow: 'bienvenida' | 'carrito';
  order: number;
  sendAfter: string;
  subject: string;
  preview: string;
  body: string;
}

export interface Experiment {
  name: string;
  hypothesis: string;
  change: string;
  metric: string;
  minimumSample: string;
  priority: 'alta' | 'media' | 'baja';
}

export interface LaunchPhase {
  name: string;
  days: string;
  objective: string;
  actions: string[];
  budgetSharePct: number;
  channels: { channel: string; sharePct: number }[];
  kpis: string[];
}

export interface Marketing {
  origin: Origin;
  ads: AdIdea[];
  ugc: UgcScript[];
  copies: AdCopy[];
  calendar: CalendarItem[];
  emails: EmailTemplate[];
  seo: { keywords: { term: string; intent: string; page: string }[]; contentIdeas: string[]; technical: string[] };
  experiments: Experiment[];
  launch: { totalBudget: number; days: number; phases: LaunchPhase[]; notes: string[] };
}

export interface BusinessInfo {
  legalName: string;
  email: string;
  phone: string;
  address: string;
  country: string;
  vatId: string;
  shippingDays: string; // p. ej. "3-7 días laborables"
  processingDays: string; // p. ej. "1-2 días laborables"
  returnDays: number;
  shippingZones: string;
  /** Pedido mínimo para envío gratis (0 = sin envío gratis). Debe coincidir con tus tarifas de Shopify. */
  freeShippingThreshold: number;
  /** Quién paga el envío de una devolución sin defecto. Vacío = sin decidir. */
  returnShippingPaidBy?: '' | 'cliente' | 'tienda';
}
