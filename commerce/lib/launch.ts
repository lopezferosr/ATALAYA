import type { ProductData, StoreContent, StoreStatus } from './types';

/**
 * Lista de lanzamiento: todo lo que hace falta para pasar de «tienda generada» a «primera venta».
 * Los pasos automáticos se comprueban solos; los manuales los marcas tú cuando los hayas hecho en Shopify.
 */

export interface LaunchItem {
  id: string;
  group: 'Tienda' | 'Shopify' | 'Captación';
  title: string;
  help: string;
  auto: boolean;
  done: boolean;
  /** Ruta del admin de Shopify (se completa con el dominio de la tienda). */
  adminPath?: string;
  link?: { label: string; href: string };
}

interface Input {
  status: StoreStatus;
  product: ProductData | null;
  content: StoreContent | null;
  businessMissing: string[];
  hasConnection: boolean;
  viabilityVerdict: 'buena' | 'ajustada' | 'mala' | null;
  manual: Record<string, boolean>;
  hasAdSpend: boolean;
  hasOrders: boolean;
}

const MANUAL: Omit<LaunchItem, 'auto' | 'done'>[] = [
  { id: 'payments', group: 'Shopify', title: 'Activar los pagos', help: 'Shopify Payments, PayPal, Bizum o la pasarela que uses. Sin esto no se puede comprar.', adminPath: 'settings/payments' },
  { id: 'shipping', group: 'Shopify', title: 'Configurar tarifas de envío', help: 'Que coincidan con los plazos y el umbral de envío gratis que muestra la tienda.', adminPath: 'settings/shipping' },
  { id: 'taxes', group: 'Shopify', title: 'Revisar impuestos', help: 'Precios con IVA incluido y tu región fiscal configurada.', adminPath: 'settings/taxes' },
  { id: 'plan', group: 'Shopify', title: 'Elegir plan y quitar la contraseña', help: 'La tienda solo es visible al público cuando tiene plan y la protección con contraseña está desactivada.', adminPath: 'online_store/preferences' },
  { id: 'domain', group: 'Shopify', title: 'Conectar un dominio propio', help: 'Un dominio con tu marca transmite confianza y mejora la conversión.', adminPath: 'settings/domains' },
  { id: 'testorder', group: 'Shopify', title: 'Hacer un pedido de prueba', help: 'Activa el modo de prueba de pagos y compra tú mismo para revisar el checkout y los emails.', adminPath: 'settings/payments' },
  { id: 'pixels', group: 'Captación', title: 'Instalar los píxeles de Meta y TikTok', help: 'Con las apps oficiales «Facebook & Instagram» y «TikTok» de Shopify. Sin píxel, los anuncios no aprenden.', adminPath: 'apps' },
  { id: 'abandoned', group: 'Captación', title: 'Activar el email de carrito abandonado', help: 'En Marketing → Automatizaciones. Pega los textos de la pestaña Marketing.', adminPath: 'marketing/automations' },
  { id: 'reviews', group: 'Captación', title: 'Instalar una app de reseñas verificadas', help: 'Que pida reseña tras la entrega y solo publique compras reales. Nunca reseñas inventadas.', adminPath: 'apps' },
  { id: 'creatives', group: 'Captación', title: 'Grabar las primeras creatividades', help: 'Al menos 3 vídeos con los guiones UGC de la pestaña Marketing, usando los enlaces con UTM.' },
];

export function launchChecklist(i: Input): LaunchItem[] {
  const text = JSON.stringify(i.content ?? {});
  const uploaded = i.status === 'subida' || i.status === 'publicada';
  const auto: LaunchItem[] = [
    { id: 'business', group: 'Tienda', title: 'Datos del negocio completos', help: i.businessMissing.length ? `Falta: ${i.businessMissing.join(', ')}.` : 'Nombre legal, email, plazos y devoluciones.', auto: true, done: i.businessMissing.length === 0, link: { label: 'Completar', href: '/integraciones#negocio' } },
    { id: 'viability', group: 'Tienda', title: 'Números viables para hacer publicidad', help: i.viabilityVerdict === 'mala' ? 'Con estos supuestos perderías dinero con anuncios. Revisa la pestaña Precios.' : 'Margen y beneficio por pedido suficientes.', auto: true, done: i.viabilityVerdict === 'buena' || i.viabilityVerdict === 'ajustada' },
    { id: 'images', group: 'Tienda', title: 'Fotos con permiso de uso', help: 'Al menos una imagen marcada como autorizada (tuya, del proveedor con permiso o de Pexels).', auto: true, done: !!i.product?.images.some((img) => img.authorized) },
    { id: 'content', group: 'Tienda', title: 'Contenido revisado', help: 'Ningún campo marcado con [Completa: …].', auto: true, done: !!i.content && !text.includes('[Completa:') },
    { id: 'connected', group: 'Shopify', title: 'Tienda de Shopify conectada', help: 'En Integraciones.', auto: true, done: i.hasConnection, link: { label: 'Conectar', href: '/integraciones' } },
    { id: 'uploaded', group: 'Shopify', title: 'Subida a Shopify (borrador)', help: 'Producto, páginas, políticas, packs y tema, sin publicar.', auto: true, done: uploaded },
    { id: 'published', group: 'Shopify', title: 'Publicada', help: 'Producto a la venta y páginas visibles. Solo con tu confirmación.', auto: true, done: i.status === 'publicada' },
    { id: 'adspend', group: 'Captación', title: 'Primer gasto en anuncios registrado', help: 'Anota lo que inviertes por canal en Finanzas para medir CPA y ROAS reales.', auto: true, done: i.hasAdSpend, link: { label: 'Registrar', href: '/finanzas' } },
    { id: 'firstsale', group: 'Captación', title: 'Primera venta', help: 'Aparece al sincronizar pedidos de Shopify.', auto: true, done: i.hasOrders },
  ];
  const manual = MANUAL.map((m) => ({ ...m, auto: false, done: !!i.manual[m.id] }));
  const order = ['business', 'viability', 'images', 'content', 'connected', 'uploaded', 'payments', 'shipping', 'taxes', 'testorder', 'plan', 'domain', 'published', 'pixels', 'abandoned', 'reviews', 'creatives', 'adspend', 'firstsale'];
  return [...auto, ...manual].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

export const MANUAL_LAUNCH_IDS = MANUAL.map((m) => m.id);

export function launchProgress(items: LaunchItem[]) {
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length, pct: Math.round((done / items.length) * 100) };
}

/** URL del admin de Shopify para una tienda «x.myshopify.com». */
export function shopifyAdminUrl(shopDomain: string, path = '') {
  return `https://admin.shopify.com/store/${shopDomain.replace(/\.myshopify\.com$/, '')}/${path}`;
}
