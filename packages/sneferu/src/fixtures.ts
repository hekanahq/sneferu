import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { formatFixtureProblem, validateFixtures, type FixtureImage, type FixtureProblem, type FixtureSet, type Fixtures } from '@hekana/sneferu-compiler';
import { devUrl } from './dev-routes';
import type { SampleData } from './sample-data';

export const FIXTURES_DIR = 'fixtures';
const KINDS = ['store', 'products', 'collections', 'menus', 'pages'] as const;
const EXTS = ['.json', '.yaml', '.yml'] as const;
type Locale = 'ar' | 'en';
const LOCALES: Locale[] = ['ar', 'en'];
const MAX_BYTES = 2 * 1024 * 1024;

export interface FixtureIssue { file: string; problem: FixtureProblem; text: string }
export interface LoadedFixtures {
  /** absolute folder, when it exists */
  dir?: string;
  /** theme-relative files that were read */
  files: string[];
  fixtures?: Fixtures;
  issues: FixtureIssue[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);

function parseFile(path: string): unknown {
  if (statSync(path).size > MAX_BYTES) throw new Error('file is larger than 2 MB');
  const text = readFileSync(path, 'utf8');
  return path.endsWith('.json') ? JSON.parse(text) : parseYaml(text, { maxAliasCount: 50 });
}

const safeClone = (o: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([k]) => !UNSAFE.has(k)));

/**
 * Reads `<root>/fixtures`. For each kind (store, products, collections, menus, pages):
 * `<kind>.json|yaml|yml` holds `{ "ar": ..., "en": ... }` (or one set shared by both
 * locales), and `<kind>.ar.json` / `<kind>.en.json` hold one locale and win over it.
 */
