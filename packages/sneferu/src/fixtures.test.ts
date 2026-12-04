import { describe, it, expect, afterAll } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { get as httpGet } from 'node:http';
import type { Server } from 'node:http';
import { validateFixtures } from '@hekana/sneferu-compiler';
import { fixtureSampleData, loadFixtures, mergeSample } from './fixtures';
import { defaultFixtureFiles, defaultFixtures } from './default-fixtures';
import { runInit } from './commands/init';
import { runValidate } from './commands/validate';
import { startDev } from './commands/dev';

const tmp = () => mkdtempSync(join(tmpdir(), 'snf-fx-'));
const put = (root: string, files: Record<string, string>) => {
  for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t); }
};
const codes = (raw: unknown) => validateFixtures(raw).problems.map((p) => `${p.code} ${p.path}`);

describe('validateFixtures', () => {
  it('accepts the default set', () => {
    const r = validateFixtures(defaultFixtures());
    expect(r.problems).toEqual([]);
    expect(Object.keys(r.fixtures!.en!.products!)).toHaveLength(12);
  });
  it('reports each problem with a code and a path', () => {
    const got = codes({ en: {
      store: { name: '' },
      products: { mug: { title: 'Mug', price: 12.5 }, bad: { price: 100, colour: 'red' }, 'bad handle': { title: 'x', price: 1 } },
      collections: { c: { title: 'C', products: ['mug', 'ghost'] } },
      menus: { main: { items: [{ title: 'Home', url: 'home' }] } },
      pages: { about: { title: 'About' } },
    }, fr: {} });
    expect(got).toEqual(expect.arrayContaining([
      'SN6002 en.store.name', 'SN6004 en.products.mug.price', 'SN6002 en.products.bad.title', 'SN6007 en.products.bad.colour',
      'SN6006 en.products.bad handle', 'SN6012 en.collections.c.products[1]', 'SN6010 en.menus.main.items[0].url', 'SN6002 en.pages.about.body_html', 'SN6007 fr',
    ]));
  });
  it('checks variants against the declared options and requires a price somewhere', () => {
    const got = codes({ ar: { products: {
      a: { title: 'A', options: [{ name: 'Size', values: ['S'] }], variants: [{ title: 'S', price: 100, options: ['S', 'Red'] }] },
      b: { title: 'B' },
    } } });
    expect(got).toEqual(expect.arrayContaining(['SN6009 ar.products.a.variants[0].options', 'SN6002 ar.products.b.price']));
  });
  it('rejects non-object input', () => {
    expect(codes([])).toEqual(['SN6001 ']);
    expect(codes({ en: 3 })).toEqual(['SN6001 en']);
  });
});

describe('loadFixtures', () => {
  it('returns nothing when there is no fixtures folder', () => {
    expect(loadFixtures(tmp())).toEqual({ files: [], issues: [] });
  });
  it('reads JSON and YAML, shared and per-locale files, and lets a locale file win', () => {
    const root = tmp();
    put(root, {
      'fixtures/store.json': JSON.stringify({ name: 'Shared' }),
      'fixtures/store.ar.yaml': 'name: متجري\n',
      'fixtures/products.yml': 'en:\n  mug:\n    title: Mug\n    price: 1000\nar:\n  mug:\n    title: كوب\n    price: 1000\n',
    });
    const l = loadFixtures(root);
    expect(l.issues).toEqual([]);
    expect(l.fixtures!.en!.store!.name).toBe('Shared');
    expect(l.fixtures!.ar!.store!.name).toBe('متجري');
    expect(l.fixtures!.ar!.products!.mug!.title).toBe('كوب');
    expect(l.files).toEqual(['fixtures/store.json', 'fixtures/store.ar.yaml', 'fixtures/products.yml']);
  });
  it('names the file for parse errors, unknown files and validation problems', () => {
    const root = tmp();
    put(root, {
      'fixtures/products.json': '{ "en": { "mug": { "title": "Mug", "price": "12" } } }',
      'fixtures/menus.json': '{ nope',
      'fixtures/extras.json': '{}',
    });
    const l = loadFixtures(root);
    expect(l.fixtures).toBeUndefined();
    const text = l.issues.map((i) => i.text).join('\n');
    expect(text).toContain('fixtures/products.json en.products.mug.price error SN6004');
    expect(text).toContain('fixtures/menus.json error SN6013 cannot read');
    expect(text).toContain('fixtures/extras.json error SN6014');
  });
});

