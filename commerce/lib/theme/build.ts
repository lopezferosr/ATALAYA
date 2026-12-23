import JSZip from 'jszip';
import { googleFontsHref } from '@/lib/brandkit';
import type { Brand, StoreContent } from '@/lib/types';
import { detectNiche, type NicheId } from '@/lib/generator/niches';
import { ART_SCENES, artAssetName, buildArt } from './art';
import { BASE_CSS, THEME_JS } from './assets';
import { PASSWORD_LAYOUT, SNIPPET_ICON, SNIPPET_FREE_SHIPPING, SNIPPET_PRICE, THEME_LIQUID } from './layout';
import { SECTIONS } from './sections';

/**
 * Construye un tema Online Store 2.0 completo a partir de la marca y el contenido.
 * Los textos van en las plantillas JSON (editables después desde el editor de temas de Shopify).
 */

export const NEWSLETTER_TEXT = { title: 'Consejos y novedades en tu correo', text: 'Te escribiremos de vez en cuando con ideas de uso y novedades de la tienda.' };

export interface ThemeInput {
  brand: Brand;
  content: StoreContent;
  email: string;
  /** Solo se muestran descuentos de packs si existen como descuentos automáticos reales en Shopify. */
  bundleDiscountsActive: boolean;
  /** Pedido mínimo para envío gratis (0 = sin barra de envío gratis). Debe coincidir con tus tarifas de Shopify. */
  freeShippingThreshold?: number;
  /** Tipo de producto para las ilustraciones. Si falta, se deduce del título y las palabras clave. */
  niche?: NicheId;
}

const j = (v: unknown) => JSON.stringify(v, null, 2);

function blocks<T>(prefix: string, items: T[], map: (item: T) => { type: string; settings: Record<string, unknown> }) {
  const out: Record<string, { type: string; settings: Record<string, unknown> }> = {};
  const order: string[] = [];
  items.forEach((item, i) => {
    const key = `${prefix}_${i + 1}`;
    out[key] = map(item);
    order.push(key);
  });
  return { blocks: out, block_order: order };
}

const CUSTOMER_TEMPLATES: Record<string, string> = {
  'customers/login.liquid': `<section class="section"><div class="container narrow"><h1 class="section__title">Iniciar sesión</h1>{% form 'customer_login', class: 'contact' %}{{ form.errors | default_errors }}<label>Email<input type="email" name="customer[email]" autocomplete="email" required></label><label>Contraseña<input type="password" name="customer[password]" autocomplete="current-password" required></label><button class="btn btn--primary">Entrar</button><a href="{{ routes.account_register_url }}">Crear cuenta</a>{% endform %}</div></section>`,
  'customers/register.liquid': `<section class="section"><div class="container narrow"><h1 class="section__title">Crear cuenta</h1>{% form 'create_customer', class: 'contact' %}{{ form.errors | default_errors }}<label>Nombre<input type="text" name="customer[first_name]"></label><label>Email<input type="email" name="customer[email]" required></label><label>Contraseña<input type="password" name="customer[password]" required></label><button class="btn btn--primary">Crear</button>{% endform %}</div></section>`,
  'customers/account.liquid': `<section class="section"><div class="container narrow"><h1 class="section__title">Mi cuenta</h1><p><a href="{{ routes.account_logout_url }}">Cerrar sesión</a></p>{% for order in customer.orders %}<p><a href="{{ order.customer_url }}">{{ order.name }}</a> · {{ order.created_at | date: '%d/%m/%Y' }} · {{ order.total_price | money }}</p>{% else %}<p class="muted">Aún no tienes pedidos.</p>{% endfor %}</div></section>`,
  'customers/order.liquid': `<section class="section"><div class="container narrow"><h1 class="section__title">Pedido {{ order.name }}</h1>{% for line in order.line_items %}<p>{{ line.title }} × {{ line.quantity }} · {{ line.final_line_price | money }}</p>{% endfor %}<p><strong>Total: {{ order.total_price | money }}</strong></p></div></section>`,
  'customers/addresses.liquid': `<section class="section"><div class="container narrow"><h1 class="section__title">Direcciones</h1>{% for address in customer.addresses %}<p>{{ address | format_address }}</p>{% endfor %}</div></section>`,
  'customers/activate_account.liquid': `<section class="section"><div class="container narrow"><h1 class="section__title">Activar cuenta</h1>{% form 'activate_customer_password', class: 'contact' %}{{ form.errors | default_errors }}<label>Contraseña<input type="password" name="customer[password]" required></label><label>Repite la contraseña<input type="password" name="customer[password_confirmation]" required></label><button class="btn btn--primary">Activar</button>{% endform %}</div></section>`,
  'customers/reset_password.liquid': `<section class="section"><div class="container narrow"><h1 class="section__title">Nueva contraseña</h1>{% form 'reset_customer_password', class: 'contact' %}{{ form.errors | default_errors }}<label>Contraseña<input type="password" name="customer[password]" required></label><label>Repite la contraseña<input type="password" name="customer[password_confirmation]" required></label><button class="btn btn--primary">Guardar</button>{% endform %}</div></section>`,
};

