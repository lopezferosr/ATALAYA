import type { BusinessInfo } from './types';

/** Respuestas sugeridas sin IA: detecta la intención por palabras clave y rellena una plantilla con tus políticas reales. */

type Intent = 'estado_pedido' | 'devolucion' | 'cambio' | 'producto_defectuoso' | 'pregunta_producto' | 'envio' | 'pago' | 'cancelacion' | 'otro';

const RULES: [Intent, RegExp][] = [
  ['producto_defectuoso', /roto|defect|no funciona|dañad|averiad|broken|damaged/i],
  ['devolucion', /devol|reembols|refund|return/i],
  ['cambio', /cambi|talla|size|exchange/i],
  ['cancelacion', /cancel/i],
  ['estado_pedido', /dónde está|donde esta|seguimiento|tracking|no (me )?ha llegado|no llega|pedido/i],
  ['envio', /envío|envio|shipping|plazo|cuánto tarda|cuanto tarda/i],
  ['pago', /pago|cobro|tarjeta|paypal|factura|payment|invoice/i],
  ['pregunta_producto', /cómo|como|funciona|medida|material|compatible|\?/i],
];

export function detectIntent(message: string): Intent {
  return RULES.find(([, re]) => re.test(message))?.[0] ?? 'otro';
}

export function suggestReplyTemplate(message: string, biz: BusinessInfo, storeName: string) {
  const intent = detectIntent(message);
  const sign = `\n\nUn saludo,\nEl equipo de ${storeName}`;
  const missingInfo: string[] = [];
  let reply = '';
  switch (intent) {
    case 'estado_pedido':
      missingInfo.push('Número de pedido');
      reply = `Hola,\n\ngracias por escribirnos. Para revisar el estado de tu envío, ¿puedes indicarnos tu número de pedido? Preparamos los pedidos en ${biz.processingDays || '[plazo de preparación]'} y la entrega suele tardar ${biz.shippingDays || '[plazo de entrega]'}.`;
      break;
    case 'devolucion':
      missingInfo.push('Número de pedido');
      reply = `Hola,\n\nclaro que sí. Tienes ${biz.returnDays} días naturales desde la entrega para devolver tu pedido. Indícanos tu número de pedido y te enviamos las instrucciones. El reembolso se hace por el mismo medio de pago.`;
      break;
    case 'cambio':
      missingInfo.push('Número de pedido', 'Variante que quiere');
      reply = `Hola,\n\nte ayudamos con el cambio. Dinos tu número de pedido y qué variante necesitas, y te explicamos los pasos.`;
      break;
    case 'producto_defectuoso':
      missingInfo.push('Número de pedido', 'Fotos del problema');
      reply = `Hola,\n\nsentimos mucho que el producto haya llegado así. ¿Puedes enviarnos tu número de pedido y una foto del problema? En cuanto lo veamos te proponemos un cambio o el reembolso.`;
      break;
    case 'envio':
      reply = `Hola,\n\npreparamos los pedidos en ${biz.processingDays || '[plazo de preparación]'} y la entrega tarda ${biz.shippingDays || '[plazo de entrega]'}. Enviamos a: ${biz.shippingZones || '[zonas]'}. Cuando sale el pedido recibes el número de seguimiento por email.`;
      break;
    case 'cancelacion':
      missingInfo.push('Número de pedido');
      reply = `Hola,\n\nsi tu pedido aún no ha salido podemos cancelarlo. Indícanos el número de pedido y lo revisamos ahora mismo.`;
      break;
    case 'pago':
      reply = `Hola,\n\nrevisamos tu consulta sobre el pago. ¿Nos indicas el número de pedido y qué ha ocurrido exactamente?`;
      missingInfo.push('Número de pedido');
      break;
    default:
      reply = `Hola,\n\ngracias por tu mensaje. [Responde aquí a la consulta concreta del cliente].`;
  }
  return { intent, sentiment: /enfad|fatal|vergüenza|estafa|horrible|nunca más/i.test(message) ? ('molesto' as const) : ('neutro' as const), reply: reply + sign, needsHuman: intent === 'producto_defectuoso' || intent === 'otro', missingInfo };
}
