import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry } from './index';

const r = createDefaultRegistry();
const render = (tag: string, props: Record<string, unknown>, locale: 'ar' | 'en' = 'en', kids = '<p>body</p>', id = 'c1') => {
  const css: string[] = [];
  const c: TagRenderContext = { id, css: (x) => css.push(x), controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => k, renderChildren: () => kids, url: (p) => defaultUrl(p, locale) };
  return { html: r.get(tag)!.render(props, c), css: css.join('\n') };
};
const product = {
  id: 'p1', title: 'Mug "A"', handle: 'mug', url: '/products/mug', price: 1250, available: true,
  images: [{ url: 'https://cdn.x/1.webp' }], variants: [{ id: 'v1', title: 'S', price: 1250, available: true, options: ['S'] }], selected_variant: { id: 'v1' },
};

const facets = {
  action: '/collections/shirts', hidden: [{ name: 'sort', value: 'price-asc' }, { name: 'q', value: 'قميص' }],
  price: { min: 9950, max: 120050, from: 20000, to: null },
  in_stock: { count: 8, active: true },
  options: [{ name: 'Size', param: 'option.Size', values: [{ value: 'M', label: 'M', count: 5, active: true }, { value: 'XL', label: 'XL', count: 0, active: false }] }],
  tags: [{ value: 'summer', label: 'Summer "25"', count: 4, active: false }],
  active_count: 3, clear_url: '/collections/shirts', total: 8,
};

const CASES: Array<[string, string, Record<string, unknown>, 'ar' | 'en']> = [
  ['tabs en', 'hk-tabs', { label: 'Details', initial: 2 }, 'en'],
  ['tab ar', 'hk-tab', { label: 'الوصف' }, 'ar'],
  ['accordion single', 'hk-accordion', { single: true }, 'en'],
  ['accordion item open', 'hk-accordion-item', { label: 'Shipping', open: true }, 'en'],
  ['modal en', 'hk-modal', { label: 'Size guide', heading: 'Sizes', anchor: 'size-guide' }, 'en'],
  ['modal ar', 'hk-modal', { label: 'دليل المقاسات' }, 'ar'],
  ['sticky en', 'hk-sticky-atc', { product }, 'en'],
  ['sticky ar sold out', 'hk-sticky-atc', { product: { ...product, available: false } }, 'ar'],
  ['quick view en', 'hk-quick-view', { product }, 'en'],
  ['quick view ar', 'hk-quick-view', { product, variant: 'link' }, 'ar'],
  ['wishlist en', 'hk-wishlist', { product, showLabel: true }, 'en'],
  ['wishlist page ar', 'hk-wishlist-page', {}, 'ar'],
  ['compare en', 'hk-compare', { product, max: 3, href: '/pages/compare' }, 'en'],
  ['compare table ar', 'hk-compare-table', {}, 'ar'],
  ['predictive search en', 'hk-predictive-search', { placeholder: 'Search', minChars: 3 }, 'en'],
  ['filters en', 'hk-filters', { facets, target: 'results' }, 'en'],
  ['filters ar', 'hk-filters', { facets, label: 'تصفية' }, 'ar'],
  ['predictive search ar', 'hk-predictive-search', { showLabel: true, buttonLabel: 'بحث' }, 'ar'],
];

describe('interaction tags: golden markup', () => {
  const file = fileURLToPath(new URL('./interaction.golden.json', import.meta.url));
  const actual = Object.fromEntries(CASES.map(([name, tag, props, locale]) => [name, render(tag, props, locale).html]));
  if (process.env.UPDATE_GOLDEN === '1' || !existsSync(file)) writeFileSync(file, `${JSON.stringify(actual, null, 2)}\n`);
  const golden = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
  for (const [name] of CASES) it(name, () => expect(actual[name]).toBe(golden[name]));
});

