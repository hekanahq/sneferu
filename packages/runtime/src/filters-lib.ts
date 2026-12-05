import { FILTER_CAPS, formatAmount, isMoneyFormat, moneyText, toStr, type FilterName } from '@hekana/sneferu-core';
import type { RenderContext } from './context';

/**
 * The Liquid-style filter library: strings, arrays, math, money and dates.
 *
 * Every filter here is total: it never throws, a value it cannot use gives
 * `''` (or `[]` for the array filters), and `NaN` / `Infinity` never come out.
 * Sizes are capped so a page's render budget still holds: strings are cut at
 * 10 KB, arrays at 250 items, `split` returns at most 250 parts.
 */
export const CAPS = { ...FILTER_CAPS, format: 200 } as const;

type Impl = (input: unknown, args: unknown[], ctx: RenderContext) => unknown;

const BLOCKED = new Set(['__proto__', 'prototype', 'constructor']);
const hasOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** A string from any value, cut at the cap. */
const str = (v: unknown): string => {
  const s = toStr(v);
  return s.length > CAPS.string ? s.slice(0, CAPS.string) : s;
};
export const cap = (s: string): string => (s.length > CAPS.string ? s.slice(0, CAPS.string) : s);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, CAPS.array) : []);
export const toNum = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
const clean = (n: number): number => Number(n.toPrecision(15));
const fin = (n: number): number | '' => (Number.isFinite(n) ? clean(n) : '');
const truthy = (v: unknown): boolean => (Array.isArray(v) ? v.length > 0 : !!v);

/** `a.b.c` read through own properties only (the same rules as evaluating a path). */
function prop(item: unknown, key: string): unknown {
  let v = item;
  for (const k of key.split('.').slice(0, 4)) {
    if (v === null || typeof v !== 'object' || BLOCKED.has(k) || !hasOwn(v, k)) return undefined;
    v = (v as Record<string, unknown>)[k];
    if (typeof v === 'function') return undefined;
  }
  return v;
}

/** Replace up to `max` occurrences, stopping before the result outgrows the cap. */
function replaceCapped(s: string, from: string, to: string, max: number): string {
  if (from === '') return s;
  let out = '';
  let at = 0;
  for (let n = 0; n < max; n++) {
    const i = s.indexOf(from, at);
    if (i === -1) break;
    out += s.slice(at, i) + to;
    at = i + from.length;
    if (out.length > CAPS.string) return cap(out);
  }
  return cap(out + s.slice(at));
}

const collators = new Map<string, Intl.Collator>();
const collator = (locale: string): Intl.Collator => {
  let c = collators.get(locale);
  if (!c) { c = new Intl.Collator(locale === 'ar' ? 'ar-EG' : 'en', { sensitivity: 'base', numeric: true }); collators.set(locale, c); }
  return c;
};

/** Order two values: numbers numerically, everything else by its string; missing values last. */
function compare(a: unknown, b: unknown, text?: (x: string, y: string) => number): number {
  const am = a === undefined || a === null;
  const bm = b === undefined || b === null;
  if (am || bm) return am && bm ? 0 : am ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const x = toStr(a);
  const y = toStr(b);
  return text ? text(x, y) : x < y ? -1 : x > y ? 1 : 0;
}

const sortBy = (list: unknown[], key: string, text?: (x: string, y: string) => number): unknown[] =>
  list
    .map((v, i) => ({ v, i, k: key === '' ? v : prop(v, key) }))
    .sort((p, q) => compare(p.k, q.k, text) || p.i - q.i)
    .map((p) => p.v);

function stripHtml(s: string): string {
  return s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<[^>]*>/g, '');
}