export function loadFixtures(root: string): LoadedFixtures {
  const dir = join(root, FIXTURES_DIR);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return { files: [], issues: [] };
  const issues: FixtureIssue[] = [];
  const files: string[] = [];
  const fileOfKind: Partial<Record<(typeof KINDS)[number], string>> = {};
  const raw: Record<Locale, Record<string, unknown>> = { ar: {}, en: {} };
  const names = new Set(readdirSync(dir));
  const bad = (file: string, code: string, path: string, message: string) => {
    const problem = { code, path, message };
    issues.push({ file, problem, text: formatFixtureProblem(file, problem) });
  };

  for (const kind of KINDS) {
    for (const loc of [undefined, ...LOCALES] as (Locale | undefined)[]) {
      for (const ext of EXTS) {
        const name = loc ? `${kind}.${loc}${ext}` : `${kind}${ext}`;
        if (!names.has(name)) continue;
        const rel = `${FIXTURES_DIR}/${name}`;
        let data: unknown;
        try { data = parseFile(join(dir, name)); } catch (e) { bad(rel, 'SN6013', '', `cannot read: ${(e as Error).message}`); continue; }
        files.push(rel);
        fileOfKind[kind] ??= rel;
        if (!isObj(data)) { bad(rel, 'SN6001', '', 'expected an object at the top level'); continue; }
        const keyed = !loc && Object.keys(data).length > 0 && Object.keys(data).every((k) => k === 'ar' || k === 'en');
        const targets: [Locale, unknown][] = loc ? [[loc, data]] : keyed ? LOCALES.filter((l) => l in data).map((l) => [l, data[l]]) : LOCALES.map((l) => [l, data]);
        for (const [l, v] of targets) {
          if (v === undefined) continue;
          if (kind === 'store') raw[l].store = isObj(v) ? { ...(isObj(raw[l].store) ? raw[l].store : {}), ...safeClone(v) } : v;
          else raw[l][kind] = isObj(v) ? { ...(isObj(raw[l][kind]) ? (raw[l][kind] as object) : {}), ...safeClone(v) } : v;
        }
      }
    }
  }
  const unknown = [...names].filter((n) => /^[^.]+(\.(ar|en))?\.(json|ya?ml)$/.test(n) && !KINDS.some((k) => n.startsWith(`${k}.`)));
  for (const n of unknown) bad(`${FIXTURES_DIR}/${n}`, 'SN6014', '', `not a fixture file (expected ${KINDS.join(', ')})`);

  const sets: Record<string, unknown> = {};
  for (const l of LOCALES) if (Object.keys(raw[l]).length) sets[l] = raw[l];
  const v = validateFixtures(sets);
  for (const p of v.problems) {
    const kind = p.path.split('.')[1]?.replace(/\[.*$/, '') as (typeof KINDS)[number] | undefined;
    bad((kind && fileOfKind[kind]) || FIXTURES_DIR, p.code, p.path, p.message);
  }
  return { dir, files, ...(v.fixtures && issues.length === 0 ? { fixtures: v.fixtures } : {}), issues };
}

const toImage = (i: FixtureImage | undefined): { url: string; alt?: string } | null => (i === undefined ? null : typeof i === 'string' ? { url: i } : { ...i });

/** Fixtures for one locale, in the shape the dev server merges into the render context. */
export function fixtureSampleData(fx: Fixtures, locale: Locale, defaultLocale: Locale): SampleData & { pages?: Record<string, FixturePageOut> } {
  const set: FixtureSet | undefined = fx[locale];
  if (!set) return {};
  const link = (p: string) => (p.startsWith('/') ? devUrl(p, locale, defaultLocale) : p);
  const out: SampleData & { pages?: Record<string, FixturePageOut> } = {};
  if (set.store) {
    const { logo, ...rest } = set.store;
    out.store = { ...rest, ...(logo !== undefined ? { logo: toImage(logo) } : {}) };
  }
  const cats = set.collections ?? {};
  if (set.products) {
    out.products = {};
    for (const [h, p] of Object.entries(set.products)) {
      const image = toImage(p.image ?? p.images?.[0]) ?? null;
      const images = (p.images ?? (p.image !== undefined ? [p.image] : [])).map((i) => toImage(i)!);
      const dflt = locale === 'ar' ? 'الافتراضي' : 'Default';
      const variants = (p.variants?.length ? p.variants : [{ title: dflt, price: p.price ?? 0, compare_at: p.compare_at ?? null, available: p.available }]).map((v, n) => ({
        id: `${h}-v${n + 1}`, title: v.title, price: v.price, compare_at: v.compare_at ?? null,
        available: v.available !== false && p.available !== false, options: v.options ?? [], image: toImage(v.image) ?? image, ...(v.sku ? { sku: v.sku } : {}),
      }));
      const prices = variants.map((v) => v.price);
      const selected = variants.find((v) => v.available) ?? variants[0]!;
      const cat = p.category;
      out.products[h] = {
        id: h, handle: h, title: p.title, url: link(`/products/${h}`), price: selected.price, compare_at: selected.compare_at,
        price_min: Math.min(...prices), price_max: Math.max(...prices), available: variants.some((v) => v.available),
        image, images, description: p.description ?? '', excerpt: p.excerpt ?? '', kind: p.kind ?? 'physical', digital_kind: null,
        tags: p.tags ?? [], category: cat ? { handle: cat, title: cats[cat]?.title ?? cat, url: link(`/category/${cat}`) } : null,
        options: p.options ?? [], variants, selected_variant: selected, has_variants: variants.length > 1,
        min_quantity: 1, quantity_step: 1, max_quantity: 10,
      };
    }
  }
  if (set.collections) {
    out.collections = {};
    for (const [h, c] of Object.entries(set.collections)) {
      const members = c.products.map((ph) => out.products?.[ph]).filter((x) => x !== undefined);
      out.collections[h] = { title: c.title, products: members, ...(c.description ? { description: c.description } : {}), ...(c.image !== undefined ? { image: toImage(c.image) } : {}) } as SampleData['collections'] extends Record<string, infer V> | undefined ? V : never;
    }
  }
  if (set.menus) {
    out.menus = {};
    const walk = (items: NonNullable<FixtureSet['menus']>[string]['items']): { title: string; url: string; children?: unknown[] }[] =>
      items.map((i) => ({ title: i.title, url: link(i.url), ...(i.children ? { children: walk(i.children) } : {}) }));
    for (const [h, m] of Object.entries(set.menus)) out.menus[h] = { handle: h, title: m.title ?? h, items: walk(m.items) };
  }
  if (set.pages) {
    out.pages = {};
    for (const [h, p] of Object.entries(set.pages)) out.pages[h] = { handle: h, title: p.title, body_html: p.body_html, url: link(`/pages/${h}`) };
  }
  return out;
}

export interface FixturePageOut { handle: string; title: string; body_html: string; url: string }

/** `b` wins per key; a kind in `a` that `b` does not mention is kept. */
export function mergeSample<T extends SampleData & { pages?: Record<string, FixturePageOut> }>(a: T, b: T): T {
  return {
    ...(a.store || b.store ? { store: { ...a.store, ...b.store } } : {}),
    ...(a.collections || b.collections ? { collections: { ...a.collections, ...b.collections } } : {}),
    ...(a.products || b.products ? { products: { ...a.products, ...b.products } } : {}),
    ...(a.menus || b.menus ? { menus: { ...a.menus, ...b.menus } } : {}),
    ...(a.pages || b.pages ? { pages: { ...a.pages, ...b.pages } } : {}),
  } as T;
}
