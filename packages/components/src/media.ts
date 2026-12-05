import { escapeAttr, escapeText, parseVideoUrl, toStr, type HkTag, type TagRenderContext } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { backdropHtml } from './media-css';
import { oneOf, safeImageSrc } from './css';
import { str } from './strings';

const L = (ar: string, en: string) => ({ ar, en });

/** The words `hk-video` and `hk-map` print themselves; a theme's locale files can override each key. */
export const MEDIA_STRINGS: Record<string, { ar: string; en: string }> = {
  video_title: L('فيديو', 'Video'),
  map_title: L('خريطة', 'Map'),
  map_open: L('افتح في الخرائط', 'Open in maps'),
};

export const ASPECTS = ['16:9', '4:3', '1:1', '9:16', '21:9'] as const;
const ASPECT = oneOf(ASPECTS);
const ratio = (v: unknown, fallback: (typeof ASPECTS)[number]): string => (ASPECT(v) ?? fallback).replace(':', ' / ');

/** Third-party players run scripts in their own origin; popups let "watch on YouTube" and the map's links open. */
const SANDBOX = 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox';

const FRAME_CSS = [
  '.sn-embed{position:relative;width:100%;overflow:hidden;border-radius:var(--hk-radius,0);background:var(--hk-color-text,#111)}',
  '.sn-embed>iframe,.sn-embed>video{position:absolute;inset:0;display:block;width:100%;height:100%;border:0}',
  '.sn-embed>video{object-fit:contain}',
].join('');

const label = (p: Record<string, unknown>, c: TagRenderContext, key: string): string =>
  toStr(p.label).trim().slice(0, 120) || str(c, key, MEDIA_STRINGS);

/**
 * A video: YouTube (through youtube-nocookie.com), Vimeo (with do-not-track) or a video file. Only the
 * provider's id is read from a YouTube or Vimeo link and the player address is rebuilt from it, so a
 * theme cannot frame any other page. Anything else prints nothing.
 */
