/* CSS y JS del tema. Se comparten con la vista previa de la plataforma (misma maqueta). */

export const BASE_CSS = String.raw`*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--c-bg);color:var(--c-text);font:16px/1.6 var(--f-body);-webkit-font-smoothing:antialiased}
img{max-width:100%;height:auto;display:block}
a{color:inherit}
h1,h2,h3{font-family:var(--f-heading);line-height:1.15;letter-spacing:-.02em;font-weight:700;margin:0 0 .5em}
p{margin:0 0 1em}
.skip-link{position:absolute;left:-9999px}.skip-link:focus{left:1rem;top:1rem;z-index:100;background:#fff;padding:.5rem 1rem}
.container{width:min(1180px,100% - 2.5rem);margin-inline:auto}
.narrow{width:min(760px,100% - 2.5rem)}
.center{text-align:center}
.muted{color:var(--c-muted)}
.small{font-size:.875rem}
.lead{font-size:1.15rem;color:var(--c-muted)}
.eyebrow{text-transform:uppercase;letter-spacing:.12em;font-size:.78rem;font-weight:600;color:var(--c-primary)}
.badge{display:inline-block;font-style:normal;font-size:.72rem;font-weight:600;padding:.15rem .5rem;border-radius:99px;background:var(--c-accent);color:#111}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:48px;padding:.8rem 1.6rem;border-radius:var(--radius);border:1px solid transparent;font:600 1rem/1 var(--f-body);text-decoration:none;cursor:pointer;transition:transform .15s ease,opacity .15s ease,background .15s}
.btn:hover{transform:translateY(-1px)}.btn:disabled{opacity:.5;cursor:not-allowed;transform:none}
.btn--primary{background:var(--c-primary);color:var(--c-primary-text)}
.btn--light{background:#fff;color:#111}
.btn--ghost{background:transparent;border-color:var(--c-border);color:var(--c-text)}
.btn--block{width:100%}
.announcement{background:var(--c-primary);color:var(--c-primary-text);text-align:center;font-size:.85rem;padding:.55rem 1rem}
.header{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--c-bg) 88%,transparent);backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid var(--c-border)}
.header__inner{display:flex;align-items:center;gap:2rem;min-height:68px}
.header__logo svg{height:32px;width:auto}
.header__nav{display:flex;gap:1.5rem;margin-left:auto;font-size:.95rem}
.header__nav a{text-decoration:none;opacity:.85}.header__nav a:hover{opacity:1}
.header__cart{position:relative;display:inline-flex;padding:.4rem}
.header__count{position:absolute;top:-2px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:var(--c-primary);color:var(--c-primary-text);font-size:.7rem;display:grid;place-items:center;padding:0 4px}
.hero{padding:clamp(2.5rem,6vw,5.5rem) 0}
.hero__grid{display:grid;grid-template-columns:1.05fr 1fr;gap:clamp(2rem,5vw,4rem);align-items:center}
.hero__title{font-size:clamp(2.2rem,5vw,3.8rem)}
.hero__subtitle{font-size:1.15rem;color:var(--c-muted);max-width:36ch}
.hero__actions{display:flex;align-items:center;gap:1.2rem;margin-top:1.8rem}
.hero__price{font-weight:600}
.hero__media img,.placeholder{border-radius:calc(var(--radius) * 1.6);aspect-ratio:1/1;object-fit:cover;width:100%;background:var(--c-surface)}
.placeholder svg{width:100%;height:100%;fill:var(--c-muted);opacity:.3}
.section{padding:clamp(3rem,7vw,5.5rem) 0}
.section--tight{padding:1.5rem 0}
.section--surface{background:var(--c-surface)}
.section__title{font-size:clamp(1.7rem,3.4vw,2.5rem);margin-bottom:1.4rem}
.props{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1.5rem}
.prop{display:flex;gap:1rem;align-items:flex-start}
.prop__icon{flex:none;width:44px;height:44px;border-radius:12px;background:var(--c-surface);color:var(--c-primary);display:grid;place-items:center}
.prop__icon svg{width:24px;height:24px}
.prop__title{font-size:1.05rem;margin-bottom:.2rem}
.benefits{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.25rem}
.benefit{background:var(--c-bg);border:1px solid var(--c-border);border-radius:var(--radius);padding:1.6rem}
.benefit__num{display:block;font:700 .85rem var(--f-heading);color:var(--c-primary);margin-bottom:.8rem}
.benefit h3{font-size:1.15rem}
.steps{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1.5rem;counter-reset:s}
.step{display:flex;gap:1rem}
.step__n{flex:none;width:40px;height:40px;border-radius:50%;background:var(--c-primary);color:var(--c-primary-text);display:grid;place-items:center;font-weight:700}
.step h3{font-size:1.05rem;margin-bottom:.2rem}
.faq{border-top:1px solid var(--c-border)}
.faq__item{border-bottom:1px solid var(--c-border);padding:1.1rem 0}
.faq__item summary{cursor:pointer;font-weight:600;list-style:none;display:flex;justify-content:space-between;gap:1rem}
.faq__item summary::after{content:'+';font-size:1.3rem;line-height:1;transition:transform .2s}
.faq__item[open] summary::after{transform:rotate(45deg)}
.faq__item summary::-webkit-details-marker{display:none}
.faq__a{padding-top:.7rem;color:var(--c-muted)}
.cta-banner{display:flex;align-items:center;justify-content:space-between;gap:2rem;padding:clamp(2rem,5vw,3.5rem);border-radius:calc(var(--radius) * 1.6);background:var(--c-primary);color:var(--c-primary-text)}
.cta-banner h2{color:inherit;font-size:clamp(1.5rem,3vw,2.1rem)}.cta-banner p{opacity:.85;margin:0}
.product__grid{display:grid;grid-template-columns:1.15fr 1fr;gap:clamp(2rem,5vw,4rem);align-items:start}
.gallery{position:sticky;top:90px}
.gallery__main img{border-radius:calc(var(--radius) * 1.4);aspect-ratio:1/1;object-fit:cover;width:100%;background:var(--c-surface)}
.gallery__thumbs{display:flex;gap:.6rem;margin-top:.8rem;overflow-x:auto}
.gallery__thumb{flex:none;width:76px;height:76px;padding:0;border:2px solid transparent;border-radius:calc(var(--radius) * .7);overflow:hidden;cursor:pointer;background:none}
.gallery__thumb[aria-current=true]{border-color:var(--c-primary)}
.gallery__thumb img{width:100%;height:100%;object-fit:cover}
.product__title{font-size:clamp(1.8rem,3.5vw,2.6rem);margin-bottom:.3rem}
.product__subtitle{color:var(--c-muted);font-size:1.08rem}
.price{display:flex;align-items:baseline;gap:.7rem;margin:1rem 0 1.4rem;font-size:1.5rem;font-weight:700}
.price__compare{font-size:1rem;color:var(--c-muted);font-weight:400}
.option{border:0;padding:0;margin:0 0 1.1rem}.option legend,.bundles legend{font-weight:600;margin-bottom:.5rem;font-size:.92rem}
.option__values{display:flex;flex-wrap:wrap;gap:.5rem}
.chip input{position:absolute;opacity:0}
.chip span{display:inline-block;padding:.55rem 1rem;border:1px solid var(--c-border);border-radius:99px;cursor:pointer;font-size:.92rem}
.chip input:checked+span{border-color:var(--c-primary);background:var(--c-primary);color:var(--c-primary-text)}
.chip input:focus-visible+span{outline:2px solid var(--c-primary);outline-offset:2px}
.bundles{border:0;padding:0;margin:0 0 1.2rem;display:grid;gap:.6rem}
.bundle{display:flex;gap:.8rem;align-items:center;border:1.5px solid var(--c-border);border-radius:var(--radius);padding:.9rem 1rem;cursor:pointer;transition:border-color .15s,background .15s}
.bundle:has(input:checked){border-color:var(--c-primary);background:color-mix(in srgb,var(--c-primary) 6%,transparent)}
.bundle input{accent-color:var(--c-primary)}
.bundle__body{display:flex;justify-content:space-between;gap:1rem;flex:1;flex-wrap:wrap}
.bundle__name{font-weight:600}.bundle__price{font-weight:600}
.product__error{color:#b42318;margin-top:.6rem}
.assurances{list-style:none;padding:0;margin:1.4rem 0;display:grid;gap:.55rem;font-size:.94rem}
.assurances li{display:flex;gap:.6rem;align-items:center}.assurances svg{width:20px;height:20px;color:var(--c-primary);flex:none}
.rte{color:var(--c-text)}.rte p,.rte li{color:var(--c-muted)}
.rte h2{font-size:1.3rem;margin-top:1.6rem}
.sticky-atc{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--c-bg);border-top:1px solid var(--c-border);padding:.7rem 0 calc(.7rem + env(safe-area-inset-bottom));box-shadow:0 -8px 24px rgba(0,0,0,.06);transform:translateY(0);transition:transform .25s}
.sticky-atc[hidden]{display:block;transform:translateY(110%)}
.sticky-atc__inner{display:flex;align-items:center;justify-content:space-between;gap:1rem}
.sticky-atc__title{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:1.2rem}
.card{display:flex;flex-direction:column;gap:.35rem;text-decoration:none;border:1px solid var(--c-border);border-radius:var(--radius);padding:.8rem;background:var(--c-bg)}
.card img{border-radius:calc(var(--radius) * .7);aspect-ratio:1/1;object-fit:cover}
.card--text{padding:1.3rem}.card__title{font-weight:600}
.cart__item{display:grid;grid-template-columns:72px 1fr 80px 100px;gap:1rem;align-items:center;padding:1rem 0;border-bottom:1px solid var(--c-border)}
.cart__img{border-radius:10px}.cart__meta{display:flex;flex-direction:column;gap:.2rem}.cart__title{font-weight:600;text-decoration:none}
.cart__qty{width:72px;padding:.5rem;border:1px solid var(--c-border);border-radius:8px;font:inherit;background:transparent;color:inherit}
.cart__price{text-align:right;font-weight:600}
.cart__summary{margin-top:1.5rem;text-align:right}.cart__total{font-size:1.2rem}
.cart__actions{display:flex;gap:.8rem;justify-content:flex-end;flex-wrap:wrap}
.contact{display:grid;gap:1rem;margin-top:1.5rem}
.contact label{display:grid;gap:.35rem;font-weight:500;font-size:.92rem}
.contact input,.contact textarea{padding:.75rem .9rem;border:1px solid var(--c-border);border-radius:var(--radius);font:inherit;background:var(--c-bg);color:inherit}
.notice{padding:1rem;border-radius:var(--radius);background:var(--c-surface)}
.footer{border-top:1px solid var(--c-border);padding:3.5rem 0 1.5rem;margin-top:2rem;font-size:.94rem}
.footer__grid{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:2rem}
.footer__grid nav,.footer__grid>div{display:flex;flex-direction:column;gap:.45rem}
.footer__grid a{text-decoration:none;opacity:.85}
.footer__title{font-size:.85rem;text-transform:uppercase;letter-spacing:.08em;font-family:var(--f-body);margin-bottom:.4rem}
.footer__logo svg{height:30px;width:auto}
.footer__bottom{margin-top:2.5rem;padding-top:1.2rem;border-top:1px solid var(--c-border);font-size:.85rem;display:flex;flex-wrap:wrap;gap:1rem;align-items:center;justify-content:space-between}
.payment-icons{display:flex;flex-wrap:wrap;gap:.4rem;list-style:none;margin:0;padding:0}.payment-icon{height:22px;width:auto}
.stock-low{display:flex;align-items:center;gap:.4rem;margin:.6rem 0 0;font-size:.9rem;font-weight:600;color:#b45309}.stock-low svg{width:16px;height:16px}
.ship-progress{text-align:left;margin:0 0 1rem;padding:.9rem 1rem;border:1px solid var(--c-border);border-radius:var(--radius);background:var(--c-surface)}.ship-progress p{margin:0 0 .5rem;font-size:.92rem}
.ship-progress__bar{height:6px;border-radius:99px;background:var(--c-border);overflow:hidden}.ship-progress__bar span{display:block;height:100%;background:var(--c-primary);border-radius:99px}
.specs{white-space:normal}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.highlights{display:grid;gap:clamp(2.5rem,6vw,5rem)}
.highlight{display:grid;grid-template-columns:1fr 1fr;gap:clamp(1.5rem,5vw,4.5rem);align-items:center}
.highlight:nth-child(even) .highlight__media{order:2}
.highlight__media img,.showcase__media img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:calc(var(--radius) * 1.6);background:var(--c-surface)}
.highlight__copy h2{font-size:clamp(1.5rem,3vw,2.2rem)}
.highlight__copy p{color:var(--c-muted);font-size:1.08rem;max-width:46ch;margin:0}
.showcase{display:grid;grid-template-columns:1fr 1fr;gap:clamp(1.5rem,5vw,4rem);align-items:center}
.showcase__media{display:block}.showcase__media img{aspect-ratio:1/1}
.showcase__price{font-size:1.6rem;font-weight:700;margin:0}
.newsletter{display:flex;flex-wrap:wrap;gap:.7rem;justify-content:center;margin:1.4rem 0 1rem}
.newsletter input[type=email]{flex:1 1 240px;max-width:360px;min-height:48px;padding:.7rem 1rem;border:1px solid var(--c-border);border-radius:var(--radius);font:inherit;background:var(--c-bg);color:inherit}
.newsletter .notice,.newsletter .product__error{flex-basis:100%;margin:0}
@media (max-width:900px){
  .hero__grid,.product__grid,.highlight,.showcase{grid-template-columns:1fr}
  .highlight:nth-child(even) .highlight__media{order:0}
  .hero__media{order:-1}
  .gallery{position:static}
  .header__nav{display:none}
  .header__cart{margin-left:auto}
  .footer__grid{grid-template-columns:1fr 1fr}
  .cta-banner{flex-direction:column;align-items:flex-start}
  .cart__item{grid-template-columns:60px 1fr;grid-template-areas:"img meta" "img qty"}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}`;

