import { describe, it, expect } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry, formatMoney } from './index';

type Kids = string | Record<string, string>;
/** children: a string for renderChildren(), or { '': default, <part>: html } */
type Opts = { locale?: 'ar' | 'en'; money?: 'decimal' | 'whole'; url?: (p: string) => string };
const mk = (children: Kids = '', o: Opts = {}) => {
  const css: string[] = [];
  const kids = typeof children === 'string' ? { '': children } : children;
  const locale = o.locale ?? 'ar';
  const c: TagRenderContext = { id: 'c1', css: (r) => css.push(r), controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => (k === 'add_to_cart' ? 'أضف للسلة' : k), renderChildren: (part?: string) => kids[part ?? ''] ?? '',
    url: o.url ?? ((p) => defaultUrl(p, locale)), ...(o.money ? { money: o.money } : {}) };
  return { c, css };
};
const r = createDefaultRegistry();
const render = (tag: string, props: Record<string, unknown>, children: Kids = '', opts: Opts = {}) => {
  const { c, css } = mk(children, opts);
  return { html: r.get(tag)!.render(props, c), css };
};
/** hk-product-card's markup in 0.2, before parts existed. */
const CARD_02 = '<a class="sn-product-card" href="/p"><img src="https://cdn.x/1.webp" alt="P &quot;1&quot;" loading="lazy" decoding="async"><span class="sn-title">P "1"</span><span class="sn-c1-p sn-price"><span class="sn-now">10.00 ج.م</span> <s class="sn-was">12.00 ج.م</s></span></a>';
const OWN_A11Y = new Set(['hk-icon', 'hk-newsletter-form', 'hk-contact-form', 'hk-search-form', 'hk-countdown', 'hk-carousel', 'hk-menu-drawer', 'hk-tabs', 'hk-modal', 'hk-wishlist', 'hk-compare', 'hk-predictive-search', 'hk-filters']);
const PROD = { title: 'P "1"', url: '/p', price: 1000, compare_at: 1200, image: { url: 'https://cdn.x/1.webp' } };

