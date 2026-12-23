import { playbookForPrompt } from '@/lib/knowledge/playbook';
import type { BusinessInfo, Brand, ProductData, Research, StoreContent, Pricing } from '@/lib/types';

export const SYSTEM = `Eres el equipo fundador de una empresa de ecommerce DTC: estratega de marca, copywriter de conversión, diseñador y especialista en Shopify y marketing de pago.
Escribes en español de España, claro y directo, sin relleno.

Reglas que nunca rompes:
- No inventes información comercial: ni características, materiales, medidas, certificaciones, premios, cifras de clientes, reseñas, testimonios, valoraciones, menciones en prensa ni resultados garantizados. Si un dato no consta en la información del producto, no lo afirmes.
- No uses descuentos ficticios, precios tachados inventados, falsa escasez ni cuentas atrás falsas.
- Nada de promesas de salud, médicas o de resultados no verificables. Si el producto lo invita, añade la afirmación a reviewNotes para que el dueño la verifique.
- No copies nombres, eslóganes, textos ni elementos de marcas existentes. Todo debe ser original.
- Cuando algo sea una hipótesis o estimación, dilo explícitamente.

Principios de ecommerce que aplicas (extraídos de estrategias públicas de marcas DTC que han escalado):
${playbookForPrompt()}`;

export function productBrief(p: ProductData): string {
  const variants = p.variants.slice(0, 20).map((v) => `- ${v.title}${v.price != null ? ` · ${v.price} ${p.currency ?? ''}` : ''}`).join('\n');
  const specs = p.specs.map((s) => `- ${s.label}: ${s.value}`).join('\n');
  return `DATOS DEL PRODUCTO (extraídos de la web de origen o introducidos por el dueño; es la única fuente de hechos):
Nombre: ${p.title}
Marca de origen (no usar en la tienda): ${p.sourceBrand ?? 'desconocida'}
Categoría: ${p.category ?? 'desconocida'}
Precio en la web de origen: ${p.sourcePrice != null ? `${p.sourcePrice} ${p.currency ?? ''}` : 'desconocido'}
Opciones: ${p.options.map((o) => `${o.name} (${o.values.join(', ')})`).join('; ') || 'ninguna'}
Variantes:
${variants || '- única'}
Especificaciones:
${specs || '- no constan'}
Descripción de origen:
"""
${p.description.slice(0, 6000) || 'no consta'}
"""`;
}

export function researchPrompt(p: ProductData, market: string): string {
  return `${productBrief(p)}

Mercado objetivo: ${market}.
Investiga (usa la búsqueda web) el mercado de este producto: quién lo compra, qué necesidades y objeciones tiene, qué competidores o alternativas reales existen (tiendas, marcas o marketplaces), en qué rango de precios se vende, y qué oportunidades de diferenciación hay. Cita solo lo que encuentres. Termina con un resumen estructurado y claro.`;
}

export function researchStructurePrompt(p: ProductData, notes: string, market: string): string {
  return `${productBrief(p)}

Mercado objetivo: ${market}.
${notes ? `NOTAS DE INVESTIGACIÓN (con búsqueda web):\n"""\n${notes.slice(0, 20000)}\n"""` : 'No hay búsqueda web disponible: razona con tu conocimiento general y marca todo como hipótesis. No inventes competidores concretos; describe tipos de alternativas.'}

Devuelve el análisis estructurado.`;
}

export function brandPrompt(p: ProductData, r: Research | null): string {
  return `${productBrief(p)}

${r ? `INVESTIGACIÓN:\nCliente: ${r.audience.primary}\nNecesidades: ${r.needs.join('; ')}\nDiferenciación: ${r.differentiation.join('; ')}\nPosicionamiento de precio: ${r.pricePositioning}` : ''}

Crea una marca original para vender este producto con una tienda de producto estrella:
- 5 opciones de nombre (cortas, pronunciables en español, sin parecerse a marcas conocidas ni al nombre de origen) y elige la mejor.
- Eslogan, misión breve, tono de voz.
- Paleta accesible (texto sobre fondo con contraste AA), un color principal y un acento.
- Pareja tipográfica, estilo y símbolo de logotipo, redondeo de la interfaz.`;
}