describe('default fixtures', () => {
  it('ships 12 products with variants and images, 3 collections, two menus and three pages', () => {
    const files = defaultFixtureFiles();
    const root = tmp();
    put(root, files);
    const l = loadFixtures(root);
    expect(l.issues).toEqual([]);
    for (const loc of ['ar', 'en'] as const) {
      const s = l.fixtures![loc]!;
      expect(Object.keys(s.products!)).toHaveLength(12);
      expect(Object.values(s.products!).filter((p) => p.variants && p.variants.length > 1).length).toBeGreaterThanOrEqual(5);
      expect(Object.keys(s.collections!)).toHaveLength(3);
      expect(Object.keys(s.menus!).sort()).toEqual(['footer', 'main']);
      expect(Object.keys(s.pages!).sort()).toEqual(['about', 'contact', 'faq']);
      for (const p of Object.values(s.products!)) for (const i of [p.image, ...(p.images ?? [])]) expect(existsSync(join(root, 'fixtures', i as string))).toBe(true);
    }
    expect(Object.values(files).join('\n').replace(/xmlns="[^"]*"/g, '')).not.toMatch(/https?:\/\/|placehold\.co|unsplash|picsum/i);
  });
  it('converts to render data with locale-aware links', () => {
    const fx = defaultFixtures();
    const en = fixtureSampleData(fx, 'en', 'ar');
    expect(en.products!['cotton-tee']!).toMatchObject({ url: '/en/products/cotton-tee', has_variants: true, category: { handle: 'new', url: '/en/category/new' } });
    expect(en.collections!['featured']!.products).toHaveLength(6);
    expect(en.menus!['main']!.items[0]!.url).toBe('/en');
    expect(en.pages!['faq']!.url).toBe('/en/pages/faq');
    const ar = fixtureSampleData(fx, 'ar', 'ar');
    expect(ar.menus!['footer']!.items[0]!.url).toBe('/products');
    expect((ar.products!['daily-backpack'] as { available: boolean }).available).toBe(false);
    expect(mergeSample(en, { store: { name: 'Mine' } }).store).toMatchObject({ name: 'Mine' });
  });
});

describe('fixtures in the CLI', () => {
  let server: Server | undefined;
  afterAll(() => server?.close());
  const fetchText = (port: number, path: string) => new Promise<{ status: number; body: string }>((ok, fail) => {
    httpGet({ host: '127.0.0.1', port, path }, (r) => { let b = ''; r.setEncoding('utf8'); r.on('data', (c) => (b += c)); r.on('end', () => ok({ status: r.statusCode ?? 0, body: b })); }).on('error', fail);
  });

  it('init scaffolds fixtures and validate accepts them', () => {
    const dir = join(tmp(), 'theme');
    runInit(dir, {});
    expect(existsSync(join(dir, 'fixtures/products.json'))).toBe(true);
    expect(existsSync(join(dir, 'fixtures/images/logo.svg'))).toBe(true);
    expect(runValidate(dir).ok).toBe(true);
  });
  it('validate fails on a bad fixture and names it', () => {
    const dir = join(tmp(), 'theme');
    runInit(dir, {});
    writeFileSync(join(dir, 'fixtures/pages.json'), '{ "en": { "about": { "title": "x" } } }');
    const r = runValidate(dir);
    expect(r.ok).toBe(false);
    expect(r.output).toContain('fixtures/pages.json en.pages.about.body_html error SN6002');
  });
  it('the dev server renders fixtures and serves their images', async () => {
    const dir = join(tmp(), 'theme');
    runInit(dir, {});
    const s = await startDev(dir, 0);
    server = s.server;
    const port = (server.address() as { port: number }).port;
    const home = await fetchText(port, '/?locale=en');
    expect(home.status).toBe(200);
    const product = await fetchText(port, '/products/cotton-tee?locale=en');
    expect(product.status).toBe(200);
    expect(product.body).toContain('Cotton T-shirt');
    expect(product.body).toContain('/__dev-images/fixtures/images/cotton-tee-1.svg');
    expect((await fetchText(port, '/__dev-images/fixtures/images/cotton-tee-1.svg')).status).toBe(200);
    expect((await fetchText(port, '/pages/faq?locale=en')).body).toContain('How long does shipping take?');
    expect((await fetchText(port, '/en/pages/contact')).status).toBe(200);
    expect((await fetchText(port, '/category/sale?locale=ar')).body).toContain('تخفيضات');
    s.close();
  });
  it('.sneferu-dev/data.json still overrides fixtures', async () => {
    const dir = join(tmp(), 'theme');
    runInit(dir, {});
    mkdirSync(join(dir, '.sneferu-dev'), { recursive: true });
    writeFileSync(join(dir, '.sneferu-dev/data.json'), JSON.stringify({ store: { name: 'Override Co' }, products: { 'cotton-tee': { title: 'Overridden tee', price: 100 } } }));
    const s = await startDev(dir, 0);
    const port = (s.server.address() as { port: number }).port;
    const again = await fetchText(port, '/products/cotton-tee?locale=en');
    expect(again.body).toContain('Overridden tee');
    expect(again.body).toContain('Override Co');
    expect((await fetchText(port, '/pages/faq?locale=en')).body).toContain('How long does shipping take?');
    s.close();
  });
});
