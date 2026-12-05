import { coerceSchemeGroup, type ColorScheme } from './color-schemes';
import { sanitizeInlineRich } from './inline-rich';
import { ALIGNMENTS, coerceSpacing } from './layout-values';
import { coerceFocal, coerceImagePair, coerceOverlay } from './media-values';
import type { VisibleIf } from './visibility';
export type FieldType =
  | 'text' | 'textarea' | 'rich_text' | 'number' | 'range' | 'boolean' | 'select' | 'color'
  | 'image' | 'video' | 'link' | 'product' | 'collection' | 'spacing' | 'alignment' | 'color_scheme' | 'color_scheme_group' | 'typography' | 'icon'
  /** A menu handle (`main`, `footer`): what `menu(section.settings.menu)` reads. */
  | 'menu' | 'product_list' | 'collection_list' | 'page' | 'radio' | 'inline_richtext'
  /** A value bound from the page (a product, `paginate`, `localization`), not something a merchant edits. */
  | 'data'
  | 'focal_point'
  | 'image_pair'
  | 'overlay';

export const FIELD_TYPES = ['text', 'textarea', 'rich_text', 'number', 'range', 'boolean', 'select', 'color', 'image', 'video', 'link', 'product', 'collection', 'spacing', 'alignment', 'color_scheme', 'color_scheme_group', 'typography', 'icon', 'menu', 'product_list', 'collection_list', 'page', 'radio', 'inline_richtext', 'data', 'focal_point', 'image_pair', 'overlay'] as const;

/**
 * What the builder's inspector needs to know per field type: the control to draw, the shape of the stored
 * value, whether a merchant edits it at all, and whether `localized` / `responsive` apply.
 */
export const FIELD_INSPECTORS: Readonly<Record<FieldType, { control: string; value: 'string' | 'number' | 'boolean' | 'object'; editable: boolean; localizable: boolean; responsive: boolean }>> = Object.freeze({
  text: { control: 'input', value: 'string', editable: true, localizable: true, responsive: false },
  textarea: { control: 'textarea', value: 'string', editable: true, localizable: true, responsive: false },
  rich_text: { control: 'rich-text', value: 'string', editable: true, localizable: true, responsive: false },
  number: { control: 'number', value: 'number', editable: true, localizable: false, responsive: true },
  range: { control: 'slider', value: 'number', editable: true, localizable: false, responsive: true },
  boolean: { control: 'toggle', value: 'boolean', editable: true, localizable: false, responsive: false },
  select: { control: 'select', value: 'string', editable: true, localizable: false, responsive: true },
  color: { control: 'color', value: 'string', editable: true, localizable: false, responsive: false },
  image: { control: 'image-picker', value: 'string', editable: true, localizable: false, responsive: false },
  video: { control: 'video-picker', value: 'string', editable: true, localizable: false, responsive: false },
  link: { control: 'link', value: 'string', editable: true, localizable: false, responsive: false },
  product: { control: 'product-picker', value: 'string', editable: true, localizable: false, responsive: false },
  collection: { control: 'collection-picker', value: 'string', editable: true, localizable: false, responsive: false },
  spacing: { control: 'spacing', value: 'object', editable: true, localizable: false, responsive: true },
  alignment: { control: 'alignment', value: 'string', editable: true, localizable: false, responsive: true },
  color_scheme: { control: 'scheme-picker', value: 'string', editable: true, localizable: false, responsive: false },
  color_scheme_group: { control: 'scheme-group', value: 'object', editable: true, localizable: false, responsive: false },
  typography: { control: 'typography', value: 'object', editable: true, localizable: false, responsive: true },
  icon: { control: 'icon-picker', value: 'string', editable: true, localizable: false, responsive: false },
  menu: { control: 'menu-picker', value: 'string', editable: true, localizable: false, responsive: false },
  product_list: { control: 'product-list-picker', value: 'object', editable: true, localizable: false, responsive: false },
  collection_list: { control: 'collection-list-picker', value: 'object', editable: true, localizable: false, responsive: false },
  page: { control: 'page-picker', value: 'string', editable: true, localizable: false, responsive: false },
  radio: { control: 'radio', value: 'string', editable: true, localizable: false, responsive: true },
  inline_richtext: { control: 'inline-rich-text', value: 'string', editable: true, localizable: true, responsive: false },
  data: { control: 'none', value: 'object', editable: false, localizable: false, responsive: false },
  focal_point: { control: 'focal-picker', value: 'object', editable: true, localizable: false, responsive: false },
  image_pair: { control: 'image-pair-picker', value: 'object', editable: true, localizable: false, responsive: false },
  overlay: { control: 'overlay', value: 'object', editable: true, localizable: false, responsive: false },
});

