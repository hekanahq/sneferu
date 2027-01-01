import { escapeAttr, type HkTag } from '@hekana/sneferu-core';
import { tagIcon } from './icon';
import { passthrough } from './attrs';
import { pickVariant, srcsetOf } from './image-src';
import { COMMERCE_STRINGS, str } from './strings';
import { imagesOf, productId, productObject, videoOf } from './product-view';

const L = (ar: string, en: string) => ({ ar, en });
const LAYOUTS = ['thumbs-below', 'thumbs-side', 'stacked'] as const;

export const GALLERY_CSS = [
  '.sn-gallery-slide{margin:0}',
  '.sn-gallery-slide img{display:block;width:100%;height:auto}',
  // without JS only the targeted slide shows; the first one when nothing is targeted
  '.sn-gallery:not(.sn-gallery-stacked) .sn-gallery-slide:not(:first-child){display:none}',
  '.sn-gallery:not(.sn-gallery-stacked) .sn-gallery-main:has(.sn-gallery-slide:target) .sn-gallery-slide:first-child:not(:target){display:none}',
  '.sn-gallery:not(.sn-gallery-stacked) .sn-gallery-slide:target{display:block}',
  '.sn-gallery:not(.sn-gallery-stacked) .sn-gallery-main .sn-gallery-slide.sn-active:not([hidden]){display:block}',
  '.sn-gallery-thumbs{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:8px 0 0;padding:0}',
  '.sn-gallery-thumbs a{display:block;min-width:44px;min-height:44px;line-height:0;border:2px solid transparent;border-radius:var(--hk-radius-sm,6px);overflow:hidden}',
  '.sn-gallery-thumbs a[aria-current=true]{border-color:var(--hk-color-accent,currentColor)}',
  '.sn-gallery-thumbs a:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
  '.sn-gallery-thumbs-side{display:flex;flex-direction:row-reverse;gap:12px}',
  '.sn-gallery-thumbs-side .sn-gallery-main{flex:1;min-width:0}',
  '.sn-gallery-thumbs-side .sn-gallery-thumbs{flex-direction:column;margin:0}',
  '.sn-gallery-stacked .sn-gallery-main{display:grid;gap:12px}',
  // The photo sits whole inside a rounded box, never cropped and never taller than the screen. Zero
  // specificity (`:where`), so any theme rule wins. A square fills the box at every column width:
  // the limit is never below the column (48vw in two columns, 100vw stacked on a phone).
  ':where(.sn-gallery-slide){border-radius:var(--hk-radius-chosen,16px);overflow:hidden}',
  ':where(.sn-gallery-slide) :where(img){max-height:min(680px,max(82vh,48vw));object-fit:contain}',
  // The ground beside the photo is a faint neutral, so it follows whatever page is behind it (a
  // merchant's black store keeps the light default of --hk-color-soft). Not `:where`: most themes
  // set `.sn-gallery-main img{background:var(--hk-color-soft)}`, and this has to beat that. A theme
  // rule with two classes still wins.
  '.sn-gallery-slide img{background:rgb(127 127 127/.1)}',
  // an image with no resized versions is never stretched past its own pixels
  ':where(.sn-gallery-slide) :where(img:not([srcset])){object-fit:scale-down}',
  '@media (max-width:899px) and (orientation:portrait){:where(.sn-gallery-slide) :where(img){max-height:max(58vh,100vw)}}',
  // the box clips: the zoom link draws its focus ring inside
  ':where(.sn-gallery-zoom:focus-visible){outline-offset:-3px}',
].join('');

/** The full-screen view `zoom` adds: a dark modal with the image, previous/next, a count and a zoom toggle. */
/** Added only to a gallery that has a video. */
export const GALLERY_VIDEO_CSS = [
  '.sn-gallery-video video{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:contain;background:rgb(127 127 127/.1)}',
  // the same limit as a photo's; in here so a product without a video gets no video CSS
  ':where(.sn-gallery-slide) :where(video){max-height:min(680px,max(82vh,48vw))}',
  '@media (max-width:899px) and (orientation:portrait){:where(.sn-gallery-slide) :where(video){max-height:max(58vh,100vw)}}',
  '.sn-gallery-thumbs a.sn-gallery-thumb-video{position:relative}',
  '.sn-gallery-play{position:absolute;inset:0;margin:auto;display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:rgb(0 0 0/.6);color:#fff;pointer-events:none}',
].join('');

