// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { startControllers, type ProductSummary, type QuickViewProduct } from './index';
import { makeHost } from './test-host';
import { idStore } from './store';

const registry = createDefaultRegistry();
const render = (tag: string, props: Record<string, unknown>, kids = '', locale: 'ar' | 'en' = 'en', id = 'c1') => {
  const c: TagRenderContext = { id, css: () => {}, controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => k, renderChildren: () => kids, url: (p) => defaultUrl(p, locale) };
  return registry.get(tag)!.render(props, c);
};
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const $$ = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));
const click = (e: Element) => e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const press = (k: string, target: Element = document.activeElement!) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const tick = () => new Promise((ok) => setTimeout(ok, 0));
const product = { id: 'P1', title: 'Mug', handle: 'mug', url: '/products/mug', price: 1000, available: true, images: [{ url: 'https://cdn.x/1.webp' }] };

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});
afterEach(() => {
  document.body.innerHTML = '';
});

describe('hk-tabs', () => {
  const html = (locale: 'ar' | 'en' = 'en') =>
    render('hk-tabs', { label: 'Details' }, render('hk-tab', { label: 'One' }, '<p>a</p>', locale, 't1') + render('hk-tab', { label: 'Two' }, '<p>b</p>', locale, 't2') + render('hk-tab', { label: 'Three' }, '<p>c</p>', locale, 't3'), locale);

  it('stacks the panels under their headings without the controller', () => {
    document.body.innerHTML = html();
    expect($$('.sn-tab-panel')).toHaveLength(3);
    expect($$('.sn-tab-panel[hidden]')).toHaveLength(0);
    expect($('.sn-tab-heading').textContent).toBe('One');
  });

  it('builds a tablist with the ARIA tab pattern and roving tabindex', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    const tabs = $$('[role=tab]');
    expect($('[role=tablist]').getAttribute('aria-label')).toBe('Details');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    const panels = $$('[role=tabpanel]');
    expect(panels.map((p) => p.hasAttribute('hidden'))).toEqual([false, true, true]);
    expect(tabs[1]!.getAttribute('aria-controls')).toBe(panels[1]!.id);
    expect(panels[1]!.getAttribute('aria-labelledby')).toBe(tabs[1]!.id);
    td();
    expect($$('[role=tab]')).toHaveLength(0);
    expect($$('.sn-tab-panel[hidden]')).toHaveLength(0);
  });

  it('moves with the arrow keys, Home and End, and mirrors them in RTL', () => {
    document.body.innerHTML = `<div dir="ltr">${html()}</div>`;
    let td = startControllers(document.body, makeHost().host);
    let tabs = $$('[role=tab]');
    tabs[0]!.focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1]!.getAttribute('aria-selected')).toBe('true');
    press('End');
    expect(document.activeElement).toBe(tabs[2]);
    press('ArrowRight');
    expect(document.activeElement).toBe(tabs[0]);
    press('Home');
    expect(document.activeElement).toBe(tabs[0]);
    td();
    document.body.innerHTML = `<div dir="rtl">${html('ar')}</div>`;
    td = startControllers(document.body, makeHost().host);
    tabs = $$('[role=tab]');
    tabs[0]!.focus();
    press('ArrowLeft');
    expect(document.activeElement).toBe(tabs[1]);
    press('ArrowRight');
    expect(document.activeElement).toBe(tabs[0]);
    td();
  });

  it('selects a tab on click and opens the configured first tab', () => {
    document.body.innerHTML = render('hk-tabs', { initial: 2 }, render('hk-tab', { label: 'A' }, 'a', 'en', 't1') + render('hk-tab', { label: 'B' }, 'b', 'en', 't2'));
    const td = startControllers(document.body, makeHost().host);
    const tabs = $$('[role=tab]');
    expect(tabs[1]!.getAttribute('aria-selected')).toBe('true');
    click(tabs[0]!);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect($$('[role=tabpanel]')[1]!.hasAttribute('hidden')).toBe(true);
    td();
  });
});