describe('interaction tags: accessibility', () => {
  it('tabs: the panels are real sections with headings, so the content reads without JS', () => {
    const { html } = render('hk-tab', { label: 'One' });
    expect(html).toBe('<section class="sn-c1 sn-tab-panel" data-hk-label="One"><h3 class="sn-tab-heading">One</h3><p>body</p></section>');
    expect(render('hk-tabs', { label: 'Details' }).html).toContain('data-hk-controller="tabs"');
  });

  it('accordion: native details and summary, one shared name only when single', () => {
    const item = render('hk-accordion-item', { label: 'Q' }).html;
    const single = r.get('hk-accordion')!.render({ single: true }, { id: 'c1', css() {}, controller() {}, data: {}, locale: 'en', dir: 'ltr', t: (k) => k, renderChildren: () => item, url: (p) => p });
    expect(single).toContain('<details class="sn-c1 sn-accordion-item" data-hk-item="done" name="c1-group"><summary>Q</summary>');
    const multi = r.get('hk-accordion')!.render({}, { id: 'c1', css() {}, controller() {}, data: {}, locale: 'en', dir: 'ltr', t: (k) => k, renderChildren: () => item, url: (p) => p });
    expect(multi).not.toContain('name="c1-group"');
  });

  it('accordion: a nested accordion keeps its own group', () => {
    const inner = r.get('hk-accordion')!.render({ single: false }, { id: 'in', css() {}, controller() {}, data: {}, locale: 'en', dir: 'ltr', t: (k) => k, renderChildren: () => render('hk-accordion-item', { label: 'I' }).html, url: (p) => p });
    const outer = r.get('hk-accordion')!.render({ single: true }, { id: 'out', css() {}, controller() {}, data: {}, locale: 'en', dir: 'ltr', t: (k) => k, renderChildren: () => inner, url: (p) => p });
    expect(outer).not.toContain('name="out-group"');
  });

  it('modal: labelled dialog, a trigger that works as a link without JS, a close link', () => {
    const { html, css } = render('hk-modal', { label: 'Open', heading: 'Sizes' });
    expect(html).toContain('<a class="sn-btn sn-btn-solid sn-modal-trigger" href="#c1-modal" role="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="c1-modal">Open</a>');
    expect(html).toContain('<dialog id="c1-modal" class="sn-modal-panel" aria-labelledby="c1-modal-title">');
    expect(html).toContain('<a class="sn-modal-close" href="#" data-hk-close aria-label="Close">');
    expect(css).toContain('.sn-modal-panel:target:not([open]){display:block');
  });

  it('modal: an unsafe anchor is reduced to a safe id', () => {
    expect(render('hk-modal', { label: 'x', anchor: 'a b"><x' }).html).toContain('href="#a-b');
    expect(render('hk-modal', { label: 'x', anchor: 'a b"><x' }).html).not.toContain('"><x');
  });

  it('sticky: starts hidden, 44px button, keeps clear of the consent bar, reduced motion only animates when allowed', () => {
    const { html, css } = render('hk-sticky-atc', { product });
    expect(html).toContain('data-hk-controller="sticky-atc"');
    expect(html).toContain(' hidden>');
    expect(html).toContain('<button type="button" class="sn-btn sn-btn-solid sn-sticky-button"');
    expect(css).toContain('.sn-sticky-button{flex:none;min-height:44px;min-width:44px');
    expect(css).toContain('inset-block-end:var(--hk-sticky-offset,0px)');
    expect(css).toContain('@media (prefers-reduced-motion:no-preference){.sn-sticky-atc:not([hidden]){animation');
    expect(render('hk-sticky-atc', {}).html).toBe('');
  });

  it('quick view: a plain link to the product page, named for the product', () => {
    const { html } = render('hk-quick-view', { product });
    expect(html).toContain('<a class="sn-btn sn-btn-outline sn-quick-view-link" href="/en/products/mug" aria-label="Quick view of Mug &quot;A&quot;">Quick view</a>');
    expect(html).toContain('&quot;handle&quot;:&quot;mug&quot;');
    expect(render('hk-quick-view', { product: { id: 'p' } }).html).toBe('');
  });

  it('wishlist and compare: controls are hidden until the controller runs, targets are 44px', () => {
    const w = render('hk-wishlist', { product });
    expect(w.html).toMatch(/^<button type="button" class="sn-c1 sn-wishlist" data-hk-controller="wishlist" data-hk-product="p1"[^>]* aria-pressed="false" aria-label="Add to wishlist" hidden>/);
    expect(w.css).toContain('.sn-wishlist{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:44px;min-height:44px');
    const c = render('hk-compare', { product, max: 9 });
    expect(c.html).toContain('hidden><button type="button" class="sn-compare-toggle" aria-pressed="false">');
    expect(c.html).toContain('&quot;max&quot;:4');
    expect(render('hk-compare', { product, max: 1 }).html).toContain('&quot;max&quot;:2');
    expect(c.css).toContain('.sn-compare-toggle{display:inline-flex;align-items:center;gap:6px;min-width:44px;min-height:44px');
  });

  it('wishlist page and compare table: a no-JS note and a labelled, focusable scroll region', () => {
    expect(render('hk-wishlist-page', {}).html).toContain('<noscript><p>Turn on JavaScript to see your wishlist</p></noscript>');
    const t = render('hk-compare-table', {}).html;
    expect(t).toContain('aria-label="Product comparison"');
    expect(t).toContain('<div class="sn-compare-scroll" role="region" tabindex="0" hidden></div>');
  });

  it('prints Arabic words and uses logical (RTL-safe) CSS only', () => {
    expect(render('hk-quick-view', { product }, 'ar').html).toContain('>عرض سريع</a>');
    expect(render('hk-wishlist-page', {}, 'ar').html).toContain('لم تحفظ أي منتجات بعد');
    const all = CASES.map(([, tag, props, locale]) => render(tag, props, locale).css).join('\n');
    expect(all).not.toMatch(/(^|[;{])\s*(left|right|margin-left|margin-right|padding-left|padding-right)\s*:/);
    expect(all).not.toMatch(/text-align:(left|right)/);
  });

  it('every motion rule is behind prefers-reduced-motion', () => {
    for (const [, tag, props, locale] of CASES) {
      const css = render(tag, props, locale).css;
      for (const m of css.matchAll(/(animation|transition)\s*:/g)) {
        const before = css.slice(0, m.index);
        expect(before.lastIndexOf('@media (prefers-reduced-motion:no-preference)'), `${tag}: ${m[0]}`).toBeGreaterThan(-1);
      }
    }
  });
});

describe('hk-predictive-search', () => {
  it('is a labelled search form that submits to the search page without JavaScript', () => {
    const { html } = render('hk-predictive-search', {});
    expect(html).toContain('<form role="search" method="get" action="/en/search">');
    expect(html).toContain('<label class="sn-search-label sn-visually-hidden" for="c1-q">Search the store</label>');
    expect(html).toContain('name="q" maxlength="100" autocomplete="off" enterkeyhint="search"');
  });

  it('wires the ARIA combobox and listbox pattern', () => {
    const { html } = render('hk-predictive-search', {});
    expect(html).toContain('role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="c1-list" aria-haspopup="listbox"');
    expect(html).toContain('<div class="sn-psearch-list" id="c1-list" role="listbox" aria-label="Search the store"></div>');
    expect(html).toContain('<p class="sn-psearch-status sn-visually-hidden" role="status" aria-live="polite"></p>');
    expect(html).toContain('<div class="sn-psearch-panel" hidden>');
  });

  it('speaks Arabic and clamps the shortest query', () => {
    const ar = render('hk-predictive-search', { minChars: 99 }, 'ar');
    expect(ar.html).toContain('>بحث في المتجر</label>');
    expect(ar.html).toContain('لا توجد نتائج');
    expect(ar.html).toContain('&quot;minChars&quot;:6');
    expect(render('hk-predictive-search', { minChars: 'x' }).html).toContain('&quot;minChars&quot;:2');
  });

  it('keeps 44px targets and logical CSS', () => {
    const { css } = render('hk-predictive-search', {});
    expect(css).toContain('.sn-psearch input{flex:1 1 12em;min-width:0;min-height:44px');
    expect(css).toContain('.sn-psearch-link{display:flex;align-items:center;gap:12px;min-height:44px');
    expect(css).toContain('inset-inline:0');
  });
});

describe('hk-filters', () => {
  it('is a GET form that works without JavaScript, with the hidden fields kept', () => {
    const { html } = render('hk-filters', { facets });
    expect(html).toMatch(/^<form class="sn-c1 sn-filters" method="get" action="\/en\/collections\/shirts" aria-label="Filter products"/);
    expect(html).toContain('<input type="hidden" name="sort" value="price-asc"><input type="hidden" name="q" value="قميص">');
    expect(html).toContain('<button type="submit" class="sn-btn sn-btn-solid">Apply filters</button>');
    expect(html).toContain('<a class="sn-filters-clear" href="/en/collections/shirts">Clear all</a>');
  });

  it('prints the price range in whole currency units, rounded outwards', () => {
    const { html } = render('hk-filters', { facets });
    expect(html).toContain('name="price_min" min="99" max="1201" step="1" placeholder="99" value="200"');
    expect(html).toContain('name="price_max" min="99" max="1201" step="1" placeholder="1201">');
  });

  it('groups stock, options and tags as labelled fieldsets of checkboxes', () => {
    const { html } = render('hk-filters', { facets });
    expect(html).toContain('<fieldset class="sn-filter-group"><legend>Availability</legend>');
    expect(html).toContain('name="in_stock" value="1" checked');
    expect(html).toContain('<legend>Size</legend>');
    expect(html).toContain('name="option.Size" value="M" checked');
    expect(html).toContain('name="option.Size" value="XL" disabled');
    expect(html).toContain('<legend>Tags</legend>');
    expect(html).toContain('<span>Summer "25"</span>');
  });

  it('announces the result count and keeps 44px targets', () => {
    const { html, css } = render('hk-filters', { facets });
    expect(html).toContain('role="status" aria-live="polite">8 products</p>');
    expect(css).toContain('.sn-filter-check{display:flex;align-items:center;gap:10px;min-height:44px');
    expect(css).toContain('.sn-filter-range input{min-height:44px');
  });

  it('only offers the clear link when a filter is on, and prints nothing without facets', () => {
    expect(render('hk-filters', { facets: { ...facets, active_count: 0 } }).html).not.toContain('sn-filters-clear');
    expect(render('hk-filters', {}).html).toBe('');
    expect(render('hk-filters', { facets: { ...facets, price: null, in_stock: null, options: [], tags: [] } }).html).toBe('');
  });

  it('keeps a hostile target id out of the markup and speaks Arabic', () => {
    expect(render('hk-filters', { facets, target: 'a"><x' }).html).toContain('&quot;target&quot;:&quot;&quot;');
    const ar = render('hk-filters', { facets }, 'ar').html;
    expect(ar).toContain('<legend>السعر</legend>');
    expect(ar).toContain('>مسح الكل</a>');
    expect(ar).toContain('>8 منتج</p>');
  });
});