export const LIGHTBOX_CSS = [
  '.sn-gallery-zoom{display:block;cursor:zoom-in}',
  '.sn-lightbox{position:fixed;inset:0;margin:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;padding:0;border:0;background:rgb(0 0 0/.92);color:#fff;overflow:hidden}',
  '.sn-lightbox:not([open]){display:none}',
  '.sn-lightbox[open]{display:flex;flex-direction:column}',
  '.sn-lightbox::backdrop{background:rgb(0 0 0/.6)}',
  '.sn-lightbox-bar{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:8px}',
  '.sn-lightbox-count{margin:0;margin-inline-end:auto;padding-inline:8px;font-variant-numeric:tabular-nums}',
  '.sn-lightbox button{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:0;border:0;border-radius:50%;background:rgb(0 0 0/.4);color:inherit;cursor:pointer}',
  '.sn-lightbox button:focus-visible{outline:2px solid currentColor;outline-offset:2px}',
  '.sn-lightbox button[aria-pressed=true]{background:rgb(255 255 255/.25)}',
  '.sn-lightbox-stage{flex:1;min-height:0;overflow:auto;display:grid;place-items:center;touch-action:pan-x pan-y pinch-zoom}',
  '.sn-lightbox-stage img{max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in}',
  '.sn-lightbox-stage.sn-zoomed{place-items:start}',
  '.sn-lightbox-stage.sn-zoomed img{max-width:none;max-height:none;width:200%;cursor:zoom-out}',
  '.sn-lightbox-prev,.sn-lightbox-next{position:absolute;inset-block-start:50%;transform:translateY(-50%)}',
  '.sn-lightbox-prev{inset-inline-start:8px}',
  '.sn-lightbox-next{inset-inline-end:8px}',
].join('');

