import { describe, it, expect } from 'vitest';
import type { TagRenderContext } from '@hekana/sneferu-core';
import { hkContainer, hkSection } from './layout';
import { hkImage } from './content';
import { hkVideo } from './media';
import { hkIllustration } from './illustration';
import { aspectOf, overlayHtml, pictureHtml } from './media-css';

const mk = (dir: 'rtl' | 'ltr' = 'rtl') => {
  const css: string[] = [];
  const once = new Set<string>();
  const c: TagRenderContext = { id: 'c1', css: (r) => css.push(r), cssOnce: (r) => { if (!once.has(r)) { once.add(r); css.push(r); } }, controller: () => {}, data: {}, locale: dir === 'rtl' ? 'ar' : 'en', dir, t: (k) => k, url: (p) => p, renderChildren: () => '<i></i>' };
  return { c, css };
};
const IMG = { url: 'https://cdn.x/a.jpg', srcset: 'https://cdn.x/a-400.jpg 400w, https://cdn.x/a-800.jpg 800w', width: 1600, height: 900 };
const MOB = { url: 'https://cdn.x/m.jpg', srcset: 'https://cdn.x/m-300.jpg 300w', width: 800, height: 1000 };

describe('hk-image', () => {
  it('writes width and height from the image so the page does not shift, with srcset and lazy loading', () => {
    const { c } = mk();
    const html = hkImage.render({ src: IMG, alt: 'A' }, c);
    expect(html).toBe('<img class="sn-c1" src="https://cdn.x/a.jpg" srcset="https://cdn.x/a-400.jpg 400w, https://cdn.x/a-800.jpg 800w" sizes="100vw" width="1600" height="900" alt="A" loading="lazy" decoding="async">');
  });
  it('priority loads first: eager plus fetchpriority', () => {
    const { c } = mk();
    const html = hkImage.render({ src: IMG, priority: true }, c);
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchpriority="high"');
    expect(hkImage.render({ src: IMG, loading: 'eager' }, mk().c)).toContain('fetchpriority="high"');
    expect(hkImage.render({ src: IMG }, mk().c)).not.toContain('fetchpriority');
  });
  it('mobile image makes a picture with a mobile source and its own size', () => {
    const { c, css } = mk();
    const html = hkImage.render({ src: IMG, mobileSrc: MOB }, c);
    expect(html).toContain('<picture class="sn-pic"><source media="(max-width:639px)" srcset="https://cdn.x/m-300.jpg 300w" sizes="100vw" width="800" height="1000"><img class="sn-c1"');
    expect(html.endsWith('</picture>')).toBe(true);
    expect(css).toContain('.sn-pic{display:contents}');
  });
  it('takes an image pair as src', () => {
    const html = hkImage.render({ src: { desktop: 'https://cdn.x/d.jpg', mobile: 'https://cdn.x/m.jpg' } }, mk().c);
    expect(html).toContain('<source media="(max-width:639px)" srcset="https://cdn.x/m.jpg">');
    expect(html).toContain('src="https://cdn.x/d.jpg"');
  });
  it('falls back to the mobile image when only that exists, and drops unsafe sources', () => {
    expect(hkImage.render({ src: { mobile: 'https://cdn.x/m.jpg' } }, mk().c)).toContain('src="https://cdn.x/m.jpg"');
    expect(hkImage.render({ src: 'javascript:alert(1)' }, mk().c)).toBe('');
    expect(hkImage.render({ src: { desktop: 'https://cdn.x/d.jpg', mobile: 'javascript:1' } }, mk().c)).not.toContain('<picture');
  });
  it('focal point, fit and aspect ratio become CSS', () => {
    const { c, css } = mk();
    hkImage.render({ src: IMG, focal: { x: 30, y: 70 }, fit: 'scale-down', aspectRatio: '5/2' }, c);
    expect(css[0]).toBe('.sn-c1{display:block;width:100%;height:auto;object-fit:scale-down;object-position:30% 70%}');
    expect(css).toContain('.sn-c1{aspect-ratio:5/2}');
  });
  it('rejects unsafe fit, focal and ratio values', () => {
    const { c, css } = mk();
    hkImage.render({ src: IMG, focal: { x: 'a);}body{x:y', y: 1 }, fit: 'cover;}body{x:y', aspectRatio: '9;}body' }, c);
    expect(css.join('')).not.toContain('body');
    expect(css[0]).toContain('object-fit:cover');
  });
  it('validates literals', () => {
    expect(hkImage.validate!({ 'aspect-ratio': 'wide' })[0]).toContain('aspect-ratio="wide"');
    expect(hkImage.validate!({ fit: 'stretch' })[0]).toContain('fit="stretch"');
    expect(hkImage.validate!({ 'aspect-ratio': '4:5', fit: 'contain', loading: 'eager' })).toEqual([]);
    expect(aspectOf('16 / 9')).toBe('16/9');
    expect(aspectOf('0/9')).toBeNull();
    expect(aspectOf('auto')).toBeNull();
  });
});