describe('hk-accordion', () => {
  const html = (single: boolean) => render('hk-accordion', { single }, render('hk-accordion-item', { label: 'Q1' }, 'a1', 'en', 'i1') + render('hk-accordion-item', { label: 'Q2', open: true }, 'a2', 'en', 'i2'));

  it('is plain details elements, one name for the whole group when single', () => {
    document.body.innerHTML = html(true);
    const items = $$('details');
    expect(items.map((d) => d.getAttribute('name'))).toEqual(['c1-group', 'c1-group']);
    expect(items[1]!.hasAttribute('open')).toBe(true);
    document.body.innerHTML = html(false);
    expect($$('details').every((d) => !d.hasAttribute('name'))).toBe(true);
  });

  it('keeps one item open when single, even where details name is not supported', () => {
    document.body.innerHTML = html(true);
    const items = $$('details') as HTMLDetailsElement[];
    for (const d of items) d.removeAttribute('name');
    const td = startControllers(document.body, makeHost().host);
    items[0]!.open = true;
    items[0]!.dispatchEvent(new Event('toggle'));
    expect(items[1]!.open).toBe(false);
    td();
  });

  it('moves between headings with the arrow keys', () => {
    document.body.innerHTML = html(false);
    const td = startControllers(document.body, makeHost().host);
    const heads = $$('summary');
    heads[0]!.focus();
    press('ArrowDown');
    expect(document.activeElement).toBe(heads[1]);
    press('ArrowDown');
    expect(document.activeElement).toBe(heads[0]);
    press('End');
    expect(document.activeElement).toBe(heads[1]);
    td();
  });
});

describe('hk-modal', () => {
  const html = (extra = '') => `${extra}${render('hk-modal', { label: 'Size guide', heading: 'Sizes' }, '<button id="in1">a</button><button id="in2">b</button>')}`;

  it('opens from its trigger, traps focus, closes on Esc and returns focus', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    const trigger = $('.sn-modal-trigger');
    trigger.focus();
    click(trigger);
    expect($('dialog').hasAttribute('open')).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    $('#in2').focus();
    press('Tab');
    expect(document.activeElement).toBe($('.sn-modal-close'));
    press('Escape');
    expect($('dialog').hasAttribute('open')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    td();
  });

  it('closes from the close link without leaving a # in the address', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    click($('.sn-modal-trigger'));
    const close = $('.sn-modal-close');
    const e = new MouseEvent('click', { bubbles: true, cancelable: true });
    close.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect($('dialog').hasAttribute('open')).toBe(false);
    td();
  });

  it('opens from any link to its anchor', () => {
    document.body.innerHTML = html('<a id="ext" href="#c1-modal">open</a>');
    const td = startControllers(document.body, makeHost().host);
    click($('#ext'));
    expect($('dialog').hasAttribute('open')).toBe(true);
    td();
  });
});