export interface Field {
  type: FieldType;
  /** Always { ar, en } once compiled; authors may write a string or { en } (see LabelInput). */
  label: { ar: string; en: string };
  default?: unknown;
  required?: boolean;
  min?: number; max?: number; step?: number;
  options?: string[];
  /** select: a label per option, for the editor. Shown instead of the raw option text. */
  optionLabels?: Record<string, { ar: string; en: string }>;
  /** number, range, select, spacing, alignment: the value may be `{ base, tablet, desktop, mobile }`. */
  responsive?: boolean;
  /** alignment: `inline` (across the line, the default) or `block` (up and down). Both are logical, so `start` flips in right-to-left. */
  axis?: 'inline' | 'block';
  /** Show the setting only when this holds. `{ setting, equals }` as before, plus `not_equals`, `in`, `not_in`, `token`, `and`, `or`, `not` (see visibility.ts). */
  visible_if?: VisibleIf;
  maxLength?: number;
  /** text, textarea, rich_text: the value may be { ar?, en? } and resolves by the page locale. */
  localized?: boolean;
  /** Where the builder lists the field: theme settings use colors, typography, shape, layout, buttons. */
  group?: string;
  /** Help text under the control, in both languages. */
  info?: { ar: string; en: string };
  /** The hint inside an empty text control, in both languages. */
  placeholder?: { ar: string; en: string };
  /** A unit shown beside the control (`px`, `%`, `s`). */
  unit?: string;
}
export type FieldSchema = Record<string, Field>;
/** A field as an author writes it: the label may be "Text", { en } or { ar, en }. */
export type FieldInput = Omit<Field, 'label'> & { label: string | { en: string; ar?: string } };
export type FieldSchemaInput = Record<string, FieldInput>;
export type Breakpoint = 'base' | 'desktop' | 'tablet' | 'mobile';
export type Responsive<T> = T | { base?: T; desktop?: T; tablet?: T; mobile?: T };

/** A merchant can pick at most this many products / collections in one list setting. */
export const MAX_PRODUCT_LIST = 50;
export const MAX_COLLECTION_LIST = 25;
/** The handle shape a product, collection or menu picker stores. */
export const HANDLE = /^[a-z0-9][a-z0-9-]{0,99}$/;
/** A page handle: letters of any script, digits, `-` and `_` (merchants write Arabic page slugs). */
export const PAGE_HANDLE = /^[\p{L}\p{N}][\p{L}\p{N}_-]{0,99}$/u;
function coerceList(v: unknown, max: number, shape: RegExp): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: string[] = [];
  for (const x of v) {
    if (typeof x === 'string' && shape.test(x) && !out.includes(x)) out.push(x);
    if (out.length >= max) break;
  }
  return out;
}
const HEX = /^#[0-9a-fA-F]{3,8}$/;
const TOKEN = /^theme:[a-z][a-z0-9-]*$/;
const isBp = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && Object.keys(v).every((k) => k === 'base' || k === 'desktop' || k === 'tablet' || k === 'mobile');

