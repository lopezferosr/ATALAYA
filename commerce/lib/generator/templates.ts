import { buildLogoSvg, FONT_PAIRS, hashString, templateNames } from '@/lib/brandkit';
import { ensureAccessible, paletteFromHue } from '@/lib/color';
import { detectNiche, extractFacts, looksSpanish, type Niche } from '@/lib/generator/niches';
import { DEFAULT_BUSINESS } from '@/lib/defaults';
import type { Brand, BusinessInfo, Marketing, Policy, ProductData, Research, StoreContent } from '@/lib/types';

/**
 * Generación sin IA (modo plantilla). Produce una tienda completa y editable con textos originales según el
 * tipo de producto (ver niches.ts), los datos extraídos y los de tu negocio. Las marcas [Completa: …] quedan
 * solo para los datos legales y de contacto que nadie más que el dueño puede saber.
 */

const TODO = (what: string) => `[Completa: ${what}]`;

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Nombre comercial: el del producto si sirve para una tienda en español; si no, uno genérico con la marca. */
export function commercialTitle(p: ProductData, brandName: string, niche: Niche = detectNiche(p)): string {
  const title = p.title.trim();
  if (title && looksSpanish(title)) {
    if (title.length <= 70) return title;
    // Sin palabra partida ni enlace suelto al final («… 150 PSI con»).
    return title.slice(0, 70).replace(/[\s,;:|–-]+\S*$/, '').replace(/([\s,;:|–-]+(con|de|del|para|y|e|o|en|a|por|sin|el|la|los|las|un|una))+$/i, '');
  }
  return `${niche.noun} ${brandName}`;
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export function templateResearch(p: ProductData): Research {
  const n = detectNiche(p);
  return {
    origin: 'plantilla',
    audience: {
      primary: n.audience,
      segments: [
        { name: 'Para uso propio', description: 'Quiere resolver una necesidad de su día a día y compara varias tiendas.', motivations: n.needs.slice(0, 2), objections: ['¿Será como en la foto?', '¿Cuánto tarda el envío?'] },
        { name: 'Para regalar', description: 'Busca un regalo útil con el que no fallar.', motivations: ['Quedar bien', 'Que llegue a tiempo'], objections: ['¿Se puede devolver o cambiar?'] },
      ],
    },
    needs: n.needs,
    painPoints: n.pains,
    competitors: [],
    differentiation: ['Marca propia con identidad cuidada', 'Información clara de uso, envío y devoluciones', 'Atención al cliente cercana'],
    pricePositioning: p.sourcePrice != null ? `En la web de origen se vende a ${p.sourcePrice} ${p.currency ?? ''}. Si tus clientes pueden encontrarlo allí, necesitarás un motivo claro para pagar más. Compáralo con 3-5 alternativas antes de fijar precio.` : 'Compara con 3-5 alternativas antes de fijar precio.',
    risks: ['Saturación si el producto se vende en muchos marketplaces', 'Calidad y plazos del proveedor sin verificar: pide una muestra'],
    sources: [],
    disclaimer: `Análisis de partida para «${n.category}», sin IA ni búsqueda web: son hipótesis generales que debes validar.`,
  };
}

const NICHE_HUES: Record<Niche['id'], number[]> = {
  calzado: [16, 150, 215], ropa: [30, 200, 340], cocina: [170, 205, 12], hogar: [14, 165, 205], belleza: [345, 18, 285], tecnologia: [225, 250, 200],
  mascotas: [12, 165, 205], ambiente: [195, 170, 215], deporte: [10, 220, 140], infantil: [200, 345, 280], joyeria: [8, 330, 170], viaje: [190, 165, 15], motor: [215, 205, 225], general: [220, 160, 25],
};

export function templateBrand(p: ProductData): Brand {
  const seed = p.title || p.extraction.finalUrl;
  const h = hashString(seed);
  const n = detectNiche(p);
  const names = templateNames(seed, 5);
  const name = names[0] ?? 'Nuvela';
  const hues = NICHE_HUES[n.id];
  const palette = ensureAccessible(paletteFromHue(hues[h % hues.length], n.mood));
  const pair = FONT_PAIRS.find((f) => f.id === n.fontPair) ?? FONT_PAIRS[0];
  const style = (['simbolo', 'monograma', 'wordmark'] as const)[h % 3];
  const symbol = (['circulo', 'hoja', 'onda', 'rombo', 'arco', 'estrella'] as const)[h % 6];
  return {
    origin: 'plantilla',
    name,
    nameOptions: names.map((x) => ({ name: x, rationale: 'Nombre corto y pronunciable generado por combinación de raíces. Comprueba disponibilidad de dominio y marca (OEPM/EUIPO).' })),
    tagline: n.tagline,
    mission: n.mission,
    voice: { tone: ['cercano', 'claro', 'honesto'], do: ['Frases cortas', 'Beneficios concretos', 'Datos verificables'], dont: ['Superlativos vacíos', 'Prometer resultados', 'Urgencia falsa'] },
    palette,
    fonts: { heading: pair.heading, body: pair.body },
    logo: { style, symbol, svg: buildLogoSvg({ name, style, symbol, palette, font: pair.heading }) },
    radius: 14,
  };
}

const RETURN_SHIPPING: Record<string, string> = {
  tienda: 'El envío de la devolución corre por nuestra cuenta.',
  cliente: 'El coste del envío de la devolución corre a cargo del cliente, salvo que el producto llegue defectuoso o equivocado.',
};

export function legalPages(biz: BusinessInfo, brandName: string, about?: string): StoreContent['pages'] {
  const company = biz.legalName || TODO('nombre legal del negocio');
  const email = biz.email || TODO('email de contacto');
  const shippingDays = biz.shippingDays || TODO('plazo de entrega');
  const processing = biz.processingDays || TODO('plazo de preparación');
  const zones = biz.shippingZones || TODO('zonas de envío');
  const returnDays = biz.returnDays || 14;
  const contactLines = [
    `<p><strong>Email:</strong> ${esc(email)}</p>`,
    biz.phone ? `<p><strong>Teléfono:</strong> ${esc(biz.phone)}</p>` : '',
    biz.address ? `<p><strong>Dirección:</strong> ${esc(biz.address)}</p>` : '',
  ].join('');
  const page = (title: string, body: string): Policy => ({ title, body });
  return {
    about: page(`Sobre ${brandName}`, `<p>${esc(about ?? 'Preferimos vender pocas cosas y explicarlas bien. Te contamos lo que sabemos de cada producto y respondemos a tus dudas antes y después de la compra.')}</p><h2>Cómo trabajamos</h2><ul><li>Explicamos cada producto con palabras sencillas.</li><li>Mostramos el precio completo antes de pagar.</li><li>Respondemos a tus dudas antes y después de la compra.</li></ul><h2>Hablemos</h2><p>¿Tienes una pregunta? Escríbenos desde la página de contacto.</p>`),
    contact: page('Contacto', `<p>¿Tienes una duda sobre tu pedido o sobre el producto? Escríbenos y te responderemos lo antes posible.</p>${contactLines}`),
    shipping: page(
      'Política de envíos',
      `<h2>Plazos</h2><p>Preparamos los pedidos en ${esc(processing)}. El plazo de entrega estimado es de ${esc(shippingDays)} una vez enviado.</p><h2>Zonas</h2><p>Enviamos a: ${esc(zones)}.</p>${biz.freeShippingThreshold > 0 ? `<h2>Envío gratis</h2><p>El envío es gratuito en pedidos a partir de ${biz.freeShippingThreshold} €.</p>` : ''}<h2>Seguimiento</h2><p>Cuando tu pedido salga del almacén recibirás un email con el número de seguimiento.</p><h2>Incidencias</h2><p>Si tu pedido llega dañado o no llega en el plazo indicado, escríbenos a ${esc(email)}.</p>`,
    ),
    returns: page(
      'Devoluciones y reembolsos',
      `<p>Puedes devolver tu pedido en un plazo de <strong>${returnDays} días naturales</strong> desde la entrega, sin necesidad de justificarlo (derecho de desistimiento).</p><h2>Cómo devolver</h2><ol><li>Escríbenos a ${esc(email)} con tu número de pedido.</li><li>Te enviaremos las instrucciones de devolución.</li><li>Cuando recibamos el producto, te reembolsaremos por el mismo medio de pago en un máximo de 14 días.</li></ol><h2>Condiciones</h2><p>El producto debe devolverse en buen estado. ${esc(RETURN_SHIPPING[biz.returnShippingPaidBy ?? ''] ?? TODO('indica quién paga el envío de la devolución'))}</p><h2>Productos defectuosos</h2><p>Si el producto tiene un defecto, te lo cambiamos o reembolsamos íntegramente, incluidos los gastos de envío.</p>`,
    ),
    privacy: page(
      'Política de privacidad',
      `<p><strong>Responsable:</strong> ${esc(company)}${biz.vatId ? ` (${esc(biz.vatId)})` : ''}${biz.address ? `, ${esc(biz.address)}` : ''}. Contacto: ${esc(email)}.</p><h2>Qué datos tratamos y para qué</h2><p>Datos de contacto, envío y pedido para gestionar tus compras; tu email para comunicaciones comerciales solo si lo autorizas.</p><h2>Base legal</h2><p>Ejecución del contrato de compraventa, obligaciones legales y tu consentimiento para el marketing.</p><h2>Conservación</h2><p>Durante la relación comercial y los plazos legales aplicables.</p><h2>Destinatarios</h2><p>Proveedores necesarios para prestar el servicio (plataforma de la tienda, pagos, transporte), con las garantías del RGPD.</p><h2>Tus derechos</h2><p>Acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a ${esc(email)}. También puedes reclamar ante la autoridad de control (en España, la AEPD).</p>`,
    ),
    terms: page(
      'Términos y condiciones',
      `<p>Estas condiciones regulan las compras en la tienda ${esc(brandName)}, operada por ${esc(company)}.</p><h2>Precios</h2><p>Los precios incluyen los impuestos aplicables. Los gastos de envío se indican antes de finalizar la compra.</p><h2>Pago</h2><p>Se aceptan los métodos de pago mostrados en el checkout.</p><h2>Envíos y devoluciones</h2><p>Consulta nuestras políticas de envíos y devoluciones.</p><h2>Garantía legal</h2><p>Los productos cuentan con la garantía legal de conformidad aplicable según la normativa de consumo.</p>`,
    ),
  };
}

export function templateContent(p: ProductData, brand: Brand, biz: BusinessInfo): StoreContent {
  const n = detectNiche(p);
  const returnDays = biz.returnDays || 14;
  const title = commercialTitle(p, brand.name, n);
  const facts = extractFacts(`${p.title}. ${p.description}`);
  const specs = p.specs.filter((s) => looksSpanish(`${s.label} ${s.value}`)).slice(0, 10);
  const features = [...specs, ...facts.filter((f) => !specs.some((s) => s.label.toLowerCase() === f.label.toLowerCase()))].slice(0, 12);
  const delivery = biz.shippingDays ? `Entrega en ${biz.shippingDays}` : 'Plazo y coste visibles antes de pagar';
  const reviewNotes = [
    'Textos de partida según el tipo de producto. Léelos y ajústalos a lo que vendes de verdad.',
    'Los textos legales son una base: revísalos con un profesional.',
  ];
  if (facts.length) reviewNotes.push(`Confirma con tu proveedor estos datos leídos en la página de origen: ${facts.map((f) => `${f.label.toLowerCase()} (${f.value.toLowerCase()})`).join(', ')}.`);
  if (title !== p.title) reviewNotes.push(`El nombre «${title}» es provisional: el producto original se llama «${p.title}».`);
  if (n.id === 'general') reviewNotes.push('No hemos reconocido el tipo de producto, así que los textos son generales. Con una clave de IA serían específicos.');
  return {
    origin: 'plantilla',
    seo: {
      title: `${title} | ${brand.name}`.slice(0, 60),
      description: `${n.heroSubtitle} Devoluciones en ${returnDays} días.`.slice(0, 155),
      keywords: [title.toLowerCase(), n.category.toLowerCase()],
      handle: slugify(title) || 'producto',
    },
    announcement: biz.freeShippingThreshold > 0 ? `Envío gratis desde ${biz.freeShippingThreshold} € · Devoluciones en ${returnDays} días` : `Devoluciones en ${returnDays} días · Pago seguro`,
    home: {
      heroTitle: n.hero,
      heroSubtitle: n.heroSubtitle,
      heroCta: 'Comprar ahora',
      valueProps: [
        { title: 'Envío con seguimiento', text: `${delivery}.`, icon: 'truck' },
        { title: `${returnDays} días para devolverlo`, text: 'Pruébalo en casa y decide con calma.', icon: 'refresh' },
        { title: 'Pago seguro', text: 'Pagas en el checkout protegido de Shopify.', icon: 'shield' },
        { title: 'Atención cercana', text: 'Escríbenos antes o después de comprar.', icon: 'heart' },
      ],
      highlights: n.highlights,
      storyTitle: `Qué es ${brand.name}`,
      storyText: n.story,
    },
    product: {
      title,
      subtitle: n.subtitle,
      descriptionHtml: n.description.map((d) => `<p>${esc(d)}</p>`).join(''),
      benefits: n.benefits,
      features,
      howTo: n.steps,
      faq: [
        ...n.faq,
        { q: '¿Cuánto tarda el envío?', a: biz.shippingDays ? `Preparamos el pedido en ${biz.processingDays || '1-2 días laborables'} y la entrega tarda ${biz.shippingDays}.` : 'Verás el plazo y el coste para tu dirección antes de pagar. Cuando salga tu pedido, recibirás un email con el seguimiento.' },
        { q: '¿Puedo devolverlo?', a: `Sí, tienes ${returnDays} días naturales desde la entrega. Escríbenos y te explicamos cómo.` },
        { q: '¿Cómo puedo contactar con vosotros?', a: biz.email ? `Escríbenos a ${biz.email} o desde la página de contacto.` : 'Desde el formulario de la página de contacto.' },
      ],
      guarantee: `${returnDays} días para devolverlo si no te convence`,
      shippingNote: biz.shippingDays ? `Envío en ${biz.shippingDays}` : 'Plazo y coste de envío visibles antes de pagar',
      whatsInTheBox: [],
    },
    bundles: n.packs
      ? [
          { name: '1 unidad', quantity: 1, discountPct: 0 },
          { name: 'Pack de 2', quantity: 2, discountPct: 10, highlight: 'Para compartir' },
          { name: 'Pack de 3', quantity: 3, discountPct: 15, highlight: 'Mejor precio por unidad' },
        ]
      : [{ name: '1 unidad', quantity: 1, discountPct: 0 }],
    crossSell: n.cross,
    pages: legalPages(biz, brand.name, n.story),
    reviewNotes,
  };
}

export function templateMarketing(p: ProductData, brand: Brand, content: StoreContent, budget: number, days: number): Marketing {
  const name = content.product.title || p.title;
  const n = detectNiche(p);
  const angles = ['Problema → solución', 'Demostración', 'Regalo', 'Antes y después de la rutina'];
  const concepts = [
    `Empieza con una situación reconocible (${n.pains[0].toLowerCase()}) y enseña cómo encaja ${name}.`,
    `Un solo plano de ${name} en uso real: abrir, usar y resultado. Sin cortes ni música que tape la voz.`,
    `Prepara el regalo en cámara: qué es, para quién y por qué. Cierra con ${name} en la mano.`,
    `Compara tu rutina sin ${name} y con ${name}. Enseña solo cambios que se vean en el vídeo.`,
  ];
  const texts = [
    `${n.hooks[0]} ${n.heroSubtitle}`,
    `${n.benefits[0].text} Así se usa ${name}, sin trucos.`,
    `¿Buscas un regalo útil? ${name} es fácil de elegir y, si no acierta, se puede devolver dentro del plazo.`,
    `${n.highlights[0].text}`,
  ];
  return {
    origin: 'plantilla',
    ads: (['TikTok', 'Instagram', 'Facebook'] as const).flatMap((platform) =>
      angles.slice(0, 3).map((angle, i) => ({
        platform,
        format: platform === 'Facebook' ? 'Vídeo 4:5 o carrusel' : 'Vídeo vertical 9:16',
        angle,
        hook: n.hooks[i],
        concept: concepts[i],
        cta: ['Ver el producto', 'Descúbrelo', 'Regálalo'][i],
      })),
    ),
    ugc: [
      {
        title: 'Primer uso',
        duration: '20-25 s',
        hook: n.hooks[1],
        scenes: [
          { shot: 'Plano cercano de la situación de partida', voiceover: n.hooks[0] },
          { shot: 'Abre el paquete', voiceover: `He pedido ${name} de ${brand.name} y lo abro contigo.` },
          { shot: 'Demostración en uso', voiceover: n.steps.map((s) => s.step).join(', luego ').toLowerCase().replace(/^./, (x) => x.toUpperCase()) + '.' },
          { shot: 'Producto en mano, mirando a cámara', voiceover: 'Cuenta con tus palabras qué te ha parecido. Te lo dejo en el enlace.' },
        ],
        cta: 'Enlace en la bio',
        creatorBrief: 'Graba con luz natural, en un entorno real, sin guion leído. No prometas resultados que no hayas comprobado e indica que es una colaboración.',
      },
      {
        title: 'Regalo',
        duration: '15-20 s',
        hook: n.hooks[2],
        scenes: [
          { shot: 'Producto sin envolver sobre la mesa', voiceover: n.hooks[2] },
          { shot: 'Lo envuelves en cámara rápida', voiceover: n.benefits[0].text },
          { shot: 'Regalo terminado', voiceover: 'Y si no acierto, se puede devolver.' },
        ],
        cta: 'Ver el producto',
        creatorBrief: 'Plano cenital y manos en primer término. Evita marcas ajenas en el encuadre.',
      },
      {
        title: 'Un día conmigo',
        duration: '25-30 s',
        hook: n.hooks[3],
        scenes: [
          { shot: 'Por la mañana', voiceover: n.hooks[3] },
          { shot: 'Tres momentos del día con el producto', voiceover: n.highlights[1].text },
          { shot: 'Cierre en casa', voiceover: `Es ${name}. Tienes toda la información en el enlace.` },
        ],
        cta: 'Más información en el enlace',
        creatorBrief: 'Usa el producto un día completo antes de grabar. Cuenta también lo que no te haya convencido.',
      },
    ],
    copies: angles.map((angle, i) => ({ angle, primaryText: texts[i], headline: [n.hero, n.benefits[0].title, 'Un regalo que se usa', n.highlights[0].title][i], description: content.home.valueProps[1]?.title ?? '' })),
    calendar: Array.from({ length: 30 }, (_, i) => ({
      day: i + 1,
      channel: ['TikTok', 'Instagram', 'TikTok', 'Email', 'Instagram'][i % 5],
      format: ['Vídeo corto', 'Carrusel', 'Vídeo UGC', 'Newsletter', 'Stories'][i % 5],
      topic: ['Problema que resuelve', 'Cómo se usa', 'Detrás de la marca', 'Preguntas frecuentes', 'Producto en uso'][i % 5],
      goal: i < 10 ? 'Alcance' : i < 20 ? 'Consideración' : 'Conversión',
    })),
    emails: [
      { flow: 'bienvenida', order: 1, sendAfter: 'Inmediato', subject: `Bienvenido a ${brand.name}`, preview: 'Gracias por unirte', body: `Hola,\n\ngracias por suscribirte a ${brand.name}. Te escribiremos de vez en cuando con consejos de uso y novedades. Puedes darte de baja cuando quieras.\n\nUn saludo,\nEl equipo de ${brand.name}` },
      { flow: 'bienvenida', order: 2, sendAfter: '2 días', subject: `Cómo sacar partido a ${name}`, preview: 'Guía rápida', body: content.product.howTo.map((s) => `${s.step}: ${s.text}`).join('\n') },
      { flow: 'bienvenida', order: 3, sendAfter: '5 días', subject: 'Tus dudas, resueltas', preview: 'Envíos, devoluciones y más', body: content.product.faq.map((f) => `${f.q}\n${f.a}`).join('\n\n') },
      { flow: 'carrito', order: 1, sendAfter: '1 hora', subject: 'Te dejaste algo en el carrito', preview: 'Lo guardamos para ti', body: `Hola,\n\ntu ${name} sigue en el carrito. Si tienes alguna duda, responde a este email.\n\n[Botón: Volver al carrito]` },
      { flow: 'carrito', order: 2, sendAfter: '24 horas', subject: '¿Te ayudamos a decidir?', preview: 'Respuestas rápidas', body: `${content.product.faq.slice(0, 2).map((f) => `${f.q}\n${f.a}`).join('\n\n')}\n\n[Botón: Completar pedido]` },
      { flow: 'carrito', order: 3, sendAfter: '48 horas', subject: 'Tu carrito sigue aquí', preview: 'No te escribiremos más sobre esto', body: `Hola,\n\neste es el último correo sobre tu carrito. Si ya no te interesa, no tienes que hacer nada. Si tenías una duda, responde y te ayudamos.\n\n[Botón: Completar pedido]` },
    ],
    seo: {
      keywords: [
        { term: name.toLowerCase(), intent: 'Transaccional', page: 'Ficha de producto' },
        { term: `comprar ${n.noun.toLowerCase()}`, intent: 'Transaccional', page: 'Portada' },
        { term: `cómo elegir ${n.noun.toLowerCase()}`, intent: 'Informativa', page: 'Artículo de blog' },
      ],
      contentIdeas: [`Cómo usar ${name}`, n.highlights[2].title, `${n.category}: preguntas antes de comprar`],
      technical: ['Título y meta descripción únicos', 'Texto alternativo en todas las imágenes', 'URL corta del producto', 'Datos estructurados de producto (incluidos en el tema)'],
    },
    experiments: [
      { name: 'Titular de portada', hypothesis: 'Un titular centrado en el resultado aumenta los clics en «Comprar».', change: 'Titular A (problema) vs. B (resultado)', metric: 'CTR del botón principal', minimumSample: '~1.000 visitas por variante', priority: 'alta' },
      { name: 'Pack destacado', hypothesis: 'Destacar el pack de 2 sube el ticket medio.', change: 'Pack de 2 preseleccionado vs. 1 unidad', metric: 'Ticket medio', minimumSample: '~100 pedidos por variante', priority: 'media' },
    ],
    launch: {
      totalBudget: budget,
      days,
      phases: [
        { name: 'Validación', days: `1-${Math.round(days * 0.3)}`, objective: 'Encontrar ángulos y creatividades ganadoras', actions: ['3-5 creatividades por ángulo', 'Presupuesto pequeño por conjunto'], budgetSharePct: 30, channels: [{ channel: 'TikTok', sharePct: 50 }, { channel: 'Meta (Instagram/Facebook)', sharePct: 50 }], kpis: ['CTR', 'Coste por clic', 'Añadir al carrito'] },
        { name: 'Optimización', days: `${Math.round(days * 0.3) + 1}-${Math.round(days * 0.7)}`, objective: 'Mejorar conversión y CPA', actions: ['Pausar lo que no funcione', 'Probar oferta de packs'], budgetSharePct: 40, channels: [{ channel: 'TikTok', sharePct: 50 }, { channel: 'Meta (Instagram/Facebook)', sharePct: 50 }], kpis: ['CPA', 'Tasa de conversión'] },
        { name: 'Escalado', days: `${Math.round(days * 0.7) + 1}-${days}`, objective: 'Escalar lo rentable', actions: ['Subir presupuesto un 20 % cada 2-3 días si el CPA < CPA de equilibrio'], budgetSharePct: 30, channels: [{ channel: 'Canal ganador', sharePct: 70 }, { channel: 'Retargeting', sharePct: 30 }], kpis: ['ROAS', 'Beneficio'] },
      ],
      notes: ['Plan orientativo. Ninguna campaña se activa desde la plataforma.'],
    },
  };
}

const TODO_RE = /\[Completa:/;

/** Frases de versiones anteriores que afirmaban algo sin comprobar (popularidad, urgencia). */
const RETIRED = ['El más elegido', 'Tu carrito caduca pronto'];

const LABEL_KEYS = ['q', 'title', 'step', 'label', 'name', 'angle'];

/**
 * Actualiza contenido antiguo del modo plantilla: rellena lo que quedó como [Completa: …], copiado del texto de
 * origen o escrito cuando faltaba un dato del negocio (`outdated`), y respeta lo que haya escrito el dueño.
 */
export function fillPlaceholders<T>(old: T, fresh: T, opts: { sourceText?: string; outdated?: Iterable<string> } = {}): T {
  const norm = (v: string) => v.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const source = norm(opts.sourceText ?? '');
  const outdated = new Set([...RETIRED, ...(opts.outdated ?? [])]);
  const stale = (v: unknown): boolean => {
    if (typeof v === 'string') {
      if (TODO_RE.test(v) || outdated.has(v)) return true;
      const bare = norm(v);
      return bare.length > 20 && source.includes(bare);
    }
    if (Array.isArray(v)) return v.some(stale);
    return !!v && typeof v === 'object' && Object.values(v).some(stale);
  };
  /** Qué elemento es dentro de su lista. Los emails se repiten por flujo, así que cuentan flujo y orden. */
  const label = (v: unknown): unknown => {
    if (!v || typeof v !== 'object') return v;
    const o = v as Record<string, unknown>;
    if (typeof o.flow === 'string') return `${o.flow}:${o.order}`;
    return LABEL_KEYS.map((k) => o[k]).find((x) => typeof x === 'string');
  };
  /** Sin sustituto posible se conserva el elemento, salvo las frases retiradas. */
  const withoutRetired = (v: unknown) =>
    v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, RETIRED.includes(x as string) ? '' : x])) : v;
  const mergeList = (a: unknown[], b: unknown[]): unknown[] => {
    if (!a.some(stale)) return a;
    // Solo se completa con elementos nuevos una lista que estaba casi vacía; las ya trabajadas no crecen.
    const mostlyStale = a.filter(stale).length * 2 >= a.length;
    const known = (x: unknown) => label(x) !== undefined;
    const kept = new Set(a.filter((x) => !stale(x) && known(x)).map(label));
    const pool = b.filter((x) => !kept.has(label(x)));
    // Primero cada elemento recupera el suyo; los demás huecos se rellenan después con lo que sobra.
    const own = a.map((x) => {
      const i = stale(x) && known(x) ? pool.findIndex((y) => label(y) === label(x)) : -1;
      return i < 0 ? undefined : pool.splice(i, 1)[0];
    });
    return [...a.map((x, i) => (stale(x) ? own[i] ?? pool.shift() ?? withoutRetired(x) : x)), ...(mostlyStale ? pool : [])];
  };
  const merge = (a: unknown, b: unknown): unknown => {
    if (a === undefined || a === null) return b;
    if (b === undefined || b === null) return a;
    if (Array.isArray(a)) return Array.isArray(b) ? mergeList(a, b) : a;
    if (typeof a === 'object' && typeof b === 'object') {
      const out: Record<string, unknown> = { ...(a as object) };
      for (const [k, v] of Object.entries(b as object)) out[k] = merge((a as Record<string, unknown>)[k], v);
      return out;
    }
    return stale(a) ? b : a;
  };
  return merge(old, fresh) as T;
}

function strings(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v === 'string') out.add(v);
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}

/** Frases que solo se usan mientras faltan datos del negocio (p. ej. el plazo de entrega) y que ya tienen sustituto. */
export function outdatedTexts(p: ProductData, brand: Brand, fresh: StoreContent): string[] {
  const now = strings(fresh);
  return [...strings(templateContent(p, brand, DEFAULT_BUSINESS))].filter((x) => !now.has(x));
}
