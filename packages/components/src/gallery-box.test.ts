import { describe, it, expect } from 'vitest';
import { GALLERY_CSS, GALLERY_VIDEO_CSS, LIGHTBOX_CSS } from './gallery';

const rules = (css: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));

describe('product photos sit whole inside a rounded box', () => {
  const added = rules(GALLERY_CSS).filter((r) => r.sel.includes(':where('));
  it('every new rule has zero specificity, so a theme rule always wins', () => {
    expect(added.length).toBeGreaterThanOrEqual(5);
    for (const r of added) expect(r.sel.replace(/@media[^{]*\{?/g, '').replace(/:where\([^()]*(\([^()]*\))?[^()]*\)/g, '').trim()).toBe('');
  });
  it('rounds and clips the box, 16px unless the merchant chose a radius', () => {
    expect(GALLERY_CSS).toContain(':where(.sn-gallery-slide){border-radius:var(--hk-radius-chosen,16px);overflow:hidden}');
  });
  it('limits the height without cropping, never covering', () => {
    expect(GALLERY_CSS).toContain('max-height:min(680px,max(82vh,48vw));object-fit:contain}');
    expect(GALLERY_CSS).toContain('@media (max-width:899px) and (orientation:portrait){:where(.sn-gallery-slide) :where(img){max-height:max(58vh,100vw)}}');
    expect(GALLERY_CSS).not.toContain('object-fit:cover');
  });
  it('paints a faint neutral ground that follows the page, over a theme\'s one-class soft rule', () => {
    expect(GALLERY_CSS).toContain('.sn-gallery-slide img{background:rgb(127 127 127/.1)}');
    expect(GALLERY_VIDEO_CSS).toContain('object-fit:contain;background:rgb(127 127 127/.1)}');
    expect(GALLERY_CSS).not.toContain('--hk-color-soft,');
  });
  it('never stretches an image that has no resized versions', () => {
    expect(GALLERY_CSS).toContain(':where(img:not([srcset])){object-fit:scale-down}');
  });
  it('leaves the full-screen view and the thumbnails alone', () => {
    for (const r of added) expect(r.sel).not.toMatch(/lightbox|thumb/);
    expect(LIGHTBOX_CSS).not.toMatch(/--hk-radius-chosen|min\(680px/);
    expect(GALLERY_VIDEO_CSS).toContain(':where(video){max-height:min(680px,max(82vh,48vw))');
    expect(GALLERY_VIDEO_CSS).not.toContain('border-radius:var(--hk-radius,0)');
  });
});
