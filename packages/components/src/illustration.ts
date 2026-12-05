import { escapeAttr, toStr, type HkTag } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { colorVar, px } from './css';
import { pictureHtml } from './media-css';
import { sanitizeSvg } from './svg-sanitize';

const L = (ar: string, en: string) => ({ ar, en });
const CSS = '.sn-illustration{display:inline-block;max-width:100%;line-height:0}.sn-illustration>svg{display:block;width:100%;height:auto}';

/**
 * A theme's own artwork. `svg` is inline SVG markup (a setting default, or a merchant's paste) that is
 * rebuilt through an allow-list; `src` is an image file in the theme's assets. Either one is drawn at
 * `width`, in the surrounding text colour when the SVG uses `currentColor`.
 */
export const hkIllustration: HkTag = {
  name: 'hk-illustration', version: 1, category: 'media',
  props: {
    svg: { type: 'textarea', label: L('كود SVG', 'SVG markup'), maxLength: 40000 },
    src: { type: 'image', label: L('ملف الصورة', 'Image file') },
    label: { type: 'text', label: L('وصف للقارئ (اتركه فارغاً إن كانت زخرفة)', 'Label for screen readers (leave empty if decorative)'), maxLength: 160, default: '' },
    width: { type: 'number', label: L('العرض', 'Width'), min: 16, max: 1600 },
    height: { type: 'number', label: L('الارتفاع (للصورة)', 'Height (image file)'), min: 16, max: 1600 },
    color: { type: 'color', label: L('اللون (currentColor)', 'Colour (currentColor)') },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', editor: { label: L('رسم توضيحي', 'Illustration'), group: 'media', insertable: true },
  validate: (l) => (l.svg !== undefined && !l.svg.includes('{') && sanitizeSvg(l.svg) === null ? ['svg is not a usable SVG: it needs a single <svg> root with a viewBox (or width and height), well-formed, under 40,000 characters'] : []),
  render(p, c) {
    const s = `.sn-${c.id}`;
    const label = toStr(p.label).trim();
    const w = px(p.width, 1600);
    const col = colorVar(p.color);
    const x = passthrough(p);
    const a11y = label === '' ? ' aria-hidden="true"' : ` role="img" aria-label="${escapeAttr(label)}"`;
    const svg = typeof p.svg === 'string' && p.svg.trim() !== '' ? sanitizeSvg(p.svg) : null;
    if (svg !== null) {
      (c.cssOnce ?? c.css)(CSS);
      if (w) c.css(`${s}{width:${w}}`);
      if (col) c.css(`${s}{color:${col}}`);
      return `<span class="sn-${c.id} sn-illustration${x.cls}"${x.attrs}${a11y}>${svg}</span>`;
    }
    if (w) c.css(`${s}{width:100%;max-width:${w};height:auto}`);
    return pictureHtml(c, { desktop: p.src, alt: label, cls: `sn-${c.id}${x.cls}`, attrs: x.attrs, priority: false, width: p.width, height: p.height });
  },
};