describe('hk-sticky-atc', () => {
  const mainForm = '<form data-hk-controller="add-to-cart" data-hk-product="P1" data-hk-config="{}"><button type="submit" id="main">Add</button></form>';
  let observe: ((e: Partial<IntersectionObserverEntry>) => void) | null = null;
  const real = globalThis.IntersectionObserver;
  beforeEach(() => {
    globalThis.IntersectionObserver = class {
      constructor(cb: (e: IntersectionObserverEntry[]) => void) {
        observe = (e) => cb([e as IntersectionObserverEntry]);
      }
      observe() {}
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return [];
      }
    } as unknown as typeof IntersectionObserver;
  });
  afterEach(() => {
    globalThis.IntersectionObserver = real;
    observe = null;
  });

  it('stays hidden until the main form scrolls past, then submits the main form', () => {
    document.body.innerHTML = mainForm + render('hk-sticky-atc', { product });
    const clicked: number[] = [];
    $('#main').addEventListener('click', () => clicked.push(1));
    const td = startControllers(document.body, makeHost().host);
    const bar = $('.sn-sticky-atc');
    expect(bar.hasAttribute('hidden')).toBe(true);
    observe!({ isIntersecting: false, boundingClientRect: { bottom: -10 } as DOMRectReadOnly });
    expect(bar.hasAttribute('hidden')).toBe(false);
    click($('.sn-sticky-button'));
    expect(clicked).toHaveLength(1);
    observe!({ isIntersecting: true, boundingClientRect: { bottom: 200 } as DOMRectReadOnly });
    expect(bar.hasAttribute('hidden')).toBe(true);
    td();
  });

  it('does not show when the form is still below the viewport', () => {
    document.body.innerHTML = mainForm + render('hk-sticky-atc', { product });
    const td = startControllers(document.body, makeHost().host);
    observe!({ isIntersecting: false, boundingClientRect: { bottom: 2000 } as DOMRectReadOnly });
    expect($('.sn-sticky-atc').hasAttribute('hidden')).toBe(true);
    td();
  });

  it('follows the variant: price and the disabled state of the main button', async () => {
    document.body.innerHTML = mainForm + render('hk-sticky-atc', { product });
    const { host } = makeHost();
    const td = startControllers(document.body, host);
    document.body.dispatchEvent(new CustomEvent('hk:variant-change', { bubbles: true, detail: { productId: 'P1', variant: { id: 'V2', price: 2500 } } }));
    expect($('.sn-sticky-price .sn-now').textContent).toBe('E25');
    ($('#main') as HTMLButtonElement).disabled = true;
    await tick();
    expect(($('.sn-sticky-button') as HTMLButtonElement).disabled).toBe(true);
    expect($('.sn-sticky-button').textContent).toBe('Sold out');
    td();
  });

  it('sits above a visible consent bar', () => {
    document.body.innerHTML = `<div id="cookie-banner" style="position:fixed;bottom:0"></div>${mainForm}${render('hk-sticky-atc', { product })}`;
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    $('#cookie-banner').getBoundingClientRect = () => ({ top: 740, bottom: 800, height: 60, left: 0, right: 0, width: 0, x: 0, y: 740, toJSON() {} }) as DOMRect;
    const td = startControllers(document.body, makeHost().host);
    observe!({ isIntersecting: false, boundingClientRect: { bottom: -1 } as DOMRectReadOnly });
    expect($('.sn-sticky-atc').style.getPropertyValue('--hk-sticky-offset')).toBe('60px');
    td();
  });

  it('stays hidden when the page has no main add-to-cart form', () => {
    document.body.innerHTML = render('hk-sticky-atc', { product });
    const td = startControllers(document.body, makeHost().host);
    expect(observe).toBeNull();
    expect($('.sn-sticky-atc').hasAttribute('hidden')).toBe(true);
    td();
  });
});

describe('hk-quick-view', () => {
  const full: QuickViewProduct = {
    id: 'P1', title: 'Mug', url: '/products/mug', price: 1000, available: true, hasVariants: true, description: 'A mug',
    images: [{ url: 'https://cdn.x/1.webp', alt: 'front' }, { url: 'https://cdn.x/2.webp' }],
    options: [{ name: 'Size', values: ['S', 'M'] }],
    variants: [
      { id: 'V1', title: 'S', price: 1000, available: true, options: ['S'] },
      { id: 'V2', title: 'M', price: 2500, compareAt: 3000, available: false, options: ['M'] },
    ],
  };
  const setup = (loader: (h: string) => Promise<QuickViewProduct | null>) => {
    document.body.innerHTML = render('hk-quick-view', { product });
    const t = makeHost();
    t.host.quickView = loader;
    return { ...t, td: startControllers(document.body, t.host) };
  };

  it('leaves the link alone when the host cannot load products', () => {
    document.body.innerHTML = render('hk-quick-view', { product });
    const td = startControllers(document.body, makeHost().host);
    const e = new MouseEvent('click', { bubbles: true, cancelable: true });
    $('.sn-quick-view-link').dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    expect($$('dialog')).toHaveLength(0);
    td();
  });

  it('opens a dialog, loads the product, follows the variant and adds to the cart', async () => {
    const asked: string[] = [];
    const { calls, td } = setup(async (h) => (asked.push(h), full));
    click($('.sn-quick-view-link'));
    expect($('dialog').hasAttribute('open')).toBe(true);
    await tick();
    expect(asked).toEqual(['mug']);
    expect($('dialog').getAttribute('aria-label')).toBe('Mug');
    expect($('.sn-qv-title').textContent).toBe('Mug');
    expect($('.sn-qv-price .sn-now').textContent).toBe('E10');
    expect($$('.sn-qv-thumb')).toHaveLength(2);
    click($('.sn-qv-add'));
    await tick();
    expect(calls.add).toEqual([{ productId: 'P1', variantId: 'V1', quantity: 1 }]);
    const sel = $<HTMLSelectElement>('.sn-qv-select');
    sel.value = 'M';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect($('.sn-qv-price .sn-now').textContent).toBe('E25');
    expect($('.sn-qv-price .sn-was').textContent).toBe('E30');
    expect(($('.sn-qv-add') as HTMLButtonElement).disabled).toBe(true);
    press('Escape');
    expect($('dialog').hasAttribute('open')).toBe(false);
    td();
  });

  it('shows a message with a link to the product when it cannot be loaded', async () => {
    const { td } = setup(async () => null);
    click($('.sn-quick-view-link'));
    await tick();
    expect($('.sn-qv-status').textContent).toBe('Could not load this product');
    expect($<HTMLAnchorElement>('.sn-qv-link').getAttribute('href')).toBe('/en/products/mug');
    td();
  });

  it('lets a modified click open the product page', () => {
    const { td } = setup(async () => full);
    const e = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    $('.sn-quick-view-link').dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    td();
  });
});

