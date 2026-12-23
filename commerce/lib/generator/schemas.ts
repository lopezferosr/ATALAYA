import { z } from 'zod';

/** Esquemas de las respuestas de la IA (salidas estructuradas). */

export const ResearchSchema = z.object({
  audience: z.object({
    primary: z.string().describe('Cliente principal en una frase concreta'),
    segments: z
      .array(z.object({ name: z.string(), description: z.string(), motivations: z.array(z.string()), objections: z.array(z.string()) }))
      .describe('2-3 segmentos'),
  }),
  needs: z.array(z.string()),
  painPoints: z.array(z.string()),
  competitors: z
    .array(
      z.object({
        name: z.string(),
        url: z.string().describe('URL pública si la conoces por la búsqueda; cadena vacía si no'),
        positioning: z.string(),
        priceRange: z.string().describe('Rango observado, o "sin verificar"'),
        strengths: z.array(z.string()),
        weaknesses: z.array(z.string()),
      }),
    )
    .describe('Competidores o alternativas reales; no inventes empresas'),
  differentiation: z.array(z.string()).describe('Oportunidades de diferenciación accionables'),
  pricePositioning: z.string(),
  risks: z.array(z.string()).describe('Riesgos: regulatorios, de calidad, logística, saturación, propiedad intelectual'),
});

export const BrandSchema = z.object({
  nameOptions: z.array(z.object({ name: z.string(), rationale: z.string() })).describe('5 nombres originales, cortos, que no sean marcas conocidas'),
  chosenName: z.string(),
  tagline: z.string(),
  mission: z.string(),
  voice: z.object({ tone: z.array(z.string()), do: z.array(z.string()), dont: z.array(z.string()) }),
  palette: z.object({
    primary: z.string().describe('Hex #rrggbb'),
    accent: z.string(),
    background: z.string(),
    surface: z.string(),
    text: z.string(),
    muted: z.string(),
    border: z.string(),
  }),
  fontPairId: z.enum(['moderna', 'editorial', 'elegante', 'amable', 'deportiva', 'geometrica', 'natural']),
  logoStyle: z.enum(['monograma', 'wordmark', 'simbolo']),
  logoSymbol: z.enum(['circulo', 'hoja', 'onda', 'rombo', 'arco', 'estrella']),
  radius: z.number().describe('Redondeo de botones y tarjetas en px (0-24)'),
});

export const ContentSchema = z.object({
  seo: z.object({ title: z.string().describe('<= 60 caracteres'), description: z.string().describe('<= 155 caracteres'), keywords: z.array(z.string()), handle: z.string() }),
  announcement: z.string().describe('Barra de anuncio con un dato cierto (p. ej. plazo de devolución); sin descuentos inventados'),
  home: z.object({
    heroTitle: z.string(),
    heroSubtitle: z.string(),
    heroCta: z.string(),
    valueProps: z.array(z.object({ title: z.string(), text: z.string(), icon: z.enum(['truck', 'shield', 'sparkles', 'leaf', 'heart', 'clock', 'refresh', 'star']) })),
    highlights: z.array(z.object({ title: z.string(), text: z.string() })).describe('3 bloques de texto junto a una imagen: situación de uso, detalle y consejo. Sin afirmaciones que no consten en los datos'),
    storyTitle: z.string(),
    storyText: z.string(),
  }),
  product: z.object({
    title: z.string(),
    subtitle: z.string(),
    descriptionHtml: z.string().describe('HTML simple: <p>, <ul>, <li>, <strong>'),
    benefits: z.array(z.object({ title: z.string(), text: z.string() })),
    features: z.array(z.object({ label: z.string(), value: z.string() })).describe('Solo características que consten en los datos del producto'),
    howTo: z.array(z.object({ step: z.string(), text: z.string() })),
    faq: z.array(z.object({ q: z.string(), a: z.string() })),
    guarantee: z.string(),
    whatsInTheBox: z.array(z.string()),
  }),
  bundles: z.array(z.object({ name: z.string(), quantity: z.number(), discountPct: z.number(), highlight: z.string() })),
  crossSell: z.array(z.object({ title: z.string(), text: z.string() })),
  aboutHtml: z.string().describe('Página "Sobre nosotros" sin inventar historia, fundadores ni cifras'),
  reviewNotes: z.array(z.string()).describe('Afirmaciones que el dueño debe verificar antes de publicar'),
});

export const MarketingSchema = z.object({
  ads: z.array(
    z.object({
      platform: z.enum(['TikTok', 'Instagram', 'Facebook']),
      format: z.string(),
      angle: z.string(),
      hook: z.string(),
      concept: z.string(),
      cta: z.string(),
    }),
  ),
  ugc: z.array(
    z.object({
      title: z.string(),
      duration: z.string(),
      hook: z.string(),
      scenes: z.array(z.object({ shot: z.string(), voiceover: z.string() })),
      cta: z.string(),
      creatorBrief: z.string(),
    }),
  ),
  copies: z.array(z.object({ angle: z.string(), primaryText: z.string(), headline: z.string(), description: z.string() })),
  calendar: z.array(z.object({ day: z.number(), channel: z.string(), format: z.string(), topic: z.string(), goal: z.string() })),
  emails: z.array(
    z.object({
      flow: z.enum(['bienvenida', 'carrito']),
      order: z.number(),
      sendAfter: z.string(),
      subject: z.string(),
      preview: z.string(),
      body: z.string(),
    }),
  ),
  seo: z.object({
    keywords: z.array(z.object({ term: z.string(), intent: z.string(), page: z.string() })),
    contentIdeas: z.array(z.string()),
    technical: z.array(z.string()),
  }),
  experiments: z.array(
    z.object({
      name: z.string(),
      hypothesis: z.string(),
      change: z.string(),
      metric: z.string(),
      minimumSample: z.string(),
      priority: z.enum(['alta', 'media', 'baja']),
    }),
  ),
  launchPhases: z.array(
    z.object({
      name: z.string(),
      days: z.string(),
      objective: z.string(),
      actions: z.array(z.string()),
      budgetSharePct: z.number(),
      channels: z.array(z.object({ channel: z.string(), sharePct: z.number() })),
      kpis: z.array(z.string()),
    }),
  ),
  launchNotes: z.array(z.string()),
});

export const SupportSchema = z.object({
  intent: z.enum(['estado_pedido', 'devolucion', 'cambio', 'producto_defectuoso', 'pregunta_producto', 'envio', 'pago', 'cancelacion', 'otro']),
  sentiment: z.enum(['positivo', 'neutro', 'molesto']),
  reply: z.string(),
  needsHuman: z.boolean(),
  missingInfo: z.array(z.string()),
});