export const hkVideo: HkTag = {
  name: 'hk-video', version: 1, category: 'media',
  props: {
    src: { type: 'video', label: L('رابط الفيديو', 'Video link'), required: true },
    label: { type: 'text', label: L('عنوان الفيديو لقارئ الشاشة', 'Video title for screen readers'), maxLength: 120, default: '' },
    aspect: { type: 'select', label: L('نسبة الأبعاد', 'Aspect ratio'), options: [...ASPECTS], default: '16:9' },
    poster: { type: 'image', label: L('صورة الغلاف (لملف فيديو)', 'Cover image (video files)') },
    autoplay: { type: 'boolean', label: L('تشغيل تلقائي بدون صوت', 'Autoplay, muted'), default: false },
    loop: { type: 'boolean', label: L('تكرار', 'Loop'), default: false },
    background: { type: 'boolean', label: L('فيديو خلفية (بدون أزرار، يتوقف عند تقليل الحركة)', 'Background video (no controls; poster only when motion is reduced)'), default: false },
    overlay: { type: 'overlay', label: L('طبقة التعتيم', 'Overlay') },
    focal: { type: 'focal_point', label: L('نقطة التركيز', 'Focal point') },
    fit: { type: 'select', label: L('الملاءمة', 'Fit'), options: ['cover', 'contain'], default: 'cover' },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*',
  strings: MEDIA_STRINGS,
  editor: { label: L('فيديو', 'Video'), group: 'media', insertable: true },
  a11y: { labelProp: 'label' },
  validate: (l) => (l.background === 'true' && l.src !== undefined && !l.src.includes('{') && parseVideoUrl(l.src)?.provider !== 'file' ? ['a background video must be a video file (.mp4 or .webm), not a YouTube or Vimeo link'] : []),
  render(p, c) {
    const v = parseVideoUrl(p.src);
    if (!v) return '';
    const s = `.sn-${c.id}`;
    if (p.background === true) {
      const layer = backdropHtml(c, { video: p.src, poster: p.poster, focal: p.focal, fit: p.fit, overlay: p.overlay });
      if (layer === '') return '';
      c.css(`${s}{position:relative;overflow:hidden;aspect-ratio:${ratio(p.aspect, '16:9')}}`);
      const x = passthrough(p);
      return `<div class="sn-${c.id} sn-has-bg sn-bg-video${x.cls}"${x.attrs} aria-hidden="true">${layer}</div>`;
    }
    (c.cssOnce ?? c.css)(FRAME_CSS);
    c.css(`${s}{aspect-ratio:${ratio(p.aspect, '16:9')}}`);
    const autoplay = p.autoplay === true;
    const loop = p.loop === true;
    const title = label(p, c, 'video_title');
    const x = passthrough(p);
    const open = `<div class="sn-${c.id} sn-embed sn-video${x.cls}"${x.attrs}>`;
    if (v.provider === 'file') {
      if (!safeImageSrc(v.url)) return '';
      const posterRaw = typeof p.poster === 'string' ? p.poster.trim() : typeof p.poster === 'object' && p.poster !== null ? toStr((p.poster as { url?: unknown }).url).trim() : '';
      const poster = posterRaw !== '' && safeImageSrc(posterRaw) ? ` poster="${escapeAttr(posterRaw)}"` : '';
      const flags = `${autoplay ? ' autoplay muted' : ' preload="none"'}${loop ? ' loop' : ''}`;
      return `${open}<video src="${escapeAttr(v.url)}" controls playsinline${flags}${poster} aria-label="${escapeAttr(title)}"></video></div>`;
    }
    const q: string[] = [];
    if (autoplay) q.push('autoplay=1', v.provider === 'youtube' ? 'mute=1' : 'muted=1', ...(v.provider === 'youtube' ? ['playsinline=1'] : []));
    if (loop) q.push('loop=1', ...(v.provider === 'youtube' ? [`playlist=${v.id}`] : []));
    const src = q.length === 0 ? v.embed : `${v.embed}${v.embed.includes('?') ? '&' : '?'}${q.join('&')}`;
    const allow = `${autoplay ? 'autoplay; ' : ''}encrypted-media; fullscreen; picture-in-picture`;
    return `${open}<iframe src="${escapeAttr(src)}" title="${escapeAttr(title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="${SANDBOX}" allow="${allow}" allowfullscreen></iframe></div>`;
  },
};

/** A latitude or longitude: a plain decimal number within `max` of zero, else null. */
export function coordinate(v: unknown, max: number): number | null {
  let n: number;
  if (typeof v === 'number') n = v;
  else {
    const s = toStr(v).trim();
    if (!/^[-+]?[0-9]{1,3}(?:\.[0-9]{1,12})?$/.test(s)) return null;
    n = Number(s);
  }
  return Number.isFinite(n) && Math.abs(n) <= max ? Math.round(n * 1e6) / 1e6 : null;
}

const fixed = (n: number): string => String(Math.round(n * 1e6) / 1e6);

/** The map frame and the "open in maps" link for a point. Null when the point is not on the map. */
export function osmUrls(latIn: unknown, lngIn: unknown, zoomIn: unknown): { embed: string; link: string; zoom: number } | null {
  const lat = coordinate(latIn, 85);
  const lng = coordinate(lngIn, 180);
  if (lat === null || lng === null) return null;
  const z = Number(typeof zoomIn === 'string' && zoomIn.trim() !== '' ? zoomIn : zoomIn ?? 15);
  const zoom = Number.isFinite(z) ? Math.min(19, Math.max(1, Math.round(z))) : 15;
  // About 2.3 tiles of 256 px across: the frame shows a few streets at 15 and a country at 6.
  const dLng = 421 / 2 ** zoom;
  const dLat = dLng * Math.max(0.05, Math.cos((lat * Math.PI) / 180)) * 0.6;
  const bbox = [Math.max(-180, lng - dLng), Math.max(-85, lat - dLat), Math.min(180, lng + dLng), Math.min(85, lat + dLat)].map(fixed).join('%2C');
  return {
    embed: `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${fixed(lat)}%2C${fixed(lng)}`,
    link: `https://www.openstreetmap.org/?mlat=${fixed(lat)}&mlon=${fixed(lng)}#map=${zoom}/${fixed(lat)}/${fixed(lng)}`,
    zoom,
  };
}

/**
 * A map of one place from OpenStreetMap, with no API key: a lazy frame with a marker, an optional
 * address and a link that opens the place on openstreetmap.org. A point off the map prints nothing.
 */
export const hkMap: HkTag = {
  name: 'hk-map', version: 1, category: 'media',
  props: {
    lat: { type: 'number', label: L('خط العرض', 'Latitude'), min: -85, max: 85, required: true },
    lng: { type: 'number', label: L('خط الطول', 'Longitude'), min: -180, max: 180, required: true },
    zoom: { type: 'number', label: L('التكبير', 'Zoom'), min: 1, max: 19, default: 15 },
    label: { type: 'text', label: L('عنوان الخريطة لقارئ الشاشة', 'Map title for screen readers'), maxLength: 120, default: '' },
    address: { type: 'textarea', label: L('العنوان', 'Address'), maxLength: 300, default: '' },
    linkLabel: { type: 'text', label: L('نص رابط الخريطة', 'Map link text'), maxLength: 60, default: '' },
    showLink: { type: 'boolean', label: L('إظهار رابط الخريطة', 'Show map link'), default: true },
    aspect: { type: 'select', label: L('نسبة الأبعاد', 'Aspect ratio'), options: [...ASPECTS], default: '16:9' },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*',
  strings: MEDIA_STRINGS,
  editor: { label: L('خريطة', 'Map'), group: 'media', insertable: true },
  a11y: { labelProp: 'label' },
  render(p, c) {
    const urls = osmUrls(p.lat, p.lng, p.zoom);
    if (!urls) return '';
    const s = `.sn-${c.id}`;
    (c.cssOnce ?? c.css)(FRAME_CSS);
    c.css(`${s}{display:flex;flex-direction:column;gap:var(--hk-space-2,8px)}${s} .sn-embed{aspect-ratio:${ratio(p.aspect, '16:9')}}`);
    c.css(`${s} .sn-map-address{margin:0;font-style:normal;white-space:pre-line}${s} .sn-map-link{display:inline-flex;align-items:center;align-self:flex-start;min-block-size:44px;color:inherit;text-decoration:underline;text-underline-offset:3px}`);
    const title = label(p, c, 'map_title');
    const address = toStr(p.address).trim().slice(0, 300);
    const linkText = toStr(p.linkLabel).trim().slice(0, 60) || str(c, 'map_open', MEDIA_STRINGS);
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-map${x.cls}"${x.attrs}>`
      + `<div class="sn-embed"><iframe src="${escapeAttr(urls.embed)}" title="${escapeAttr(title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="${SANDBOX}"></iframe></div>`
      + (address ? `<address class="sn-map-address">${escapeText(address)}</address>` : '')
      + (p.showLink === false ? '' : `<a class="sn-map-link" href="${escapeAttr(urls.link)}">${escapeText(linkText)}</a>`)
      + '</div>';
  },
};
