/* Secciones Liquid del tema. No usar "${" ni comillas invertidas dentro de las plantillas. */

export const SECTIONS: Record<string, string> = {
  'announcement.liquid': String.raw`{%- if section.settings.text != blank -%}
<div class="announcement">{{ section.settings.text | escape }}</div>
{%- endif -%}
{% schema %}
{ "name": "Barra de anuncio", "settings": [ { "type": "text", "id": "text", "label": "Texto" } ] }
{% endschema %}`,

  'header.liquid': String.raw`<header class="header">
  <div class="container header__inner">
    <a href="{{ routes.root_url }}" class="header__logo" aria-label="{{ shop.name }}">{% render 'logo' %}</a>
    <nav class="header__nav" aria-label="Principal">
      {%- for link in linklists[section.settings.menu].links -%}
        <a href="{{ link.url }}">{{ link.title }}</a>
      {%- else -%}
        <a href="{{ routes.all_products_collection_url }}">Tienda</a>
        <a href="{{ routes.root_url }}#faq">Preguntas</a>
        <a href="/pages/contacto">Contacto</a>
      {%- endfor -%}
    </nav>
    <a href="{{ routes.cart_url }}" class="header__cart" aria-label="Carrito">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 8h14l-1.2 11H6.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
      <span class="header__count" data-cart-count {% if cart.item_count == 0 %}hidden{% endif %}>{{ cart.item_count }}</span>
    </a>
  </div>
</header>
{% schema %}
{ "name": "Cabecera", "settings": [ { "type": "link_list", "id": "menu", "label": "Menú", "default": "main-menu" } ] }
{% endschema %}`,

  'footer.liquid': String.raw`<footer class="footer">
  <div class="container footer__grid">
    <div>
      <div class="footer__logo">{% render 'logo' %}</div>
      <p class="muted">{{ section.settings.tagline | escape }}</p>
    </div>
    <nav aria-label="Ayuda">
      <h3 class="footer__title">Ayuda</h3>
      <a href="/pages/envios">Envíos</a>
      <a href="/pages/devoluciones">Devoluciones</a>
      <a href="/pages/contacto">Contacto</a>
    </nav>
    <nav aria-label="Legal">
      <h3 class="footer__title">Legal</h3>
      <a href="/pages/privacidad">Privacidad</a>
      <a href="/pages/terminos">Términos</a>
      <a href="/pages/sobre-nosotros">Sobre nosotros</a>
    </nav>
    <div>
      <h3 class="footer__title">Contacto</h3>
      {%- if section.settings.email != blank -%}<a href="mailto:{{ section.settings.email }}">{{ section.settings.email }}</a>{%- endif -%}
      <a href="/pages/contacto">Escríbenos</a>
    </div>
  </div>
  <div class="container footer__bottom muted">
    <span>© {{ 'now' | date: '%Y' }} {{ shop.name }}</span>
    {%- if shop.enabled_payment_types.size > 0 -%}
      <ul class="payment-icons" aria-label="Métodos de pago">
        {%- for type in shop.enabled_payment_types -%}<li>{{ type | payment_type_svg_tag: class: 'payment-icon' }}</li>{%- endfor -%}
      </ul>
    {%- endif -%}
  </div>
</footer>
{% schema %}
{ "name": "Pie de página", "settings": [ { "type": "text", "id": "tagline", "label": "Eslogan" }, { "type": "text", "id": "email", "label": "Email de contacto" } ] }
{% endschema %}`,

  'hero.liquid': String.raw`{%- assign p = all_products[section.settings.product] | default: collections.all.products.first -%}
<section class="hero">
  <div class="container hero__grid">
    <div class="hero__copy">
      {%- if section.settings.eyebrow != blank -%}<p class="eyebrow">{{ section.settings.eyebrow | escape }}</p>{%- endif -%}
      <h1 class="hero__title">{{ section.settings.title | escape }}</h1>
      <p class="hero__subtitle">{{ section.settings.subtitle | escape }}</p>
      <div class="hero__actions">
        <a class="btn btn--primary" href="{% if p %}{{ p.url }}{% else %}{{ routes.all_products_collection_url }}{% endif %}">{{ section.settings.cta | escape }}</a>
        {%- if p -%}<span class="hero__price">{{ p.price | money }}</span>{%- endif -%}
      </div>
    </div>
    <div class="hero__media">
      {%- if p.featured_image -%}
        {{ p.featured_image | image_url: width: 1200 | image_tag: loading: 'eager', fetchpriority: 'high', sizes: '(min-width: 900px) 50vw, 100vw', alt: p.featured_image.alt }}
      {%- else -%}
        <img src="{{ 'ilustracion-1.svg' | asset_url }}" alt="" width="800" height="800">
      {%- endif -%}
    </div>
  </div>
</section>
{% schema %}
{ "name": "Portada (hero)", "settings": [
  { "type": "text", "id": "eyebrow", "label": "Antetítulo" },
  { "type": "text", "id": "title", "label": "Titular" },
  { "type": "textarea", "id": "subtitle", "label": "Subtítulo" },
  { "type": "text", "id": "cta", "label": "Botón", "default": "Comprar ahora" },
  { "type": "product", "id": "product", "label": "Producto" }
] }
{% endschema %}`,

  'value-props.liquid': String.raw`<section class="section section--tight">
  <div class="container">
    <div class="props">
      {%- for block in section.blocks -%}
        <div class="prop" {{ block.shopify_attributes }}>
          <span class="prop__icon">{% render 'icon', icon: block.settings.icon %}</span>
          <div><h3 class="prop__title">{{ block.settings.title | escape }}</h3><p class="muted">{{ block.settings.text | escape }}</p></div>
        </div>
      {%- endfor -%}
    </div>
  </div>
</section>
{% schema %}
{ "name": "Propuestas de valor", "blocks": [ { "type": "prop", "name": "Propuesta", "settings": [
  { "type": "text", "id": "title", "label": "Título" }, { "type": "textarea", "id": "text", "label": "Texto" },
  { "type": "select", "id": "icon", "label": "Icono", "default": "sparkles", "options": [ { "value": "truck", "label": "Envío" }, { "value": "shield", "label": "Seguridad" }, { "value": "sparkles", "label": "Destello" }, { "value": "leaf", "label": "Hoja" }, { "value": "heart", "label": "Corazón" }, { "value": "clock", "label": "Reloj" }, { "value": "refresh", "label": "Devolución" }, { "value": "star", "label": "Estrella" } ] }
] } ] }
{% endschema %}`,

  'benefits.liquid': String.raw`<section class="section section--surface">
  <div class="container">
    {%- if section.settings.title != blank -%}<h2 class="section__title">{{ section.settings.title | escape }}</h2>{%- endif -%}
    <div class="benefits">
      {%- for block in section.blocks -%}
        <article class="benefit" {{ block.shopify_attributes }}>
          <span class="benefit__num">{{ forloop.index | prepend: '0' | slice: -2, 2 }}</span>
          <h3>{{ block.settings.title | escape }}</h3>
          <p class="muted">{{ block.settings.text | escape }}</p>
        </article>
      {%- endfor -%}
    </div>
  </div>
</section>
{% schema %}
{ "name": "Beneficios", "settings": [ { "type": "text", "id": "title", "label": "Título", "default": "Por qué te va a gustar" } ],
  "blocks": [ { "type": "benefit", "name": "Beneficio", "settings": [ { "type": "text", "id": "title", "label": "Título" }, { "type": "textarea", "id": "text", "label": "Texto" } ] } ] }
{% endschema %}`,

  'how-to.liquid': String.raw`<section class="section">
  <div class="container">
    <h2 class="section__title">{{ section.settings.title | escape }}</h2>
    <ol class="steps">
      {%- for block in section.blocks -%}
        <li class="step" {{ block.shopify_attributes }}><span class="step__n">{{ forloop.index }}</span><div><h3>{{ block.settings.step | escape }}</h3><p class="muted">{{ block.settings.text | escape }}</p></div></li>
      {%- endfor -%}
    </ol>
  </div>
</section>
{% schema %}
{ "name": "Guía de uso", "settings": [ { "type": "text", "id": "title", "label": "Título", "default": "Cómo se usa" } ],
  "blocks": [ { "type": "step", "name": "Paso", "settings": [ { "type": "text", "id": "step", "label": "Paso" }, { "type": "textarea", "id": "text", "label": "Texto" } ] } ] }
{% endschema %}`,

  'highlights.liquid': String.raw`{%- assign p = collections.all.products.first -%}
<section class="section">
  <div class="container highlights">
    {%- for block in section.blocks -%}
      {%- assign photo = p.images[forloop.index] -%}
      {%- assign n = forloop.index | modulo: 3 | plus: 1 -%}
      {%- if forloop.index == 3 -%}{%- assign n = 4 -%}{%- endif -%}
      {%- capture art -%}ilustracion-{{ n }}.svg{%- endcapture -%}
      <article class="highlight" {{ block.shopify_attributes }}>
        <div class="highlight__media">
          {%- if block.settings.image -%}
            {{ block.settings.image | image_url: width: 1000 | image_tag: loading: 'lazy', sizes: '(min-width: 900px) 45vw, 100vw' }}
          {%- elsif photo -%}
            {{ photo | image_url: width: 1000 | image_tag: loading: 'lazy', sizes: '(min-width: 900px) 45vw, 100vw' }}
          {%- else -%}
            <img src="{{ art | asset_url }}" alt="" width="800" height="800" loading="lazy">
          {%- endif -%}
        </div>
        <div class="highlight__copy"><h2>{{ block.settings.title | escape }}</h2><p>{{ block.settings.text | escape }}</p></div>
      </article>
    {%- endfor -%}
  </div>
</section>
{% schema %}
{ "name": "Imagen y texto", "blocks": [ { "type": "highlight", "name": "Bloque", "settings": [
  { "type": "image_picker", "id": "image", "label": "Imagen", "info": "Si la dejas vacía se usa una foto del producto o una ilustración" },
  { "type": "text", "id": "title", "label": "Título" }, { "type": "textarea", "id": "text", "label": "Texto" }
] } ] }
{% endschema %}`,

  'showcase.liquid': String.raw`{%- assign p = all_products[section.settings.product] | default: collections.all.products.first -%}
{%- if p -%}
<section class="section section--surface">
  <div class="container showcase">
    <a class="showcase__media" href="{{ p.url }}">
      {%- if p.featured_image -%}
        {{ p.featured_image | image_url: width: 900 | image_tag: loading: 'lazy', sizes: '(min-width: 900px) 40vw, 100vw' }}
      {%- else -%}
        <img src="{{ 'ilustracion-3.svg' | asset_url }}" alt="" width="800" height="800" loading="lazy">
      {%- endif -%}
    </a>
    <div class="showcase__copy">
      <h2 class="section__title">{{ p.title }}</h2>
      <p class="lead">{{ section.settings.subtitle | escape }}</p>
      <p class="showcase__price">{{ p.price | money }}</p>
      <ul class="assurances">
        {%- if section.settings.shipping_note != blank -%}<li>{% render 'icon', icon: 'truck' %}{{ section.settings.shipping_note | escape }}</li>{%- endif -%}
        {%- if section.settings.guarantee != blank -%}<li>{% render 'icon', icon: 'refresh' %}{{ section.settings.guarantee | escape }}</li>{%- endif -%}
        <li>{% render 'icon', icon: 'shield' %}Pago seguro</li>
      </ul>
      <a class="btn btn--primary" href="{{ p.url }}">{{ section.settings.cta | escape }}</a>
    </div>
  </div>
</section>
{%- endif -%}
{% schema %}
{ "name": "Producto destacado", "settings": [
  { "type": "product", "id": "product", "label": "Producto" },
  { "type": "text", "id": "subtitle", "label": "Subtítulo" },
  { "type": "text", "id": "shipping_note", "label": "Nota de envío" },
  { "type": "text", "id": "guarantee", "label": "Garantía" },
  { "type": "text", "id": "cta", "label": "Botón", "default": "Ver el producto" }
] }
{% endschema %}`,

  'newsletter.liquid': String.raw`<section class="section section--surface">
  <div class="container narrow center">
    <h2 class="section__title">{{ section.settings.title | escape }}</h2>
    <p class="muted">{{ section.settings.text | escape }}</p>
    {%- form 'customer', class: 'newsletter' -%}
      <input type="hidden" name="contact[tags]" value="newsletter">
      <label class="visually-hidden" for="newsletter-{{ section.id }}">Email</label>
      <input id="newsletter-{{ section.id }}" type="email" name="contact[email]" placeholder="Tu email" autocomplete="email" required>
      <button class="btn btn--primary" type="submit">Suscribirme</button>
      {%- if form.posted_successfully? -%}<p class="notice">Gracias por suscribirte.</p>{%- endif -%}
      {%- if form.errors -%}<p class="product__error">{{ form.errors | default_errors }}</p>{%- endif -%}
    {%- endform -%}
    <p class="muted small">Puedes darte de baja cuando quieras. Consulta nuestra <a href="/pages/privacidad">política de privacidad</a>.</p>
  </div>
</section>
{% schema %}
{ "name": "Suscripción por email", "settings": [ { "type": "text", "id": "title", "label": "Título" }, { "type": "textarea", "id": "text", "label": "Texto" } ] }
{% endschema %}`,

  'story.liquid': String.raw`<section class="section section--surface">
  <div class="container narrow center">
    <h2 class="section__title">{{ section.settings.title | escape }}</h2>
    <p class="lead">{{ section.settings.text | escape | newline_to_br }}</p>
  </div>
</section>
{% schema %}
{ "name": "Historia de marca", "settings": [ { "type": "text", "id": "title", "label": "Título" }, { "type": "textarea", "id": "text", "label": "Texto" } ] }
{% endschema %}`,

  'faq.liquid': String.raw`<section class="section" id="faq">
  <div class="container narrow">
    <h2 class="section__title center">{{ section.settings.title | escape }}</h2>
    <div class="faq">
      {%- for block in section.blocks -%}
        <details class="faq__item" {{ block.shopify_attributes }}>
          <summary>{{ block.settings.q | escape }}</summary>
          <div class="faq__a">{{ block.settings.a | escape | newline_to_br }}</div>
        </details>
      {%- endfor -%}
    </div>
  </div>
</section>
{%- if section.blocks.size > 0 -%}
<script type="application/ld+json">
{ "@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
  {%- for block in section.blocks -%}
  { "@type": "Question", "name": {{ block.settings.q | json }}, "acceptedAnswer": { "@type": "Answer", "text": {{ block.settings.a | json }} } }{% unless forloop.last %},{% endunless %}
  {%- endfor -%}
] }
</script>
{%- endif -%}
{% schema %}
{ "name": "Preguntas frecuentes", "settings": [ { "type": "text", "id": "title", "label": "Título", "default": "Preguntas frecuentes" } ],
  "blocks": [ { "type": "qa", "name": "Pregunta", "settings": [ { "type": "text", "id": "q", "label": "Pregunta" }, { "type": "textarea", "id": "a", "label": "Respuesta" } ] } ] }
{% endschema %}`,

  'cta-banner.liquid': String.raw`{%- assign p = collections.all.products.first -%}
<section class="section">
  <div class="container">
    <div class="cta-banner">
      <div><h2>{{ section.settings.title | escape }}</h2><p>{{ section.settings.text | escape }}</p></div>
      <a class="btn btn--light" href="{% if p %}{{ p.url }}{% else %}{{ routes.all_products_collection_url }}{% endif %}">{{ section.settings.cta | escape }}</a>
    </div>
  </div>
</section>
{% schema %}
{ "name": "Llamada a la acción", "settings": [ { "type": "text", "id": "title", "label": "Título" }, { "type": "text", "id": "text", "label": "Texto" }, { "type": "text", "id": "cta", "label": "Botón", "default": "Comprar" } ] }
{% endschema %}`,

  'main-product.liquid': String.raw`{%- assign current = product.selected_or_first_available_variant -%}
<section class="section product" data-product-section>
  <div class="container product__grid">
    <div class="gallery" data-gallery>
      <div class="gallery__main">
        {%- if product.featured_media -%}
          {{ product.featured_media | image_url: width: 1400 | image_tag: loading: 'eager', fetchpriority: 'high', sizes: '(min-width: 900px) 55vw, 100vw' }}
        {%- else -%}<img src="{{ 'ilustracion-1.svg' | asset_url }}" alt="" width="800" height="800">{%- endif -%}
      </div>
      {%- if product.media.size > 1 -%}
      <div class="gallery__thumbs">
        {%- for media in product.media -%}
          <button type="button" class="gallery__thumb" data-src="{{ media | image_url: width: 1400 }}" aria-label="Ver imagen {{ forloop.index }}">{{ media | image_url: width: 200 | image_tag: loading: 'lazy' }}</button>
        {%- endfor -%}
      </div>
      {%- endif -%}
    </div>

    <div class="product__info">
      <h1 class="product__title">{{ product.title }}</h1>
      {%- if section.settings.subtitle != blank -%}<p class="product__subtitle">{{ section.settings.subtitle | escape }}</p>{%- endif -%}
      {% render 'price', product: product %}
      {%- if settings.low_stock_threshold > 0 and current.inventory_management == 'shopify' and current.inventory_quantity > 0 and current.inventory_quantity <= settings.low_stock_threshold -%}
        <p class="stock-low">{% render 'icon', icon: 'clock' %}Quedan {{ current.inventory_quantity }} unidades</p>
      {%- endif -%}

      {%- form 'product', product, class: 'product__form' -%}
        <input type="hidden" name="id" value="{{ current.id }}" data-variant-id>
        {%- unless product.has_only_default_variant -%}
          {%- for option in product.options_with_values -%}
            <fieldset class="option">
              <legend>{{ option.name }}</legend>
              <div class="option__values">
              {%- for value in option.values -%}
                <label class="chip"><input type="radio" name="option-{{ forloop.parentloop.index0 }}" value="{{ value | escape }}" {% if option.selected_value == value %}checked{% endif %} data-option-index="{{ forloop.parentloop.index0 }}"><span>{{ value }}</span></label>
              {%- endfor -%}
              </div>
            </fieldset>
          {%- endfor -%}
          <script type="application/json" data-variants>{{ product.variants | json }}</script>
        {%- endunless -%}

        {%- if section.blocks.size > 0 -%}
        <fieldset class="bundles">
          <legend>Elige tu pack</legend>
          {%- for block in section.blocks -%}
            {%- assign qty = block.settings.quantity -%}
            {%- assign base = current.price | times: qty -%}
            {%- assign discount = base | times: block.settings.discount_pct | divided_by: 100 -%}
            <label class="bundle" {{ block.shopify_attributes }}>
              <input type="radio" name="quantity" value="{{ qty }}" {% if forloop.first %}checked{% endif %}>
              <span class="bundle__body">
                <span class="bundle__name">{{ block.settings.name | escape }}{% if block.settings.highlight != blank %} <em class="badge">{{ block.settings.highlight | escape }}</em>{% endif %}</span>
                <span class="bundle__price">{{ base | minus: discount | money }}{% if block.settings.discount_pct > 0 %} <small class="muted">Ahorras {{ block.settings.discount_pct }} %</small>{% endif %}</span>
              </span>
            </label>
          {%- endfor -%}
          {%- if section.settings.bundle_note != blank -%}<p class="muted small">{{ section.settings.bundle_note | escape }}</p>{%- endif -%}
        </fieldset>
        {%- else -%}
          <input type="hidden" name="quantity" value="1">
        {%- endif -%}

        <button type="submit" class="btn btn--primary btn--block" {% unless current.available %}disabled{% endunless %} data-add-to-cart>
          {% if current.available %}Añadir al carrito{% else %}Agotado{% endif %}
        </button>
        <p class="product__error" role="alert" hidden data-form-error></p>
      {%- endform -%}

      <ul class="assurances">
        {%- if section.settings.shipping_note != blank -%}<li>{% render 'icon', icon: 'truck' %}{{ section.settings.shipping_note | escape }}</li>{%- endif -%}
        {%- if section.settings.guarantee != blank -%}<li>{% render 'icon', icon: 'refresh' %}{{ section.settings.guarantee | escape }}</li>{%- endif -%}
        <li>{% render 'icon', icon: 'shield' %}Pago seguro</li>
      </ul>

      <div class="rte product__description">{{ product.description }}</div>

      {%- if section.settings.specs != blank -%}
      <details class="faq__item" open>
        <summary>Características</summary>
        <div class="faq__a specs">{{ section.settings.specs | escape | newline_to_br }}</div>
      </details>
      {%- endif -%}
      {%- if section.settings.box != blank -%}
      <details class="faq__item">
        <summary>Qué incluye</summary>
        <div class="faq__a">{{ section.settings.box | escape | newline_to_br }}</div>
      </details>
      {%- endif -%}
    </div>
  </div>
  <div class="sticky-atc" data-sticky-atc hidden>
    <div class="container sticky-atc__inner">
      <span class="sticky-atc__title">{{ product.title }}</span>
      <button type="button" class="btn btn--primary" data-sticky-buy>Comprar · {{ current.price | money }}</button>
    </div>
  </div>
</section>
<script type="application/ld+json">{{ product | structured_data }}</script>
{% schema %}
{ "name": "Producto", "settings": [
  { "type": "text", "id": "subtitle", "label": "Subtítulo" },
  { "type": "text", "id": "shipping_note", "label": "Nota de envío" },
  { "type": "text", "id": "guarantee", "label": "Garantía" },
  { "type": "textarea", "id": "specs", "label": "Características (una por línea)" },
  { "type": "textarea", "id": "box", "label": "Qué incluye (una por línea)" },
  { "type": "text", "id": "bundle_note", "label": "Nota de packs" }
],
"blocks": [ { "type": "bundle", "name": "Pack", "settings": [
  { "type": "text", "id": "name", "label": "Nombre" },
  { "type": "number", "id": "quantity", "label": "Unidades", "default": 1 },
  { "type": "number", "id": "discount_pct", "label": "Descuento real (%)", "default": 0, "info": "Debe coincidir con un descuento automático creado en Shopify" },
  { "type": "text", "id": "highlight", "label": "Etiqueta" }
] } ] }
{% endschema %}`,

  'cross-sell.liquid': String.raw`{%- assign shown = 0 -%}
{%- capture cards -%}
  {%- for p in collections.all.products limit: 8 -%}
    {%- if p.id != product.id and shown < 4 -%}
      {%- assign shown = shown | plus: 1 -%}
      <a class="card" href="{{ p.url }}">
        {%- if p.featured_image -%}{{ p.featured_image | image_url: width: 600 | image_tag: loading: 'lazy' }}{%- endif -%}
        <span class="card__title">{{ p.title }}</span><span class="muted">{{ p.price | money }}</span>
      </a>
    {%- endif -%}
  {%- endfor -%}
{%- endcapture -%}
{%- comment -%} Las ideas de venta cruzada solo se ven en el editor: a tus clientes no se les ofrece nada que no vendas. {%- endcomment -%}
{%- if shown > 0 or request.design_mode -%}
<section class="section section--surface">
  <div class="container">
    <h2 class="section__title">{{ section.settings.title | escape }}</h2>
    <div class="cards">
      {{ cards }}
      {%- if shown == 0 -%}
        {%- for block in section.blocks -%}
          <div class="card card--text" {{ block.shopify_attributes }}><span class="card__title">{{ block.settings.title | escape }}</span><span class="muted">{{ block.settings.text | escape }}</span></div>
        {%- endfor -%}
      {%- endif -%}
    </div>
  </div>
</section>
{%- endif -%}
{% schema %}
{ "name": "Venta cruzada", "settings": [ { "type": "text", "id": "title", "label": "Título", "default": "Combínalo con" } ],
  "blocks": [ { "type": "idea", "name": "Idea", "settings": [ { "type": "text", "id": "title", "label": "Título" }, { "type": "text", "id": "text", "label": "Texto" } ] } ] }
{% endschema %}`,

  'main-cart.liquid': String.raw`<section class="section">
  <div class="container narrow">
    <h1 class="section__title">Tu carrito</h1>
    {%- if cart.item_count > 0 -%}
      <form action="{{ routes.cart_url }}" method="post" class="cart">
        {%- for item in cart.items -%}
          <div class="cart__item">
            {%- if item.image -%}{{ item.image | image_url: width: 200 | image_tag: loading: 'lazy', class: 'cart__img' }}{%- endif -%}
            <div class="cart__meta">
              <a href="{{ item.url }}" class="cart__title">{{ item.product.title }}</a>
              {%- unless item.product.has_only_default_variant -%}<span class="muted small">{{ item.variant.title }}</span>{%- endunless -%}
              {%- for discount in item.line_level_discount_allocations -%}<span class="badge">{{ discount.discount_application.title }} (−{{ discount.amount | money }})</span>{%- endfor -%}
            </div>
            <input class="cart__qty" type="number" name="updates[]" value="{{ item.quantity }}" min="0" aria-label="Cantidad">
            <span class="cart__price">{{ item.final_line_price | money }}</span>
          </div>
        {%- endfor -%}
        <div class="cart__summary">
          {%- render 'free-shipping' -%}
          {%- for discount in cart.cart_level_discount_applications -%}<p class="muted">{{ discount.title }}: −{{ discount.total_allocated_amount | money }}</p>{%- endfor -%}
          <p class="cart__total">Subtotal <strong>{{ cart.total_price | money }}</strong></p>
          <p class="muted small">Impuestos incluidos. Envío calculado en el checkout.</p>
          <div class="cart__actions">
            <button type="submit" class="btn btn--ghost" name="update">Actualizar</button>
            <button type="submit" class="btn btn--primary" name="checkout">Finalizar compra</button>
          </div>
        </div>
      </form>
    {%- else -%}
      <p class="muted">Tu carrito está vacío.</p>
      <a class="btn btn--primary" href="{{ routes.all_products_collection_url }}">Ver productos</a>
    {%- endif -%}
  </div>
</section>
{% schema %}
{ "name": "Carrito" }
{% endschema %}`,

  'main-page.liquid': String.raw`<section class="section">
  <div class="container narrow">
    <h1 class="section__title">{{ page.title }}</h1>
    <div class="rte">{{ page.content }}</div>
  </div>
</section>
{% schema %}
{ "name": "Página" }
{% endschema %}`,

  'main-contact.liquid': String.raw`<section class="section">
  <div class="container narrow">
    <h1 class="section__title">{{ page.title }}</h1>
    <div class="rte">{{ page.content }}</div>
    {%- form 'contact', class: 'contact' -%}
      {%- if form.posted_successfully? -%}<p class="notice">Gracias, te responderemos pronto.</p>{%- endif -%}
      {%- if form.errors -%}<p class="product__error">{{ form.errors | default_errors }}</p>{%- endif -%}
      <label>Nombre<input type="text" name="contact[name]" autocomplete="name"></label>
      <label>Email<input type="email" name="contact[email]" required autocomplete="email"></label>
      <label>Número de pedido (opcional)<input type="text" name="contact[pedido]"></label>
      <label>Mensaje<textarea name="contact[body]" rows="5" required></textarea></label>
      <button class="btn btn--primary" type="submit">Enviar</button>
    {%- endform -%}
  </div>
</section>
{% schema %}
{ "name": "Contacto" }
{% endschema %}`,

  'main-collection.liquid': String.raw`<section class="section">
  <div class="container">
    <h1 class="section__title">{{ collection.title | default: 'Productos' }}</h1>
    {%- paginate collection.products by 24 -%}
    <div class="cards">
      {%- for p in collection.products -%}
        <a class="card" href="{{ p.url }}">
          {%- if p.featured_image -%}{{ p.featured_image | image_url: width: 600 | image_tag: loading: 'lazy' }}{%- endif -%}
          <span class="card__title">{{ p.title }}</span><span class="muted">{{ p.price | money }}</span>
        </a>
      {%- else -%}<p class="muted">Todavía no hay productos.</p>{%- endfor -%}
    </div>
    {{ paginate | default_pagination }}
    {%- endpaginate -%}
  </div>
</section>
{% schema %}
{ "name": "Colección" }
{% endschema %}`,

  'main-list-collections.liquid': String.raw`<section class="section"><div class="container"><h1 class="section__title">Colecciones</h1><div class="cards">
{%- for c in collections -%}<a class="card" href="{{ c.url }}"><span class="card__title">{{ c.title }}</span></a>{%- endfor -%}
</div></div></section>
{% schema %}
{ "name": "Colecciones" }
{% endschema %}`,

  'main-search.liquid': String.raw`<section class="section"><div class="container narrow">
<h1 class="section__title">Buscar</h1>
<form action="{{ routes.search_url }}" method="get" class="contact"><input type="search" name="q" value="{{ search.terms | escape }}" placeholder="¿Qué buscas?"><button class="btn btn--primary">Buscar</button></form>
{%- if search.performed -%}<div class="cards">{%- for item in search.results -%}<a class="card" href="{{ item.url }}"><span class="card__title">{{ item.title }}</span></a>{%- else -%}<p class="muted">Sin resultados.</p>{%- endfor -%}</div>{%- endif -%}
</div></section>
{% schema %}
{ "name": "Búsqueda" }
{% endschema %}`,

  'main-404.liquid': String.raw`<section class="section"><div class="container narrow center"><h1 class="section__title">Página no encontrada</h1><a class="btn btn--primary" href="{{ routes.root_url }}">Volver al inicio</a></div></section>
{% schema %}
{ "name": "404" }
{% endschema %}`,

  'main-blog.liquid': String.raw`<section class="section"><div class="container narrow"><h1 class="section__title">{{ blog.title }}</h1>
{%- for article in blog.articles -%}<article class="faq__item"><a href="{{ article.url }}"><h2>{{ article.title }}</h2></a><p class="muted">{{ article.excerpt_or_content | strip_html | truncate: 160 }}</p></article>{%- endfor -%}
</div></section>
{% schema %}
{ "name": "Blog" }
{% endschema %}`,

  'main-article.liquid': String.raw`<section class="section"><div class="container narrow"><h1 class="section__title">{{ article.title }}</h1><div class="rte">{{ article.content }}</div></div></section>
{% schema %}
{ "name": "Artículo" }
{% endschema %}`,
};
