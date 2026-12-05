// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { startControllers, normalizeSearch, matchRanges, type SuggestResult } from './index';
import { makeHost } from './test-host';
import vectors from './search-normalize.vectors.json';

const registry = createDefaultRegistry();
const render = (props: Record<string, unknown> = {}, locale: 'ar' | 'en' = 'en') => {
  const c: TagRenderContext = { id: 'c1', css: () => {}, controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => k, renderChildren: () => '', url: (p) => defaultUrl(p, locale) };
  return registry.get('hk-predictive-search')!.render(props, c);
};
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const $$ = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));
const type = (v: string) => {
  const i = $<HTMLInputElement>('input[name=q]');
  i.value = v;
  i.dispatchEvent(new Event('input', { bubbles: true }));
};
const key = (k: string) => $('input[name=q]').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const flush = async () => {
  await vi.advanceTimersByTimeAsync(200);
};

const result: SuggestResult = {
  products: [{ id: 'P1', title: 'قميص أبيض', url: '/products/shirt', price: 1500, available: true, image: 'https://cdn.x/1.webp' }, { id: 'P2', title: 'Cap', url: '/products/cap', price: 500, available: false }],
  collections: [{ title: 'القمصان', url: '/collections/shirts' }],
  pages: [{ title: 'Size guide', url: '/pages/sizes' }],
  queries: ['قميص رجالي'],
};

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = render();
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('normalizeSearch', () => {
  for (const [input, expected] of vectors as Array<[string, string]>) {
    it(`${JSON.stringify(input)} -> ${JSON.stringify(expected)}`, () => expect(normalizeSearch(input)).toBe(expected));
  }
  it('finds the original text that matches a differently written query', () => {
    expect(matchRanges('قميص أبيض', 'ابيض')).toEqual([[5, 9]]);
    expect(matchRanges('مُحَمَّد علي', 'محمد')).toEqual([[0, 8]]);
    expect(matchRanges('Black Tee', 'tee')).toEqual([[6, 9]]);
    expect(matchRanges('abc', '')).toEqual([]);
  });
});

