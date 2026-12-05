import { coerceImagePair, coerceOverlay, escapeAttr, focalPosition, parseVideoUrl, toStr, tokenVar, type Overlay, type TagRenderContext } from '@hekana/sneferu-core';
import { BP_MEDIA, colorVar, safeImageSrc } from './css';
import { dimAttr, sizesAttr, srcsetOf } from './image-src';

/**
 * Shared media rendering: responsive `<picture>`, focal point, object-fit, aspect ratio,
 * colour/scheme/gradient overlays, and the backdrop layer behind a section or container
 * (image, mobile image, background video with a poster, overlay). All CSS, no JavaScript.
 */

export const FITS = ['cover', 'contain', 'fill', 'none', 'scale-down'] as const;
export const RATIOS = ['1/1', '5/4', '4/3', '3/2', '2/1', '16/9', '21/9', '4/5', '3/4', '2/3', '9/16'] as const;
export const RATIO_PATTERN = /^(\d{1,2})\s*[/:]\s*(\d{1,2})$/;

export const fitOf = (v: unknown, def: (typeof FITS)[number] = 'cover'): string => (typeof v === 'string' && (FITS as readonly string[]).includes(v) ? v : def);

/** A preset (`16/9`) or any `W/H` (or `W:H`) of one or two digits; `auto` and anything else is no ratio. */
export function aspectOf(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = RATIO_PATTERN.exec(v.trim());
  if (!m || Number(m[1]) < 1 || Number(m[2]) < 1) return null;
  return `${Number(m[1])}/${Number(m[2])}`;
}

const isObj = (r: unknown): r is Record<string, unknown> => typeof r === 'object' && r !== null;
export const imageUrl = (v: unknown): string => (typeof v === 'string' ? v.trim() : isObj(v) ? toStr(v.url).trim() : '');

/** `(max-width:639px)`, the mobile breakpoint as the `media` of a `<source>`. */
export const MOBILE_MEDIA = BP_MEDIA.mobile.replace(/^@media /, '');

export const BACKDROP_CSS = [
  '.sn-has-bg{position:relative;isolation:isolate}',
  '.sn-bg{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none}',
  '.sn-bg picture{display:contents}',
  '.sn-bg img,.sn-bg video{position:absolute;inset:0;width:100%;height:100%}',
  '.sn-ov{position:absolute;inset:0}',
  '@media (prefers-reduced-motion:reduce){.sn-bg video{display:none}}',
].join('');
export const PICTURE_CSS = '.sn-pic{display:contents}';

export interface PictureInput {
  desktop: unknown;
  mobile?: unknown;
  alt: string;
  cls: string;
  attrs?: string;
  sizes?: unknown;
  /** Above the fold: load now and ask for it first. */
  priority: boolean;
  width?: unknown;
  height?: unknown;
}

const dims = (ref: unknown, w?: unknown, h?: unknown): string => {
  const dw = dimAttr(w) || (isObj(ref) ? dimAttr(ref.width) : '');
  const dh = dimAttr(h) || (isObj(ref) ? dimAttr(ref.height) : '');
  return `${dw ? ` width="${dw}"` : ''}${dh ? ` height="${dh}"` : ''}`;
};

/** The `<img>`, or a `<picture>` with a mobile `<source>`. Empty when no image is safe. */
export function pictureHtml(c: TagRenderContext, o: PictureInput): string {
  const main = safeImageSrc(imageUrl(o.desktop)) ? o.desktop : safeImageSrc(imageUrl(o.mobile)) ? o.mobile : undefined;
  if (main === undefined) return '';
  const url = imageUrl(main);
  const set = srcsetOf(main);
  const sizes = escapeAttr(sizesAttr(o.sizes));
  const img = `<img${o.cls ? ` class="${o.cls}"` : ''}${o.attrs ?? ''} src="${escapeAttr(url)}"${set === '' ? '' : ` srcset="${escapeAttr(set)}" sizes="${sizes}"`}${dims(main, o.width, o.height)} alt="${escapeAttr(o.alt)}" loading="${o.priority ? 'eager' : 'lazy'}" decoding="async"${o.priority ? ' fetchpriority="high"' : ''}>`;
  const m = o.mobile !== undefined && main !== o.mobile && safeImageSrc(imageUrl(o.mobile)) ? o.mobile : undefined;
  if (m === undefined) return img;
  (c.cssOnce ?? c.css)(PICTURE_CSS);
  const mset = srcsetOf(m);
  const source = `<source media="${MOBILE_MEDIA}" srcset="${escapeAttr(mset === '' ? imageUrl(m) : mset)}"${mset === '' ? '' : ` sizes="${sizes}"`}${dims(m)}>`;
  return `<picture class="sn-pic">${source}${img}</picture>`;
}

