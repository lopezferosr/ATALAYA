/**
 * Principios de ecommerce DTC que la plataforma aplica al generar marca, tienda y marketing.
 * Proceden del análisis de estrategias PÚBLICAS de marcas directas al consumidor que han escalado
 * (p. ej. marcas de producto estrella, de hogar, belleza, accesorios y fitness). Se usan como
 * principios generales: nunca se copian nombres, textos, fotos ni diseños de esas marcas.
 */

export interface Principle {
  id: string;
  area: 'marca' | 'oferta' | 'tienda' | 'producto' | 'confianza' | 'marketing' | 'retencion';
  title: string;
  rule: string;
}

export const PLAYBOOK: Principle[] = [
  { id: 'hero-product', area: 'oferta', title: 'Un producto estrella', rule: 'Lanza con un único producto protagonista y una promesa clara; amplía catálogo solo cuando haya tracción.' },
  { id: 'one-line-promise', area: 'marca', title: 'Promesa en una frase', rule: 'El titular de portada dice qué problema resuelve y para quién, en menos de 10 palabras. Sin superlativos vacíos.' },
  { id: 'specific-audience', area: 'marca', title: 'Cliente concreto', rule: 'Habla a un segmento concreto (situación, deseo, objeción), no a “todo el mundo”.' },
  { id: 'ownable-name', area: 'marca', title: 'Nombre corto y propio', rule: 'Nombre breve (2-3 sílabas), fácil de pronunciar y deletrear, que no describa literalmente el producto y que pueda registrarse.' },
  { id: 'restrained-visual', area: 'marca', title: 'Identidad sobria y consistente', rule: 'Un color principal, un acento y mucho espacio en blanco. La misma tipografía y tono en tienda, anuncios y emails.' },
  { id: 'above-fold', area: 'tienda', title: 'Primera pantalla que vende', rule: 'En móvil, la primera pantalla muestra producto, beneficio principal, precio y botón de compra.' },
  { id: 'benefits-before-features', area: 'producto', title: 'Beneficios antes que características', rule: 'Primero el resultado para el cliente; después las especificaciones que lo demuestran.' },
  { id: 'objection-faq', area: 'producto', title: 'FAQ que responde objeciones', rule: 'Las preguntas frecuentes resuelven dudas reales de compra: tallas/compatibilidad, envío, devoluciones, uso y cuidado.' },
  { id: 'how-to', area: 'producto', title: 'Enseña a usarlo', rule: 'Una guía de uso en 3-4 pasos reduce la incertidumbre y las devoluciones.' },
  { id: 'aov-bundles', area: 'oferta', title: 'Packs para subir el ticket medio', rule: 'Ofrece packs (x2, x3) con un descuento real y sostenible según tu margen; nunca precios tachados inventados.' },
  { id: 'cross-sell', area: 'oferta', title: 'Venta cruzada relevante', rule: 'Complementos que mejoran el uso del producto, sugeridos en producto y carrito.' },
  { id: 'risk-reversal', area: 'confianza', title: 'Reducir el riesgo percibido', rule: 'Política de devolución clara, plazos de envío honestos y contacto visible. Solo garantías que puedas cumplir.' },
  { id: 'real-proof-only', area: 'confianza', title: 'Prueba social solo real', rule: 'Nada de reseñas, cifras de clientes ni logos de prensa inventados. Hasta tener reseñas reales, usa demostraciones y datos verificables.' },
  { id: 'fast-mobile', area: 'tienda', title: 'Rápida y móvil primero', rule: 'Pocas apps, imágenes optimizadas, botón de compra fijo en móvil y checkout nativo de Shopify.' },
  { id: 'ugc-creative', area: 'marketing', title: 'Creatividades nativas (UGC)', rule: 'Anuncios que parecen contenido: gancho en 2 segundos, problema, demostración, resultado y llamada a la acción.' },
  { id: 'test-angles', area: 'marketing', title: 'Probar ángulos, no solo anuncios', rule: 'Prueba varios ángulos (problema, deseo, comparación, regalo) con presupuestos pequeños y escala lo que funciona.' },
  { id: 'unit-economics', area: 'oferta', title: 'Números antes de escalar', rule: 'Conoce tu CPA máximo y ROAS de equilibrio antes de invertir; no escales con margen negativo.' },
  { id: 'email-flows', area: 'retencion', title: 'Flujos de email desde el día uno', rule: 'Bienvenida y recuperación de carrito automatizados recuperan ventas sin coste por clic.' },
  { id: 'content-seo', area: 'marketing', title: 'SEO de intención', rule: 'Ficha optimizada para la búsqueda transaccional y contenidos que respondan a dudas del cliente.' },
];

export function playbookForPrompt(): string {
  return PLAYBOOK.map((p) => `- [${p.area}] ${p.title}: ${p.rule}`).join('\n');
}
