import { buildLogoSvg, FONT_PAIRS, hashString, templateNames } from '@/lib/brandkit';
import { ensureAccessible, paletteFromHue } from '@/lib/color';
import type { Brand, BusinessInfo, Marketing, Policy, ProductData, Research, StoreContent } from '@/lib/types';

/**
 * Generación sin IA (modo plantilla). Produce una tienda completa y editable usando SOLO los datos
 * extraídos y los datos de tu negocio. Donde falta información, deja marcas [Completa: …] en lugar de inventar.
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

function sentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[-•*·\s]+/, '').trim())
    .filter((s) => s.length > 12 && s.length < 220);
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export function templateResearch(p: ProductData): Research {
  return {
    origin: 'plantilla',
    audience: {
      primary: TODO(`describe a tu cliente ideal para «${p.title}»`),
      segments: [
        { name: 'Comprador por necesidad', description: 'Busca resolver un problema concreto que el producto aborda.', motivations: ['Resolver el problema rápido'], objections: ['¿Funciona de verdad?', '¿Cuánto tarda el envío?'] },
        { name: 'Comprador de regalo', description: 'Busca un regalo útil y original.', motivations: ['Quedar bien', 'Entrega a tiempo'], objections: ['¿Se puede devolver o cambiar?'] },
      ],
    },
    needs: [TODO('necesidad principal que resuelve el producto')],
    painPoints: [TODO('frustraciones del cliente con las alternativas actuales')],
    competitors: [],
    differentiation: ['Marca propia con identidad cuidada', 'Información clara de uso, envío y devoluciones', 'Atención al cliente rápida y cercana'],
    pricePositioning: p.sourcePrice != null ? `En la web de origen se vende a ${p.sourcePrice} ${p.currency ?? ''}. Compáralo con 3-5 alternativas antes de fijar precio.` : 'Compara con 3-5 alternativas antes de fijar precio.',
    risks: ['Saturación si el producto se vende en muchos marketplaces', 'Calidad y plazos del proveedor sin verificar: pide una muestra'],
    sources: [],
    disclaimer: 'Análisis de plantilla sin IA ni búsqueda web: son hipótesis genéricas que debes completar y validar.',
  };
}

export function templateBrand(p: ProductData): Brand {
  const seed = p.title || p.extraction.finalUrl;
  const h = hashString(seed);
  const names = templateNames(seed, 5);
  const name = names[0] ?? 'Nuvela';
  const palette = ensureAccessible(paletteFromHue(h % 360, (['neutro', 'calido', 'frio', 'vibrante'] as const)[h % 4]));
  const pair = FONT_PAIRS[h % FONT_PAIRS.length];
  const style = (['simbolo', 'monograma', 'wordmark'] as const)[h % 3];
  const symbol = (['circulo', 'hoja', 'onda', 'rombo', 'arco', 'estrella'] as const)[h % 6];
  return {
    origin: 'plantilla',
    name,
    nameOptions: names.map((n) => ({ name: n, rationale: 'Nombre corto y pronunciable generado por combinación de raíces. Comprueba disponibilidad de dominio y marca (OEPM/EUIPO).' })),
    tagline: TODO('eslogan de 4-8 palabras con tu promesa principal'),
    mission: TODO('para quién existe la marca y qué mejora en su día a día'),
    voice: { tone: ['cercano', 'claro', 'honesto'], do: ['Frases cortas', 'Beneficios concretos', 'Datos verificables'], dont: ['Superlativos vacíos', 'Prometer resultados', 'Urgencia falsa'] },
    palette,
    fonts: { heading: pair.heading, body: pair.body },
    logo: { style, symbol, svg: buildLogoSvg({ name, style, symbol, palette, font: pair.heading }) },
    radius: 12,
  };
}

export function legalPages(biz: BusinessInfo, brandName: string): StoreContent['pages'] {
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
    about: page(`Sobre ${brandName}`, `<p>${esc(TODO('cuenta por qué creaste la marca y qué te importa. Sin inventar historia ni cifras'))}</p>`),
    contact: page('Contacto', `<p>¿Tienes una duda sobre tu pedido o sobre el producto? Escríbenos y te responderemos lo antes posible.</p>${contactLines}`),
    shipping: page(
      'Política de envíos',
      `<h2>Plazos</h2><p>Preparamos los pedidos en ${esc(processing)}. El plazo de entrega estimado es de ${esc(shippingDays)} una vez enviado.</p><h2>Zonas</h2><p>Enviamos a: ${esc(zones)}.</p>${biz.freeShippingThreshold > 0 ? `<h2>Envío gratis</h2><p>El envío es gratuito en pedidos a partir de ${biz.freeShippingThreshold} €.</p>` : ''}<h2>Seguimiento</h2><p>Cuando tu pedido salga del almacén recibirás un email con el número de seguimiento.</p><h2>Incidencias</h2><p>Si tu pedido llega dañado o no llega en el plazo indicado, escríbenos a ${esc(email)}.</p>`,
    ),
    returns: page(
      'Devoluciones y reembolsos',
      `<p>Puedes devolver tu pedido en un plazo de <strong>${returnDays} días naturales</strong> desde la entrega, sin necesidad de justificarlo (derecho de desistimiento).</p><h2>Cómo devolver</h2><ol><li>Escríbenos a ${esc(email)} con tu número de pedido.</li><li>Te enviaremos las instrucciones de devolución.</li><li>Cuando recibamos el producto, te reembolsaremos por el mismo medio de pago en un máximo de 14 días.</li></ol><h2>Condiciones</h2><p>El producto debe devolverse en buen estado. ${esc(TODO('indica quién paga el envío de la devolución'))}</p><h2>Productos defectuosos</h2><p>Si el producto tiene un defecto, te lo cambiamos o reembolsamos íntegramente, incluidos los gastos de envío.</p>`,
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
  const lines = sentences(p.description);
  const benefits = lines.slice(0, 4).map((l, i) => ({ title: TODO(`título del beneficio ${i + 1}`), text: l }));
  while (benefits.length < 3) benefits.push({ title: TODO(`beneficio ${benefits.length + 1}`), text: TODO('explica el resultado para el cliente') });
  const returnDays = biz.returnDays || 14;
  const title = p.title || TODO('nombre comercial del producto');
  return {
    origin: 'plantilla',
    seo: {
      title: `${title} | ${brand.name}`.slice(0, 60),
      description: (lines[0] ?? `Descubre ${title} de ${brand.name}.`).slice(0, 155),
      keywords: [p.title, p.category].filter(Boolean) as string[],
      handle: slugify(title) || 'producto',
    },
    announcement: `Devoluciones en ${returnDays} días`,
    home: {
      heroTitle: TODO('promesa principal en menos de 10 palabras'),
      heroSubtitle: lines[0] ?? TODO('a quién ayuda y cómo'),
      heroCta: 'Comprar ahora',
      valueProps: [
        { title: 'Envío con seguimiento', text: biz.shippingDays ? `Entrega en ${biz.shippingDays}.` : TODO('plazo de entrega'), icon: 'truck' },
        { title: `${returnDays} días para devolverlo`, text: 'Si no te convence, lo devuelves.', icon: 'refresh' },
        { title: 'Pago seguro', text: 'Checkout protegido de Shopify.', icon: 'shield' },
      ],
      storyTitle: `Por qué existe ${brand.name}`,
      storyText: TODO('cuenta tu motivación real, sin inventar historia'),
    },
    product: {
      title,
      subtitle: TODO('subtítulo con el beneficio principal'),
      descriptionHtml: lines.length ? `<p>${lines.slice(0, 3).map(esc).join(' ')}</p>` : `<p>${TODO('descripción del producto')}</p>`,
      benefits,
      features: p.specs.slice(0, 10),
      howTo: [
        { step: 'Paso 1', text: TODO('cómo se prepara o se abre') },
        { step: 'Paso 2', text: TODO('cómo se usa') },
        { step: 'Paso 3', text: TODO('cuidado y mantenimiento') },
      ],
      faq: [
        { q: '¿Cuánto tarda el envío?', a: biz.shippingDays ? `Preparamos el pedido en ${biz.processingDays || '1-2 días laborables'} y la entrega tarda ${biz.shippingDays}.` : TODO('plazo de envío') },
        { q: '¿Puedo devolverlo?', a: `Sí, tienes ${returnDays} días naturales desde la entrega. Escríbenos y te explicamos cómo.` },
        { q: '¿Cómo puedo contactar con vosotros?', a: biz.email ? `Escríbenos a ${biz.email}.` : TODO('email de contacto') },
        { q: TODO('pregunta frecuente sobre el uso'), a: TODO('respuesta') },
      ],
      guarantee: `${returnDays} días para devolverlo si no te convence.`,
      shippingNote: biz.shippingDays ? `Envío en ${biz.shippingDays}` : TODO('nota de envío'),
      whatsInTheBox: [],
    },
    bundles: [
      { name: '1 unidad', quantity: 1, discountPct: 0 },
      { name: 'Pack de 2', quantity: 2, discountPct: 10, highlight: 'El más elegido' },
      { name: 'Pack de 3', quantity: 3, discountPct: 15 },
    ],
    crossSell: [{ title: TODO('complemento recomendado'), text: TODO('por qué mejora el uso del producto') }],
    pages: legalPages(biz, brand.name),
    reviewNotes: ['Contenido generado en modo plantilla: completa todos los campos marcados con [Completa: …] antes de publicar.', 'Los textos legales son una base: revísalos con un profesional.'],
  };
}

export function templateMarketing(p: ProductData, brand: Brand, content: StoreContent, budget: number, days: number): Marketing {
  const name = content.product.title || p.title;
  const angles = ['Problema → solución', 'Demostración', 'Regalo', 'Comparación con la alternativa'];
  return {
    origin: 'plantilla',
    ads: (['TikTok', 'Instagram', 'Facebook'] as const).flatMap((platform) =>
      angles.slice(0, 3).map((angle) => ({
        platform,
        format: platform === 'Facebook' ? 'Vídeo 4:5 o carrusel' : 'Vídeo vertical 9:16',
        angle,
        hook: TODO(`gancho de 2 segundos para el ángulo «${angle}»`),
        concept: `Muestra ${name} en uso real, enfocado en ${angle.toLowerCase()}.`,
        cta: 'Descúbrelo',
      })),
    ),
    ugc: [
      {
        title: 'Primer uso',
        duration: '20-25 s',
        hook: TODO('frase de apertura natural'),
        scenes: [
          { shot: 'Plano cercano del problema', voiceover: TODO('el problema en una frase') },
          { shot: 'Unboxing rápido', voiceover: `Probé ${name} de ${brand.name}.` },
          { shot: 'Demostración en uso', voiceover: TODO('qué cambia al usarlo (solo lo verificable)') },
          { shot: 'Resultado y producto en mano', voiceover: 'Te lo dejo en el enlace.' },
        ],
        cta: 'Enlace en la bio',
        creatorBrief: 'Graba con luz natural, en un entorno real, sin guion leído. No prometas resultados que no hayas comprobado.',
      },
    ],
    copies: angles.map((angle) => ({ angle, primaryText: TODO(`texto principal (${angle})`), headline: TODO('titular'), description: content.home.valueProps[0]?.title ?? '' })),
    calendar: Array.from({ length: 30 }, (_, i) => ({
      day: i + 1,
      channel: ['TikTok', 'Instagram', 'TikTok', 'Email', 'Instagram'][i % 5],
      format: ['Vídeo corto', 'Carrusel', 'Vídeo UGC', 'Newsletter', 'Stories'][i % 5],
      topic: ['Problema que resuelve', 'Cómo se usa', 'Detrás de la marca', 'Preguntas frecuentes', 'Producto en uso'][i % 5],
      goal: i < 10 ? 'Alcance' : i < 20 ? 'Consideración' : 'Conversión',
    })),
    emails: [
      { flow: 'bienvenida', order: 1, sendAfter: 'Inmediato', subject: `Bienvenido a ${brand.name}`, preview: 'Gracias por unirte', body: `Hola,\n\ngracias por suscribirte a ${brand.name}. ${TODO('qué vas a enviar y con qué frecuencia')}\n\nUn saludo,\nEl equipo de ${brand.name}` },
      { flow: 'bienvenida', order: 2, sendAfter: '2 días', subject: `Cómo sacar partido a ${name}`, preview: 'Guía rápida', body: content.product.howTo.map((s) => `${s.step}: ${s.text}`).join('\n') },
      { flow: 'bienvenida', order: 3, sendAfter: '5 días', subject: 'Tus dudas, resueltas', preview: 'Envíos, devoluciones y más', body: content.product.faq.map((f) => `${f.q}\n${f.a}`).join('\n\n') },
      { flow: 'carrito', order: 1, sendAfter: '1 hora', subject: 'Te dejaste algo en el carrito', preview: 'Lo guardamos para ti', body: `Hola,\n\ntu ${name} sigue en el carrito. Si tienes alguna duda, responde a este email.\n\n[Botón: Volver al carrito]` },
      { flow: 'carrito', order: 2, sendAfter: '24 horas', subject: '¿Te ayudamos a decidir?', preview: 'Respuestas rápidas', body: `${content.product.faq.slice(0, 2).map((f) => `${f.q}\n${f.a}`).join('\n\n')}\n\n[Botón: Completar pedido]` },
      { flow: 'carrito', order: 3, sendAfter: '48 horas', subject: 'Último recordatorio', preview: 'Tu carrito caduca pronto', body: `Tu carrito sigue guardado. [si decides ofrecer un descuento, indícalo aquí]\n\n[Botón: Completar pedido]` },
    ],
    seo: {
      keywords: [{ term: p.title.toLowerCase(), intent: 'Transaccional', page: 'Ficha de producto' }],
      contentIdeas: [`Cómo usar ${name}`, `Preguntas frecuentes sobre ${p.category ?? 'el producto'}`],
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
