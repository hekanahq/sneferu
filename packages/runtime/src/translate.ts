import type { RenderContext } from './context';

const str = (table: unknown, key: string): string | undefined => {
  if (typeof table !== 'object' || table === null || !Object.hasOwn(table, key)) return undefined;
  const v = (table as Record<string, unknown>)[key];
  return typeof v === 'string' ? v : undefined;
};

const RULES = new Map<string, Intl.PluralRules>();

/** zero, one, two, few, many or other for `n` in the page language (Arabic has all six). Never throws. */
export function pluralCategory(locale: string, n: number): string {
  try {
    let r = RULES.get(locale);
    if (!r) { r = new Intl.PluralRules(locale); RULES.set(locale, r); }
    return Number.isFinite(n) ? r.select(n) : 'other';
  } catch {
    return 'other';
  }
}

const MAX_VALUE = 200;
const MAX_RESULT = 10_240;

/** What an argument prints as: text and finite numbers and booleans; anything else is empty. */
function scalar(v: unknown): string {
  if (typeof v === 'string') return v.length > MAX_VALUE ? v.slice(0, MAX_VALUE) : v;
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return String(v);
  return '';
}

const PLACEHOLDER = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

/** Fills `{{ name }}` from the arguments in one pass: values are never parsed again, and a missing name is empty. */
function fill(template: string, args: Readonly<Record<string, unknown>> | undefined): string {
  if (!args || !template.includes('{{')) return template;
  const out = template.replace(PLACEHOLDER, (_m, name: string) => (Object.hasOwn(args, name) ? scalar(args[name]) : ''));
  return out.length > MAX_RESULT ? out.slice(0, MAX_RESULT) : out;
}

const countOf = (args: Readonly<Record<string, unknown>> | undefined): number | undefined => {
  if (!args || !Object.hasOwn(args, 'count')) return undefined;
  const c = args.count;
  const n = typeof c === 'number' ? c : typeof c === 'string' && c.trim() !== '' ? Number(c) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Looks `key` up in the page language and then the fallback language. With a `count` argument the plural form for
 * the page language is used (`key.one`, `key.few`, ...), then `key.other`, then `key` itself. Arguments fill
 * `{{ name }}` after the lookup. A missing key gives the key.
 */
export function translate(ctx: Pick<RenderContext, 'translations' | 'fallbackTranslations'> & { locale?: string }, key: string, args?: Readonly<Record<string, unknown>>): string {
  const count = countOf(args);
  const cat = count === undefined ? undefined : pluralCategory(ctx.locale ?? 'en', count);
  for (const table of [ctx.translations, ctx.fallbackTranslations]) {
    const found = cat === undefined ? (str(table, key) ?? str(table, `${key}.other`)) : (str(table, `${key}.${cat}`) ?? str(table, `${key}.other`) ?? str(table, key));
    if (found !== undefined) return fill(found, args);
  }
  return key;
}
