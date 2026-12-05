// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { startControllers, EVENT_CONTENT_REPLACED } from './index';
import { makeHost } from './test-host';

const registry = createDefaultRegistry();
const render = (tag: string, props: Record<string, unknown>) => {
  const c: TagRenderContext = { id: 'c1', css: () => {}, controller: () => {}, data: {}, locale: 'en', dir: 'ltr', t: (k) => k, renderChildren: () => '', url: (p) => defaultUrl(p, 'en') };
  return registry.get(tag)!.render(props, c);
};
const facets = (over: Record<string, unknown> = {}) => ({
  action: '/collections/shirts', hidden: [{ name: 'sort', value: 'price-asc' }],
  price: { min: 10000, max: 90000, from: null, to: null }, in_stock: { count: 5, active: false },
  options: [{ name: 'Size', param: 'option.Size', values: [{ value: 'M', label: 'M', count: 3, active: false }] }],
  tags: [], active_count: 0, clear_url: '/collections/shirts', total: 5, ...over,
});
const page = (f: ReturnType<typeof facets>, cards: string[]) =>
  `<div id="results"><ul>${cards.map((c) => `<li>${c}</li>`).join('')}</ul><a href="/en/collections/shirts?page=2">next</a></div>${render('hk-filters', { facets: f, target: 'results' })}`;

const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const tick = async () => {
  await vi.advanceTimersByTimeAsync(400);
};

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = page(facets(), ['A', 'B']);
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('hk-filters controller', () => {
  it('leaves the plain GET form alone when the host cannot fetch pages', async () => {
    const td = startControllers(document.body, makeHost().host);
    const e = new Event('submit', { cancelable: true, bubbles: true });
    $('form').dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
    td();
  });

  it('updates the results and the form in place, and the address', async () => {
    const asked: string[] = [];
    const t = makeHost();
    t.host.fetchPage = async (url) => (asked.push(url), page(facets({ active_count: 1, total: 2, options: [{ name: 'Size', param: 'option.Size', values: [{ value: 'M', label: 'M', count: 2, active: true }] }] }), ['A']));
    const td = startControllers(document.body, t.host);
    const box = document.querySelector<HTMLInputElement>('input[name="option.Size"]')!;
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    await tick();
    expect(asked).toEqual(['/en/collections/shirts?sort=price-asc&option.Size=M']);
    expect(document.querySelectorAll('#results li')).toHaveLength(1);
    expect(location.pathname + location.search).toBe('/en/collections/shirts?sort=price-asc&option.Size=M');
    expect($('.sn-filters-status').textContent).toBe('2 products');
    expect(document.querySelector<HTMLInputElement>('input[name="option.Size"]')!.checked).toBe(true);
    expect($('.sn-filters-clear')).not.toBeNull();
    td();
  });

  it('sends only the filled fields, once for a burst of changes', async () => {
    const asked: string[] = [];
    const t = makeHost();
    t.host.fetchPage = async (url) => (asked.push(url), page(facets(), ['A']));
    const td = startControllers(document.body, t.host);
    const min = document.querySelector<HTMLInputElement>('input[name=price_min]')!;
    min.value = '250';
    min.dispatchEvent(new Event('change', { bubbles: true }));
    min.value = '300';
    min.dispatchEvent(new Event('change', { bubbles: true }));
    await tick();
    expect(asked).toEqual(['/en/collections/shirts?sort=price-asc&price_min=300']);
    td();
  });

  it('starts controllers inside the new results through the replaced event', async () => {
    const t = makeHost();
    t.host.fetchPage = async () => page(facets(), ['<span data-hk-controller="cart-count" aria-live="polite" hidden></span>']);
    const td = startControllers(document.body, t.host);
    const seen = vi.fn();
    document.body.addEventListener(EVENT_CONTENT_REPLACED, seen);
    document.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await tick();
    expect(seen).toHaveBeenCalledTimes(1);
    td();
  });

  it('drops scripts from the fetched page and falls back to a page load when the area is missing', async () => {
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign, pathname: '/en/collections/shirts', search: '' }, configurable: true });
    const t = makeHost();
    t.host.fetchPage = async () => '<p>no results area here</p>';
    const td = startControllers(document.body, t.host);
    document.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await tick();
    expect(assign).toHaveBeenCalledTimes(1);
    t.host.fetchPage = async () => page(facets(), ['A']).replace('<ul>', '<script>window.x=1</script><ul>');
    document.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await tick();
    expect(document.querySelector('#results script')).toBeNull();
    td();
  });

  it('falls back to a page load when the host cannot load the page', async () => {
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign, pathname: '/en/collections/shirts', search: '' }, configurable: true });
    const t = makeHost();
    t.host.fetchPage = async () => null;
    const td = startControllers(document.body, t.host);
    document.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await tick();
    expect(assign).toHaveBeenCalledWith('/en/collections/shirts?sort=price-asc');
    td();
  });
});