describe('hk-wishlist', () => {
  it('stays hidden without the controller and toggles with aria-pressed once it runs', () => {
    document.body.innerHTML = render('hk-wishlist', { product });
    const btn = $('.sn-wishlist');
    expect(btn.hasAttribute('hidden')).toBe(true);
    const td = startControllers(document.body, makeHost().host);
    expect(btn.hasAttribute('hidden')).toBe(false);
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    click(btn);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.getAttribute('aria-label')).toBe('Remove from wishlist');
    expect(JSON.parse(localStorage.getItem('hk:wishlist')!)).toEqual(['P1']);
    click(btn);
    expect(JSON.parse(localStorage.getItem('hk:wishlist')!)).toEqual([]);
    td();
  });

  it('keeps the list per store scope', () => {
    document.body.innerHTML = render('hk-wishlist', { product });
    const t = makeHost();
    t.host.scope = 'shop-a';
    const td = startControllers(document.body, t.host);
    click($('.sn-wishlist'));
    expect(localStorage.getItem('hk:wishlist:shop-a')).toBe('["P1"]');
    expect(localStorage.getItem('hk:wishlist')).toBeNull();
    td();
  });

  it('merges the browser list into the account of a signed-in customer and mirrors toggles', async () => {
    localStorage.setItem('hk:wishlist', '["P9"]');
    document.body.innerHTML = render('hk-wishlist', { product });
    const t = makeHost();
    const log: string[] = [];
    t.host.wishlist = {
      load: async () => ['P7'],
      merge: async (ids) => (log.push(`merge:${ids.join(',')}`), ['P7', 'P9']),
      add: async (id) => void log.push(`add:${id}`),
      remove: async (id) => void log.push(`remove:${id}`),
    };
    const td = startControllers(document.body, t.host);
    await tick();
    expect(idStore('hk:wishlist').get()).toEqual(['P7', 'P9']);
    click($('.sn-wishlist'));
    click($('.sn-wishlist'));
    expect(log).toEqual(['merge:P9', 'add:P1', 'remove:P1']);
    td();
  });

  it('stays on the local list for a guest and when the account call fails', async () => {
    document.body.innerHTML = render('hk-wishlist', { product });
    const t = makeHost();
    t.host.wishlist = { load: async () => { throw new Error('offline'); }, merge: async () => null, add: async () => {}, remove: async () => {} };
    const td = startControllers(document.body, t.host);
    await tick();
    click($('.sn-wishlist'));
    expect($('.sn-wishlist').getAttribute('aria-pressed')).toBe('true');
    td();
  });

  it('shows the saved products on the wishlist page and removes them', async () => {
    localStorage.setItem('hk:wishlist', '["P1","P2"]');
    document.body.innerHTML = render('hk-wishlist-page', {});
    const t = makeHost();
    const list: ProductSummary[] = [
      { id: 'P1', title: 'Mug', url: '/products/mug', price: 1000, available: true, image: 'https://cdn.x/1.webp' },
      { id: 'P2', title: 'Cap', url: '/products/cap', price: 500, available: false },
    ];
    t.host.products = async (ids) => list.filter((p) => ids.includes(p.id));
    const td = startControllers(document.body, t.host);
    await tick();
    expect($$('.sn-wishlist-item')).toHaveLength(2);
    expect($('.sn-wishlist-empty').hasAttribute('hidden')).toBe(true);
    expect($$('.sn-wishlist-item')[1]!.textContent).toContain('Sold out');
    click($$('.sn-wishlist-remove')[0]!);
    await tick();
    expect($$('.sn-wishlist-item')).toHaveLength(1);
    click($('.sn-wishlist-remove'));
    await tick();
    expect($('.sn-wishlist-empty').hasAttribute('hidden')).toBe(false);
    td();
  });
});

