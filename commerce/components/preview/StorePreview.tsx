import { googleFontsHref } from '@/lib/brandkit';
import { bundlePrice } from '@/lib/finance';
import { money } from '@/lib/format';
import { BASE_CSS } from '@/lib/theme/assets';
import { sanitizeHtml } from '@/lib/sanitize';
import type { Brand, Pricing, ProductData, StoreContent } from '@/lib/types';

/**
 * Vista previa fiel al tema: usa el mismo CSS y la misma estructura de clases que las secciones Liquid.
 */

const ICON_PATHS: Record<string, string> = {
  truck: 'M3 6h11v9H3zM14 9h4l3 3v3h-7z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  leaf: 'M5 19C5 10 11 5 20 5c0 9-6 14-15 14z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7v5l3 2',
  refresh: 'M20 11a8 8 0 0 0-14.5-4M4 13a8 8 0 0 0 14.5 4M5 3v4h4M19 21v-4h-4',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
  sparkles: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
};

function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON_PATHS[name] ?? ICON_PATHS.sparkles} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function StorePreview({ page, brand, content: c, product, pricing, email, freeShippingThreshold = 0 }: { page: string; brand: Brand; content: StoreContent; product: ProductData; pricing: Pricing; email: string; freeShippingThreshold?: number }) {
  const currency = pricing?.currency ?? 'EUR';
  const price = pricing?.price ?? 0;
  const images = product.images.filter((i) => i.authorized);
  const hero = images[0]?.url;
  const vars = `:root{--c-primary:${brand.palette.primary};--c-primary-text:${brand.palette.primaryText};--c-accent:${brand.palette.accent};--c-bg:${brand.palette.background};--c-surface:${brand.palette.surface};--c-text:${brand.palette.text};--c-muted:${brand.palette.muted};--c-border:${brand.palette.border};--f-heading:'${brand.fonts.heading}',system-ui,sans-serif;--f-body:'${brand.fonts.body}',system-ui,sans-serif;--radius:${brand.radius}px}`;
  const Logo = () => <span dangerouslySetInnerHTML={{ __html: brand.logo.svg }} />;
  const Img = ({ src, alt }: { src?: string; alt: string }) =>
    // eslint-disable-next-line @next/next/no-img-element
    src ? <img src={src} alt={alt} referrerPolicy="no-referrer" /> : <div className="placeholder" style={{ display: 'grid', placeItems: 'center', color: 'var(--c-muted)' }}>Sin imagen autorizada</div>;

  const Benefits = ({ title }: { title: string }) => (
    <section className="section section--surface"><div className="container">
      <h2 className="section__title">{title}</h2>
      <div className="benefits">{c.product.benefits.map((b, i) => <article className="benefit" key={i}><span className="benefit__num">{String(i + 1).padStart(2, '0')}</span><h3>{b.title}</h3><p className="muted">{b.text}</p></article>)}</div>
    </div></section>
  );
  const HowTo = () => (
    <section className="section"><div className="container">
      <h2 className="section__title">Cómo se usa</h2>
      <ol className="steps">{c.product.howTo.map((s, i) => <li className="step" key={i}><span className="step__n">{i + 1}</span><div><h3>{s.step}</h3><p className="muted">{s.text}</p></div></li>)}</ol>
    </div></section>
  );
  const Faq = () => (
    <section className="section" id="faq"><div className="container narrow">
      <h2 className="section__title center">Preguntas frecuentes</h2>
      <div className="faq">{c.product.faq.map((f, i) => <details className="faq__item" key={i}><summary>{f.q}</summary><div className="faq__a">{f.a}</div></details>)}</div>
    </div></section>
  );
  const Cross = ({ title }: { title: string }) => (
    <section className="section section--surface"><div className="container">
      <h2 className="section__title">{title}</h2>
      <div className="cards">{c.crossSell.map((x, i) => <div className="card card--text" key={i}><span className="card__title">{x.title}</span><span className="muted">{x.text}</span></div>)}</div>
    </div></section>
  );

  const policyKey = (['contact', 'shipping', 'returns', 'privacy', 'terms', 'about'] as const).find((k) => k === page);

  return (
    <>
      <link rel="stylesheet" href={googleFontsHref(brand.fonts)} />
      <style dangerouslySetInnerHTML={{ __html: vars + BASE_CSS }} />
      <div className="announcement">{c.announcement}</div>
      <header className="header"><div className="container header__inner">
        <a className="header__logo" href="?p=home"><Logo /></a>
        <nav className="header__nav"><a href="?p=product">Tienda</a><a href="?p=home#faq">Preguntas</a><a href="?p=contact">Contacto</a></nav>
        <a className="header__cart" href="?p=cart" aria-label="Carrito"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 8h14l-1.2 11H6.2z" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg><span className="header__count">1</span></a>
      </div></header>

      <main>
        {page === 'home' && (
          <>
            <section className="hero"><div className="container hero__grid">
              <div className="hero__copy">
                <p className="eyebrow">{brand.tagline}</p>
                <h1 className="hero__title">{c.home.heroTitle}</h1>
                <p className="hero__subtitle">{c.home.heroSubtitle}</p>
                <div className="hero__actions"><a className="btn btn--primary" href="?p=product">{c.home.heroCta}</a><span className="hero__price">{money(price, currency)}</span></div>
              </div>
              <div className="hero__media"><Img src={hero} alt={c.product.title} /></div>
            </div></section>
            <section className="section"><div className="container"><div className="props">
              {c.home.valueProps.map((v, i) => <div className="prop" key={i}><span className="prop__icon"><Icon name={v.icon} /></span><div><h3 className="prop__title">{v.title}</h3><p className="muted">{v.text}</p></div></div>)}
            </div></div></section>
            <Benefits title="Por qué te va a gustar" />
            <HowTo />
            <section className="section section--surface"><div className="container narrow center"><h2 className="section__title">{c.home.storyTitle}</h2><p className="lead">{c.home.storyText}</p></div></section>
            <Faq />
            <section className="section"><div className="container"><div className="cta-banner"><div><h2>{c.home.heroTitle}</h2><p>{c.product.guarantee}</p></div><a className="btn btn--light" href="?p=product">{c.home.heroCta}</a></div></div></section>
          </>
        )}

        {page === 'product' && (
          <>
            <section className="section product"><div className="container product__grid">
              <div className="gallery">
                <div className="gallery__main"><Img src={hero} alt={c.product.title} /></div>
                {images.length > 1 && (
                  <div className="gallery__thumbs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {images.slice(0, 8).map((im, i) => <span className="gallery__thumb" key={im.url} aria-current={i === 0}><img src={im.url} alt={im.alt ?? ''} referrerPolicy="no-referrer" /></span>)}
                  </div>
                )}
              </div>
              <div className="product__info">
                <h1 className="product__title">{c.product.title}</h1>
                <p className="product__subtitle">{c.product.subtitle}</p>
                <div className="price"><span className="price__current">{money(price, currency)}</span></div>
                {product.options.map((o) => (
                  <fieldset className="option" key={o.name}><legend>{o.name}</legend><div className="option__values">
                    {o.values.slice(0, 10).map((v, i) => <label className="chip" key={v}><input type="radio" name={o.name} defaultChecked={i === 0} /><span>{v}</span></label>)}
                  </div></fieldset>
                ))}
                {c.bundles.length > 1 && (
                  <fieldset className="bundles"><legend>Elige tu pack</legend>
                    {c.bundles.map((b, i) => (
                      <label className="bundle" key={i}><input type="radio" name="qty" defaultChecked={i === 0} />
                        <span className="bundle__body"><span className="bundle__name">{b.name} {b.highlight && <em className="badge">{b.highlight}</em>}</span>
                          <span className="bundle__price">{money(bundlePrice(price, b.quantity, b.discountPct), currency)} {b.discountPct > 0 && <small className="muted">Ahorras {b.discountPct} %</small>}</span></span>
                      </label>
                    ))}
                    {c.bundles.some((b) => b.discountPct > 0) && <p className="muted small">El descuento del pack se aplica automáticamente en el carrito.</p>}
                  </fieldset>
                )}
                <a className="btn btn--primary btn--block" href="?p=cart">Añadir al carrito</a>
                <ul className="assurances">
                  <li><Icon name="truck" />{c.product.shippingNote}</li>
                  <li><Icon name="refresh" />{c.product.guarantee}</li>
                  <li><Icon name="shield" />Pago seguro</li>
                </ul>
                <div className="rte product__description" dangerouslySetInnerHTML={{ __html: sanitizeHtml(c.product.descriptionHtml) }} />
                {c.product.features.length > 0 && <details className="faq__item" open><summary>Características</summary><div className="faq__a">{c.product.features.map((f, i) => <div key={i}>{f.label}: {f.value}</div>)}</div></details>}
                {c.product.whatsInTheBox.length > 0 && <details className="faq__item"><summary>Qué incluye</summary><div className="faq__a">{c.product.whatsInTheBox.map((x, i) => <div key={i}>{x}</div>)}</div></details>}
              </div>
            </div></section>
            <Benefits title="Beneficios" />
            <HowTo />
            <Faq />
            <Cross title="Combínalo con" />
          </>
        )}

        {page === 'cart' && (
          <>
            <section className="section"><div className="container narrow">
              <h1 className="section__title">Tu carrito</h1>
              <div className="cart">
                <div className="cart__item">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {hero ? <img className="cart__img" src={hero} alt="" referrerPolicy="no-referrer" /> : <span />}
                  <div className="cart__meta"><span className="cart__title">{c.product.title}</span></div>
                  <input className="cart__qty" type="number" defaultValue={1} min={0} aria-label="Cantidad" />
                  <span className="cart__price">{money(price, currency)}</span>
                </div>
                <div className="cart__summary">
                  {freeShippingThreshold > 0 && (
                    <div className="ship-progress">
                      {price < freeShippingThreshold ? <p>Te faltan <strong>{money(freeShippingThreshold - price, currency)}</strong> para el envío gratis</p> : <p><strong>Tienes envío gratis</strong></p>}
                      <div className="ship-progress__bar"><span style={{ width: `${Math.min(100, (price / freeShippingThreshold) * 100)}%` }} /></div>
                    </div>
                  )}
                  <p className="cart__total">Subtotal <strong>{money(price, currency)}</strong></p>
                  <p className="muted small">Impuestos incluidos. Envío calculado en el checkout.</p>
                  <div className="cart__actions"><span className="btn btn--primary">Finalizar compra</span></div>
                </div>
              </div>
            </div></section>
            <Cross title="Completa tu pedido" />
          </>
        )}

        {policyKey && (
          <section className="section"><div className="container narrow">
            <h1 className="section__title">{c.pages[policyKey].title}</h1>
            <div className="rte" dangerouslySetInnerHTML={{ __html: sanitizeHtml(c.pages[policyKey].body) }} />
            {policyKey === 'contact' && (
              <form className="contact">
                <label>Nombre<input type="text" /></label>
                <label>Email<input type="email" /></label>
                <label>Mensaje<textarea rows={5} /></label>
                <span className="btn btn--primary">Enviar</span>
              </form>
            )}
          </div></section>
        )}
      </main>

      <footer className="footer"><div className="container footer__grid">
        <div><div className="footer__logo"><Logo /></div><p className="muted">{brand.tagline}</p></div>
        <nav><h3 className="footer__title">Ayuda</h3><a href="?p=shipping">Envíos</a><a href="?p=returns">Devoluciones</a><a href="?p=contact">Contacto</a></nav>
        <nav><h3 className="footer__title">Legal</h3><a href="?p=privacy">Privacidad</a><a href="?p=terms">Términos</a><a href="?p=about">Sobre nosotros</a></nav>
        <div><h3 className="footer__title">Contacto</h3>{email && <a href={`mailto:${email}`}>{email}</a>}</div>
      </div><div className="container footer__bottom muted">© {new Date().getFullYear()} {brand.name}</div></footer>
    </>
  );
}
