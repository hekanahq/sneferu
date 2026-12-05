import { escapeAttr, escapeText, jsonAttr, toStr, type HkTag, type TagRenderContext } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { formatMoney } from './commerce';
import { link } from './content';
import { tagIcon } from './icon';
import { imagesOf, productId, productObject, selectedVariant, variantsOf } from './product-view';
import { VISUALLY_HIDDEN_CSS } from './search';
import { COMMERCE_STRINGS, str } from './strings';
import { INTERACTION_STRINGS, fill } from './interaction-strings';

const L = (ar: string, en: string) => ({ ar, en });
const STRINGS = { ...COMMERCE_STRINGS, ...INTERACTION_STRINGS };
const text = (v: unknown, max = 120): string => toStr(v).trim().slice(0, max);
const t = (c: TagRenderContext, key: string): string => str(c, key, STRINGS);
const ed = (ar: string, en: string, insertable = true) => ({ label: L(ar, en), group: 'commerce', insertable });
const FOCUS = '.sn-sticky-button:focus-visible,.sn-wishlist:focus-visible,.sn-compare:focus-visible,.sn-compare-link:focus-visible,.sn-quick-view-link:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}';

export const STICKY_ATC_CSS = [
  '.sn-sticky-atc{position:fixed;inset-inline:0;inset-block-end:var(--hk-sticky-offset,0px);z-index:40;background:var(--hk-color-background,#fff);color:var(--hk-color-text,#111);border-block-start:1px solid color-mix(in srgb,currentColor 14%,transparent);padding:8px 16px;padding-block-end:calc(8px + env(safe-area-inset-bottom,0px))}',
  '.sn-sticky-atc[hidden]{display:none}',
  '.sn-sticky-inner{display:flex;align-items:center;gap:12px;max-width:1200px;margin-inline:auto}',
  '.sn-sticky-image{flex:none;width:44px;height:44px;object-fit:cover;border-radius:4px}',
  '.sn-sticky-info{display:grid;min-width:0;flex:1}',
  '.sn-sticky-title{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}',
  '.sn-sticky-button{flex:none;min-height:44px;min-width:44px;padding-inline:20px;cursor:pointer}',
  '@media (prefers-reduced-motion:no-preference){.sn-sticky-atc:not([hidden]){animation:sn-sticky-in .18s ease-out}}',
  '@keyframes sn-sticky-in{from{transform:translateY(100%)}to{transform:none}}',
  FOCUS,
].join('');