function handleize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[ً-ٰٟـ̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

function sliceOf(input: unknown, a: unknown[]): unknown {
  const isList = Array.isArray(input);
  const items = isList ? arr(input) : Array.from(str(input));
  let start = toNum(a[0]);
  if (!Number.isFinite(start)) return isList ? [] : '';
  start = Math.trunc(start);
  const len = a[1] === undefined ? 1 : Math.trunc(toNum(a[1]));
  if (!Number.isFinite(len) || len < 0) return isList ? [] : '';
  const from = start < 0 ? Math.max(0, items.length + start) : start;
  const part = items.slice(from, from + len);
  return isList ? part : cap(part.join(''));
}

function round(n: number, places: unknown): number | '' {
  const p = places === undefined ? 0 : Math.trunc(toNum(places));
  if (!Number.isFinite(p) || p < 0 || p > 10) return '';
  const f = 10 ** p;
  const r = Math.sign(n) * Math.round(Math.abs(n) * f) / f;
  return fin(r);
}

const binary = (op: (a: number, b: number) => number): Impl => (i, a) => {
  const x = toNum(i);
  const y = toNum(a[0]);
  return Number.isFinite(x) && Number.isFinite(y) ? fin(op(x, y)) : '';
};

// ---- money -------------------------------------------------------------------------------

function minorOf(input: unknown, unit: unknown): number {
  const n = toNum(input);
  if (!Number.isFinite(n)) return NaN;
  return unit === 'major' ? Math.round(n * 100) : n;
}
const formatOf = (arg: unknown, ctx: RenderContext) => (isMoneyFormat(arg) ? arg : isMoneyFormat(ctx.money) ? ctx.money : 'decimal');

// ---- dates -------------------------------------------------------------------------------

const MONTH_NAMES = new Map<string, string[]>();
const DAY_NAMES = new Map<string, string[]>();
const nameList = (cache: Map<string, string[]>, locale: 'ar' | 'en', width: 'long' | 'short', kind: 'month' | 'weekday'): string[] => {
  const key = `${locale}.${width}.${kind}`;
  let list = cache.get(key);
  if (!list) {
    const f = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn-ca-gregory' : 'en-GB-u-ca-gregory', { timeZone: 'UTC', [kind]: width });
    list = kind === 'month'
      ? Array.from({ length: 12 }, (_, m) => f.format(new Date(Date.UTC(2000, m, 15))))
      : Array.from({ length: 7 }, (_, d) => f.format(new Date(Date.UTC(2000, 0, 2 + d))));
    cache.set(key, list);
  }
  return list;
};

const zoneOf = (ctx: RenderContext): string => {
  const tz = ctx.store?.timezone;
  if (typeof tz !== 'string' || tz.length > 64) return 'UTC';
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return 'UTC'; }
};

/** A Date from an ISO string, epoch seconds or milliseconds, or `'now'` / `'today'`. */
export function dateOf(input: unknown, ctx: RenderContext): Date | undefined {
  let d: Date;
  if (typeof input === 'number') d = new Date(Math.abs(input) < 1e11 ? input * 1000 : input);
  else if (typeof input === 'string') {
    const t = input.trim();
    if (/^(now|today)$/i.test(t)) d = new Date(ctx.now ?? Date.now());
    else if (/^\d{9,13}$/.test(t)) d = new Date(t.length <= 10 ? Number(t) * 1000 : Number(t));
    else d = new Date(t.slice(0, 64));
  } else return undefined;
  return Number.isNaN(d.getTime()) ? undefined : d;
}