describe('overlays', () => {
  it('colour with opacity mixes in the browser so tokens work', () => {
    const { c, css } = mk();
    expect(overlayHtml(c, { color: 'theme:primary', opacity: 35 })).toBe('<span class="sn-ov sn-c1-ov"></span>');
    expect(css).toEqual(['.sn-c1-ov{background:color-mix(in srgb,var(--hk-color-primary) 35%,transparent)}']);
  });
  it('a scheme overlay carries the scheme class and mixes its background', () => {
    const { c, css } = mk();
    expect(overlayHtml(c, { type: 'scheme', scheme: 'dark', opacity: 50 })).toContain('class="sn-ov sn-c1-ov hk-scheme-dark"');
    expect(css[0]).toBe('.sn-c1-ov{background:color-mix(in srgb,var(--hk-scheme-background,#000) 50%,transparent)}');
  });
  it('gradients follow the reading direction for start and end', () => {
    const g = { type: 'gradient', from: '#000000', to: '#ffffff', fromOpacity: 0, toOpacity: 100, direction: 'to-end' };
    const rtl = mk('rtl'); overlayHtml(rtl.c, g);
    const ltr = mk('ltr'); overlayHtml(ltr.c, g);
    expect(rtl.css[0]).toBe('.sn-c1-ov{background:linear-gradient(to left,color-mix(in srgb,#000000 0%,transparent),#ffffff)}');
    expect(ltr.css[0]).toBe('.sn-c1-ov{background:linear-gradient(to right,color-mix(in srgb,#000000 0%,transparent),#ffffff)}');
    const down = mk('rtl'); overlayHtml(down.c, { ...g, direction: 'to-bottom' });
    expect(down.css[0]).toContain('linear-gradient(to bottom,');
  });
  it('prints nothing for an invalid overlay', () => {
    const { c, css } = mk();
    expect(overlayHtml(c, 'red;}x{')).toBe('');
    expect(overlayHtml(c, undefined)).toBe('');
    expect(css).toEqual([]);
  });
});