export const hkStickyAtc: HkTag = {
  name: 'hk-sticky-atc', version: 1, category: 'commerce',
  props: {
    product: { type: 'data', label: L('المنتج', 'Product') },
    label: { type: 'text', label: L('نص الزر', 'Button label') },
    soldOutLabel: { type: 'text', label: L('نص نفاد المخزون', 'Sold out label') },
    image: { type: 'boolean', label: L('إظهار الصورة', 'Show the image'), default: true },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'sticky-atc',
  strings: STRINGS,
  editor: ed('شريط الإضافة للسلة', 'Sticky add to cart'),
  render(p, c) {
    const prod = productObject(p.product);
    if (!prod) return '';
    (c.cssOnce ?? c.css)(STICKY_ATC_CSS);
    const sel = selectedVariant(prod, variantsOf(prod));
    const price = sel && typeof sel.price === 'number' ? sel.price : prod.price;
    const available = prod.available !== false && (sel ? sel.available : true);
    const add = text(p.label, 80) || str(c, 'add_to_cart');
    const out = text(p.soldOutLabel, 80) || str(c, 'sold_out');
    const img = p.image === false ? undefined : imagesOf(prod)[0];
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-sticky-atc${x.cls}"${x.attrs} data-hk-controller="sticky-atc" data-hk-config="${jsonAttr({ productId: productId(prod) })}" hidden>`
      + '<div class="sn-sticky-inner">'
      + (img ? `<img class="sn-sticky-image" src="${escapeAttr(img.url)}" alt="" width="44" height="44" loading="lazy" decoding="async">` : '')
      + `<div class="sn-sticky-info"><span class="sn-sticky-title">${escapeText(text(prod.title, 160))}</span>`
      + (typeof price === 'number' ? `<span class="sn-price sn-sticky-price"><span class="sn-now">${escapeText(formatMoney(price, c.locale))}</span></span>` : '')
      + '</div>'
      + `<button type="button" class="sn-btn sn-btn-solid sn-sticky-button" data-hk-label="${escapeAttr(add)}" data-hk-soldout="${escapeAttr(out)}"${available ? '' : ' disabled'}>${escapeText(available ? add : out)}</button>`
      + '</div></div>';
  },
};

const handleOf = (prod: Record<string, unknown>): string => {
  const h = text(prod.handle, 200);
  if (h) return h;
  const u = text(prod.url, 400).split(/[?#]/, 1)[0]!.replace(/\/+$/, '');
  return decodeURIComponentSafe(u.slice(u.lastIndexOf('/') + 1));
};
const decodeURIComponentSafe = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export const QUICK_VIEW_CSS = [
  '.sn-quick-view-link{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;cursor:pointer}',
  '.sn-qv-panel{position:fixed;inset:0;margin:auto;width:min(860px,94vw);max-height:90dvh;padding:0;border:0;border-radius:8px;overflow:auto;background:var(--hk-color-background,#fff);color:var(--hk-color-text,#111)}',
  '.sn-qv-panel::backdrop{background:rgb(0 0 0/.5)}',
  '.sn-qv-panel:not([open]){display:none}',
  '.sn-qv-close{position:absolute;inset-block-start:4px;inset-inline-end:4px;z-index:1;min-width:44px;min-height:44px;font-size:1.5rem;line-height:1;color:inherit;background:transparent;border:0;cursor:pointer}',
  '.sn-qv-body{padding:24px}',
  '.sn-qv-content{display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}',
  '.sn-qv-image{display:block;width:100%;height:auto;max-height:60dvh;object-fit:contain}',
  '.sn-qv-thumbs{display:flex;flex-wrap:wrap;gap:8px;margin-block-start:8px}',
  '.sn-qv-thumb{width:44px;height:44px;padding:0;border:1px solid color-mix(in srgb,currentColor 20%,transparent);background:transparent;cursor:pointer}',
  '.sn-qv-thumb img{display:block;width:100%;height:100%;object-fit:cover}',
  '.sn-qv-info{display:grid;align-content:start;gap:12px}',
  '.sn-qv-title{margin:0;font-size:1.25rem}',
  '.sn-qv-option{display:grid;gap:4px}',
  '.sn-qv-select{min-height:44px;font:inherit}',
  '.sn-qv-add{min-height:44px;cursor:pointer}',
  '.sn-qv-link{min-height:44px;display:inline-flex;align-items:center}',
  '.sn-qv-close:focus-visible,.sn-qv-thumb:focus-visible,.sn-qv-add:focus-visible,.sn-qv-link:focus-visible,.sn-qv-select:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
  '@media (prefers-reduced-motion:no-preference){.sn-qv-panel[open]{animation:sn-modal-in .18s ease-out}}',
].join('');

export const hkQuickView: HkTag = {
  name: 'hk-quick-view', version: 1, category: 'commerce',
  props: {
    product: { type: 'data', label: L('المنتج', 'Product') },
    label: { type: 'text', label: L('نص الرابط', 'Link text') },
    variant: { type: 'select', label: L('النمط', 'Style'), options: ['outline', 'solid', 'link'], default: 'outline' },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'quick-view',
  strings: STRINGS,
  editor: ed('عرض سريع', 'Quick view'),
  a11y: { keyboard: 'Opens a dialog; Esc closes it' },
  render(p, c) {
    const prod = productObject(p.product);
    if (!prod) return '';
    const url = typeof prod.url === 'string' && prod.url ? link(c, prod.url) : '#';
    if (url === '#') return '';
    (c.cssOnce ?? c.css)(QUICK_VIEW_CSS);
    const label = text(p.label, 80) || t(c, 'quick_view');
    const title = text(prod.title, 160);
    const style = p.variant === 'solid' ? 'sn-btn sn-btn-solid' : p.variant === 'link' ? '' : 'sn-btn sn-btn-outline';
    const labels = {
      loading: t(c, 'quick_view_loading'), failed: t(c, 'quick_view_failed'), view_details: t(c, 'view_details'),
      add_to_cart: str(c, 'add_to_cart'), unavailable: t(c, 'unavailable'), image: str(c, 'image'), quick_view: t(c, 'quick_view'),
    };
    const x = passthrough(p);
    return `<span class="sn-${c.id} sn-quick-view${x.cls}"${x.attrs} data-hk-controller="quick-view" data-hk-config="${jsonAttr({ handle: handleOf(prod), url, title, labels })}">`
      + `<a class="${style ? `${style} ` : ''}sn-quick-view-link" href="${escapeAttr(url)}"${title ? ` aria-label="${escapeAttr(`${t(c, 'quick_view_for')} ${title}`)}"` : ''}>${escapeText(label)}</a></span>`;
  },
};

export const WISHLIST_CSS = [
  '.sn-wishlist{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:44px;min-height:44px;padding:0;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}',
  '.sn-wishlist[hidden]{display:none}',
  '.sn-wishlist.sn-active svg{fill:currentColor}',
  '.sn-wishlist-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));margin:0;padding:0;list-style:none}',
  '.sn-wishlist-grid[hidden],.sn-wishlist-empty[hidden]{display:none}',
  '.sn-wishlist-link{display:grid;gap:6px;color:inherit;text-decoration:none}',
  '.sn-wishlist-image{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover}',
  '.sn-wishlist-remove,.sn-compare-remove{min-height:44px;min-width:44px;margin-block-start:6px;font:inherit;cursor:pointer}',
  FOCUS,
].join('');

export const hkWishlist: HkTag = {
  name: 'hk-wishlist', version: 1, category: 'commerce',
  props: {
    product: { type: 'data', label: L('المنتج', 'Product') },
    showLabel: { type: 'boolean', label: L('إظهار النص بجانب القلب', 'Show text next to the heart'), default: false },
    size: { type: 'number', label: L('حجم الأيقونة', 'Icon size'), min: 12, max: 48, default: 22 },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'wishlist',
  strings: STRINGS,
  editor: ed('زر المفضلة', 'Wishlist heart'),
  a11y: { role: 'button', keyboard: 'Enter/Space toggles; aria-pressed reflects the state' },
  render(p, c) {
    const prod = productObject(p.product);
    if (!prod) return '';
    (c.cssOnce ?? c.css)(WISHLIST_CSS);
    const add = t(c, 'wishlist_add');
    const remove = t(c, 'wishlist_remove');
    const x = passthrough(p, true);
    const show = p.showLabel === true;
    return `<button type="button" class="sn-${c.id} sn-wishlist${x.cls}"${x.attrs} data-hk-controller="wishlist" data-hk-product="${escapeAttr(productId(prod))}" data-hk-config="${jsonAttr({ add, remove })}" aria-pressed="false" aria-label="${escapeAttr(add)}" hidden>`
      + tagIcon(c, 'heart', p.size ?? 22, 2)
      + (show ? `<span class="sn-wishlist-label">${escapeText(add)}</span>` : '')
      + '</button>';
  },
};

export const hkWishlistPage: HkTag = {
  name: 'hk-wishlist-page', version: 1, category: 'commerce',
  props: {},
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'wishlist-page',
  strings: STRINGS,
  editor: ed('صفحة المفضلة', 'Wishlist page'),
  render(p, c) {
    (c.cssOnce ?? c.css)(WISHLIST_CSS);
    const x = passthrough(p);
    const labels = { remove: t(c, 'remove') };
    return `<section class="sn-${c.id} sn-wishlist-page${x.cls}"${x.attrs} aria-label="${escapeAttr(t(c, 'wishlist_title'))}" data-hk-controller="wishlist-page" data-hk-config="${jsonAttr({ labels })}">`
      + `<p class="sn-wishlist-empty" role="status" hidden>${escapeText(t(c, 'wishlist_empty'))}</p>`
      + '<ul class="sn-wishlist-grid" hidden></ul>'
      + `<noscript><p>${escapeText(t(c, 'wishlist_js'))}</p></noscript></section>`;
  },
};

export const COMPARE_CSS = [
  '.sn-compare{display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px}',
  '.sn-compare[hidden]{display:none}',
  '.sn-compare-toggle{display:inline-flex;align-items:center;gap:6px;min-width:44px;min-height:44px;padding:0 12px;font:inherit;color:inherit;background:transparent;border:1px solid color-mix(in srgb,currentColor 30%,transparent);cursor:pointer}',
  '.sn-compare.sn-active .sn-compare-toggle{border-color:var(--hk-color-accent,currentColor);font-weight:600}',
  '.sn-compare-link{display:inline-flex;align-items:center;min-height:44px}',
  '.sn-compare-link[hidden],.sn-compare-note[hidden],.sn-compare-hint[hidden],.sn-compare-scroll[hidden]{display:none}',
  '.sn-compare-scroll{overflow-x:auto}',
  '.sn-compare-grid{width:100%;border-collapse:collapse}',
  '.sn-compare-grid th,.sn-compare-grid td{padding:10px 12px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);text-align:start;vertical-align:top}',
  '.sn-compare-product{display:grid;gap:6px;color:inherit;text-decoration:none}',
  '.sn-compare-product img{display:block;width:96px;height:96px;object-fit:cover}',
  FOCUS,
  '.sn-compare-toggle:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
].join('');

const clampMax = (v: unknown): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(4, Math.max(2, n)) : 4;
};

export const hkCompare: HkTag = {
  name: 'hk-compare', version: 1, category: 'commerce',
  props: {
    product: { type: 'data', label: L('المنتج', 'Product') },
    max: { type: 'number', label: L('أقصى عدد للمقارنة', 'Most products to compare'), min: 2, max: 4, default: 4 },
    href: { type: 'text', label: L('رابط صفحة المقارنة', 'Link to the comparison page'), maxLength: 200, default: '' },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'compare',
  strings: STRINGS,
  editor: ed('إضافة للمقارنة', 'Add to compare'),
  a11y: { keyboard: 'Enter/Space toggles; aria-pressed reflects the state' },
  render(p, c) {
    const prod = productObject(p.product);
    if (!prod) return '';
    (c.cssOnce ?? c.css)(COMPARE_CSS + VISUALLY_HIDDEN_CSS);
    const max = clampMax(p.max);
    const labels = { add: t(c, 'compare_add'), remove: t(c, 'compare_remove'), limit: fill(t(c, 'compare_limit'), { n: max }) };
    const href = text(p.href, 200) ? link(c, p.href) : '';
    const x = passthrough(p, true);
    return `<div class="sn-${c.id} sn-compare${x.cls}"${x.attrs} data-hk-controller="compare" data-hk-product="${escapeAttr(productId(prod))}" data-hk-config="${jsonAttr({ max, labels })}" hidden>`
      + `<button type="button" class="sn-compare-toggle" aria-pressed="false"><span class="sn-compare-label">${escapeText(labels.add)}</span></button>`
      + (href && href !== '#' ? `<a class="sn-compare-link" href="${escapeAttr(href)}" hidden>${escapeText(t(c, 'compare_open'))}</a>` : '')
      + '<span class="sn-compare-note" role="status" hidden></span></div>';
  },
};

export const hkCompareTable: HkTag = {
  name: 'hk-compare-table', version: 1, category: 'commerce',
  props: {},
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'compare-table',
  strings: STRINGS,
  editor: ed('جدول المقارنة', 'Compare table'),
  render(p, c) {
    (c.cssOnce ?? c.css)(COMPARE_CSS + VISUALLY_HIDDEN_CSS);
    const labels = {
      remove: t(c, 'remove'), caption: t(c, 'compare_caption'), empty: t(c, 'compare_empty'), more: t(c, 'compare_more'),
      price: t(c, 'compare_price'), availability: t(c, 'compare_availability'), in_stock: t(c, 'compare_in_stock'), description: t(c, 'compare_description'),
    };
    const x = passthrough(p);
    return `<section class="sn-${c.id} sn-compare-page${x.cls}"${x.attrs} aria-label="${escapeAttr(labels.caption)}" data-hk-controller="compare-table" data-hk-config="${jsonAttr({ labels })}">`
      + `<p class="sn-compare-hint" role="status" hidden></p>`
      + '<div class="sn-compare-scroll" role="region" tabindex="0" hidden></div>'
      + `<noscript><p>${escapeText(t(c, 'compare_js'))}</p></noscript></section>`;
  },
};

export const SHOPPER_TAGS = [hkStickyAtc, hkQuickView, hkWishlist, hkWishlistPage, hkCompare, hkCompareTable];