export function contentPrompt(p: ProductData, r: Research | null, b: Brand, pricing: Pricing | null, biz: BusinessInfo): string {
  return `${productBrief(p)}

MARCA: ${b.name} — "${b.tagline}". Tono: ${b.voice.tone.join(', ')}. Evitar: ${b.voice.dont.join('; ')}.
${r ? `CLIENTE: ${r.audience.primary}. Objeciones: ${r.audience.segments.flatMap((s) => s.objections).slice(0, 8).join('; ')}.` : ''}
PRECIO DE VENTA PREVISTO: ${pricing?.price ? `${pricing.price} ${pricing.currency}` : 'por definir'}.
DATOS DEL NEGOCIO (reales; úsalos tal cual, no inventes otros): envío ${biz.shippingDays || '[plazo por confirmar]'} a ${biz.shippingZones || '[zonas por confirmar]'}, preparación ${biz.processingDays || '[por confirmar]'}, devoluciones en ${biz.returnDays || '[por confirmar]'} días.

Escribe el contenido completo de una tienda Shopify de producto estrella orientada a conversión:
- Portada: titular (máx. 10 palabras), subtítulo, botón, 3-4 propuestas de valor ciertas, 3 bloques destacados (título y 2-3 frases) para acompañar imágenes, bloque de historia de marca sin inventar fundadores.
- Ficha de producto: título comercial, subtítulo, descripción HTML, 4-6 beneficios, características (solo las que constan), guía de uso en 3-4 pasos, 6-8 preguntas frecuentes que resuelvan objeciones reales, garantía basada en la política de devoluciones real, contenido de la caja solo si consta.
- 2-3 packs con descuento real moderado (p. ej. 0%, 10%, 15%).
- 2-3 ideas de venta cruzada (complementos a buscar en proveedores; no afirmes que existen ya).
- SEO básico y barra de anuncio con un dato cierto.
- reviewNotes con todo lo que el dueño debe verificar.`;
}

export function marketingPrompt(p: ProductData, r: Research | null, b: Brand, c: StoreContent, pricing: Pricing | null, budget: number, days: number): string {
  return `${productBrief(p)}

MARCA: ${b.name} — "${b.tagline}". Tono: ${b.voice.tone.join(', ')}.
PROMESA: ${c.home.heroTitle}. Beneficios: ${c.product.benefits.map((x) => x.title).join('; ')}.
${r ? `CLIENTE: ${r.audience.primary}. Segmentos: ${r.audience.segments.map((s) => s.name).join(', ')}.` : ''}
PRECIO: ${pricing?.price ?? 'por definir'} ${pricing?.currency ?? ''}. CPA máximo de equilibrio estimado: ${pricing ? 'ver cálculo en la plataforma' : 'desconocido'}.
PRESUPUESTO DE LANZAMIENTO (editable por el dueño): ${budget} ${pricing?.currency ?? 'EUR'} en ${days} días.

Genera el plan de marketing:
- 9 ideas de anuncio (3 TikTok, 3 Instagram, 3 Facebook) con ángulos distintos.
- 3 guiones UGC de 15-30 s con escenas y brief para el creador (sin prometer resultados no verificables).
- 4 textos publicitarios (texto principal, titular, descripción).
- Calendario de contenido de 30 días (un elemento por día, día 1 a 30).
- 3 correos de bienvenida y 3 de recuperación de carrito (sin descuentos inventados: si propones uno, indícalo como opcional "[si decides ofrecer X%]").
- Estrategia SEO: palabras clave con intención y página destino (sin inventar volúmenes de búsqueda), ideas de contenido y mejoras técnicas.
- 5 experimentos A/B con hipótesis, métrica y muestra mínima orientativa.
- Plan de lanzamiento en 3-4 fases cuyo reparto de presupuesto sume 100 %, con canales (sus porcentajes suman 100 en cada fase) y KPIs. Nunca actives campañas: es un plan.`;
}

export function supportPrompt(message: string, context: string, biz: BusinessInfo): string {
  return `Eres el equipo de atención al cliente de la tienda. Contexto de la tienda y políticas reales:
${context}
Envío: ${biz.shippingDays || 'no indicado'}; preparación: ${biz.processingDays || 'no indicado'}; devoluciones: ${biz.returnDays} días; contacto: ${biz.email || 'no indicado'}.

Mensaje del cliente:
"""
${message.slice(0, 4000)}
"""

Redacta una respuesta sugerida, amable y concreta, en el idioma del cliente. No prometas reembolsos, plazos ni compensaciones que no estén en las políticas. Si necesitas datos (número de pedido, fotos…), pídelos. Marca needsHuman si hay una queja seria, un tema legal o un caso no cubierto por las políticas.`;
}