interface Parts { y: number; m: number; d: number; H: number; M: number; S: number; wd: number }
function partsOf(date: Date, zone: string): Parts {
  const out: Record<string, number> = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(date)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  const y = out.year ?? 1970; const m = out.month ?? 1; const d = out.day ?? 1;
  return { y, m, d, H: (out.hour ?? 0) % 24, M: out.minute ?? 0, S: out.second ?? 0, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

function offsetOf(date: Date, zone: string, colon: boolean): string {
  if (zone === 'UTC') return colon ? '+00:00' : '+0000';
  const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  if (!m) return colon ? '+00:00' : '+0000';
  return colon ? `${m[1]}${m[2]}:${m[3] ?? '00'}` : `${m[1]}${m[2]}${m[3] ?? '00'}`;
}

/** A strftime subset: %Y %y %C %m %d %e %j %H %I %l %M %S %L %p %P %A %a %B %b %h %u %w %Z %z %s %F %T %D %R %% and the `-` flag (no padding). */
export function strftime(date: Date, format: string, locale: 'ar' | 'en', zone: string): string {
  const p = partsOf(date, zone);
  const pad = (n: number, w: number, flag: string, fill = '0') => (flag === '-' ? String(n) : String(n).padStart(w, fill));
  const h12 = p.H % 12 === 0 ? 12 : p.H % 12;
  const day = (Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(p.y, 0, 1)) / 86_400_000 + 1;
  const ampm = (lower: boolean) => (locale === 'ar' ? (p.H < 12 ? 'ص' : 'م') : lower ? (p.H < 12 ? 'am' : 'pm') : p.H < 12 ? 'AM' : 'PM');
  let out = '';
  const f = format.slice(0, CAPS.format);
  for (let i = 0; i < f.length; i++) {
    if (f[i] !== '%') { out += f[i]; continue; }
    let flag = '';
    if (f[i + 1] === '-' || f[i + 1] === '^') { flag = f[i + 1]!; i++; }
    const c = f[++i];
    let piece: string;
    switch (c) {
      case 'Y': piece = String(p.y); break;
      case 'y': piece = pad(p.y % 100, 2, flag); break;
      case 'C': piece = pad(Math.floor(p.y / 100), 2, flag); break;
      case 'm': piece = pad(p.m, 2, flag); break;
      case 'd': piece = pad(p.d, 2, flag); break;
      case 'e': piece = pad(p.d, 2, flag, ' '); break;
      case 'j': piece = pad(day, 3, flag); break;
      case 'H': piece = pad(p.H, 2, flag); break;
      case 'I': piece = pad(h12, 2, flag); break;
      case 'l': piece = pad(h12, 2, flag, ' '); break;
      case 'M': piece = pad(p.M, 2, flag); break;
      case 'S': piece = pad(p.S, 2, flag); break;
      case 'L': piece = String(date.getUTCMilliseconds()).padStart(3, '0'); break;
      case 'p': piece = ampm(false); break;
      case 'P': piece = ampm(true); break;
      case 'B': piece = nameList(MONTH_NAMES, locale, 'long', 'month')[p.m - 1] ?? ''; break;
      case 'b': case 'h': piece = nameList(MONTH_NAMES, locale, 'short', 'month')[p.m - 1] ?? ''; break;
      case 'A': piece = nameList(DAY_NAMES, locale, 'long', 'weekday')[p.wd] ?? ''; break;
      case 'a': piece = nameList(DAY_NAMES, locale, 'short', 'weekday')[p.wd] ?? ''; break;
      case 'u': piece = String(p.wd === 0 ? 7 : p.wd); break;
      case 'w': piece = String(p.wd); break;
      case 'Z': piece = zone === 'UTC' ? 'UTC' : offsetOf(date, zone, true); break;
      case 'z': piece = offsetOf(date, zone, false); break;
      case 's': piece = String(Math.floor(date.getTime() / 1000)); break;
      case 'F': piece = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; break;
      case 'T': piece = `${String(p.H).padStart(2, '0')}:${String(p.M).padStart(2, '0')}:${String(p.S).padStart(2, '0')}`; break;
      case 'D': piece = `${String(p.m).padStart(2, '0')}/${String(p.d).padStart(2, '0')}/${String(p.y % 100).padStart(2, '0')}`; break;
      case 'R': piece = `${String(p.H).padStart(2, '0')}:${String(p.M).padStart(2, '0')}`; break;
      case '%': piece = '%'; break;
      default: piece = c === undefined ? '%' : `%${flag}${c}`; break;
    }
    out += flag === '^' ? piece.toUpperCase() : piece;
    if (out.length > CAPS.string) return cap(out);
  }
  return out;
}

const dateFilter: Impl = (input, args, ctx) => {
  const d = dateOf(input, ctx);
  if (!d) return '';
  try {
    if (typeof args[0] === 'string' && args[0] !== '') return strftime(d, args[0], ctx.locale, zoneOf(ctx));
    return d.toLocaleDateString(ctx.locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch { return ''; }
};

// ---- the table ---------------------------------------------------------------------------

export const LIB_FILTERS: Partial<Record<FilterName, Impl>> = {
  // strings
  append: (i, a) => cap(str(i) + str(a[0])),
  prepend: (i, a) => cap(str(a[0]) + str(i)),
  replace: (i, a) => replaceCapped(str(i), str(a[0]), str(a[1]), Infinity),
  replace_first: (i, a) => replaceCapped(str(i), str(a[0]), str(a[1]), 1),
  remove: (i, a) => replaceCapped(str(i), str(a[0]), '', Infinity),
  remove_first: (i, a) => replaceCapped(str(i), str(a[0]), '', 1),
  split: (i, a) => (typeof i === 'string' ? (a[0] === undefined || a[0] === '' ? Array.from(str(i)) : str(i).split(str(a[0]))).slice(0, CAPS.parts) : []),
  strip: (i) => str(i).trim(),
  lstrip: (i) => str(i).trimStart(),
  rstrip: (i) => str(i).trimEnd(),
  strip_html: (i) => stripHtml(str(i)),
  strip_newlines: (i) => str(i).replace(/\r?\n/g, ''),
  newline_to_br: (i) => cap(str(i).replace(/\r?\n/g, '<br>\n')),
  capitalize: (i) => { const s = str(i); return s === '' ? '' : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); },
  url_encode: (i) => { try { return encodeURIComponent(str(i)).replace(/%20/g, '+'); } catch { return ''; } },
  handleize: (i) => handleize(str(i)),
  slice: (i, a) => sliceOf(i, a),
  truncatewords: (i, a) => {
    const n = Math.trunc(toNum(a[0] ?? 15));
    const words = str(i).trim().split(/\s+/).filter(Boolean);
    if (!Number.isFinite(n) || n < 1) return '';
    return words.length > n ? `${words.slice(0, n).join(' ')}…` : words.join(' ');
  },
  pluralize: (i, a) => (toNum(i) === 1 ? str(a[0]) : str(a[1])),
  // arrays
  map: (i, a) => arr(i).map((x) => prop(x, str(a[0]))),
  where: (i, a) => arr(i).filter((x) => { const v = prop(x, str(a[0])); return a.length < 2 ? truthy(v) : v === a[1]; }),
  sort: (i, a) => sortBy(arr(i), str(a[0])),
  sort_natural: (i, a, c) => sortBy(arr(i), str(a[0]), collator(c.locale).compare),
  uniq: (i, a) => {
    const key = str(a[0]);
    const seen: unknown[] = [];
    const out: unknown[] = [];
    for (const x of arr(i)) {
      const k = key === '' ? x : prop(x, key);
      if (seen.includes(k)) continue;
      seen.push(k);
      out.push(x);
    }
    return out;
  },
  reverse: (i) => arr(i).reverse(),
  concat: (i, a) => arr(i).concat(arr(a[0])).slice(0, CAPS.array),
  compact: (i, a) => arr(i).filter((x) => { const v = a[0] === undefined ? x : prop(x, str(a[0])); return v !== null && v !== undefined; }),
  sum: (i, a) => fin(arr(i).reduce<number>((t, x) => { const n = toNum(a[0] === undefined ? x : prop(x, str(a[0]))); return Number.isFinite(n) ? t + n : t; }, 0)),
  // math
  plus: binary((x, y) => x + y),
  minus: binary((x, y) => x - y),
  times: binary((x, y) => x * y),
  divided_by: binary((x, y) => (y === 0 ? NaN : x / y)),
  modulo: binary((x, y) => (y === 0 ? NaN : ((x % y) + y) % y)),
  at_least: binary((x, y) => Math.max(x, y)),
  at_most: binary((x, y) => Math.min(x, y)),
  round: (i, a) => { const n = toNum(i); return Number.isFinite(n) ? round(n, a[0]) : ''; },
  ceil: (i) => fin(Math.ceil(toNum(i))),
  floor: (i) => fin(Math.floor(toNum(i))),
  abs: (i) => fin(Math.abs(toNum(i))),
  // money
  money_without_currency: (i, a, c) => { const m = minorOf(i, a[1]); return Number.isFinite(m) ? formatAmount(m, formatOf(a[0], c)) : ''; },
  money_with_currency: (i, a, c) => { const m = minorOf(i, a[1]); return Number.isFinite(m) ? `${formatAmount(m, formatOf(a[0], c))} ${c.currency}` : ''; },
  money_without_trailing_zeros: (i, a, c) => { const m = minorOf(i, a[1]); return Number.isFinite(m) ? moneyText(formatAmount(m, 'whole'), c.locale, c.currency) : ''; },
  // dates
  date: dateFilter,
};
