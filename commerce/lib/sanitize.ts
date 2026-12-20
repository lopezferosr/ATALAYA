import * as cheerio from 'cheerio';

/** HTML permitido en descripciones y páginas: formato básico y enlaces http(s)/mailto. Elimina scripts, estilos y eventos. */
const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'a', 'blockquote', 'span', 'table', 'thead', 'tbody', 'tr', 'td', 'th']);

const DROP = 'script,style,iframe,frame,frameset,object,embed,svg,math,noscript,template,form,input,button,textarea,select,link,meta,base';

export function sanitizeHtml(html: string): string {
  const $ = cheerio.load(`<div id="__root">${html ?? ''}</div>`);
  const root = $('#__root');
  // Primero se eliminan los elementos peligrosos con todo su contenido (cheerio trata <script> y <style> como tipos de nodo propios).
  root.find(DROP).remove();
  root.find('*').each((_, el) => {
    if (el.type !== 'tag') return;
    const tag = el.tagName.toLowerCase();
    const node = $(el);
    if (!ALLOWED.has(tag)) {
      node.replaceWith(node.contents());
      return;
    }
    for (const attr of Object.keys(el.attribs ?? {})) {
      if (tag === 'a' && attr === 'href') {
        const href = (el.attribs.href ?? '').trim();
        if (!/^(https?:|mailto:|\/|#)/i.test(href)) node.removeAttr('href');
        continue;
      }
      node.removeAttr(attr);
    }
    if (tag === 'a') node.attr('rel', 'noopener noreferrer');
  });
  return root.html() ?? '';
}
