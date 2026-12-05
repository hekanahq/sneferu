// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SECTION_RENDER_MAX as CORE_MAX, parseSectionRequest } from '@hekana/sneferu-core';
import type { Hekana } from '../hekana';
import { SECTION_RENDER_MAX, installThemeApi, type ThemeApiHandle } from './theme-api';
import type { CartHost } from './host';
import { line, makeHost } from './test-host';

let handle: ThemeApiHandle | undefined;
const win = () => window as unknown as Window & typeof globalThis & { hekana: Hekana };
const setup = (extra: Partial<Pick<CartHost, 'renderSections'>> = {}, lines = [line()]) => {
  const h = makeHost(lines);
  Object.assign(h.host, extra);
  handle = installThemeApi({ win: win(), host: h.host });
  return { ...h, hk: win().hekana };
};
afterEach(() => { handle?.dispose(); handle = undefined; vi.restoreAllMocks(); });

describe('hekana.sections.render', () => {
  it('keeps the core contract: same limit, same id rule', () => {
    expect(SECTION_RENDER_MAX).toBe(CORE_MAX);
    expect(parseSectionRequest('a,b,c,d,e,f')).toEqual({ ok: false, reason: 'too_many' });
  });
  it('asks the host, returns only the requested ids, and freezes the result', async () => {
    const renderSections = vi.fn(async () => ({ a: '<div>A</div>', zzz: '<b>x</b>', b: 5 as unknown as string }));
    const { hk } = setup({ renderSections });
    const out = await hk.sections.render(['a', 'b', 'a']);
    expect(renderSections).toHaveBeenCalledWith(['a', 'b']);
    expect(out).toEqual({ a: '<div>A</div>' });
    expect(Object.isFrozen(out)).toBe(true);
  });
  it('without a host method, fetches the current URL with ?sections= as JSON', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ header: '<header></header>' }) }));
    (window as unknown as { fetch: unknown }).fetch = fetchMock;
    window.history.replaceState({}, '', '/products/x?section_id=old&v=1');
    const { hk } = setup();
    await expect(hk.sections.render(['header'])).resolves.toEqual({ header: '<header></header>' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new URL(url).searchParams.get('sections')).toBe('header');
    expect(new URL(url).searchParams.get('section_id')).toBeNull();
    expect(new URL(url).searchParams.get('v')).toBe('1');
    expect((init.headers as Record<string, string>).Accept).toBe('application/json');
  });
  it('rejects past five ids, on none, and on a bad id, without calling out', async () => {
    const renderSections = vi.fn(async () => ({}));
    const { hk } = setup({ renderSections });
    await expect(hk.sections.render(['a', 'b', 'c', 'd', 'e', 'f'])).rejects.toBeInstanceOf(RangeError);
    await expect(hk.sections.render([])).rejects.toBeInstanceOf(RangeError);
    await expect(hk.sections.render(['a b'])).rejects.toBeInstanceOf(RangeError);
    expect(renderSections).not.toHaveBeenCalled();
    expect(hk.sections.max).toBe(5);
  });
  it('a failed response rejects', async () => {
    (window as unknown as { fetch: unknown }).fetch = vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) }));
    const { hk } = setup();
    await expect(hk.sections.render(['a'])).rejects.toThrow(/404/);
  });
});

describe('hekana.cart.summary', () => {
  it('counts items and sums the subtotal from the current lines', () => {
    const { hk } = setup({}, [line({ key: 'a', quantity: 2, unitPrice: 10000 }), line({ key: 'b', quantity: 1, unitPrice: 2500 })]);
    expect(hk.cart.summary()).toMatchObject({ itemCount: 3, lineCount: 2, subtotal: 22500, currency: expect.any(String) });
    expect(typeof hk.cart.summary().formattedSubtotal).toBe('string');
    expect(Object.isFrozen(hk.cart.summary())).toBe(true);
  });
});