function coerceScalar(f: Field, v: unknown): unknown {
  switch (f.type) {
    case 'number': case 'range': {
      const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
      if (!Number.isFinite(n)) return f.default;
      return Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, n));
    }
    case 'boolean': return v === true || v === 'true' || v === 'yes' || v === 1 ? true : v === false || v === 'false' || v === 'no' || v === 0 ? false : f.default;
    case 'product_list': return coerceList(v, Math.min(f.max ?? MAX_PRODUCT_LIST, MAX_PRODUCT_LIST), HANDLE) ?? f.default;
    case 'collection_list': return coerceList(v, Math.min(f.max ?? MAX_COLLECTION_LIST, MAX_COLLECTION_LIST), HANDLE) ?? f.default;
    case 'page': return typeof v === 'string' && PAGE_HANDLE.test(v) ? v : f.default;
    case 'inline_richtext': return typeof v === 'string' ? sanitizeInlineRich(f.maxLength ? v.slice(0, f.maxLength) : v) : f.default;
    case 'radio':
    case 'select': return typeof v === 'string' && (f.options ?? []).includes(v) ? v : f.default;
    case 'color_scheme': return typeof v === 'string' && (f.options ? f.options.includes(v) : /^[a-z][a-z0-9-]{0,31}$/.test(v)) ? v : f.default;
    case 'color_scheme_group': return coerceSchemeGroup(v, isRecObj(f.default) ? (f.default as Record<string, ColorScheme>) : {});
    case 'alignment': return typeof v === 'string' && (ALIGNMENTS as readonly string[]).includes(v) ? v : f.default;
    case 'spacing': return coerceSpacing(v, f.min ?? 0, f.max ?? 240) ?? f.default;
    case 'focal_point': return coerceFocal(v) ?? f.default;
    case 'image_pair': return coerceImagePair(v) ?? f.default;
    case 'overlay': return coerceOverlay(v) ?? f.default;
    case 'color': return typeof v === 'string' && (HEX.test(v) || TOKEN.test(v)) ? v : f.default;
    default: {
      if (typeof v !== 'string') return f.default;
      return f.maxLength ? v.slice(0, f.maxLength) : v;
    }
  }
}

type Locale = 'ar' | 'en';
const TEXTY = new Set<string>(['text', 'textarea', 'rich_text', 'inline_richtext']);
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const cut = (f: Field, s: string) => (f.maxLength ? s.slice(0, f.maxLength) : s);
/** A string, or the string a { ar, en } object holds for the locale (else the other locale). */
function pick(v: unknown, locale: Locale): string | undefined {
  if (typeof v === 'string') return v;
  if (!isRec(v)) return undefined;
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  const own = (k: Locale) => (Object.hasOwn(v, k) && typeof v[k] === 'string' ? (v[k] as string) : undefined);
  return own(locale) ?? own(other);
}

/**
 * Coerce a stored value to what the schema allows. For a `localized` text field and a
 * given locale, { ar, en } resolves to one string; with no locale the raw value is
 * returned so the builder can edit both languages.
 */
export function coerceSetting(f: Field, v: unknown, locale?: Locale): unknown {
  if (f.localized && TEXTY.has(f.type)) {
    if (locale === undefined) return v === undefined ? f.default : v;
    const s = pick(v, locale) ?? pick(f.default, locale) ?? '';
    return f.type === 'inline_richtext' ? sanitizeInlineRich(cut(f, s)) : cut(f, s);
  }
  if (v === undefined) return f.default;
  if (f.responsive && isBp(v)) {
    const out: Record<string, unknown> = {};
    for (const bp of ['base', 'desktop', 'tablet', 'mobile'] as const) if (v[bp] !== undefined) out[bp] = coerceScalar(f, v[bp]);
    return out;
  }
  return coerceScalar(f, v);
}

export const defaultsOf = (schema: FieldSchema): Record<string, unknown> =>
  Object.fromEntries(Object.entries(schema).filter(([, f]) => f.default !== undefined).map(([k, f]) => [k, f.default]));

const isRecObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
