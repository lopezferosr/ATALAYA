/* Archivos estáticos del tema (iguales para todas las tiendas). No usar "${" ni comillas invertidas aquí. */

export const THEME_LIQUID = String.raw`<!doctype html>
<html lang="{{ request.locale.iso_code }}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="{{ settings.color_primary }}">
  <link rel="canonical" href="{{ canonical_url }}">
  <title>{{ page_title }}{% unless page_title contains shop.name %} | {{ shop.name }}{% endunless %}</title>
  {% if page_description %}<meta name="description" content="{{ page_description | escape }}">{% endif %}
  <meta property="og:site_name" content="{{ shop.name }}">
  <meta property="og:title" content="{{ page_title | escape }}">
  <meta property="og:url" content="{{ canonical_url }}">
  {% if page_image %}<meta property="og:image" content="https:{{ page_image | image_url: width: 1200 }}">{% endif %}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="{{ settings.google_fonts_url }}">
  <style>
    :root {
      --c-primary: {{ settings.color_primary }};
      --c-primary-text: {{ settings.color_primary_text }};
      --c-accent: {{ settings.color_accent }};
      --c-bg: {{ settings.color_background }};
      --c-surface: {{ settings.color_surface }};
      --c-text: {{ settings.color_text }};
      --c-muted: {{ settings.color_muted }};
      --c-border: {{ settings.color_border }};
      --f-heading: '{{ settings.font_heading }}', system-ui, sans-serif;
      --f-body: '{{ settings.font_body }}', system-ui, sans-serif;
      --radius: {{ settings.radius }}px;
    }
  </style>
  {{ 'base.css' | asset_url | stylesheet_tag }}
  <script src="{{ 'theme.js' | asset_url }}" defer></script>
  {{ content_for_header }}
</head>
<body class="template-{{ template.name }}">
  <a class="skip-link" href="#main">Saltar al contenido</a>
  {% sections 'header-group' %}
  <main id="main" tabindex="-1">{{ content_for_layout }}</main>
  {% sections 'footer-group' %}
</body>
</html>`;

export const PASSWORD_LAYOUT = String.raw`<!doctype html>
<html lang="{{ request.locale.iso_code }}">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{{ shop.name }}</title>
  <link rel="stylesheet" href="{{ settings.google_fonts_url }}">
  <style>:root{--c-primary:{{ settings.color_primary }};--c-primary-text:{{ settings.color_primary_text }};--c-bg:{{ settings.color_background }};--c-text:{{ settings.color_text }};--c-muted:{{ settings.color_muted }};--c-border:{{ settings.color_border }};--c-surface:{{ settings.color_surface }};--f-heading:'{{ settings.font_heading }}',system-ui;--f-body:'{{ settings.font_body }}',system-ui;--radius:{{ settings.radius }}px}</style>
  {{ 'base.css' | asset_url | stylesheet_tag }}
  {{ content_for_header }}
</head>
<body>{{ content_for_layout }}</body>
</html>`;

export const SNIPPET_PRICE = String.raw`{%- liquid
  assign target = product.selected_or_first_available_variant
-%}
<div class="price" data-price>
  <span class="price__current">{{ target.price | money }}</span>
  {%- if target.compare_at_price > target.price -%}
    <s class="price__compare">{{ target.compare_at_price | money }}</s>
  {%- endif -%}
</div>`;

export const SNIPPET_ICON = String.raw`{%- case icon -%}
  {%- when 'truck' -%}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="7" cy="17" r="2" fill="currentColor"/><circle cx="17" cy="17" r="2" fill="currentColor"/></svg>
  {%- when 'shield' -%}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
  {%- when 'leaf' -%}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19C5 10 11 5 20 5c0 9-6 14-15 14z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 19l8-8" stroke="currentColor" stroke-width="1.6"/></svg>
  {%- when 'heart' -%}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
  {%- when 'clock' -%}<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
  {%- when 'refresh' -%}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4M4 13a8 8 0 0 0 14.5 4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 3v4h4M19 21v-4h-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
  {%- when 'star' -%}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
  {%- else -%}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
{%- endcase -%}`;

/** Barra de envío gratis: solo si has definido el umbral (y coincide con tus tarifas de Shopify). */
export const SNIPPET_FREE_SHIPPING = String.raw`{%- assign threshold = settings.free_shipping_threshold | times: 100 -%}
{%- if threshold > 0 -%}
  {%- assign remaining = threshold | minus: cart.total_price -%}
  {%- assign progress = cart.total_price | times: 100 | divided_by: threshold -%}
  {%- if progress > 100 -%}{%- assign progress = 100 -%}{%- endif -%}
  <div class="ship-progress">
    {%- if remaining > 0 -%}
      <p>Te faltan <strong>{{ remaining | money }}</strong> para el envío gratis</p>
    {%- else -%}
      <p><strong>Tienes envío gratis</strong></p>
    {%- endif -%}
    <div class="ship-progress__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="{{ progress }}"><span style="width: {{ progress }}%"></span></div>
  </div>
{%- endif -%}`;