const GIFT_CARD = `{% layout none %}<!doctype html><html lang="{{ request.locale.iso_code }}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tarjeta regalo · {{ shop.name }}</title>{{ content_for_header }}</head><body style="font-family:system-ui;text-align:center;padding:3rem"><h1>{{ shop.name }}</h1><p>Tarjeta regalo de {{ gift_card.initial_value | money }}</p><p style="font-size:1.5rem;letter-spacing:.1em">{{ gift_card.code | format_code }}</p><p>Saldo: {{ gift_card.balance | money }}</p></body></html>`;

const PASSWORD_SECTION = String.raw`<section class="section"><div class="container narrow center">
  <h1 class="section__title">{{ shop.name }}</h1>
  <p class="lead">{{ shop.password_message | default: 'Muy pronto.' }}</p>
  {% form 'storefront_password', class: 'contact' %}{{ form.errors | default_errors }}<label>Contraseña<input type="password" name="password" required></label><button class="btn btn--primary">Entrar</button>{% endform %}
</div></section>
{% schema %}
{ "name": "Contraseña" }
{% endschema %}`;

export function buildThemeFiles(input: ThemeInput): Record<string, string> {
  const { brand, content: c } = input;
  const files: Record<string, string> = {};

  files['layout/theme.liquid'] = THEME_LIQUID;
  files['layout/password.liquid'] = PASSWORD_LAYOUT;
  files['assets/base.css'] = BASE_CSS;
  files['assets/theme.js'] = THEME_JS;
  files['snippets/price.liquid'] = SNIPPET_PRICE;
  files['snippets/icon.liquid'] = SNIPPET_ICON;
  files['snippets/free-shipping.liquid'] = SNIPPET_FREE_SHIPPING;
  files['snippets/logo.liquid'] = brand.logo.svg;
  const niche = input.niche ?? detectNiche({ title: c.product.title, category: c.seo.keywords.join(' ') }).id;
  for (let i = 0; i < ART_SCENES; i++) files[`assets/${artAssetName(i)}`] = buildArt(niche, brand.palette, i);
  for (const [name, body] of Object.entries(SECTIONS)) files[`sections/${name}`] = body;
  files['sections/main-password.liquid'] = PASSWORD_SECTION;
  files['sections/footer-group.json'] = j({
    type: 'footer',
    name: 'Pie',
    sections: { footer: { type: 'footer', settings: { tagline: brand.tagline, email: input.email } } },
    order: ['footer'],
  });
  files['sections/header-group.json'] = j({
    type: 'header',
    name: 'Cabecera',
    sections: { announcement: { type: 'announcement', settings: { text: c.announcement } }, header: { type: 'header', settings: {} } },
    order: ['announcement', 'header'],
  });

  const settings = {
    color_primary: brand.palette.primary,
    color_primary_text: brand.palette.primaryText,
    color_accent: brand.palette.accent,
    color_background: brand.palette.background,
    color_surface: brand.palette.surface,
    color_text: brand.palette.text,
    color_muted: brand.palette.muted,
    color_border: brand.palette.border,
    font_heading: brand.fonts.heading,
    font_body: brand.fonts.body,
    google_fonts_url: googleFontsHref(brand.fonts),
    radius: brand.radius,
    free_shipping_threshold: Math.max(0, Math.round(input.freeShippingThreshold ?? 0)),
    low_stock_threshold: 5,
  };
  files['config/settings_schema.json'] = j([
    { name: 'theme_info', theme_name: `${brand.name} (Atalaya Commerce)`, theme_version: '1.0.0', theme_author: 'Atalaya Commerce', theme_documentation_url: 'https://shopify.dev/docs/storefronts/themes', theme_support_url: 'https://help.shopify.com' },
    {
      name: 'Colores',
      settings: [
        { type: 'color', id: 'color_primary', label: 'Principal', default: settings.color_primary },
        { type: 'color', id: 'color_primary_text', label: 'Texto sobre principal', default: settings.color_primary_text },
        { type: 'color', id: 'color_accent', label: 'Acento', default: settings.color_accent },
        { type: 'color', id: 'color_background', label: 'Fondo', default: settings.color_background },
        { type: 'color', id: 'color_surface', label: 'Superficie', default: settings.color_surface },
        { type: 'color', id: 'color_text', label: 'Texto', default: settings.color_text },
        { type: 'color', id: 'color_muted', label: 'Texto secundario', default: settings.color_muted },
        { type: 'color', id: 'color_border', label: 'Bordes', default: settings.color_border },
      ],
    },
    {
      name: 'Tipografía',
      settings: [
        { type: 'text', id: 'font_heading', label: 'Fuente de títulos (Google Fonts)', default: settings.font_heading },
        { type: 'text', id: 'font_body', label: 'Fuente de texto (Google Fonts)', default: settings.font_body },
        { type: 'text', id: 'google_fonts_url', label: 'URL de Google Fonts', default: settings.google_fonts_url },
      ],
    },
    { name: 'Estilo', settings: [{ type: 'range', id: 'radius', label: 'Redondeo', min: 0, max: 24, step: 1, unit: 'px', default: settings.radius }] },
    {
      name: 'Ventas',
      settings: [
        { type: 'number', id: 'free_shipping_threshold', label: 'Envío gratis a partir de (sin decimales, 0 = desactivado)', info: 'Debe coincidir con tus tarifas de envío de Shopify. Muestra una barra de progreso en el carrito.', default: settings.free_shipping_threshold },
        { type: 'range', id: 'low_stock_threshold', label: 'Avisar de stock bajo a partir de', info: 'Solo usa el inventario real de Shopify. 0 = desactivado.', min: 0, max: 20, step: 1, unit: 'u', default: settings.low_stock_threshold },
      ],
    },
  ]);
  files['config/settings_data.json'] = j({ current: settings, presets: { [brand.name]: settings } });
  files['locales/es.default.json'] = j({ general: { cart: 'Carrito', add_to_cart: 'Añadir al carrito', sold_out: 'Agotado' } });

  const valueProps = blocks('prop', c.home.valueProps, (v) => ({ type: 'prop', settings: { title: v.title, text: v.text, icon: v.icon } }));
  const benefits = blocks('benefit', c.product.benefits, (b) => ({ type: 'benefit', settings: { title: b.title, text: b.text } }));
  const steps = blocks('step', c.product.howTo, (s) => ({ type: 'step', settings: { step: s.step, text: s.text } }));
  const highlights = blocks('highlight', c.home.highlights ?? [], (h) => ({ type: 'highlight', settings: { title: h.title, text: h.text } }));
  const faq = blocks('qa', c.product.faq, (f) => ({ type: 'qa', settings: { q: f.q, a: f.a } }));
  const bundles = blocks('bundle', c.bundles, (b) => ({
    type: 'bundle',
    settings: { name: b.name, quantity: b.quantity, discount_pct: input.bundleDiscountsActive ? b.discountPct : 0, highlight: b.highlight ?? '' },
  }));
  const ideas = blocks('idea', c.crossSell, (x) => ({ type: 'idea', settings: { title: x.title, text: x.text } }));

  files['templates/index.json'] = j({
    sections: {
      hero: { type: 'hero', settings: { eyebrow: brand.tagline, title: c.home.heroTitle, subtitle: c.home.heroSubtitle, cta: c.home.heroCta } },
      props: { type: 'value-props', ...valueProps },
      ...(highlights.block_order.length ? { highlights: { type: 'highlights', ...highlights } } : {}),
      benefits: { type: 'benefits', settings: { title: 'Por qué te va a gustar' }, ...benefits },
      howto: { type: 'how-to', settings: { title: 'Cómo se usa' }, ...steps },
      showcase: { type: 'showcase', settings: { subtitle: c.product.subtitle, shipping_note: c.product.shippingNote, guarantee: c.product.guarantee, cta: 'Ver el producto' } },
      story: { type: 'story', settings: { title: c.home.storyTitle, text: c.home.storyText } },
      faq: { type: 'faq', settings: { title: 'Preguntas frecuentes' }, ...faq },
      cta: { type: 'cta-banner', settings: { title: c.home.heroTitle, text: c.product.guarantee, cta: c.home.heroCta } },
      newsletter: { type: 'newsletter', settings: { ...NEWSLETTER_TEXT } },
    },
    order: ['hero', 'props', ...(highlights.block_order.length ? ['highlights'] : []), 'benefits', 'howto', 'showcase', 'faq', 'story', 'cta', 'newsletter'],
  });
  files['templates/product.json'] = j({
    sections: {
      main: {
        type: 'main-product',
        settings: {
          subtitle: c.product.subtitle,
          shipping_note: c.product.shippingNote,
          guarantee: c.product.guarantee,
          specs: c.product.features.map((f) => `${f.label}: ${f.value}`).join('\n'),
          box: c.product.whatsInTheBox.join('\n'),
          bundle_note: input.bundleDiscountsActive ? 'El descuento del pack se aplica automáticamente en el carrito.' : '',
        },
        ...(c.bundles.length > 1 ? bundles : {}),
      },
      benefits: { type: 'benefits', settings: { title: 'Beneficios' }, ...benefits },
      howto: { type: 'how-to', settings: { title: 'Cómo se usa' }, ...steps },
      faq: { type: 'faq', settings: { title: 'Preguntas frecuentes' }, ...faq },
      cross: { type: 'cross-sell', settings: { title: 'Combínalo con' }, ...ideas },
    },
    order: ['main', 'benefits', 'howto', 'faq', 'cross'],
  });
  files['templates/cart.json'] = j({ sections: { main: { type: 'main-cart' }, cross: { type: 'cross-sell', settings: { title: 'Completa tu pedido' }, ...ideas } }, order: ['main', 'cross'] });
  files['templates/page.json'] = j({ sections: { main: { type: 'main-page' } }, order: ['main'] });
  files['templates/page.contact.json'] = j({ sections: { main: { type: 'main-contact' } }, order: ['main'] });
  files['templates/collection.json'] = j({ sections: { main: { type: 'main-collection' } }, order: ['main'] });
  files['templates/list-collections.json'] = j({ sections: { main: { type: 'main-list-collections' } }, order: ['main'] });
  files['templates/search.json'] = j({ sections: { main: { type: 'main-search' } }, order: ['main'] });
  files['templates/404.json'] = j({ sections: { main: { type: 'main-404' } }, order: ['main'] });
  files['templates/blog.json'] = j({ sections: { main: { type: 'main-blog' } }, order: ['main'] });
  files['templates/article.json'] = j({ sections: { main: { type: 'main-article' } }, order: ['main'] });
  files['templates/password.json'] = j({ layout: 'password', sections: { main: { type: 'main-password' } }, order: ['main'] });
  files['templates/gift_card.liquid'] = GIFT_CARD;
  Object.assign(files, Object.fromEntries(Object.entries(CUSTOMER_TEMPLATES).map(([k, v]) => [`templates/${k}`, v])));
  return files;
}

export async function buildThemeZip(input: ThemeInput): Promise<Buffer> {
  const zip = new JSZip();
  for (const [name, body] of Object.entries(buildThemeFiles(input))) zip.file(name, body);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
