import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchStoreData, mapProduct } from './store-data';
import { writeCredentials } from './credentials';
import { startFakeApi, ok, DEV_KEY, type FakeApi } from './test-utils/fake-api';

let api: FakeApi;
let env: NodeJS.ProcessEnv;
let root: string;
beforeEach(async () => {
  api = await startFakeApi();
  root = mkdtempSync(join(tmpdir(), 'snf-store-'));
  env = { XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), 'snf-store-cfg-')) };
  writeCredentials({ apiUrl: api.base, key: DEV_KEY, email: 'd@e.f', createdAt: new Date().toISOString() }, env);
});
afterEach(async () => { await api.close(); });

const product = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `p${n}`, slug: `item-${n}`, nameAr: `منتج ${n}`, nameEn: `Item ${n}`, descriptionAr: `<p>وصف ${n}</p>`, descriptionEn: `<p>About <b>${n}</b></p>`,
  priceCents: 15000 + n * 100, comparePriceCents: 20000, trackInventory: true, stockQuantity: n % 2 ? 5 : 0,
  images: [{ url: `https://cdn.example.com/${n}b.jpg` }, { url: `https://cdn.example.com/${n}.jpg`, isPrimary: true }],
  category: { slug: n < 3 ? 'shirts' : 'hats', nameAr: n < 3 ? 'قمصان' : 'قبعات', nameEn: n < 3 ? 'Shirts' : 'Hats' }, tags: ['new'], ...extra,
});

function serve(count = 4) {
  api.routes.set('GET /developer/whoami', ok({ email: 'd@e.f', devStore: { merchantId: 'm1', slug: 'dev-1', url: 'https://dev-1.hekana.store' } }));
  api.routes.set('GET /stores/m1/products?page=1&limit=50', ok({ data: Array.from({ length: count }, (_, i) => product(i + 1)), total: count }));
  api.routes.set('GET /stores/m1/categories', ok([{ slug: 'shirts', nameAr: 'قمصان', nameEn: 'Shirts' }, { slug: 'hats', nameAr: 'قبعات', nameEn: 'Hats' }]));
  api.routes.set('GET /stores/m1/menus?handles=main,footer&locale=en', ok({ menus: { main: { handle: 'main', title: 'Main', items: [{ title: 'Shop', url: '/products' }, { title: 'About', url: '/pages/about', children: [{ title: 'Team', url: '/pages/team' }] }] } } }));
  api.routes.set('GET /stores/m1/menus?handles=main,footer&locale=ar', ok({ menus: [{ handle: 'main', title: 'الرئيسية', items: [{ label: 'المتجر', href: '/products' }] }] }));
  api.routes.set('GET /stores/dev-1/pages', ok({ pages: [{ slug: 'about' }] }));
  api.routes.set('GET /stores/dev-1/pages/about', ok({ title: 'About us', content: '<p>Hello</p>' }));
}

