/** CLDR plural categories. A plural object is `{ "one": "...", "other": "..." }`; `other` is required. */
export const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
export type PluralCategory = (typeof PLURAL_CATEGORIES)[number];
/** Most key segments before a plural form (`cart.empty.title` is 3). */
export const MAX_LOCALE_DEPTH = 4;

const CATEGORY = new Set<string>(PLURAL_CATEGORIES);
export const isPluralCategory = (s: string): s is PluralCategory => CATEGORY.has(s);

export interface LocaleProblem {
  code: 'SN3090' | 'SN3091' | 'SN3092' | 'SN3093' | 'SN3094';
  message: string;
  /** Dotted path of the offending key ('' for the file itself). */
  path: string;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const kind = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'an array' : typeof v === 'object' ? 'an object' : `a ${typeof v}`);

/** An object whose keys are all plural categories and whose values are all strings. */
export function isPluralObject(v: unknown): v is Record<string, string> {
  if (!isObject(v)) return false;
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => CATEGORY.has(k) && typeof v[k] === 'string');
}

/**
 * Turns a parsed locale file into the flat `dotted.key -> text` table the runtime reads, and reports every problem.
 * A nested object becomes dotted keys (`{ "cart": { "empty": "x" } }` is `cart.empty`); a plural object becomes one
 * key per form (`items.one`, `items.other`). A flat file (`{ "cart.empty": "x" }`) comes out unchanged.
 */
export function flattenLocale(json: unknown): { flat: Record<string, string>; problems: LocaleProblem[] } {
  const flat: Record<string, string> = {};
  const problems: LocaleProblem[] = [];
  if (!isObject(json)) {
    problems.push({ code: 'SN3090', path: '', message: `a locale file must be a JSON object of keys to text, not ${kind(json)}` });
    return { flat, problems };
  }
  const put = (path: string, text: string): void => {
    if (Object.hasOwn(flat, path)) problems.push({ code: 'SN3094', path, message: `key '${path}' is defined twice (a nested key and a dotted key give the same name)` });
    else flat[path] = text;
  };
  const walk = (obj: Record<string, unknown>, prefix: string, depth: number): void => {
    for (const k of Object.keys(obj)) {
      const path = prefix ? `${prefix}.${k}` : k;
      if (k === '' || k === '__proto__') { problems.push({ code: 'SN3094', path, message: `'${k}' is not a valid key` }); continue; }
      const v = obj[k];
      if (typeof v === 'string') { put(path, v); continue; }
      if (isObject(v)) {
        if (isPluralObject(v)) {
          if (!Object.hasOwn(v, 'other')) problems.push({ code: 'SN3092', path, message: `plural '${path}' has no "other" form (add "other": the text for every count the other forms do not cover)` });
          else for (const c of Object.keys(v)) put(`${path}.${c}`, v[c]!);
          continue;
        }
        if (depth >= MAX_LOCALE_DEPTH) { problems.push({ code: 'SN3093', path, message: `'${path}' goes more than ${MAX_LOCALE_DEPTH} levels deep (at most ${MAX_LOCALE_DEPTH} key parts, like a.b.c.d)` }); continue; }
        walk(v, path, depth + 1);
        continue;
      }
      problems.push({ code: 'SN3091', path, message: `'${path}' must be text, a nested object or a plural object, not ${kind(v)}` });
    }
  };
  walk(json, '', 1);
  return { flat, problems };
}

/** `key` has text itself, or plural forms (`key.one`, `key.other`, ...). */
export const hasTranslation = (has: (k: string) => boolean, key: string): boolean => has(key) || has(`${key}.other`);
