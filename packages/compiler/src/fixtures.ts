/**
 * Theme fixtures: sample store data a theme ships in `fixtures/` for `sneferu dev`
 * and the preview inspector. This module only describes and validates the data;
 * reading files lives in the CLI.
 *
 * Money is in minor units (piastres), like the rest of the SDK.
 */

export type FixtureLocale = 'ar' | 'en';
export const FIXTURE_LOCALES: readonly FixtureLocale[] = ['ar', 'en'];
export const FIXTURE_KINDS = ['store', 'products', 'collections', 'menus', 'pages'] as const;
export type FixtureKind = (typeof FIXTURE_KINDS)[number];

export type FixtureImage = string | { url: string; alt?: string };

export interface FixtureStore {
  name: string;
  logo?: FixtureImage;
  tagline?: string;
  email?: string;
  phone?: string;
}

export interface FixtureVariant {
  title: string;
  price: number;
  compare_at?: number | null;
  available?: boolean;
  options?: string[];
  image?: FixtureImage;
  sku?: string;
}

export interface FixtureProduct {
  title: string;
  price?: number;
  compare_at?: number | null;
  image?: FixtureImage;
  images?: FixtureImage[];
  description?: string;
  excerpt?: string;
  tags?: string[];
  category?: string;
  kind?: 'physical' | 'digital';
  available?: boolean;
  options?: { name: string; values: string[] }[];
  variants?: FixtureVariant[];
}

export interface FixtureCollection {
  title: string;
  description?: string;
  image?: FixtureImage;
  /** product handles, in display order */
  products: string[];
}

export interface FixtureMenuItem {
  title: string;
  /** root-relative (`/products`) or absolute https URL */
  url: string;
  children?: FixtureMenuItem[];
}

export interface FixtureMenu {
  title?: string;
  items: FixtureMenuItem[];
}

export interface FixturePage {
  title: string;
  body_html: string;
}

export interface FixtureSet {
  store?: FixtureStore;
  products?: Record<string, FixtureProduct>;
  collections?: Record<string, FixtureCollection>;
  menus?: Record<string, FixtureMenu>;
  pages?: Record<string, FixturePage>;
}

export type Fixtures = { ar?: FixtureSet; en?: FixtureSet };

export interface FixtureProblem {
  code: string;
  /** where in the fixtures, e.g. `en.products.mug.variants[1].price` */
  path: string;
  message: string;
}

const HANDLE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_URL = 2048;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

class Ctx {
  problems: FixtureProblem[] = [];
  err(code: string, path: string, message: string): void { this.problems.push({ code, path, message }); }
}

const typeName = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'an array' : typeof v === 'object' ? 'an object' : `a ${typeof v}`);

function str(c: Ctx, v: unknown, path: string, opts: { required?: boolean; max?: number } = {}): string | undefined {
  if (v === undefined) { if (opts.required) c.err('SN6002', path, 'required text is missing'); return undefined; }
  if (typeof v !== 'string') { c.err('SN6003', path, `expected text, got ${typeName(v)}`); return undefined; }
  if (opts.required && v.trim() === '') { c.err('SN6002', path, 'must not be empty'); return undefined; }
  if (opts.max && v.length > opts.max) { c.err('SN6003', path, `is longer than ${opts.max} characters`); return undefined; }
  return v;
}

function int(c: Ctx, v: unknown, path: string, required: boolean): number | undefined {
  if (v === undefined) { if (required) c.err('SN6002', path, 'required price is missing'); return undefined; }
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
    c.err('SN6004', path, `must be a whole number of piastres (minor units, 12900 is 129.00), got ${JSON.stringify(v)}`);
    return undefined;
  }
  return v;
}

function image(c: Ctx, v: unknown, path: string): void {
  if (v === undefined) return;
  if (typeof v === 'string') { if (v.trim() === '') c.err('SN6005', path, 'image path is empty'); return; }
  if (isObj(v)) {
    str(c, v.url, `${path}.url`, { required: true, max: MAX_URL });
    str(c, v.alt, `${path}.alt`);
    return;
  }
  c.err('SN6005', path, `an image is a path or { "url": "...", "alt": "..." }, got ${typeName(v)}`);
}

function strList(c: Ctx, v: unknown, path: string): void {
  if (v === undefined) return;
  if (!Array.isArray(v)) { c.err('SN6003', path, `expected a list of text, got ${typeName(v)}`); return; }
  v.forEach((x, i) => { if (typeof x !== 'string') c.err('SN6003', `${path}[${i}]`, `expected text, got ${typeName(x)}`); });
}

