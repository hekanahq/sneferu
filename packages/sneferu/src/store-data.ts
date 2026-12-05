import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { callApi, describeError, isDevKey, isObj, normalizeApiUrl, redact, sanitize } from './api';
import { resolveAuth } from './credentials';
import { devUrl } from './dev-routes';
import type { SampleData } from './sample-data';

type Locale = 'ar' | 'en';
export type StoreSample = Record<Locale, SampleData & { pages?: Record<string, { handle: string; title: string; body_html: string; url: string }> }>;

export interface StoreDataResult {
  ok: boolean;
  /** One line per problem, or the summary when ok. */
  message: string;
  data?: StoreSample;
  /** True when the data came from the cache because the store could not be reached. */
  cached?: boolean;
  fetchedAt?: string;
}

export interface StoreFetchOptions {
  slug: string;
  /** Where .sneferu-dev/ lives (the theme folder). */
  root: string;
  fetchImpl?: typeof fetch;
  env?: NodeJS.ProcessEnv;
  /** Most products to read (default 100). */
  maxProducts?: number;
}

const PAGE_SIZE = 50;
const MAX_PAGES_LISTED = 10;
const SLUG = /^[a-z0-9][a-z0-9-]{1,62}$/;
const ID = /^[A-Za-z0-9_-]{1,80}$/;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const plain = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const pick = (l: Locale, ar: unknown, en: unknown): string => (l === 'en' ? str(en) || str(ar) : str(ar) || str(en));
const unwrap = (json: unknown): unknown => (isObj(json) && 'data' in json && json.data !== undefined ? json.data : json);

function listOf(json: unknown, ...keys: string[]): unknown[] {
  const top = unwrap(json);
  if (Array.isArray(top)) return top;
  if (isObj(top)) for (const k of [...keys, 'data', 'items']) if (Array.isArray(top[k])) return top[k] as unknown[];
  return [];
}