export const hkProductGallery: HkTag = {
  name: 'hk-product-gallery', version: 1, category: 'commerce',
  props: {
    product: { type: 'data', label: L('المنتج', 'Product') },
    layout: { type: 'select', label: L('شكل المعرض', 'Gallery layout'), options: [...LAYOUTS], default: 'thumbs-below' },
    thumbnails: { type: 'boolean', label: L('الصور المصغرة', 'Thumbnails'), default: true },
    sizes: { type: 'text', label: L('أحجام الصورة', 'Image sizes'), default: '(min-width:1024px) 50vw, 100vw' },
    zoom: { type: 'boolean', label: L('تكبير الصورة بملء الشاشة', 'Full-screen zoom'), default: false },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'gallery', strings: COMMERCE_STRINGS,
  editor: { label: L('معرض صور المنتج', 'Product gallery'), group: 'commerce', insertable: false },
  render(p, c) {
    const prod = productObject(p.product);
    if (!prod) return '';
    const images = imagesOf(prod);
    if (images.length === 0) return '';
    (c.cssOnce ?? c.css)(GALLERY_CSS);
    const zoom = p.zoom === true;
    if (zoom) (c.cssOnce ?? c.css)(LIGHTBOX_CSS);
    const layout = (LAYOUTS as readonly string[]).includes(String(p.layout)) ? String(p.layout) : 'thumbs-below';
    const sizes = typeof p.sizes === 'string' && /^[\w\s,()%.:+-]{1,200}$/.test(p.sizes) ? p.sizes : '(min-width:1024px) 50vw, 100vw';
    const title = typeof prod.title === 'string' ? prod.title : '';
    const gid = `hk-g-${c.id}`;
    const slides = images.map((im, n) => {
      const set = srcsetOf(im.ref);
      const dims = `${im.width ? ` width="${im.width}"` : ''}${im.height ? ` height="${im.height}"` : ''}`;
      const first = n === 0;
      const img = `<img src="${escapeAttr(im.url)}"${set ? ` srcset="${escapeAttr(set)}" sizes="${escapeAttr(sizes)}"` : ''}${dims} alt="${escapeAttr(im.alt || title)}" decoding="async"${first ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
      return `<figure class="sn-gallery-slide${first ? ' sn-active' : ''}" id="${gid}-${n}" data-hk-slide="${n}" data-hk-src="${escapeAttr(im.url)}">`
        // without the script the link opens the full image; with it, the full-screen view
        + (zoom ? `<a class="sn-gallery-zoom" href="${escapeAttr(im.url)}" data-hk-zoom="${n}" aria-label="${escapeAttr(`${str(c, 'zoom_image')} ${n + 1}`)}">${img}</a>` : img)
        + '</figure>';
    }).join('');
    const label = str(c, 'image');
    // The video is the last slide and thumbnail, so image numbers do not move. Without thumbnails
    // only the stacked layout can show it, so the other layouts leave it out.
    const video = layout === 'stacked' || p.thumbnails !== false ? videoOf(prod) : null;
    let videoSlide = '';
    let videoThumb = '';
    if (video) {
      (c.cssOnce ?? c.css)(GALLERY_VIDEO_CSS);
      const { ref, width, height } = images[0]!;
      if (width && height) c.css(`.sn-${c.id} .sn-gallery-video video{aspect-ratio:${width}/${height}}`);
      const n = images.length;
      const name = str(c, 'product_video');
      videoSlide = `<figure class="sn-gallery-slide sn-gallery-video" id="${gid}-${n}" data-hk-slide="${n}" data-hk-video>`
        + `<video src="${escapeAttr(video.url)}" controls playsinline preload="none" poster="${escapeAttr(pickVariant(ref, 960))}" aria-label="${escapeAttr(title ? `${name}: ${title}` : name)}"></video></figure>`;
      videoThumb = `<li><a class="sn-gallery-thumb-video" href="#${gid}-${n}" data-hk-thumb="${n}" aria-label="${escapeAttr(name)}">`
        + `<img src="${escapeAttr(pickVariant(ref, 160))}" width="80" height="80" alt="" loading="lazy" decoding="async">`
        + `<span class="sn-gallery-play">${tagIcon(c, 'play', 18, 2)}</span></a></li>`;
    }
    const thumbs = (images.length > 1 || video) && p.thumbnails !== false
      ? `<ul class="sn-gallery-thumbs">${images.map((im, n) => `<li><a href="#${gid}-${n}" data-hk-thumb="${n}" aria-label="${escapeAttr(`${label} ${n + 1}`)}"${n === 0 ? ' aria-current="true"' : ''}>`
        + `<img src="${escapeAttr(pickVariant(im.ref, 160))}" width="80" height="80" alt="" loading="lazy" decoding="async"></a></li>`).join('')}${videoThumb}</ul>`
      : '';
    const btn = (cls: string, attr: string, key: string, icon: string) =>
      `<button type="button"${cls ? ` class="${cls}"` : ''} ${attr} aria-label="${escapeAttr(str(c, key))}">${tagIcon(c, icon, 22, 2)}</button>`;
    const lightbox = zoom
      ? `<dialog class="sn-lightbox" data-hk-lightbox aria-label="${escapeAttr(title || label)}">`
        + `<div class="sn-lightbox-bar"><p class="sn-lightbox-count" aria-live="polite"></p>`
        + btn('', 'data-hk-zoom-toggle aria-pressed="false"', 'zoom', 'plus')
        + btn('', 'data-hk-close', 'close', 'x') + '</div>'
        + `<div class="sn-lightbox-stage"><img src="${escapeAttr(images[0]!.url)}" alt="" loading="lazy" decoding="async"></div>`
        + (images.length > 1 ? btn('sn-lightbox-prev', 'data-hk-prev', 'previous_image', 'chevron-left') + btn('sn-lightbox-next', 'data-hk-next', 'next_image', 'chevron-right') : '')
        + '</dialog>'
      : '';
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-gallery sn-gallery-${layout}${x.cls}"${x.attrs} data-hk-controller="gallery" data-hk-product="${escapeAttr(productId(prod))}"><div class="sn-gallery-main">${slides}${videoSlide}</div>${thumbs}${lightbox}</div>`;
  },
};