const overlayColor = (v: string | undefined): string | null => (v === undefined ? null : colorVar(v) ?? (/^colors\.[a-z][a-z0-9-]*$/.test(v) ? tokenVar(v) ?? null : null));
const mix = (color: string, pct: number): string => (pct >= 100 ? color : `color-mix(in srgb,${color} ${pct}%,transparent)`);

const TO: Record<string, [string, string]> = { 'to-bottom': ['to bottom', 'to bottom'], 'to-top': ['to top', 'to top'], 'to-end': ['to right', 'to left'], 'to-start': ['to left', 'to right'] };

/** The overlay layer: `<span class="sn-ov sn-<id>-ov">` and its CSS; empty for no overlay. */
export function overlayHtml(c: TagRenderContext, raw: unknown): string {
  const o: Overlay | undefined = coerceOverlay(raw);
  if (!o) return '';
  const sel = `.sn-${c.id}-ov`;
  let cls = `sn-ov sn-${c.id}-ov`;
  let bg: string | null = null;
  if (o.type === 'color') { const col = overlayColor(o.color); bg = col ? mix(col, o.opacity ?? 40) : null; }
  else if (o.type === 'scheme') { cls += ` hk-scheme-${o.scheme}`; bg = mix('var(--hk-scheme-background,#000)', o.opacity ?? 40); }
  else {
    const from = overlayColor(o.from), to = overlayColor(o.to);
    const dir = TO[o.direction ?? 'to-bottom']![c.dir === 'rtl' ? 1 : 0];
    bg = from && to ? `linear-gradient(${dir},${mix(from, o.fromOpacity ?? 0)},${mix(to, o.toOpacity ?? 60)})` : null;
  }
  if (!bg) return '';
  c.css(`${sel}{background:${bg}}`);
  return `<span class="${cls}"></span>`;
}

/** A muted, looping, autoplaying background `<video>` with its poster as a plain image beneath it. */
export function backgroundVideoHtml(src: unknown, poster: unknown): string {
  const v = parseVideoUrl(src);
  if (!v || v.provider !== 'file' || !safeImageSrc(v.url)) return '';
  const p = imageUrl(poster);
  const img = p !== '' && safeImageSrc(p) ? `<img src="${escapeAttr(p)}" alt="" loading="lazy" decoding="async">` : '';
  const posterAttr = p !== '' && safeImageSrc(p) ? ` poster="${escapeAttr(p)}"` : '';
  return `${img}<video src="${escapeAttr(v.url)}" autoplay muted loop playsinline preload="metadata" disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"${posterAttr}></video>`;
}

export interface BackdropProps {
  image?: unknown;
  focal?: unknown;
  fit?: unknown;
  overlay?: unknown;
  video?: unknown;
  poster?: unknown;
  priority?: unknown;
}

/**
 * The layer behind an element's content. Empty when there is no image, video or overlay.
 * The element must carry `sn-has-bg`; the layer sits under its content and over its own background colour.
 */
export function backdropHtml(c: TagRenderContext, b: BackdropProps): string {
  const pair = coerceImagePair(b.image);
  const pic = pair ? pictureHtml(c, { desktop: pair.desktop, mobile: pair.mobile, alt: '', cls: '', sizes: '100vw', priority: b.priority === true }) : '';
  const video = backgroundVideoHtml(b.video, b.poster);
  const overlay = overlayHtml(c, b.overlay);
  if (pic === '' && video === '' && overlay === '') return '';
  (c.cssOnce ?? c.css)(BACKDROP_CSS);
  const pos = focalPosition(b.focal);
  c.css(`.sn-${c.id}-bg img,.sn-${c.id}-bg video{object-fit:${fitOf(b.fit)}${pos ? `;object-position:${pos}` : ''}}`);
  return `<div class="sn-bg sn-${c.id}-bg" aria-hidden="true">${pic}${video}${overlay}</div>`;
}

