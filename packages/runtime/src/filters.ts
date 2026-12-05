import { formatAmount, isMoneyFormat, moneyText, toStr, type FilterName } from '@hekana/sneferu-core';
import type { RenderContext } from './context';
import { cap, LIB_FILTERS } from './filters-lib';
import { translate } from './translate';

const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
/** `money: format?, unit?`: format 'whole' | 'decimal' (default: the theme's), unit 'minor' (piastres, default) | 'major' (pounds). */
const money = (input: unknown, args: unknown[], ctx: RenderContext) => {
  const n = num(input);
  if (!Number.isFinite(n)) return '';
  const minor = args[1] === 'major' ? Math.round(n * 100) : n;
  if (!Number.isFinite(minor)) return ''; // 1e308 pounds overflows to Infinity piastres
  const format = isMoneyFormat(args[0]) ? args[0] : isMoneyFormat(ctx.money) ? ctx.money : 'decimal';
  return moneyText(formatAmount(minor, format), ctx.locale, ctx.currency);
};

/**
 * `tags | tag_values: 'top'`: the values of the tags written `top:Bergamot`. The prefix match ignores case and
 * spaces, values are trimmed, empty and repeated ones dropped, at most 20 are returned. A value may carry its
 * Arabic after a bar, `top:Bergamot|برغموت`: Arabic pages get the part after the bar, other pages the part
 * before it. Anything that is not an array of strings, or a prefix that is not a string, gives an empty list.
 */
function tagValues(input: unknown, prefix: unknown, locale: string): string[] {
  if (!Array.isArray(input) || typeof prefix !== 'string') return [];
  const key = prefix.trim().toLowerCase();
  if (key === '') return [];
  const out: string[] = [];
  for (const tag of input) {
    if (typeof tag !== 'string') continue;
    const at = tag.indexOf(':');
    if (at < 1 || tag.slice(0, at).trim().toLowerCase() !== key) continue;
    const parts = tag.slice(at + 1).split('|').map((p) => p.trim());
    const value = (locale === 'ar' ? parts[1] || parts[0] : parts[0]) ?? '';
    if (value !== '' && !out.includes(value)) out.push(value);
    if (out.length === 20) break;
  }
  return out;
}

type Impl = (input: unknown, args: unknown[], ctx: RenderContext, named?: Record<string, unknown>) => unknown;

const CORE_FILTERS: Partial<Record<FilterName, Impl>> = {
  money: (i, a, c) => money(i, a, c),
  img: (i, a, c) => c.imageUrl(i, typeof a[0] === 'number' ? a[0] : undefined),
  t: (i, _a, c, n) => cap(translate(c, cap(toStr(i)), n)),
  escape: (i) => cap(toStr(i)),
  upcase: (i) => cap(toStr(i)).toUpperCase(),
  downcase: (i) => cap(toStr(i)).toLowerCase(),
  truncate: (i, a) => { const s = cap(toStr(i)); const n = Math.min(10_240, Math.max(1, num(a[0]) || 50)); return s.length > n ? `${s.slice(0, n - 1)}…` : s; },
  default: (i, a) => (i === undefined || i === null || i === '' ? a[0] : i),
  size: (i) => (Array.isArray(i) ? i.length : typeof i === 'string' ? i.length : 0),
  first: (i) => (Array.isArray(i) ? i[0] : undefined),
  last: (i) => (Array.isArray(i) ? i[i.length - 1] : undefined),
  join: (i, a) => cap(i === null || i === undefined ? a.map(toStr).join('') : Array.isArray(i) ? i.map(toStr).join(toStr(a[0] ?? ', ')) : toStr(i)),
  json_attr: (i) => { const j = JSON.stringify(i ?? null) ?? 'null'; return j.length > 10_240 ? 'null' : j; },
  tag_values: (i, a, c) => tagValues(i, a[0], c.locale),
};

/** The filter table: the core filters plus the string, array, math, money and date library. */
export const FILTER_IMPLS = { ...CORE_FILTERS, ...LIB_FILTERS } as Record<FilterName, Impl>;