describe('fetchStoreData', () => {
  it('reads products, collections, menus and pages in both languages', async () => {
    serve();
    const r = await fetchStoreData({ slug: 'dev-1', root, env });
    expect(r.ok).toBe(true);
    expect(r.message).toBe('Dev store dev-1: 4 products, 4 collections, 1 menus, 1 pages');
    const en = r.data!.en;
    expect(en.products!['item-1']).toMatchObject({ title: 'Item 1', price: 151, compare_at: 200, description: 'About 1', available: true, url: expect.stringContaining('/products/item-1') });
    expect((en.products!['item-1'] as { image: { url: string } }).image.url).toBe('https://cdn.example.com/1.jpg');
    expect((en.products!['item-2'] as { available: boolean }).available).toBe(false);
    expect(r.data!.ar.products!['item-1']).toMatchObject({ title: 'منتج 1', description: 'وصف 1' });
    expect(Object.keys(en.collections!)).toEqual(['all', 'featured', 'shirts', 'hats']);
    expect(en.collections!.shirts!.products).toHaveLength(2);
    expect(en.collections!.shirts!.title).toBe('Shirts');
    expect(r.data!.ar.collections!.hats!.title).toBe('قبعات');
    expect(en.menus!.main!.items.map((i) => i.title)).toEqual(['Shop', 'About']);
    expect(r.data!.ar.menus!.main!.items[0]).toMatchObject({ title: 'المتجر', url: '/products' });
    expect(en.pages!.about).toMatchObject({ title: 'About us', body_html: '<p>Hello</p>' });
  });

  it('only sends GET requests, and the developer key only to whoami', async () => {
    serve();
    await fetchStoreData({ slug: 'dev-1', root, env });
    expect(api.seen.length).toBeGreaterThan(5);
    expect(api.seen.every((s) => s.method === 'GET')).toBe(true);
    expect(api.seen.filter((s) => s.auth).map((s) => s.url.replace(/^\/api\/v1/, ''))).toEqual(['/developer/whoami']);
  });

  it('caches the data for the next offline start', async () => {
    serve();
    await fetchStoreData({ slug: 'dev-1', root, env });
    expect(existsSync(join(root, '.sneferu-dev', 'store-dev-1.json'))).toBe(true);
    await api.close();
    const again = await fetchStoreData({ slug: 'dev-1', root, env, fetchImpl: (async () => { throw new Error('offline'); }) as unknown as typeof fetch });
    expect(again.ok).toBe(true);
    expect(again.cached).toBe(true);
    expect(again.message).toContain('Using the copy saved');
    expect(again.data!.en.products!['item-1']).toBeTruthy();
    api = await startFakeApi();
  });

  it('fails clearly when offline with no copy', async () => {
    serve();
    const r = await fetchStoreData({ slug: 'dev-1', root, env, fetchImpl: (async () => { throw new Error('offline'); }) as unknown as typeof fetch });
    expect(r.ok).toBe(false);
    expect(r.message).toContain('could not reach');
  });

  it('refuses a store that is not yours, a bad slug and an admin token', async () => {
    serve();
    const other = await fetchStoreData({ slug: 'someone-else', root, env });
    expect(other.ok).toBe(false);
    expect(other.message).toContain('is not your dev store (yours is "dev-1")');
    expect(api.seen.some((s) => s.url.includes('/stores/'))).toBe(false);
    expect((await fetchStoreData({ slug: '../x', root, env })).message).toContain('is not a store slug');
    const admin = await fetchStoreData({ slug: 'dev-1', root, env: { HEKANA_TOKEN: 'admin', HEKANA_API_URL: api.base } });
    expect(admin.message).toContain('needs a developer key');
    expect((await fetchStoreData({ slug: 'dev-1', root, env: { XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), 'x-')) } })).message).toContain('Not logged in');
  });

  it('says so when there is no dev store, or the key is refused', async () => {
    api.routes.set('GET /developer/whoami', ok({ email: 'a@b.c', devStore: null }));
    expect((await fetchStoreData({ slug: 'dev-1', root, env })).message).toContain('no dev store');
    api.routes.set('GET /developer/whoami', { status: 401, body: { message: 'no' } });
    expect((await fetchStoreData({ slug: 'dev-1', root, env })).message).toContain('Run sneferu login');
  });

  it('reads at most maxProducts and pages through the list', async () => {
    serve();
    const page = (from: number) => ok({ data: Array.from({ length: 50 }, (_, i) => product(from + i)) });
    api.routes.set('GET /stores/m1/products?page=1&limit=50', page(1));
    api.routes.set('GET /stores/m1/products?page=2&limit=50', page(51));
    api.routes.set('GET /stores/m1/products?page=3&limit=50', page(101));
    const r = await fetchStoreData({ slug: 'dev-1', root, env, maxProducts: 120 });
    expect(Object.keys(r.data!.en.products!)).toHaveLength(120);
    expect(api.seen.filter((s) => s.url.includes('page=3'))).toHaveLength(1);
    expect(api.seen.filter((s) => s.url.includes('page=4'))).toHaveLength(0);
  });

  it('survives missing menus, categories and pages', async () => {
    serve();
    for (const k of ['GET /stores/m1/categories', 'GET /stores/m1/menus?handles=main,footer&locale=en', 'GET /stores/m1/menus?handles=main,footer&locale=ar', 'GET /stores/dev-1/pages']) api.routes.delete(k);
    const r = await fetchStoreData({ slug: 'dev-1', root, env });
    expect(r.ok).toBe(true);
    expect(Object.keys(r.data!.en.collections!)).toEqual(['all', 'featured']);
    expect(r.data!.en.menus).toBeUndefined();
  });
});

describe('mapProduct', () => {
  it('uses the English name when asked, falls back to Arabic, and cleans server text', () => {
    expect(mapProduct(product(1, { nameEn: undefined }), 'en')!.title).toBe('منتج 1');
    expect(mapProduct(product(1, { nameAr: 'a\u001b[2Jb' }), 'ar')!.title).toBe('a[2Jb');
  });
  it('keeps only http(s) images and skips products without a usable handle', () => {
    expect((mapProduct(product(1, { images: [{ url: 'javascript:alert(1)' }, { url: 'data:text/html,x' }] }), 'en') as { image: unknown }).image).toBeNull();
    expect(mapProduct(product(1, { slug: '../x' }), 'en')).toBeUndefined();
    expect(mapProduct(product(1, { slug: 'جوارب-قطن' }), 'ar')).toBeTruthy();
  });
  it('marks digital products and ignores a compare price that is not higher', () => {
    const m = mapProduct(product(1, { digitalKind: 'code', comparePriceCents: 100 }), 'en')!;
    expect(m).toMatchObject({ kind: 'digital', digital_kind: 'code', compare_at: null });
  });
});