/** One product from GET /stores/:id/products, as the sample data shape for one language. */
export function mapProduct(p: Record<string, unknown>, locale: Locale): Record<string, unknown> | undefined {
  const handle = str(p.slug);
  if (!SLUG.test(handle) && !/^[\p{L}\p{N}-]{1,120}$/u.test(handle)) return undefined;
  const title = sanitize(pick(locale, p.nameAr, p.nameEn)) || handle;
  const cents = num(p.priceCents) ?? 0;
  const compare = num(p.comparePriceCents);
  const imgs = (Array.isArray(p.images) ? p.images : []).filter(isObj).filter((i) => /^https?:\/\//.test(str(i.url)))
    .sort((a, b) => Number(b.isPrimary === true) - Number(a.isPrimary === true))
    .map((i) => ({ url: str(i.url), alt: title }));
  const cat = isObj(p.category) ? p.category : undefined;
  const catHandle = cat ? str(cat.slug) : '';
  const stock = num(p.stockQuantity);
  const description = plain(pick(locale, p.descriptionHtmlAr ?? p.descriptionAr, p.descriptionHtmlEn ?? p.descriptionEn));
  const out: Record<string, unknown> = {
    id: str(p.id) || handle,
    handle,
    title,
    url: devUrl(`/products/${handle}`, locale, 'ar'),
    price: cents / 100,
    compare_at: compare !== undefined && compare > cents ? compare / 100 : null,
    available: p.trackInventory === true ? (stock ?? 0) > 0 : true,
    image: imgs[0] ?? null,
    images: imgs,
    description,
    excerpt: sanitize(pick(locale, p.shortDescriptionAr, p.shortDescriptionEn)) || description.slice(0, 160),
    kind: p.digitalKind ? 'digital' : 'physical',
    digital_kind: typeof p.digitalKind === 'string' ? p.digitalKind : null,
    tags: (Array.isArray(p.tags) ? p.tags : []).filter((t): t is string => typeof t === 'string').slice(0, 20),
    category: catHandle ? { handle: catHandle, title: sanitize(pick(locale, cat!.nameAr, cat!.nameEn)) || catHandle, url: devUrl(`/category/${catHandle}`, locale, 'ar') } : null,
  };
  const min = num(p.minOrderQuantity);
  if (min && min > 0) out.min_quantity = min;
  const step = num(p.quantityStep);
  if (step && step > 0) out.quantity_step = step;
  return out;
}

/** The menus endpoint answers only for the handles it is asked for (up to 8). These are the ones themes read. */
const MENU_HANDLES = 'main,footer';

function mapMenus(json: unknown): NonNullable<SampleData['menus']> {
  const top = unwrap(json);
  const raw = isObj(top) && 'menus' in top ? top.menus : top;
  const list: Record<string, unknown>[] = Array.isArray(raw) ? raw.filter(isObj) : isObj(raw) ? Object.entries(raw).filter(([, v]) => isObj(v)).map(([k, v]) => ({ handle: k, ...(v as object) })) : [];
  const out: NonNullable<SampleData['menus']> = {};
  const items = (v: unknown): { title: string; url: string }[] => (Array.isArray(v) ? v : []).filter(isObj).slice(0, 40).map((i) => {
    const kids = items(i.children);
    return { title: sanitize(str(i.title) || str(i.label)), url: str(i.url) || str(i.href) || '/', ...(kids.length ? { children: kids } : {}) };
  }).filter((i) => i.title);
  for (const m of list) {
    const handle = str(m.handle);
    if (!SLUG.test(handle)) continue;
    out[handle] = { handle, title: sanitize(str(m.title)), items: items(m.items) };
  }
  return out;
}

function mapPage(slug: string, json: unknown, locale: Locale): { handle: string; title: string; body_html: string; url: string } | undefined {
  const p = unwrap(json);
  if (!isObj(p)) return undefined;
  const title = sanitize(pick(locale, p.titleAr ?? p.title, p.titleEn ?? p.title));
  const body = pick(locale, p.contentAr ?? p.bodyAr ?? p.content ?? p.body_html ?? p.html, p.contentEn ?? p.bodyEn ?? p.content ?? p.body_html ?? p.html);
  if (!title) return undefined;
  return { handle: slug, title, body_html: body, url: devUrl(`/pages/${slug}`, locale, 'ar') };
}

const cachePath = (root: string, slug: string) => join(root, '.sneferu-dev', `store-${slug}.json`);

function readCache(root: string, slug: string): { data: StoreSample; fetchedAt: string } | undefined {
  try {
    const j = JSON.parse(readFileSync(cachePath(root, slug), 'utf8')) as { fetchedAt?: unknown; data?: unknown };
    if (isObj(j.data) && isObj(j.data.ar) && isObj(j.data.en) && typeof j.fetchedAt === 'string') return { data: j.data as unknown as StoreSample, fetchedAt: j.fetchedAt };
  } catch { /* no cache */ }
  return undefined;
}

function summary(d: StoreSample): string {
  const cols = Object.keys(d.en.collections ?? {}).length;
  return `${Object.keys(d.en.products ?? {}).length} products, ${cols} collections, ${Object.keys(d.en.menus ?? {}).length} menus, ${Object.keys(d.en.pages ?? {}).length} pages`;
}

/**
 * Read the catalogue, menus and pages of the developer's own dev store. Only GET requests:
 * the developer key is used for whoami (to find the store); the storefront reads are public.
 * The result is cached in .sneferu-dev/ so `dev --store` still starts when the network is gone.
 */
export async function fetchStoreData(o: StoreFetchOptions): Promise<StoreDataResult> {
  if (!SLUG.test(o.slug)) return { ok: false, message: `✖ "${sanitize(o.slug)}" is not a store slug` };
  const auth = resolveAuth(o.env ?? process.env);
  if (auth.error) return { ok: false, message: redact(auth.error) };
  if (!auth.token) return { ok: false, message: '✖ Not logged in. Run sneferu login' };
  if (!isDevKey(auth.token)) return { ok: false, message: '✖ --store needs a developer key: run sneferu login (an admin HEKANA_TOKEN cannot be used here)' };
  const norm = normalizeApiUrl(auth.apiUrl);
  if (norm.error !== undefined) return { ok: false, message: norm.error };
  const api = norm.api;
  const offline = (why: string): StoreDataResult => {
    const c = readCache(o.root, o.slug);
    if (!c) return { ok: false, message: redact(why) };
    return { ok: true, cached: true, data: c.data, fetchedAt: c.fetchedAt, message: `${redact(why)}\nUsing the copy saved ${c.fetchedAt.slice(0, 16).replace('T', ' ')} (${summary(c.data)})` };
  };

  const me = await callApi(o.fetchImpl, api, '/developer/whoami', { method: 'GET', token: auth.token });
  if (!me.reached) return offline(`✖ ${me.error}`);
  if (!me.ok) return { ok: false, message: redact(`✖ could not look up your dev store ${describeError(me)}${me.status === 401 ? '\nThe key was not accepted. Run sneferu login' : ''}`) };
  const store = isObj(me.data.devStore) ? me.data.devStore : undefined;
  if (!store) return { ok: false, message: '✖ you have no dev store: turn on developer access at https://hekana.dev/account/themes' };
  if (str(store.slug) !== o.slug) return { ok: false, message: `✖ "${sanitize(o.slug)}" is not your dev store (yours is "${sanitize(str(store.slug))}"). Only your own dev store can be read.` };
  const id = str(store.merchantId);
  if (!ID.test(id)) return { ok: false, message: '✖ the server did not say which store this is' };

  const get = (path: string) => callApi(o.fetchImpl, api, path, { method: 'GET' });
  const products: Record<string, unknown>[] = [];
  const max = o.maxProducts ?? 100;
  for (let page = 1; products.length < max; page++) {
    const r = await get(`/stores/${id}/products?page=${page}&limit=${PAGE_SIZE}`);
    if (!r.reached) return offline(`✖ ${r.error}`);
    if (!r.ok) return page === 1 ? offline(`✖ could not read the products ${describeError(r)}`) : { ok: false, message: redact(`✖ could not read the products ${describeError(r)}`) };
    const batch = listOf(r.json, 'products').filter(isObj);
    products.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  products.length = Math.min(products.length, max);

  const cats = await get(`/stores/${id}/categories`);
  const categories = cats.reached && cats.ok ? listOf(cats.json, 'categories').filter(isObj) : [];

  const data = { ar: {}, en: {} } as StoreSample;
  for (const locale of ['ar', 'en'] as const) {
    const d: StoreSample[Locale] = (data[locale] = {});
    d.products = {};
    const byCategory = new Map<string, string[]>();
    for (const p of products) {
      const mapped = mapProduct(p, locale);
      if (!mapped) continue;
      const h = mapped.handle as string;
      d.products[h] = mapped;
      const c = (mapped.category as { handle: string } | null)?.handle;
      if (c) byCategory.set(c, [...(byCategory.get(c) ?? []), h]);
    }
    const all = Object.values(d.products);
    d.collections = { all: { title: locale === 'en' ? 'All products' : 'كل المنتجات', products: all }, featured: { title: locale === 'en' ? 'Featured' : 'مميز', products: all.slice(0, 8) } };
    for (const c of categories) {
      const handle = str(c.slug);
      if (!SLUG.test(handle) || handle === 'all' || handle === 'featured') continue;
      d.collections[handle] = { title: sanitize(pick(locale, c.nameAr, c.nameEn)) || handle, products: (byCategory.get(handle) ?? []).map((h) => d.products![h]!) };
    }
    const mr = await get(`/stores/${id}/menus?handles=${MENU_HANDLES}&locale=${locale}`);
    if (mr.reached && mr.ok) d.menus = mapMenus(mr.json);
  }

  const pl = await get(`/stores/${o.slug}/pages`);
  if (pl.reached && pl.ok) {
    const slugs = listOf(pl.json, 'pages').filter(isObj).map((p) => str(p.slug)).filter((s) => SLUG.test(s)).slice(0, MAX_PAGES_LISTED);
    for (const s of slugs) {
      const one = await get(`/stores/${o.slug}/pages/${s}`);
      if (!one.reached || !one.ok) continue;
      for (const locale of ['ar', 'en'] as const) {
        const page = mapPage(s, one.json, locale);
        if (page) (data[locale].pages ??= {})[s] = page;
      }
    }
  }

  const fetchedAt = new Date().toISOString();
  try {
    const dir = join(o.root, '.sneferu-dev');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(cachePath(o.root, o.slug), JSON.stringify({ fetchedAt, data }));
  } catch { /* the cache is a convenience */ }
  return { ok: true, data, fetchedAt, message: `Dev store ${sanitize(o.slug)}: ${summary(data)}` };
}
