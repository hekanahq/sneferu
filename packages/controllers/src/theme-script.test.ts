// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startControllers } from './index';
import { makeHost } from './test-host';

const marker = (src: string, name: string, load = 'defer') => `<span hidden data-hk-controller="theme-script" data-hk-config='${JSON.stringify({ src, name, load })}'></span>`;
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const tick = async () => { await vi.advanceTimersByTimeAsync(5); await flush(); };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('theme-script controller', () => {
  it('loads a deferred script after the page is ready, with window.hekana installed', async () => {
    document.body.innerHTML = `<div data-hk-theme="t">${marker('/assets/v1/a.js', 'a')}</div>`;
    const { host } = makeHost();
    let seen: unknown;
    host.loadScript = vi.fn(async () => { seen = (window as unknown as { hekana?: { version: string } }).hekana?.version; });
    const stop = startControllers(document.body, host);
    expect(host.loadScript).not.toHaveBeenCalled();
    await tick();
    expect(host.loadScript).toHaveBeenCalledWith('/assets/v1/a.js');
    expect(seen).toBe('1.0.0');
    stop();
    expect((window as unknown as { hekana?: unknown }).hekana).toBeUndefined();
  });
  it('loads each script once and in order', async () => {
    document.body.innerHTML = `<div data-hk-theme="t">${marker('/a.js', 'a')}${marker('/b.js', 'b')}${marker('/a.js', 'a')}</div>`;
    const { host } = makeHost();
    const order: string[] = [];
    host.loadScript = async (u) => { order.push(`start ${u}`); await Promise.resolve(); order.push(`end ${u}`); };
    const stop = startControllers(document.body, host);
    await tick();
    expect(order).toEqual(['start /a.js', 'end /a.js', 'start /b.js', 'end /b.js']);
    stop();
  });
  it('waits for interaction, and for idle', async () => {
    document.body.innerHTML = `<div data-hk-theme="t">${marker('/i.js', 'i', 'interaction')}${marker('/d.js', 'd', 'idle')}</div>`;
    const { host } = makeHost();
    host.loadScript = vi.fn(async () => {});
    const stop = startControllers(document.body, host);
    await vi.advanceTimersByTimeAsync(500);
    await flush();
    expect(host.loadScript).toHaveBeenCalledWith('/d.js');
    expect(host.loadScript).not.toHaveBeenCalledWith('/i.js');
    window.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(host.loadScript).toHaveBeenCalledWith('/i.js');
    stop();
  });
  it('visible waits for the parent to enter the viewport', async () => {
    document.body.innerHTML = `<div data-hk-theme="t"><section id="p">${marker('/v.js', 'v', 'visible')}</section></div>`;
    const { host } = makeHost();
    host.loadScript = vi.fn(async () => {});
    let cb: (e: Array<{ isIntersecting: boolean }>) => void = () => {};
    const observed: Element[] = [];
    (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class { constructor(c: typeof cb) { cb = c; } observe(e: Element) { observed.push(e); } disconnect() {} };
    const stop = startControllers(document.body, host);
    await tick();
    expect(observed[0]?.id).toBe('p');
    expect(host.loadScript).not.toHaveBeenCalled();
    cb([{ isIntersecting: true }]);
    await flush();
    expect(host.loadScript).toHaveBeenCalledWith('/v.js');
    stop();
  });
});

describe('disableThemeScripts', () => {
  it('the host flag loads nothing and installs no API', async () => {
    document.body.innerHTML = `<div data-hk-theme="t">${marker('/a.js', 'a')}</div>`;
    const { host } = makeHost();
    host.disableThemeScripts = true;
    host.loadScript = vi.fn(async () => {});
    const stop = startControllers(document.body, host);
    await tick();
    expect(host.loadScript).not.toHaveBeenCalled();
    expect((window as unknown as { hekana?: unknown }).hekana).toBeUndefined();
    stop();
  });
  it('the data-hk-scripts="off" mark on the page root loads nothing', async () => {
    document.body.innerHTML = `<div data-hk-theme="t" data-hk-scripts="off">${marker('/a.js', 'a')}</div>`;
    const { host } = makeHost();
    host.loadScript = vi.fn(async () => {});
    const stop = startControllers(document.body, host);
    await tick();
    expect(host.loadScript).not.toHaveBeenCalled();
    stop();
  });
  it('flipping the flag before the load fires stops a pending script', async () => {
    document.body.innerHTML = `<div data-hk-theme="t">${marker('/a.js', 'a')}</div>`;
    const { host } = makeHost();
    host.loadScript = vi.fn(async () => {});
    const stop = startControllers(document.body, host);
    host.disableThemeScripts = true;
    await tick();
    expect(host.loadScript).not.toHaveBeenCalled();
    stop();
  });
  it('rejects a source that is not https or a site path', async () => {
    document.body.innerHTML = `<div data-hk-theme="t">${marker('javascript:alert(1)', 'x')}${marker('http://evil.test/a.js', 'y')}${marker('//evil.test/a.js', 'z')}</div>`;
    const { host } = makeHost();
    host.loadScript = vi.fn(async () => {});
    const stop = startControllers(document.body, host);
    await tick();
    expect(host.loadScript).not.toHaveBeenCalled();
    stop();
  });
});

describe('isolation of a failing script', () => {
  it('a script that throws at the top level is logged by name and the next script and the core still run', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.body.innerHTML = `<div data-hk-theme="t"><button id="x" data-hk-controller="countdown" data-hk-config='{"ends":"2999-01-01T00:00:00Z"}'><span data-hk-unit="h">--</span></button>${marker('/bad.js', 'bad')}${marker('/good.js', 'good')}</div>`;
    const { host } = makeHost();
    const ran: string[] = [];
    host.loadScript = async (u) => { if (u === '/bad.js') throw new Error('top level boom'); ran.push(u); };
    const stop = startControllers(document.body, host);
    await tick();
    expect(ran).toEqual(['/good.js']);
    expect(err.mock.calls.some((c) => String(c[0]).includes('"bad"') && String(c[0]).includes('top level boom'))).toBe(true);
    expect(document.querySelector('[data-hk-unit="h"]')?.textContent).not.toBe('--');
    stop();
  });
  it('a callback registered by a script is attributed to that script when it throws later', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.body.innerHTML = `<div data-hk-theme="t">${marker('/s.js', 'announce')}</div>`;
    const h = makeHost();
    h.host.loadScript = async () => {
      (window as unknown as { hekana: { cart: { on(t: string, f: () => void): void } } }).hekana.cart.on('change', () => { throw new Error('later'); });
    };
    const stop = startControllers(document.body, h.host);
    await tick();
    expect(() => h.set([])).not.toThrow();
    expect(String(err.mock.calls[0]![0])).toContain('"announce"');
    stop();
  });
});
