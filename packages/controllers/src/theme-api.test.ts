// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hekana } from '../hekana';
import { HEKANA_API_VERSION, installThemeApi, notifySectionLoad, notifySectionUnload, publicEventData, type ThemeApiHandle } from './theme-api';
import { EVENT_VARIANT_CHANGE, type CartHost } from './host';
import { line, makeHost } from './test-host';

type Extra = Partial<Pick<CartHost, 'product' | 'subscribeEvents'>>;
let handle: ThemeApiHandle | undefined;
const win = () => window as unknown as Window & typeof globalThis & { hekana: Hekana };
const setup = (extra: Extra = {}, lines = [line()]) => {
  const h = makeHost(lines);
  Object.assign(h.host, extra);
  handle = installThemeApi({ win: win(), host: h.host });
  return { ...h, hk: win().hekana };
};
beforeEach(() => { document.body.innerHTML = '<div data-hk-theme="t" dir="rtl"><div id="s1" data-hk-section="hero"></div></div>'; });
afterEach(() => { handle?.dispose(); handle = undefined; vi.restoreAllMocks(); });

describe('window.hekana', () => {
  it('is versioned, frozen, and typed by hekana.d.ts', () => {
    const { hk } = setup();
    const typed: Hekana = hk;
    expect(typed.version).toBe(HEKANA_API_VERSION);
    expect(HEKANA_API_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(Object.isFrozen(hk)).toBe(true);
    expect(() => { (hk as unknown as { version: string }).version = '9'; }).toThrow();
    expect(() => { (win() as unknown as { hekana: unknown }).hekana = {}; }).toThrow();
  });
  it('exposes locale, direction, currency and formatMoney', () => {
    const { hk } = setup();
    expect([hk.locale, hk.currency, hk.direction]).toEqual(['en', 'EGP', 'rtl']);
    expect(hk.formatMoney(2500)).toBe('E25');
  });
  it('is removed on dispose', () => {
    setup();
    handle!.dispose();
    expect((win() as unknown as { hekana?: unknown }).hekana).toBeUndefined();
  });
});

describe('hekana.cart', () => {
  it('get returns a frozen snapshot, not the host array', () => {
    const { hk, state } = setup();
    const lines = hk.cart.get();
    expect(lines).toHaveLength(1);
    expect(Object.isFrozen(lines)).toBe(true);
    expect(Object.isFrozen(lines[0])).toBe(true);
    expect(lines).not.toBe(state.lines);
  });
  it('add, update and remove go through the host with clean values', async () => {
    const { hk, calls } = setup();
    expect(await hk.cart.add({ productId: 'P9', variantId: 'V1', quantity: 3 })).toEqual({ ok: true });
    expect(calls.add[0]).toEqual({ productId: 'P9', variantId: 'V1', quantity: 3 });
    await hk.cart.add({ productId: 'P9', quantity: -4 });
    expect(calls.add[1].quantity).toBe(1);
    await hk.cart.add({ productId: 'P9', quantity: 1e9 });
    expect(calls.add[2].quantity).toBe(9999);
    expect((await hk.cart.add({ productId: '' })).ok).toBe(false);
    hk.cart.update('k1', 4.7);
    hk.cart.remove('k1');
    expect(calls.update).toEqual([['k1', 4]]);
    expect(calls.remove).toEqual(['k1']);
  });
  it('fires change with the new lines, and off stops it', () => {
    const { hk, set } = setup();
    const fn = vi.fn();
    const off = hk.cart.on('change', fn);
    set([line({ quantity: 5 })]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0]![0][0].quantity).toBe(5);
    off();
    set([]);
    expect(fn).toHaveBeenCalledTimes(1);
    hk.cart.on('change', fn);
    hk.cart.off('change', fn);
    set([line()]);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('hekana.product', () => {
  it('returns the page product with only the public fields, or null', () => {
    const none = setup();
    expect(none.hk.product.get()).toBeNull();
    handle!.dispose();
    const product = { id: 'P1', title: 'Tee', price: 1000, secret: 'x', variants: [{ id: 'V1', title: 'S', price: 1000, available: true, costPrice: 400 }] };
    const { hk } = setup({ product: () => product as never });
    const got = hk.product.get()!;
    expect(got).toEqual({ id: 'P1', title: 'Tee', price: 1000, variants: [{ id: 'V1', title: 'S', price: 1000, available: true }] });
    expect(JSON.stringify(got)).not.toMatch(/secret|costPrice/);
  });
  it('tracks the chosen variant and fires variantchange', () => {
    const { hk } = setup();
    const fn = vi.fn();
    hk.product.on('variantchange', fn);
    expect(hk.product.getVariant()).toBeNull();
    document.body.dispatchEvent(new CustomEvent(EVENT_VARIANT_CHANGE, { bubbles: true, detail: { productId: 'P1', variant: { id: 'V2', price: 900, available: false, inventory: 3 } } }));
    expect(hk.product.getVariant()).toEqual({ id: 'V2', price: 900, available: false });
    expect(fn).toHaveBeenCalledWith({ id: 'V2', price: 900, available: false });
  });
});

describe('hekana.events', () => {
  const stream = () => {
    let push: (n: string, d: unknown) => void = () => {};
    return { subscribeEvents: (fn: (n: string, d: unknown) => void) => { push = fn; return () => { push = () => {}; }; }, emit: (n: string, d: unknown) => push(n, d) };
  };
  it('delivers customer events with only allow-listed, non-personal fields', () => {
    const s = stream();
    const { hk } = setup({ subscribeEvents: s.subscribeEvents });
    const fn = vi.fn();
    hk.events.subscribe(fn);
    s.emit('product_viewed', { productId: 'P1', name: 'Tee', price: 1000, email: 'a@b.com', phone: '01000000000', customer: { name: 'X' } });
    s.emit('purchase', { orderId: 'O1', totalCents: 5000, email: 'a@b.com', address: 'street', ip: '1.2.3.4', productIds: ['P1'] });
    s.emit('not_an_event', { a: 1 });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn.mock.calls[0]![0].data).toEqual({ productId: 'P1', name: 'Tee', price: 1000 });
    expect(fn.mock.calls[1]![0].data).toEqual({ orderId: 'O1', totalCents: 5000, productIds: ['P1'] });
    expect(JSON.stringify(fn.mock.calls)).not.toMatch(/a@b\.com|01000000000|street|1\.2\.3\.4/);
    expect(Object.isFrozen(fn.mock.calls[0]![0].data)).toBe(true);
  });
  it('filters by event name and returns an unsubscribe', () => {
    const s = stream();
    const { hk } = setup({ subscribeEvents: s.subscribeEvents });
    const fn = vi.fn();
    const off = hk.events.subscribe(fn, 'product_added_to_cart');
    s.emit('product_viewed', { productId: 'P1' });
    s.emit('product_added_to_cart', { productId: 'P1', quantity: 2 });
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    s.emit('product_added_to_cart', { productId: 'P1' });
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('has no write path: no emit, and events are not mutable', () => {
    const { hk } = setup();
    expect(Object.keys(hk.events).sort()).toEqual(['names', 'subscribe']);
    expect(() => (hk.events as unknown as { names: string[] }).names.push('x')).toThrow();
  });
  it('publicEventData never copies a field it does not name', () => {
    expect(publicEventData('page_viewed', { email: 'a@b.com' })).toEqual({});
    expect(publicEventData('search_submitted', { query: 'shoes', userId: 'u1', ip: '1.1.1.1', resultsCount: 4 })).toEqual({ query: 'shoes', resultCount: 4 });
    expect(publicEventData('checkout_started', { itemCount: 2, totalCents: 100, customerEmail: 'a@b.com' })).toEqual({ itemCount: 2, totalCents: 100 });
  });
});

describe('sections', () => {
  it('fires section:load and section:unload with the section id', () => {
    const { hk } = setup();
    const load = vi.fn();
    const unload = vi.fn();
    hk.on('section:load', load);
    const off = hk.on('section:unload', unload);
    const el = document.getElementById('s1')!;
    notifySectionLoad(el);
    notifySectionUnload(el);
    expect(load.mock.calls[0]![0]).toMatchObject({ id: 'hero', el });
    expect(unload).toHaveBeenCalledTimes(1);
    off();
    notifySectionUnload(el);
    expect(unload).toHaveBeenCalledTimes(1);
    hk.off('section:load', load);
    notifySectionLoad(el);
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('isolation of callbacks', () => {
  it('a throwing callback is logged with the script name and does not stop the others or the core', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { hk, set } = setup();
    const reported = vi.fn();
    document.addEventListener('hk:script-error', (e) => reported((e as CustomEvent).detail));
    handle!.setCurrentScript('slider');
    hk.cart.on('change', () => { throw new Error('boom'); });
    handle!.setCurrentScript(null);
    const ok = vi.fn();
    hk.cart.on('change', ok);
    expect(() => set([line({ quantity: 9 })])).not.toThrow();
    expect(ok).toHaveBeenCalledTimes(1);
    expect(err.mock.calls[0]![0]).toContain('"slider"');
    expect(err.mock.calls[0]![0]).toContain('boom');
    expect(reported).toHaveBeenCalledWith({ script: 'slider', phase: 'cart:change handler', message: 'boom' });
  });
  it('a throwing section handler does not break the notifier', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { hk } = setup();
    hk.on('section:load', () => { throw new Error('x'); });
    expect(() => notifySectionLoad(document.getElementById('s1')!)).not.toThrow();
  });
});
