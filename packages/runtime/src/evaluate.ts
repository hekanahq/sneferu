import { tokenVar, MAX_PRODUCT_LIST, MAX_COLLECTION_LIST, type Expr } from '@hekana/sneferu-core';
import type { RenderContext, Scope } from './context';
import { FILTER_IMPLS } from './filters';
import { translate } from './translate';
import { resolveUrl } from './url';
import { lookupMenu } from './menus';

const MAX_CATEGORIES = 50;

/** The items a list setting names, in the merchant's order; handles with no loaded data are skipped. */
function pickList(list: unknown, max: number, get: (handle: string) => unknown): unknown[] {
  if (!Array.isArray(list)) return [];
  const out: unknown[] = [];
  for (const h of list.slice(0, max)) {
    const item = typeof h === 'string' ? get(h) : undefined;
    if (item !== undefined) out.push(item);
  }
  return out;
}
const BLOCKED = new Set(['__proto__', 'prototype', 'constructor']);
const own = (o: object, k: string | number) => Object.prototype.hasOwnProperty.call(o, k);

function get(base: unknown, key: string | number): unknown {
  if (base === null || base === undefined) return undefined;
  if (typeof key === 'string' && BLOCKED.has(key)) return undefined;
  if (typeof base === 'string') return key === 'size' ? base.length : undefined;
  if (typeof base !== 'object') return undefined;
  if (Array.isArray(base) && key === 'size') return base.length;
  if (!own(base, key)) return undefined;
  const v = (base as Record<string | number, unknown>)[key];
  return typeof v === 'function' ? undefined : v;
}

/**
 * `asset_url('assets/x.png')` and `asset_url('x.png')` are the same asset: hosts key assets
 * without the `assets/` prefix. Empty or unsafe paths give '' so no broken URL is ever built.
 */
function assetPath(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let p = raw.startsWith('./') ? raw.slice(2) : raw;
  if (p.startsWith('assets/')) p = p.slice(7);
  if (p === '' || p.startsWith('/') || p.includes('\\') || p.includes('//') || p.includes(':') || p.split('/').some((s) => s === '..' || s === '.' || s === '')) return '';
  return p;
}

/** Theme asset URL for tags such as `hk-script`; same path rules as `asset_url`. */
export function themeAssetUrl(ctx: RenderContext, raw: unknown): string {
  const p = assetPath(raw);
  return p === '' ? '' : ctx.assetUrl(p);
}

function lookup(fn: string, args: unknown[], ctx: RenderContext, named?: Record<string, unknown>): unknown {
  const a0 = String(args[0] ?? '');
  switch (fn) {
    // a merchant who never picked a collection gives '' or undefined: an empty list, never a lookup
    case 'collection': return typeof args[0] === 'string' && args[0] !== '' && own(ctx.collections, args[0]) ? ctx.collections[args[0]] : { products: [] };
    case 'collections': {
      if (args.length > 0) return pickList(args[0], MAX_COLLECTION_LIST, (h) => (own(ctx.collections, h) ? { handle: h, ...(ctx.url && !('url' in ctx.collections[h]!) ? { url: ctx.url(`/category/${h}`) } : {}), ...ctx.collections[h] } : undefined));
      return Array.isArray(ctx.categories) ? ctx.categories.slice(0, MAX_CATEGORIES) : [];
    }
    case 'products': return pickList(args[0], MAX_PRODUCT_LIST, (h) => (own(ctx.products, h) ? ctx.products[h] : undefined));
    case 'page': return ctx.pages && own(ctx.pages, a0) ? ctx.pages[a0] : undefined;
    case 'product': return own(ctx.products, a0) ? ctx.products[a0] : undefined;
    case 't': return translate(ctx, a0, named);
    case 'settings': return get(ctx.settings, a0);
    case 'asset_url': { const p = assetPath(args[0]); return p === '' ? '' : ctx.assetUrl(p); }
    case 'token': return tokenVar(args[0], ctx.tokens) ?? '';
    case 'url': return resolveUrl(ctx, args[0]);
    case 'menu': return lookupMenu(ctx, args[0]);
    default: return undefined;
  }
}

/** Template truthiness: nil, false, 0, NaN, '' and empty arrays are false. */
export const truthy = (v: unknown): boolean => (Array.isArray(v) ? v.length > 0 : !!v);

function run(e: Expr, scope: Scope, ctx: RenderContext): unknown {
  switch (e.k) {
    case 'lit': return e.v;
    case 'path': {
      let v: unknown;
      const keys = [...e.p];
      if (e.from) v = evaluate(e.from, scope, ctx);
      else {
        const head = keys.shift();
        v = typeof head !== 'string' || BLOCKED.has(head) ? undefined
          : own(scope, head) ? scope[head] : head === 'store' ? ctx.store : head === 'settings' ? ctx.settings : undefined;
      }
      for (const k of keys) v = get(v, k);
      return typeof v === 'function' ? undefined : v;
    }
    case 'lookup': return lookup(e.fn, e.args.map((a) => evaluate(a, scope, ctx)), ctx, namedArgs(e.named, scope, ctx));
    case 'not': return !truthy(evaluate(e.a, scope, ctx));
    case 'and': return truthy(evaluate(e.a, scope, ctx)) && truthy(evaluate(e.b, scope, ctx));
    case 'or': return truthy(evaluate(e.a, scope, ctx)) || truthy(evaluate(e.b, scope, ctx));
    case 'cmp': {
      const a = evaluate(e.a, scope, ctx);
      const b = evaluate(e.b, scope, ctx);
      if (e.op === 'contains') return typeof a === 'string' ? (typeof b === 'string' || typeof b === 'number' || typeof b === 'boolean') && a.includes(String(b)) : Array.isArray(a) ? a.includes(b) : false;
      if (e.op === '==') return a === b;
      if (e.op === '!=') return a !== b;
      if (typeof a !== 'number' || typeof b !== 'number') return false;
      return e.op === '>' ? a > b : e.op === '<' ? a < b : e.op === '>=' ? a >= b : a <= b;
    }
    case 'filter': {
      const impl = own(FILTER_IMPLS, e.name) ? FILTER_IMPLS[e.name] : undefined;
      return impl ? impl(evaluate(e.input, scope, ctx), e.args.map((x) => evaluate(x, scope, ctx)), ctx, namedArgs(e.named, scope, ctx)) : undefined;
    }
    default: return undefined;
  }
}

/** Never throws; missing data is undefined; never returns functions. */
function namedArgs(named: Record<string, Expr> | undefined, scope: Scope, ctx: RenderContext): Record<string, unknown> | undefined {
  if (!named) return undefined;
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const k of Object.keys(named)) out[k] = evaluate(named[k]!, scope, ctx);
  return out;
}

export function evaluate(e: Expr, scope: Scope, ctx: RenderContext): unknown {
  try {
    const v = run(e, scope, ctx);
    return typeof v === 'function' ? undefined : v;
  } catch {
    return undefined;
  }
}