export const THEME_JS = String.raw`(function () {
  function money(cents) {
    try { return new Intl.NumberFormat(document.documentElement.lang || 'es', { style: 'currency', currency: (window.Shopify && Shopify.currency && Shopify.currency.active) || 'EUR' }).format(cents / 100); }
    catch (e) { return (cents / 100).toFixed(2); }
  }

  // Galería: miniaturas
  document.querySelectorAll('[data-gallery]').forEach(function (g) {
    var main = g.querySelector('.gallery__main img');
    g.querySelectorAll('.gallery__thumb').forEach(function (btn, i) {
      if (i === 0) btn.setAttribute('aria-current', 'true');
      btn.addEventListener('click', function () {
        if (main) { main.src = btn.dataset.src; main.removeAttribute('srcset'); }
        g.querySelectorAll('.gallery__thumb').forEach(function (b) { b.removeAttribute('aria-current'); });
        btn.setAttribute('aria-current', 'true');
      });
    });
  });

  // Variantes
  document.querySelectorAll('[data-product-section]').forEach(function (section) {
    var form = section.querySelector('.product__form');
    if (!form) return;
    var variantsEl = section.querySelector('[data-variants]');
    var variants = variantsEl ? JSON.parse(variantsEl.textContent) : null;
    var idInput = form.querySelector('[data-variant-id]');
    var button = form.querySelector('[data-add-to-cart]');
    var priceEl = section.querySelector('.price__current');
    function selected() {
      var values = [];
      form.querySelectorAll('[data-option-index]:checked').forEach(function (el) { values[Number(el.dataset.optionIndex)] = el.value; });
      return values;
    }
    if (variants) {
      form.addEventListener('change', function (e) {
        if (!e.target.dataset || e.target.dataset.optionIndex === undefined) return;
        var values = selected();
        var match = variants.find(function (v) { return v.options.every(function (o, i) { return o === values[i]; }); });
        if (!match) return;
        idInput.value = match.id;
        if (priceEl) priceEl.textContent = money(match.price);
        button.disabled = !match.available;
        button.textContent = match.available ? 'Añadir al carrito' : 'Agotado';
        var url = new URL(window.location.href); url.searchParams.set('variant', match.id); history.replaceState(null, '', url);
      });
    }

    // Añadir al carrito sin recargar
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var error = form.querySelector('[data-form-error]');
      button.disabled = true;
      fetch((window.Shopify && Shopify.routes ? Shopify.routes.root : '/') + 'cart/add.js', { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (!res.ok) throw new Error(res.d.description || 'No se pudo añadir');
          window.location.href = (window.Shopify && Shopify.routes ? Shopify.routes.root : '/') + 'cart';
        })
        .catch(function (err) { if (error) { error.hidden = false; error.textContent = err.message; } button.disabled = false; });
    });

    // Botón fijo en móvil
    var sticky = section.querySelector('[data-sticky-atc]');
    if (sticky && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { sticky.hidden = entries[0].isIntersecting; }).observe(button);
      var buy = sticky.querySelector('[data-sticky-buy]');
      if (buy) buy.addEventListener('click', function () { button.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    }
  });
})();`;