describe('hk-predictive-search controller', () => {
  it('is the plain search form when the host cannot suggest', async () => {
    const td = startControllers(document.body, makeHost().host);
    type('shirt');
    await flush();
    expect($('.sn-psearch-panel').hasAttribute('hidden')).toBe(true);
    td();
  });

  it('asks after a short pause, only from the shortest length, and shows grouped suggestions', async () => {
    const asked: string[] = [];
    const t = makeHost();
    t.host.suggest = async (q) => (asked.push(q), result);
    const td = startControllers(document.body, t.host);
    type('ق');
    await flush();
    expect(asked).toEqual([]);
    type('قم');
    type('قمي');
    await flush();
    expect(asked).toEqual(['قمي']);
    expect($('.sn-psearch-panel').hasAttribute('hidden')).toBe(false);
    expect($<HTMLInputElement>('input[name=q]').getAttribute('aria-expanded')).toBe('true');
    expect($$('.sn-psearch-heading').map((h) => h.textContent)).toEqual(['Suggestions', 'Products', 'Collections', 'Pages']);
    expect($$('[role=option]').length).toBe(1 + 2 + 1 + 1 + 1);
    expect($$('.sn-psearch-group').every((g) => g.getAttribute('role') === 'group')).toBe(true);
    expect($('.sn-psearch-status').textContent).toBe('4 results');
    td();
  });

  it('highlights the matching text even when written with other Arabic letter forms', async () => {
    const t = makeHost();
    t.host.suggest = async () => result;
    const td = startControllers(document.body, t.host);
    type('ابيض');
    await flush();
    expect($('.sn-psearch-title mark').textContent).toBe('أبيض');
    td();
  });

  it('serves a repeated query (including Arabic spelling variants) from its cache', async () => {
    const asked: string[] = [];
    const t = makeHost();
    t.host.suggest = async (q) => (asked.push(q), result);
    const td = startControllers(document.body, t.host);
    type('أبيض');
    await flush();
    type('ابيض');
    await flush();
    expect(asked).toEqual(['أبيض']);
    expect($$('[role=option]').length).toBeGreaterThan(0);
    td();
  });

  it('moves through the suggestions with the arrow keys and follows the chosen one on Enter', async () => {
    const t = makeHost();
    t.host.suggest = async () => result;
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign }, configurable: true });
    const td = startControllers(document.body, t.host);
    type('shirt');
    await flush();
    const input = $<HTMLInputElement>('input[name=q]');
    key('ArrowDown');
    const opts = $$('[role=option]');
    expect(opts[0]!.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(opts[0]!.id);
    key('ArrowUp');
    expect(opts[opts.length - 1]!.getAttribute('aria-selected')).toBe('true');
    key('ArrowDown');
    key('ArrowDown');
    expect(opts[1]!.getAttribute('aria-selected')).toBe('true');
    key('Enter');
    expect(assign).toHaveBeenCalledTimes(1);
    expect(String(assign.mock.calls[0]![0])).toContain('/products/shirt');
    td();
  });

  it('lets Enter submit the form when no suggestion is highlighted', async () => {
    const t = makeHost();
    t.host.suggest = async () => result;
    const td = startControllers(document.body, t.host);
    type('shirt');
    await flush();
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign }, configurable: true });
    key('Enter');
    expect(assign).not.toHaveBeenCalled();
    td();
  });

  it('closes on Escape, on Tab and on a click elsewhere', async () => {
    const t = makeHost();
    t.host.suggest = async () => result;
    const td = startControllers(document.body, t.host);
    for (const close of [() => key('Escape'), () => key('Tab'), () => document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))]) {
      type('shirt');
      await flush();
      expect($('.sn-psearch-panel').hasAttribute('hidden')).toBe(false);
      close();
      expect($('.sn-psearch-panel').hasAttribute('hidden')).toBe(true);
      expect($<HTMLInputElement>('input[name=q]').getAttribute('aria-expanded')).toBe('false');
      $<HTMLInputElement>('input[name=q]').value = '';
      type('');
      await flush();
    }
    td();
  });

  it('shows a no-results message and drops a slow answer to an older query', async () => {
    const t = makeHost();
    const resolvers: Array<(r: SuggestResult | null) => void> = [];
    t.host.suggest = (q) => new Promise((ok) => resolvers.push((r) => ok(r && q === 'old' ? { ...r, queries: ['stale'] } : r)));
    const td = startControllers(document.body, t.host);
    type('old');
    await flush();
    type('newer');
    await flush();
    resolvers[0]!(result);
    resolvers[1]!({ products: [], collections: [], pages: [], queries: [] });
    await vi.advanceTimersByTimeAsync(0);
    expect($('.sn-psearch-empty').hasAttribute('hidden')).toBe(false);
    expect($('.sn-psearch-list').hasAttribute('hidden')).toBe(true);
    expect($('.sn-psearch-status').textContent).toBe('No results');
    expect(document.body.textContent).not.toContain('stale');
    td();
  });

  it('works right to left: the panel starts at the logical start edge and the labels are Arabic', async () => {
    document.body.innerHTML = `<div dir="rtl">${render({}, 'ar')}</div>`;
    const t = makeHost();
    t.host.suggest = async () => result;
    const td = startControllers(document.body, t.host);
    type('قميص');
    await flush();
    expect($$('.sn-psearch-heading').map((h) => h.textContent)).toEqual(['اقتراحات البحث', 'المنتجات', 'الأقسام', 'الصفحات']);
    expect($('.sn-psearch-all').textContent).toBe('عرض كل النتائج لـ «قميص»');
    expect($('.sn-psearch-status').textContent).toBe('4 نتيجة');
    td();
  });
});