function keysOf(c: Ctx, v: unknown, path: string): [string, unknown][] {
  if (v === undefined) return [];
  if (!isObj(v)) { c.err('SN6001', path, `expected an object keyed by handle, got ${typeName(v)}`); return []; }
  const out: [string, unknown][] = [];
  for (const [k, x] of Object.entries(v)) {
    if (UNSAFE.has(k) || !HANDLE.test(k)) { c.err('SN6006', `${path}.${k}`, `'${k}' is not a valid handle (letters, digits, - and _, up to 100 characters)`); continue; }
    out.push([k, x]);
  }
  return out;
}

function unknownKeys(c: Ctx, o: Record<string, unknown>, known: readonly string[], path: string): void {
  for (const k of Object.keys(o)) if (!known.includes(k)) c.err('SN6007', `${path}.${k}`, `unknown field '${k}' (known: ${known.join(', ')})`);
}

const PRODUCT_KEYS = ['title', 'price', 'compare_at', 'image', 'images', 'description', 'excerpt', 'tags', 'category', 'kind', 'available', 'options', 'variants'] as const;
const VARIANT_KEYS = ['title', 'price', 'compare_at', 'available', 'options', 'image', 'sku'] as const;

function product(c: Ctx, v: unknown, path: string): void {
  if (!isObj(v)) { c.err('SN6001', path, `a product is an object, got ${typeName(v)}`); return; }
  unknownKeys(c, v, PRODUCT_KEYS, path);
  str(c, v.title, `${path}.title`, { required: true, max: 300 });
  const hasVariants = Array.isArray(v.variants) && v.variants.length > 0;
  int(c, v.price, `${path}.price`, !hasVariants);
  if (v.compare_at !== null) int(c, v.compare_at, `${path}.compare_at`, false);
  image(c, v.image, `${path}.image`);
  if (v.images !== undefined) {
    if (!Array.isArray(v.images)) c.err('SN6001', `${path}.images`, `expected a list, got ${typeName(v.images)}`);
    else v.images.forEach((x, i) => image(c, x, `${path}.images[${i}]`));
  }
  str(c, v.description, `${path}.description`);
  str(c, v.excerpt, `${path}.excerpt`);
  strList(c, v.tags, `${path}.tags`);
  str(c, v.category, `${path}.category`);
  if (v.kind !== undefined && v.kind !== 'physical' && v.kind !== 'digital') c.err('SN6008', `${path}.kind`, `must be 'physical' or 'digital', got ${JSON.stringify(v.kind)}`);
  if (v.available !== undefined && typeof v.available !== 'boolean') c.err('SN6003', `${path}.available`, `expected true or false, got ${typeName(v.available)}`);
  let optionCount: number | undefined;
  if (v.options !== undefined) {
    if (!Array.isArray(v.options)) c.err('SN6001', `${path}.options`, `expected a list, got ${typeName(v.options)}`);
    else {
      optionCount = v.options.length;
      v.options.forEach((o, i) => {
        const p = `${path}.options[${i}]`;
        if (!isObj(o)) { c.err('SN6001', p, `an option is { "name": "...", "values": [...] }, got ${typeName(o)}`); return; }
        str(c, o.name, `${p}.name`, { required: true });
        if (!Array.isArray(o.values) || o.values.length === 0) c.err('SN6002', `${p}.values`, 'needs at least one value');
        else strList(c, o.values, `${p}.values`);
      });
    }
  }
  if (v.variants !== undefined) {
    if (!Array.isArray(v.variants)) { c.err('SN6001', `${path}.variants`, `expected a list, got ${typeName(v.variants)}`); return; }
    v.variants.forEach((x, i) => {
      const p = `${path}.variants[${i}]`;
      if (!isObj(x)) { c.err('SN6001', p, `a variant is an object, got ${typeName(x)}`); return; }
      unknownKeys(c, x, VARIANT_KEYS, p);
      str(c, x.title, `${p}.title`, { required: true });
      int(c, x.price, `${p}.price`, true);
      if (x.compare_at !== null) int(c, x.compare_at, `${p}.compare_at`, false);
      if (x.available !== undefined && typeof x.available !== 'boolean') c.err('SN6003', `${p}.available`, `expected true or false, got ${typeName(x.available)}`);
      strList(c, x.options, `${p}.options`);
      if (Array.isArray(x.options) && optionCount !== undefined && x.options.length !== optionCount) {
        c.err('SN6009', `${p}.options`, `has ${x.options.length} value(s) but the product declares ${optionCount} option(s)`);
      }
      image(c, x.image, `${p}.image`);
      str(c, x.sku, `${p}.sku`);
    });
  }
}

