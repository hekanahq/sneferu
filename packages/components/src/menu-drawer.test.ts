import { describe, it, expect } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry } from './index';

const r = createDefaultRegistry();
const render = (tag: string, props: Record<string, unknown>, locale: 'ar' | 'en' = 'en', kids = '<a href="/shop">Shop</a>') => {
  const css: string[] = [];
  const c: TagRenderContext = { id: 'c1', css: (x) => css.push(x), controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => k, renderChildren: () => kids, url: (p) => defaultUrl(p, locale) };
  return { html: r.get(tag)!.render(props, c), css: css.join('\n') };
};

describe('hk-menu-drawer', () => {
  it('prints a labelled menu button that controls a modal panel holding the children', () => {
    const { html, css } = render('hk-menu-drawer', {});
    expect(html).toMatch(/^<div class="sn-c1 sn-menu-drawer" data-hk-controller="menu-drawer"><button type="button" class="sn-menu-toggle" aria-haspopup="dialog" aria-expanded="false" aria-controls="c1-menu" aria-label="Menu"><svg class="sn-icon"/);
    expect(html).toContain('<dialog id="c1-menu" class="sn-menu-panel" aria-label="Menu"><div class="sn-menu-head"><h2 class="sn-menu-title">Menu</h2><button type="button" class="sn-menu-close" data-hk-close aria-label="Close">');
    expect(html).toContain('<div class="sn-menu-body"><a href="/shop">Shop</a></div></dialog></div>');
    expect(css).toContain('@media (min-width:1024px){.sn-c1 .sn-menu-toggle{display:none}}');
    expect(css).toContain('min-width:44px;min-height:44px');
    expect(css).toContain('inset-inline-start:0');
  });
  it('speaks Arabic, opens from the end edge, shows its label and can show on every width', () => {
    const { html, css } = render('hk-menu-drawer', { side: 'end', showOn: 'always', showLabel: true, title: 'تصفح <المتجر>' }, 'ar');
    expect(html).toContain('sn-menu-drawer sn-menu-end');
    expect(html).toContain('<span>القائمة</span>');
    expect(html).not.toContain('aria-label="القائمة"');
    expect(html).toContain('<h2 class="sn-menu-title">تصفح &lt;المتجر&gt;</h2>');
    expect(html).toContain('aria-label="إغلاق"');
    expect(css).not.toContain('.sn-menu-toggle{display:none}');
    expect(render('hk-menu-drawer', { showOn: 'mobile' }).css).toContain('@media (min-width:640px){.sn-c1 .sn-menu-toggle{display:none}}');
    expect(render('hk-menu-drawer', { showOn: 'bogus', side: 'up' }).html).not.toContain('sn-menu-end');
  });
});

describe('hk-product-gallery zoom', () => {
  const product = { id: 'p1', title: 'Mug "A"', images: [{ url: 'https://cdn.x/1.webp', alt: 'Front' }, { url: 'https://cdn.x/2.webp' }] };
  it('wraps each slide in a link to the full image and adds a full-screen view', () => {
    const { html, css } = render('hk-product-gallery', { product, zoom: true });
    expect(html).toContain('<a class="sn-gallery-zoom" href="https://cdn.x/1.webp" data-hk-zoom="0" aria-label="Zoom image 1"><img src="https://cdn.x/1.webp"');
    expect(html).toContain('<dialog class="sn-lightbox" data-hk-lightbox aria-label="Mug &quot;A&quot;">');
    expect(html).toContain('data-hk-zoom-toggle aria-pressed="false" aria-label="Zoom"');
    expect(html).toContain('data-hk-close aria-label="Close"');
    expect(html).toContain('<div class="sn-lightbox-stage"><img src="https://cdn.x/1.webp" alt="" loading="lazy" decoding="async"></div>');
    expect(html).toContain('class="sn-lightbox-prev" data-hk-prev aria-label="Previous image"');
    expect(html).toContain('class="sn-lightbox-next" data-hk-next aria-label="Next image"');
    expect(css).toContain('.sn-lightbox-stage.sn-zoomed img');
    expect(css).toContain('min-width:44px;min-height:44px');
  });
  it('has no arrows for one image, and stays as before without zoom', () => {
    expect(render('hk-product-gallery', { product: { ...product, images: [product.images[0]] }, zoom: true }).html).not.toContain('data-hk-prev');
    const plain = render('hk-product-gallery', { product });
    expect(plain.html).not.toContain('sn-lightbox');
    expect(plain.html).not.toContain('data-hk-zoom');
    expect(plain.css).not.toContain('sn-lightbox');
  });
  it('mirrors the arrows on a right-to-left page', () => {
    expect(render('hk-product-gallery', { product, zoom: true }, 'ar').html).toContain('aria-label="الصورة التالية"><svg class="sn-icon sn-flip"');
  });
});
