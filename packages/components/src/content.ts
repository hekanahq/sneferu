import { coerceImagePair, coerceImageValue, escapeAttr, escapeText, focalPosition, safeUrl, toStr, type HkTag, type TagRenderContext } from '@hekana/sneferu-core';
import { colorVar, oneOf, px, responsiveCss, safeImageSrc } from './css';
import { passthrough } from './attrs';
import { aspectOf, fitOf, FITS, pictureHtml, RATIOS } from './media-css';
import { sanitizeRichText } from './sanitize';
import { dimAttr, sizesAttr, srcsetOf } from './image-src';
import { tagIcon } from './icon';
import { ICON_NAMES } from './icons';

const L = (ar: string, en: string) => ({ ar, en });
const ed = (ar: string, en: string, group = 'content') => ({ label: L(ar, en), group, insertable: true });
const ALIGN = oneOf(['start', 'center', 'end'] as const);
const LEVEL = oneOf(['h1', 'h2', 'h3', 'h4'] as const);

function textCss(sel: string, p: Record<string, unknown>, css: (r: string) => void, defSize?: number) {
  responsiveCss(sel, 'font-size', p.size ?? defSize, (v) => px(v, 160)).forEach(css);
  const col = colorVar(p.color); if (col) css(`${sel}{color:${col}}`);
  const a = ALIGN(p.align); if (a) css(`${sel}{text-align:${a}}`);
}

export const hkHeading: HkTag = {
  name: 'hk-heading', version: 1, category: 'typography',
  props: {
    text: { type: 'text', label: L('النص', 'Text'), default: '' },
    level: { type: 'select', label: L('المستوى', 'Level'), options: ['h1', 'h2', 'h3', 'h4'], default: 'h2' },
    size: { type: 'number', label: L('الحجم', 'Size'), min: 12, max: 160, responsive: true },
    align: { type: 'select', label: L('المحاذاة', 'Align'), options: ['start', 'center', 'end'] },
    color: { type: 'color', label: L('اللون', 'Colour') },
  },
  allowedParents: '*', allowedChildren: [], responsive: ['size'], bindable: '*', editor: ed('عنوان', 'Heading'),
  render(p, c) {
    const h = LEVEL(p.level) ?? 'h2';
    textCss(`.sn-${c.id}`, p, c.css);
    const x = passthrough(p);
    return `<${h} class="sn-${c.id}${x.cls}"${x.attrs}>${escapeText(toStr(p.text))}</${h}>`;
  },
};

export const hkText: HkTag = {
  name: 'hk-text', version: 1, category: 'typography',
  props: {
    text: { type: 'textarea', label: L('النص', 'Text'), default: '' },
    size: { type: 'number', label: L('الحجم', 'Size'), min: 10, max: 64, responsive: true },
    align: { type: 'select', label: L('المحاذاة', 'Align'), options: ['start', 'center', 'end'] },
    color: { type: 'color', label: L('اللون', 'Colour') },
  },
  allowedParents: '*', allowedChildren: [], responsive: ['size'], bindable: '*', editor: ed('نص', 'Text'),
  render(p, c) { textCss(`.sn-${c.id}`, p, c.css); const x = passthrough(p); return `<p class="sn-${c.id}${x.cls}"${x.attrs}>${escapeText(toStr(p.text))}</p>`; },
};