describe('hk-compare', () => {
  const items: ProductSummary[] = ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({
    id: `P${i + 1}`, title: n, url: `/products/${n}`, price: 1000 * (i + 1), available: i !== 1,
    options: [{ name: 'Color', values: ['Red', 'Blue'] }, ...(i === 0 ? [{ name: 'Size', values: ['S'] }] : [])],
  }));

  it('limits the picks to the configured maximum and explains it', () => {
    document.body.innerHTML = items.slice(0, 3).map((p, i) => render('hk-compare', { product: { id: p.id }, max: 2 }, '', 'en', `c${i}`)).join('');
    const td = startControllers(document.body, makeHost().host);
    const toggles = $$('.sn-compare-toggle');
    click(toggles[0]!);
    click(toggles[1]!);
    click(toggles[2]!);
    expect(toggles.map((t) => t.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false']);
    expect($$('.sn-compare-note')[2]!.textContent).toBe('You can compare up to 2 products');
    expect(JSON.parse(localStorage.getItem('hk:compare')!)).toEqual(['P1', 'P2']);
    click(toggles[0]!);
    expect($$('.sn-compare-note')[2]!.hasAttribute('hidden')).toBe(true);
    td();
  });

  it('shows the compare link from two picks on', () => {
    document.body.innerHTML = [0, 1].map((i) => render('hk-compare', { product: { id: `P${i + 1}` }, href: '/compare' }, '', 'en', `c${i}`)).join('');
    const td = startControllers(document.body, makeHost().host);
    const link = () => $$('.sn-compare-link')[0]!;
    expect(link().hasAttribute('hidden')).toBe(true);
    click($$('.sn-compare-toggle')[0]!);
    click($$('.sn-compare-toggle')[1]!);
    expect(link().hasAttribute('hidden')).toBe(false);
    expect(link().getAttribute('href')).toBe('/en/compare');
    td();
  });

  it('renders a table with a caption, column and row headers and the option rows', async () => {
    localStorage.setItem('hk:compare', '["P1","P2","P3"]');
    document.body.innerHTML = render('hk-compare-table', {});
    const t = makeHost();
    t.host.products = async (ids) => items.filter((p) => ids.includes(p.id));
    const td = startControllers(document.body, t.host);
    await tick();
    const table = $('table');
    expect(table.querySelector('caption')!.textContent).toBe('Product comparison');
    expect($$('thead th[scope=col]')).toHaveLength(3);
    const rows = $$('tbody tr').map((r) => r.querySelector('th')!.textContent);
    expect(rows).toEqual(['Price', 'Availability', 'Color', 'Size']);
    expect($$('tbody tr')[1]!.textContent).toContain('Sold out');
    expect($('.sn-compare-scroll').getAttribute('tabindex')).toBe('0');
    click($$('.sn-compare-remove')[0]!);
    await tick();
    expect($$('thead th[scope=col]')).toHaveLength(2);
    click($$('.sn-compare-remove')[0]!);
    await tick();
    expect($('table', )).toBeNull();
    expect($('.sn-compare-hint').textContent).toBe('Pick at least one more product to compare');
    td();
  });
});