describe('content and commerce tags', () => {
  it('registers the base set', () => {
    expect([...r.names()].sort()).toEqual(['hk-badge', 'hk-button', 'hk-card', 'hk-cell', 'hk-cluster', 'hk-columns', 'hk-container', 'hk-grid', 'hk-heading', 'hk-icon', 'hk-illustration', 'hk-image', 'hk-price', 'hk-product-card', 'hk-product-grid', 'hk-rich-text', 'hk-script', 'hk-search-form', 'hk-section', 'hk-stack', 'hk-text',
      'hk-add-to-cart', 'hk-cart-count', 'hk-cart-drawer', 'hk-cart-items', 'hk-cart-summary', 'hk-locale-switch', 'hk-customer', 'hk-customer-name', 'hk-pagination', 'hk-payment-icons', 'hk-product-gallery', 'hk-section-group', 'hk-variant-picker', 'hk-inline-checkout', 'hk-app-block', 'hk-custom-html', 'hk-announcement', 'hk-newsletter-form', 'hk-combined-listing', 'hk-contact-form', 'hk-video', 'hk-map', 'hk-countdown', 'hk-carousel', 'hk-menu-drawer', 'hk-tabs', 'hk-tab', 'hk-accordion', 'hk-accordion-item', 'hk-modal', 'hk-sticky-atc', 'hk-quick-view', 'hk-wishlist', 'hk-wishlist-page', 'hk-compare', 'hk-compare-table', 'hk-predictive-search', 'hk-filters'].sort());
  });
  it('heading/text escape and choose level', () => {
    expect(render('hk-heading', { text: '<b>كروت</b>', level: 'h1' }).html).toBe('<h1 class="sn-c1">&lt;b&gt;كروت&lt;/b&gt;</h1>');
    expect(render('hk-heading', { text: 'x', level: 'h9' }).html).toBe('<h2 class="sn-c1">x</h2>');
  });
  it('image accepts only https or site paths', () => {
    expect(render('hk-image', { src: 'https://cdn.x/a.webp', alt: 'كارت', aspectRatio: '1/1' }).html).toBe('<img class="sn-c1" src="https://cdn.x/a.webp" alt="كارت" loading="lazy" decoding="async">');
    expect(render('hk-image', { src: 'javascript:x' }).html).toBe('');
  });
  it('button sanitises links', () => {
    expect(render('hk-button', { label: 'اشحن', href: 'javascript:x' }).html).toBe('<a class="sn-c1 sn-btn sn-btn-solid" href="#">اشحن</a>');
  });
  it('price formats minor units with compare-at', () => {
    expect(render('hk-price', { amount: 129000, compareAt: 150000 }).html).toBe('<span class="sn-c1 sn-price"><span class="sn-now">1,290.00 ج.م</span> <s class="sn-was">1,500.00 ج.م</s></span>');
  });
  it('product grid renders cards for products, bounded by limit', () => {
    const products = [1, 2, 3].map((i) => ({ title: `P${i}`, url: `/products/p${i}`, price: 1000 * i, image: { url: `https://cdn.x/${i}.webp` } }));
    const { html } = render('hk-product-grid', { products, limit: 2, columns: 2 });
    expect(html.match(/sn-product-card/g)).toHaveLength(2);
    expect(html).toContain('href="/products/p1"');
    expect(html).toContain('10.00 ج.م');
  });
  it('every base tag carries pass-through attributes on its root (I7)', () => {
    const extra = { class: 'lead "x" <y>', id: 'top one', role: 'region', title: '"><script>', 'aria-label': 'عن "المتجر"', 'data-x': '1', 'data-hk-section': 'spoof', 'data-a<b': 'z', onclick: 'alert(1)' };
    const need: Record<string, Record<string, unknown>> = { 'hk-icon': { name: 'search' }, 'hk-image': { src: '/a.png' }, 'hk-product-card': { product: { title: 'P', url: '/p' } }, 'hk-rich-text': { html: '<p>x</p>' }, 'hk-custom-html': { html: '<p>x</p>' },
      'hk-product-gallery': { product: { id: 'p1', title: 'P', images: [{ url: '/a.png' }] } }, 'hk-pagination': { paginate: { pages: 2, prev_url: '', next_url: '/x?page=2', parts: [{ page: 1, url: '/x', current: true }, { page: 2, url: '/x?page=2', current: false }] } },
      'hk-payment-icons': { methods: ['cod'] }, 'hk-customer': {}, 'hk-customer-name': {}, 'hk-locale-switch': { localization: { alternate_locale: 'en', alternate_url: '/en' } }, 'hk-add-to-cart': { product: { id: 'p1', title: 'P', url: '/p', variants: [] } },
      'hk-combined-listing': { product: { id: 'p1', combined_listing: { id: 'g', option_label: 'C', members: [{ label: 'A', url: '/a', available: true, current: true }, { label: 'B', url: '/b', available: true }] } } },
      'hk-variant-picker': { product: { id: 'p1', variants: [{ id: 'a', title: 'A', options: [] }, { id: 'b', title: 'B', options: [] }] }  },
      'hk-inline-checkout': { product: { id: 'p1', handle: 'p' } },
      'hk-announcement': { m1: 'x' },
      'hk-video': { src: 'https://youtu.be/dQw4w9WgXcQ' }, 'hk-illustration': { svg: '<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>' }, 'hk-map': { lat: 30, lng: 31 },
      'hk-countdown': { ends: '2030-01-01T00:00:00Z' },
 'hk-filters': { facets: { action: '/collections/all', hidden: [], price: null, in_stock: { count: 3, active: false }, options: [], tags: [], active_count: 0, clear_url: '/collections/all', total: 3 } },
 'hk-sticky-atc': { product: { id: 'p1', title: 'P' } }, 'hk-quick-view': { product: { id: 'p1', title: 'P', url: '/p' } }, 'hk-wishlist': { product: { id: 'p1' } }, 'hk-compare': { product: { id: 'p1' } },
      'hk-app-block': { app: 'customer_subscriptions', block: 'subscribe', product: { id: 'p1', handle: 'p' } } };
    for (const name of r.names()) {
      if (name === 'hk-section-group' || name === 'hk-script') continue; // prints nothing: the runtime fills it
      const { html } = render(name, { ...need[name], ...extra }, '<i></i>');
      const root = /^<[a-z0-9]+([^>]*)>/.exec(html)![1]!;
      expect(root, name).toMatch(/class="[^"]*\blead x y"/);
      expect(root, name).toContain(' id="top-one"');
      expect(root, name).toContain(' title="&quot;&gt;&lt;script&gt;"');
      if (OWN_A11Y.has(name)) {
        // tags that set their own role/aria-* never take them from the template
        expect(root, name).not.toContain('role="region"');
        expect(root, name).not.toContain('aria-label="عن');
      } else {
        expect(root, name).toContain(' role="region"');
        expect(root, name).toContain(' aria-label="عن &quot;المتجر&quot;"');
      }
      expect(root, name).toContain(' data-x="1"');
      expect(html, name).not.toContain('data-hk-section');
      expect(html, name).not.toContain('data-a<b');
      expect(html, name).not.toContain('onclick');
    }
  });
  it('product card without parts is byte-identical to 0.2', () => {
    expect(render('hk-product-card', { product: PROD }).html).toBe(CARD_02);
    expect(render('hk-product-card', { product: PROD }, { '': '<i>ignored</i>', badge: '  \n ', actions: '' }).html).toBe(CARD_02);
    expect(r.get('hk-product-card')!.parts).toEqual(['badge', 'actions']);
    expect(r.get('hk-product-card')!.allowedChildren).toEqual(['hk-part']);
  });
  it('product card renders a badge part inside and actions after the link', () => {
    const { html } = render('hk-product-card', { product: PROD }, { badge: '<span class="new">New</span>', actions: '<a class="buy" href="/x">Buy</a>' });
    expect(html).toBe('<div class="sn-product-card-wrap"><a class="sn-product-card" href="/p"><span class="new">New</span><img src="https://cdn.x/1.webp" alt="P &quot;1&quot;" loading="lazy" decoding="async"><span class="sn-title">P "1"</span><span class="sn-c1-p sn-price"><span class="sn-now">10.00 ج.م</span> <s class="sn-was">12.00 ج.م</s></span></a><a class="buy" href="/x">Buy</a></div>');
    expect(render('hk-product-card', { product: PROD }, { badge: '<b>B</b>' }).html).toBe(CARD_02.replace('href="/p">', 'href="/p"><b>B</b>'));
    // pass-through attributes go on the root: the wrapper when there are actions
    expect(render('hk-product-card', { product: PROD, class: 'x' }, { actions: '<i></i>' }).html).toMatch(/^<div class="sn-product-card-wrap x"><a class="sn-product-card" href/);
  });
  it('hk-rich-text renders sanitized html and nothing when empty', () => {
    expect(render('hk-rich-text', { html: '<p>Hi <img src=x onerror=alert(1)><a href="javascript:1">x</a></p><script>alert(1)</script>' }).html)
      .toBe('<div class="sn-c1 sn-rich-text"><p>Hi <a rel="nofollow noopener ugc">x</a></p></div>');
    expect(render('hk-rich-text', { html: '<p>x</p>', class: 'lead', id: 'd' }).html).toBe('<div class="sn-c1 sn-rich-text lead" id="d"><p>x</p></div>');
    for (const html of ['', '   ', '<img src=x>', '<script>x</script>', null, undefined, 3, { ar: '<p>x</p>' }]) expect(render('hk-rich-text', { html }).html).toBe('');
    expect(r.get('hk-rich-text')!.props.html!.type).toBe('rich_text');
  });
  it('product grid keeps display:grid and gap when only breakpoint columns are valid (M2)', () => {
    const { css } = render('hk-product-grid', { products: [], columns: { base: 'x', tablet: 2 } });
    expect(css[0]).toBe('.sn-c1{display:grid;gap:16px}');
    expect(css).toContain('@media (max-width:1023px){.sn-c1{grid-template-columns:repeat(2,minmax(0,1fr))}}');
  });
  it('card falls back to a 12px radius instead of printing null (M3)', () => {
    for (const radius of ['abc', null, {}, NaN]) expect(render('hk-card', { radius }).css.join('')).toContain('border-radius:12px;');
    expect(render('hk-card', { radius: 4 }).css.join('')).toContain('border-radius:4px;');
    expect(render('hk-card', { radius: 'abc' }).css.join('')).not.toContain('null');
  });
  it('image and product-card images reject protocol-relative and backslash sources (M4)', () => {
    for (const src of ['//evil.com/a.png', '/\\evil.com/a.png', 'http://x/a.png', 'javascript:x'])
      expect(render('hk-image', { src }).html, src).toBe('');
    for (const url of ['//evil.com/a.png', '/\\evil.com/a.png']) {
      const { html } = render('hk-product-card', { product: { title: 'P', url: '/p', image: { url } } });
      expect(html, url).not.toContain('<img');
    }
    expect(render('hk-product-card', { product: { title: 'P', url: '/p', image: '/a.png' } }).html).toContain('<img src="/a.png"');
  });
  it('button localises store-relative links through ctx.url', () => {
    expect(render('hk-button', { label: 'Shop', href: '/products' }, '', { locale: 'en' }).html).toContain('href="/en/products"');
    expect(render('hk-button', { label: 'Shop', href: '/products' }).html).toBe('<a class="sn-c1 sn-btn sn-btn-solid" href="/products">Shop</a>');
    expect(render('hk-button', { label: 'Shop', href: 'https://x.com/a' }, '', { locale: 'en' }).html).toContain('href="https://x.com/a"');
    expect(render('hk-button', { label: 'Shop', href: '/products' }, '', { url: () => 'javascript:alert(1)' }).html).toContain('href="#"');
    expect(render('hk-button', { label: 'Shop' }, '', { locale: 'en' }).html).toContain('href="#"');
    // input checked before the host resolver: a normalising resolver never sees //evil or /\evil
    const calls: string[] = [];
    const host = (p: string) => { calls.push(p); return new URL(p, 'https://shop.example').href; };
    for (const href of ['//evil.com', '/\\evil.com']) expect(render('hk-button', { label: 'x', href }, '', { url: host }).html, href).toContain('href="#"');
    expect(render('hk-button', { label: 'x', href: 'mailto:a@b.co' }, '', { url: host }).html).toContain('href="mailto:a@b.co"');
    expect(render('hk-button', { label: 'x', href: '/p' }, '', { url: host }).html).toContain('href="https://shop.example/p"');
    expect(calls).toEqual(['/p']);
  });
  it('price: format whole drops .00 and wraps the number in <bdi>; the default is 0.2 markup', () => {
    expect(render('hk-price', { amount: 129000, format: 'whole' }).html).toBe('<span class="sn-c1 sn-price"><span class="sn-now"><bdi>1,290</bdi> ج.م</span></span>');
    expect(render('hk-price', { amount: 129050, compareAt: 150000, format: 'whole' }).html).toBe('<span class="sn-c1 sn-price"><span class="sn-now"><bdi>1,290.50</bdi> ج.م</span> <s class="sn-was"><bdi>1,500</bdi> ج.م</s></span>');
    expect(render('hk-price', { amount: 129000, format: 'whole' }, '', { locale: 'en' }).html).toContain('<span class="sn-now">EGP <bdi>1,290</bdi></span>');
    // the theme default (ctx.money) applies, and a prop overrides it
    expect(render('hk-price', { amount: 129000 }, '', { money: 'whole' }).html).toContain('<bdi>1,290</bdi>');
    expect(render('hk-price', { amount: 129000, format: 'decimal' }, '', { money: 'whole' }).html).toBe('<span class="sn-c1 sn-price"><span class="sn-now">1,290.00 ج.م</span></span>');
    expect(render('hk-price', { amount: 129000, format: 'bogus' }).html).toBe('<span class="sn-c1 sn-price"><span class="sn-now">1,290.00 ج.م</span></span>');
    expect(render('hk-product-card', { product: PROD }, '', { money: 'whole' }).html).toContain('<span class="sn-now"><bdi>10</bdi> ج.م</span> <s class="sn-was"><bdi>12</bdi> ج.م</s>');
  });
  it('formatMoney whole/decimal', () => {
    expect(formatMoney(129000, 'ar', 'EGP', 'whole')).toBe('1,290 ج.م');
    expect(formatMoney(129050, 'ar', 'EGP', 'whole')).toBe('1,290.50 ج.م');
    expect(formatMoney(129000, 'en')).toBe('EGP 1,290.00');
    expect(formatMoney(100, 'en', 'USD', 'whole')).toBe('USD 1');
  });
  describe('responsive images', () => {
    const SET = 'https://cdn.x/a.w400.webp 400w, https://cdn.x/a.w800.webp 800w';
    const SRC = { url: 'https://cdn.x/a.png', srcset: SET };
    it('hk-image prints srcset and sizes (default 100vw) when the image object carries a srcset', () => {
      expect(render('hk-image', { src: SRC, alt: 'a' }).html).toBe(`<img class="sn-c1" src="https://cdn.x/a.png" srcset="${SET}" sizes="100vw" alt="a" loading="lazy" decoding="async">`);
      expect(render('hk-image', { src: SRC, sizes: '(max-width:639px) 100vw, 50vw' }).html).toContain('sizes="(max-width:639px) 100vw, 50vw"');
    });
    it('hk-image drops unsafe srcset candidates and never prints an empty srcset', () => {
      const html = render('hk-image', { src: { url: 'https://cdn.x/a.png', srcset: `javascript:x 400w, ${SET}" onerror="x 900w` } }).html;
      expect(html).not.toContain('javascript');
      expect(html).not.toContain('onerror');
      expect(render('hk-image', { src: { url: 'https://cdn.x/a.png', srcset: 'javascript:x 400w' } }).html).not.toContain('srcset');
    });
    it('hk-image without a srcset is unchanged, sizes is ignored', () => {
      expect(render('hk-image', { src: { url: 'https://cdn.x/a.webp' }, alt: 'k', sizes: '50vw' }).html).toBe('<img class="sn-c1" src="https://cdn.x/a.webp" alt="k" loading="lazy" decoding="async">');
    });
    it('hk-image width and height become attributes (width still caps the CSS)', () => {
      const { html, css } = render('hk-image', { src: 'https://cdn.x/a.webp', width: 640, height: 480 });
      expect(html).toBe('<img class="sn-c1" src="https://cdn.x/a.webp" width="640" height="480" alt="" loading="lazy" decoding="async">');
      expect(css.join('')).toContain('max-width:640px');
      expect(render('hk-image', { src: { url: 'https://cdn.x/a.webp', width: 300, height: 200 } }).html).toContain('width="300" height="200"');
      expect(render('hk-image', { src: 'https://cdn.x/a.webp', width: 'x" onload="y', height: -3 }).html).not.toMatch(/width=|height=|onload/);
    });
    it('product card gets srcset and sizes when the image has a srcset, and is 0.2 byte-identical when it has none', () => {
      expect(render('hk-product-card', { product: { ...PROD, image: SRC } }).html).toBe(CARD_02.replace('src="https://cdn.x/1.webp"', `src="https://cdn.x/a.png" srcset="${SET}" sizes="(max-width:639px) 50vw, 25vw"`));
      expect(render('hk-product-card', { product: { ...PROD, image: { url: 'https://cdn.x/1.webp', srcset: '' } } }).html).toBe(CARD_02);
      expect(render('hk-product-card', { product: PROD }).html).toBe(CARD_02);
    });
  });
});