export const hkImage: HkTag = {
  name: 'hk-image', version: 1, category: 'media',
  props: {
    src: { type: 'image', label: L('الصورة', 'Image') },
    mobileSrc: { type: 'image', label: L('صورة الجوال', 'Mobile image') },
    alt: { type: 'text', label: L('وصف الصورة', 'Alt text'), default: '' },
    width: { type: 'number', label: L('العرض', 'Width'), min: 16, max: 2400 },
    height: { type: 'number', label: L('الارتفاع', 'Height'), min: 16, max: 2400 },
    sizes: { type: 'text', label: L('أحجام الصورة', 'Image sizes'), default: '100vw' },
    aspectRatio: { type: 'select', label: L('النسبة', 'Aspect ratio'), options: [...RATIOS] },
    fit: { type: 'select', label: L('الملاءمة', 'Fit'), options: [...FITS], default: 'cover' },
    focal: { type: 'focal_point', label: L('نقطة التركيز', 'Focal point') },
    priority: { type: 'boolean', label: L('صورة أعلى الصفحة (تحميل فوري)', 'Above the fold (load first)'), default: false },
    loading: { type: 'select', label: L('التحميل', 'Loading'), options: ['lazy', 'eager'], default: 'lazy' },
    radius: { type: 'number', label: L('استدارة', 'Radius'), min: 0, max: 200 },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', editor: ed('صورة', 'Image', 'media'),
  validate: (l) => [
    ...(l['aspect-ratio'] !== undefined && !l['aspect-ratio'].includes('{') && aspectOf(l['aspect-ratio']) === null ? [`aspect-ratio="${l['aspect-ratio'].slice(0, 20)}" must be a ratio such as 16/9 or 4:5`] : []),
    ...(l.fit !== undefined && !l.fit.includes('{') && !(FITS as readonly string[]).includes(l.fit) ? [`fit="${l.fit.slice(0, 20)}" is not one of ${FITS.join(', ')}`] : []),
    ...(l.loading !== undefined && !l.loading.includes('{') && l.loading !== 'lazy' && l.loading !== 'eager' ? [`loading="${l.loading.slice(0, 20)}" is not one of lazy, eager`] : []),
  ],
  render(p, c) {
    const pair = coerceImagePair(p.src);
    const mobile = p.mobileSrc !== undefined ? coerceImageValue(p.mobileSrc) : pair?.mobile;
    const s = `.sn-${c.id}`;
    const pos = focalPosition(p.focal);
    c.css(`${s}{display:block;width:100%;height:auto;object-fit:${fitOf(p.fit)}${pos ? `;object-position:${pos}` : ''}}`);
    const ar = aspectOf(p.aspectRatio); if (ar) c.css(`${s}{aspect-ratio:${ar}}`);
    const w = px(p.width, 2400); if (w) c.css(`${s}{max-width:${w}}`);
    const r = px(p.radius, 200); if (r) c.css(`${s}{border-radius:${r}}`);
    const x = passthrough(p);
    return pictureHtml(c, { desktop: pair?.desktop, mobile, alt: toStr(p.alt), cls: `sn-${c.id}${x.cls}`, attrs: x.attrs, sizes: p.sizes, priority: p.priority === true || p.loading === 'eager', width: p.width, height: p.height });
  },
};

/**
 * A merchant link through the page's resolver (locale prefix on store paths); always safe.
 * The input is checked first and only store-relative paths reach ctx.url; its result is checked again.
 */
export const link = (c: TagRenderContext, href: unknown): string => {
  const s = safeUrl(toStr(href));
  if (s === '#' || !s.startsWith('/') || typeof c.url !== 'function') return s;
  try {
    const out = c.url(s);
    return typeof out === 'string' ? safeUrl(out) : '#';
  } catch {
    return '#';
  }
};

const VARIANT = oneOf(['solid', 'outline', 'ghost'] as const);
export const hkButton: HkTag = {
  name: 'hk-button', version: 1, category: 'ui',
  props: {
    label: { type: 'text', label: L('النص', 'Label'), default: '' },
    href: { type: 'link', label: L('الرابط', 'Link'), default: '#' },
    variant: { type: 'select', label: L('النمط', 'Style'), options: ['solid', 'outline', 'ghost'], default: 'solid' },
    size: { type: 'select', label: L('الحجم', 'Size'), options: ['sm', 'md', 'lg'], default: 'md' },
    icon: { type: 'select', label: L('أيقونة', 'Icon'), options: ICON_NAMES },
    iconPosition: { type: 'select', label: L('مكان الأيقونة', 'Icon position'), options: ['start', 'end'], default: 'start' },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', editor: ed('زر', 'Button', 'ui'),
  render(p, c) {
    const v = VARIANT(p.variant) ?? 'solid';
    const x = passthrough(p);
    const label = escapeText(toStr(p.label));
    // decorative: the label names the button
    const icon = tagIcon(c, p.icon, 20, 2);
    if (icon) c.css(`.sn-${c.id}{display:inline-flex;align-items:center;gap:.5em}`);
    const body = icon === '' ? label : p.iconPosition === 'end' ? `${label}${icon}` : `${icon}${label}`;
    return `<a class="sn-${c.id} sn-btn sn-btn-${v}${x.cls}"${x.attrs} href="${escapeAttr(link(c, p.href))}">${body}</a>`;
  },
};

const SHADOW: Record<string, string> = { sm: '0 1px 3px rgba(0,0,0,.12)', md: '0 6px 16px rgba(0,0,0,.16)', lg: '0 16px 40px rgba(0,0,0,.22)' };
export const hkCard: HkTag = {
  name: 'hk-card', version: 1, category: 'ui',
  props: {
    background: { type: 'color', label: L('الخلفية', 'Background') },
    radius: { type: 'number', label: L('استدارة', 'Radius'), min: 0, max: 64, default: 12 },
    padding: { type: 'number', label: L('الحشو', 'Padding'), min: 0, max: 96, default: 16, responsive: true },
    border: { type: 'boolean', label: L('حد', 'Border'), default: false },
    shadow: { type: 'select', label: L('ظل', 'Shadow'), options: ['none', 'sm', 'md', 'lg'], default: 'none' },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['padding'], bindable: '*', editor: ed('بطاقة', 'Card', 'ui'),
  render(p, c) {
    const s = `.sn-${c.id}`;
    const bg = colorVar(p.background); if (bg) c.css(`${s}{background:${bg}}`);
    c.css(`${s}{border-radius:${px(p.radius ?? 12, 64) ?? '12px'};position:relative;overflow:hidden}`);
    responsiveCss(s, 'padding', p.padding ?? 16, (v) => px(v, 96)).forEach(c.css);
    if (p.border === true) c.css(`${s}{border:1px solid color-mix(in srgb,var(--hk-color-text) 14%,transparent)}`);
    const sh = typeof p.shadow === 'string' ? SHADOW[p.shadow] : undefined; if (sh) c.css(`${s}{box-shadow:${sh}}`);
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-card${x.cls}"${x.attrs}>${c.renderChildren()}</div>`;
  },
};

const TONE = oneOf(['accent', 'neutral', 'success', 'warning'] as const);
export const hkBadge: HkTag = {
  name: 'hk-badge', version: 1, category: 'typography',
  props: { text: { type: 'text', label: L('النص', 'Text') }, tone: { type: 'select', label: L('اللون', 'Tone'), options: ['accent', 'neutral', 'success', 'warning'], default: 'accent' } },
  allowedParents: '*', allowedChildren: ['#text'], responsive: [], bindable: '*', editor: ed('شارة', 'Badge'),
  render(p, c) {
    const body = p.text !== undefined ? escapeText(toStr(p.text)) : c.renderChildren();
    const x = passthrough(p);
    return `<span class="sn-${c.id} sn-badge sn-badge-${TONE(p.tone) ?? 'accent'}${x.cls}"${x.attrs}>${body}</span>`;
  },
};

/** HTML from data (a product description, a rich_text setting), through the rich text sanitiser. */
export const hkRichText: HkTag = {
  name: 'hk-rich-text', version: 1, category: 'typography',
  props: { html: { type: 'rich_text', label: L('النص المنسق', 'Rich text'), default: '' } },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', editor: ed('نص منسق', 'Rich text'),
  render(p, c) {
    const body = typeof p.html === 'string' ? sanitizeRichText(p.html) : '';
    if (body.trim() === '') return '';
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-rich-text${x.cls}"${x.attrs}>${body}</div>`;
  },
};
