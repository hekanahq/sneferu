import { escapeAttr, jsonAttr, toStr, type HkTag } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { px, responsiveCss } from './css';
import { tagIcon } from './icon';
import { str } from './strings';

const L = (ar: string, en: string) => ({ ar, en });

/** The words `hk-carousel` prints; a theme's locale files can override each key. */
export const CAROUSEL_STRINGS: Record<string, { ar: string; en: string }> = {
  carousel_label: L('عرض شرائح', 'Carousel'),
  carousel_previous: L('الشريحة السابقة', 'Previous slide'),
  carousel_next: L('الشريحة التالية', 'Next slide'),
  carousel_slide: L('شريحة', 'Slide'),
  carousel_pause: L('إيقاف الحركة', 'Pause'),
  carousel_play: L('تشغيل الحركة', 'Play'),
};

const perView = (v: unknown): string | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 8 ? String(n) : null;
};

export const CAROUSEL_CSS = [
  '.sn-carousel{position:relative}',
  '.sn-carousel-track{display:flex;gap:var(--sn-gap,16px);overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scroll-behavior:smooth;scrollbar-width:none}',
  '.sn-carousel-track::-webkit-scrollbar{display:none}',
  '.sn-carousel-track>*{flex:0 0 calc((100% - (var(--sn-per,1) - 1) * var(--sn-gap,16px)) / var(--sn-per,1));min-width:0;scroll-snap-align:start}',
  '.sn-carousel-track:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
  '.sn-carousel-bar{display:flex;align-items:center;justify-content:center;gap:var(--hk-space-2,8px);margin-block-start:var(--hk-space-2,8px)}',
  '.sn-carousel-bar[hidden],.sn-carousel-bar [hidden]{display:none}',
  '.sn-carousel-bar button{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:0;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}',
  '.sn-carousel-bar button:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
  '.sn-carousel-dots{display:flex;flex-wrap:wrap;justify-content:center}',
  '.sn-carousel-dots button::before{content:"";inline-size:10px;block-size:10px;border-radius:50%;background:currentColor;opacity:.3}',
  '.sn-carousel-dots button[aria-current=true]::before{opacity:1}',
  '.sn-carousel .sn-when-paused,.sn-carousel.sn-paused .sn-when-playing{display:none}',
  '.sn-carousel.sn-paused .sn-when-paused{display:inline}',
  '@media (prefers-reduced-motion:reduce){.sn-carousel-track{scroll-behavior:auto}}',
].join('');

/**
 * A row of slides: each child is one slide. Without the platform script it is a swipeable,
 * scroll-snapping row that the keyboard can scroll; the script adds previous and next buttons, one
 * dot per slide and, when asked, autoplay with a pause button. Autoplay pauses while the pointer or
 * focus is inside, and never starts for a shopper who asked for reduced motion.
 */
export const hkCarousel: HkTag = {
  name: 'hk-carousel', version: 1, category: 'layout',
  props: {
    label: { type: 'text', label: L('الوصف لقارئ الشاشة', 'Label for screen readers'), maxLength: 120, default: '' },
    perView: { type: 'range', label: L('الشرائح الظاهرة', 'Slides in view'), min: 1, max: 8, default: 1, responsive: true },
    gap: { type: 'number', label: L('المسافة', 'Gap'), min: 0, max: 160, default: 16, responsive: true },
    arrows: { type: 'boolean', label: L('أسهم', 'Arrows'), default: true },
    dots: { type: 'boolean', label: L('نقاط', 'Dots'), default: true },
    autoplay: { type: 'boolean', label: L('تشغيل تلقائي', 'Autoplay'), default: false },
    interval: { type: 'number', label: L('ثواني لكل شريحة', 'Seconds per slide'), min: 2, max: 15, default: 5 },
    loop: { type: 'boolean', label: L('الرجوع للبداية بعد آخر شريحة', 'Go back to the start after the last slide'), default: true },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['perView', 'gap'], bindable: '*', controller: 'carousel',
  strings: CAROUSEL_STRINGS,
  editor: { label: L('عرض شرائح', 'Carousel'), group: 'layout', insertable: true },
  a11y: { labelProp: 'label' },
  render(p, c) {
    const s = `.sn-${c.id}`;
    (c.cssOnce ?? c.css)(CAROUSEL_CSS);
    responsiveCss(s, '--sn-per', p.perView ?? 1, perView).forEach(c.css);
    responsiveCss(s, '--sn-gap', p.gap ?? 16, (v) => px(v, 160)).forEach(c.css);
    const t = (k: string) => str(c, k, CAROUSEL_STRINGS);
    const label = toStr(p.label).trim().slice(0, 120) || t('carousel_label');
    const n = Number(p.interval);
    const interval = Number.isFinite(n) ? Math.min(15, Math.max(2, Math.round(n))) : 5;
    const arrows = p.arrows !== false;
    const dots = p.dots !== false;
    const autoplay = p.autoplay === true;
    const config = { loop: p.loop !== false, autoplay, interval: interval * 1000, slide: t('carousel_slide'), pause: t('carousel_pause'), play: t('carousel_play') };
    const btn = (attr: string, icon: string, text: string) =>
      `<button type="button" ${attr} aria-label="${escapeAttr(text)}">${icon}</button>`;
    const bar = arrows || dots || autoplay
      ? `<div class="sn-carousel-bar" hidden>`
        + (arrows ? btn('data-hk-prev', tagIcon(c, 'chevron-left', 20, 2), t('carousel_previous')) : '')
        + (dots ? '<div class="sn-carousel-dots" data-hk-dots></div>' : '')
        + (arrows ? btn('data-hk-next', tagIcon(c, 'chevron-right', 20, 2), t('carousel_next')) : '')
        + (autoplay ? btn('data-hk-pause', tagIcon(c, 'pause', 20, 2, undefined, { cls: ' sn-when-playing' }) + tagIcon(c, 'play', 20, 2, undefined, { cls: ' sn-when-paused' }), t('carousel_pause')) : '')
        + '</div>'
      : '';
    const x = passthrough(p, true);
    return `<section class="sn-${c.id} sn-carousel${x.cls}"${x.attrs} aria-roledescription="${escapeAttr(t('carousel_label'))}" aria-label="${escapeAttr(label)}" data-hk-controller="carousel" data-hk-config="${jsonAttr(config)}">`
      + `<div class="sn-carousel-track" tabindex="0">${c.renderChildren()}</div>`
      + bar
      + '</section>';
  },
};
