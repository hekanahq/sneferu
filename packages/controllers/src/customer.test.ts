// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { startControllers } from './index';
import { makeHost } from './test-host';

const page = `<span data-hk-controller="customer"><span data-hk-customer-state="out">Sign in</span>
<span data-hk-customer-state="in" hidden>Hi <span data-hk-customer-name data-hk-customer-fallback="friend">friend</span></span></span>`;
const flush = () => new Promise((r) => setTimeout(r, 0));
const state = (s: string) => document.querySelector<HTMLElement>(`[data-hk-customer-state="${s}"]`)!;
const run = async (who: unknown) => {
  document.body.innerHTML = page;
  const { host } = makeHost();
  startControllers(document.body, { ...host, customer: async () => who as never });
  await flush();
};

describe('customer controller', () => {
  it('swaps in the signed-in part and writes the first name as text', async () => {
    await run({ loggedIn: true, firstName: '<img src=x onerror=1>Mona' });
    expect(state('out').hidden).toBe(true);
    expect(state('in').hidden).toBe(false);
    expect(document.querySelector('[data-hk-customer-name]')!.textContent).toBe('<img src=x onerror=1>Mona');
    expect(document.querySelector('img')).toBeNull();
  });
  it('uses the fallback when there is no first name', async () => {
    await run({ loggedIn: true, firstName: '  ' });
    expect(document.querySelector('[data-hk-customer-name]')!.textContent).toBe('friend');
  });
  it('leaves the signed-out page alone for a guest, an error or a host without customer()', async () => {
    await run({ loggedIn: false });
    expect(state('in').hidden).toBe(true);
    await run(null);
    expect(state('out').hidden).toBe(false);
    document.body.innerHTML = page;
    startControllers(document.body, makeHost().host);
    await flush();
    expect(state('in').hidden).toBe(true);
  });
});
