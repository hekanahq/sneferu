import { describe, it, expect } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry } from './index';

const r = createDefaultRegistry();
const render = (props: Record<string, unknown>, locale: 'ar' | 'en' = 'en') => {
  const css: string[] = [];
  const c: TagRenderContext = { id: 'c1', css: (x) => css.push(x), controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => k, renderChildren: () => '<div>A</div><div>B</div>', url: (p) => defaultUrl(p, locale) };
  return { html: r.get('hk-carousel')!.render(props, c), css: css.join('\n') };
};

describe('hk-carousel', () => {
  it('wraps its children in a focusable scroll-snap track with a hidden button bar', () => {
    const { html, css } = render({ label: 'Our "brands"' });
    expect(html).toMatch(/^<section class="sn-c1 sn-carousel" aria-roledescription="Carousel" aria-label="Our &quot;brands&quot;" data-hk-controller="carousel" data-hk-config="[^"]+"><div class="sn-carousel-track" tabindex="0"><div>A<\/div><div>B<\/div><\/div><div class="sn-carousel-bar" hidden>/);
    expect(html).toContain('<button type="button" data-hk-prev aria-label="Previous slide"><svg class="sn-icon"');
    expect(html).toContain('<div class="sn-carousel-dots" data-hk-dots></div>');
    expect(html).toContain('data-hk-next aria-label="Next slide"');
    expect(html).not.toContain('data-hk-pause');
    expect(css).toContain('scroll-snap-type:x mandatory');
    expect(css).toContain('.sn-c1{--sn-per:1}');
    expect(css).toContain('.sn-c1{--sn-gap:16px}');
    expect(css).toContain('prefers-reduced-motion');
  });
  it('sets slides in view and gap per breakpoint, and clamps the autoplay interval', () => {
    const { html, css } = render({ perView: { base: 4, mobile: 2 }, gap: 0, autoplay: true, interval: 99, loop: false }, 'ar');
    expect(css).toContain('.sn-c1{--sn-per:4}');
    expect(css).toMatch(/@media[^{]+\{\.sn-c1\{--sn-per:2\}\}/);
    expect(css).toContain('.sn-c1{--sn-gap:0px}');
    expect(html).toContain('&quot;interval&quot;:15000');
    expect(html).toContain('&quot;loop&quot;:false');
    expect(html).toContain('data-hk-pause aria-label="إيقاف الحركة"');
    expect(html).toContain('sn-icon sn-flip');
    expect(render({ perView: 9 }).css).not.toContain('--sn-per:9');
  });
  it('prints no bar when every control is off', () => {
    expect(render({ arrows: false, dots: false }).html).not.toContain('sn-carousel-bar');
  });
});