describe('section and container backgrounds', () => {
  const bg = { backgroundImage: { desktop: IMG, mobile: MOB }, backgroundFocal: { x: 20, y: 40 }, backgroundOverlay: '#000000', backgroundFit: 'cover' };
  it('puts the picture and overlay in a layer behind the content', () => {
    const { c, css } = mk();
    const html = hkSection.render(bg, c);
    expect(html.startsWith('<section class="sn-c1 sn-has-bg"><div class="sn-bg sn-c1-bg" aria-hidden="true"><picture class="sn-pic">')).toBe(true);
    expect(html).toContain('<span class="sn-ov sn-c1-ov"></span></div><div class="sn-inner"><i></i></div></section>');
    expect(html).toContain('loading="lazy"');
    expect(css.join('')).toContain('.sn-c1-bg img,.sn-c1-bg video{object-fit:cover;object-position:20% 40%}');
    expect(css.join('')).toContain('.sn-bg{position:absolute;inset:0;z-index:-1');
  });
  it('an above-the-fold hero loads its image first', () => {
    const html = hkSection.render({ ...bg, backgroundPriority: true }, mk().c);
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchpriority="high"');
  });
  it('containers take the same props, and nothing changes without them', () => {
    expect(hkContainer.render(bg, mk().c)).toContain('<div class="sn-c1 sn-has-bg"><div class="sn-bg');
    expect(hkSection.render({}, mk().c)).toBe('<section class="sn-c1"><div class="sn-inner"><i></i></div></section>');
    expect(hkContainer.render({}, mk().c)).toBe('<div class="sn-c1"><i></i></div>');
  });
  it('a background video has a poster image and stops for reduced motion', () => {
    const { c, css } = mk();
    const html = hkSection.render({ backgroundVideo: 'https://cdn.x/v.mp4', backgroundPoster: 'https://cdn.x/p.jpg' }, c);
    expect(html).toContain('<img src="https://cdn.x/p.jpg" alt="" loading="lazy" decoding="async"><video src="https://cdn.x/v.mp4" autoplay muted loop playsinline');
    expect(html).toContain('poster="https://cdn.x/p.jpg"');
    expect(css.join('')).toContain('@media (prefers-reduced-motion:reduce){.sn-bg video{display:none}}');
  });
  it('rejects bad video sources and bad literals', () => {
    expect(hkSection.render({ backgroundVideo: 'https://youtu.be/dQw4w9WgXcQ' }, mk().c)).not.toContain('<video');
    expect(hkSection.render({ backgroundVideo: 'javascript:1' }, mk().c)).toBe('<section class="sn-c1"><div class="sn-inner"><i></i></div></section>');
    expect(hkSection.validate!({ 'background-fit': 'stretch' })[0]).toContain('background-fit="stretch"');
  });
  it('is the same in both directions apart from the gradient', () => {
    const run = (d: 'rtl' | 'ltr') => { const m = mk(d); hkSection.render(bg, m.c); return m.css.join('\n'); };
    expect(run('rtl')).toBe(run('ltr'));
    expect(run('rtl')).not.toMatch(/(?:^|[;{ ])(?:left|right|margin-left|margin-right)\s*:/);
  });
});

describe('hk-video background mode', () => {
  it('a muted looping autoplay video with no controls', () => {
    const { c, css } = mk();
    const html = hkVideo.render({ src: 'https://cdn.x/v.mp4', background: true, poster: 'https://cdn.x/p.jpg', overlay: { color: '#000000', opacity: 30 }, focal: { x: 50, y: 20 } }, c);
    expect(html).toContain('class="sn-c1 sn-has-bg sn-bg-video"');
    expect(html).toContain('autoplay muted loop playsinline');
    expect(html).not.toContain('controls');
    expect(html).toContain('aria-hidden="true"');
    expect(css.join('')).toContain('object-position:50% 20%');
    expect(css.join('')).toContain('prefers-reduced-motion:reduce');
  });
  it('only video files; embeds keep working as before', () => {
    expect(hkVideo.render({ src: 'https://youtu.be/dQw4w9WgXcQ', background: true }, mk().c)).toBe('');
    expect(hkVideo.render({ src: 'https://youtu.be/dQw4w9WgXcQ' }, mk().c)).toContain('<iframe');
    expect(hkVideo.validate!({ src: 'https://youtu.be/dQw4w9WgXcQ', background: 'true' })[0]).toContain('video file');
    expect(hkVideo.validate!({ src: 'https://cdn.x/v.mp4', background: 'true' })).toEqual([]);
  });
});

describe('hk-illustration', () => {
  const svg = '<svg viewBox="0 0 10 10"><path d="M0 0L10 10" stroke="currentColor"/><script>x()</script></svg>';
  it('draws sanitised inline SVG, decorative unless labelled', () => {
    const { c, css } = mk();
    const html = hkIllustration.render({ svg, width: 240, color: 'theme:accent' }, c);
    expect(html).toBe('<span class="sn-c1 sn-illustration" aria-hidden="true"><svg viewBox="0 0 10 10" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true"><path d="M0 0L10 10" stroke="currentColor"/></svg></span>');
    expect(css).toContain('.sn-c1{width:240px}');
    expect(css).toContain('.sn-c1{color:var(--hk-color-accent)}');
    expect(hkIllustration.render({ svg, label: 'A shop' }, mk().c)).toContain('role="img" aria-label="A shop"');
  });
  it('falls back to an image file, and prints nothing when there is neither', () => {
    expect(hkIllustration.render({ src: 'https://cdn.x/art.svg', label: 'Art', width: 300 }, mk().c)).toContain('<img class="sn-c1" src="https://cdn.x/art.svg"');
    expect(hkIllustration.render({ svg: '<div>no</div>' }, mk().c)).toBe('');
    expect(hkIllustration.render({}, mk().c)).toBe('');
  });
  it('flags an unusable literal SVG', () => {
    expect(hkIllustration.validate!({ svg: '<div>x</div>' })).toHaveLength(1);
    expect(hkIllustration.validate!({ svg: '<svg viewBox="0 0 1 1"/>' })).toEqual([]);
  });
});

describe('pictureHtml', () => {
  it('returns nothing without a safe image', () => {
    expect(pictureHtml(mk().c, { desktop: undefined, alt: '', cls: 'x', priority: false })).toBe('');
  });
});