function menuItems(c: Ctx, v: unknown, path: string, depth: number): void {
  if (!Array.isArray(v)) { c.err('SN6001', path, `expected a list of items, got ${typeName(v)}`); return; }
  v.forEach((it, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(it)) { c.err('SN6001', p, `a menu item is { "title": "...", "url": "..." }, got ${typeName(it)}`); return; }
    unknownKeys(c, it, ['title', 'url', 'children'], p);
    str(c, it.title, `${p}.title`, { required: true });
    const u = str(c, it.url, `${p}.url`, { required: true, max: MAX_URL });
    if (u !== undefined && u.trim() !== '' && !/^(\/(?!\/)|https:\/\/|#|mailto:|tel:)/i.test(u)) {
      c.err('SN6010', `${p}.url`, `'${u}' must start with '/', 'https://', '#', 'mailto:' or 'tel:'`);
    }
    if (it.children !== undefined) {
      if (depth >= 3) c.err('SN6011', `${p}.children`, 'menus nest at most 3 levels');
      else menuItems(c, it.children, `${p}.children`, depth + 1);
    }
  });
}

function validateSet(c: Ctx, v: unknown, loc: string): FixtureSet {
  if (!isObj(v)) { c.err('SN6001', loc, `expected an object, got ${typeName(v)}`); return {}; }
  unknownKeys(c, v, FIXTURE_KINDS, loc);
  const at = (k: string) => (loc === '' ? k : `${loc}.${k}`);

  if (v.store !== undefined) {
    if (!isObj(v.store)) c.err('SN6001', at('store'), `expected an object, got ${typeName(v.store)}`);
    else {
      unknownKeys(c, v.store, ['name', 'logo', 'tagline', 'email', 'phone'], at('store'));
      str(c, v.store.name, at('store.name'), { required: true, max: 120 });
      image(c, v.store.logo, at('store.logo'));
      str(c, v.store.tagline, at('store.tagline'));
      str(c, v.store.email, at('store.email'));
      str(c, v.store.phone, at('store.phone'));
    }
  }
  const products = keysOf(c, v.products, at('products'));
  for (const [h, p] of products) product(c, p, at(`products.${h}`));
  const handles = new Set(products.map(([h]) => h));

  for (const [h, col] of keysOf(c, v.collections, at('collections'))) {
    const p = at(`collections.${h}`);
    if (!isObj(col)) { c.err('SN6001', p, `a collection is an object, got ${typeName(col)}`); continue; }
    unknownKeys(c, col, ['title', 'description', 'image', 'products'], p);
    str(c, col.title, `${p}.title`, { required: true, max: 300 });
    str(c, col.description, `${p}.description`);
    image(c, col.image, `${p}.image`);
    if (!Array.isArray(col.products)) c.err('SN6002', `${p}.products`, 'a collection needs a list of product handles');
    else col.products.forEach((ph, i) => {
      if (typeof ph !== 'string') c.err('SN6003', `${p}.products[${i}]`, `expected a product handle, got ${typeName(ph)}`);
      else if (v.products !== undefined && !handles.has(ph)) c.err('SN6012', `${p}.products[${i}]`, `no product '${ph}' in this fixture set`);
    });
  }
  for (const [h, m] of keysOf(c, v.menus, at('menus'))) {
    const p = at(`menus.${h}`);
    if (!isObj(m)) { c.err('SN6001', p, `a menu is { "items": [...] }, got ${typeName(m)}`); continue; }
    unknownKeys(c, m, ['title', 'items'], p);
    str(c, m.title, `${p}.title`);
    if (m.items === undefined) c.err('SN6002', `${p}.items`, 'a menu needs a list of items');
    else menuItems(c, m.items, `${p}.items`, 1);
  }
  for (const [h, pg] of keysOf(c, v.pages, at('pages'))) {
    const p = at(`pages.${h}`);
    if (!isObj(pg)) { c.err('SN6001', p, `a page is { "title": "...", "body_html": "..." }, got ${typeName(pg)}`); continue; }
    unknownKeys(c, pg, ['title', 'body_html'], p);
    str(c, pg.title, `${p}.title`, { required: true, max: 300 });
    str(c, pg.body_html, `${p}.body_html`, { required: true });
  }
  return v as FixtureSet;
}

/**
 * Validates assembled fixtures, `{ ar?: set, en?: set }`. Returns the typed value
 * (only when there are no problems) and every problem found, with a path to each.
 */
export function validateFixtures(raw: unknown): { fixtures: Fixtures | undefined; problems: FixtureProblem[] } {
  const c = new Ctx();
  if (!isObj(raw)) {
    c.err('SN6001', '', `fixtures must be an object keyed by locale, got ${typeName(raw)}`);
    return { fixtures: undefined, problems: c.problems };
  }
  const out: Fixtures = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k !== 'ar' && k !== 'en') { c.err('SN6007', k, `unknown locale '${k}' (use ar or en)`); continue; }
    out[k] = validateSet(c, v, k);
  }
  return { fixtures: c.problems.length ? undefined : out, problems: c.problems };
}

export const formatFixtureProblem = (file: string, p: FixtureProblem): string => `${file} ${p.path ? `${p.path} ` : ''}error ${p.code} ${p.message}`;
