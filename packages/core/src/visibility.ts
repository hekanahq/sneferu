import { err, type Diagnostic } from './diagnostics';
import { tokenValue } from './design-tokens';

/**
 * `visible_if`: when a setting is shown in the editor. A condition reads other
 * settings and theme tokens, and combines with `and`, `or` and `not`. It is
 * data, evaluated by {@link evaluateVisibleIf} when the page renders and in the
 * editor; a theme never runs code for it.
 *
 *     { "setting": "layout", "equals": "grid" }
 *     { "setting": "layout", "in": ["grid", "masonry"] }
 *     { "and": [{ "setting": "show_title" }, { "not": { "setting": "compact", "equals": true } }] }
 *     { "token": "buttons.primary.case", "equals": "uppercase" }
 *     { "setting": "columns", "not_equals": { "setting": "mobile_columns" } }
 */
export type VisibleOperand = string | number | boolean | null | { setting: string } | { token: string };

export interface VisibleLeaf {
  /** The setting to read. Exactly one of `setting` and `token`. */
  setting?: string;
  /** The token path to read (`colors.accent`, `spacing.4`, `buttons.primary.case`). */
  token?: string;
  equals?: VisibleOperand;
  not_equals?: VisibleOperand;
  in?: VisibleOperand[];
  not_in?: VisibleOperand[];
}
export type VisibleIf = VisibleLeaf | { and: VisibleIf[] } | { or: VisibleIf[] } | { not: VisibleIf };

export const VISIBLE_IF_LIMITS = { depth: 4, leaves: 16, listItems: 24 } as const;
const OPERATORS = ['equals', 'not_equals', 'in', 'not_in'] as const;

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const TOKEN_PATH = /^[A-Za-z0-9.-]{1,64}$/;

export interface VisibleCheckContext {
  /** The setting ids that exist in the schema. */
  settings: ReadonlySet<string>;
  /** The paths `token()` accepts. When omitted, token references are not checked against the list. */
  tokenPaths?: ReadonlySet<string>;
  file?: string;
  /** The setting that carries the condition, for the message. */
  at: string;
}

/** Checks a `visible_if`. Codes: SN3069 wrong shape, SN3070 a setting or token that does not exist. */
export function validateVisibleIf(v: unknown, cx: VisibleCheckContext): Diagnostic[] {
  const out: Diagnostic[] = [];
  const at = cx.file ? { file: cx.file } : {};
  const bad = (code: string, msg: string) => out.push(err(code, `${cx.at}: visible_if ${msg}`, at));
  let leaves = 0;

  const operand = (o: unknown, where: string): void => {
    if (o === null || typeof o === 'string' || typeof o === 'number' || typeof o === 'boolean') return;
    if (isRec(o) && Object.keys(o).length === 1 && typeof o.setting === 'string') {
      if (!cx.settings.has(o.setting)) bad('SN3070', `${where} refers to setting '${o.setting.slice(0, 40)}', which does not exist`);
      return;
    }
    if (isRec(o) && Object.keys(o).length === 1 && typeof o.token === 'string') {
      if (cx.tokenPaths && !cx.tokenPaths.has(o.token)) bad('SN3070', `${where} refers to token '${o.token.slice(0, 40)}', which is not a token`);
      return;
    }
    bad('SN3069', `${where} must be a string, number, boolean, null, { "setting": id } or { "token": path }`);
  };

  const walk = (c: unknown, depth: number): void => {
    if (depth > VISIBLE_IF_LIMITS.depth) { bad('SN3069', `nests more than ${VISIBLE_IF_LIMITS.depth} levels`); return; }
    if (!isRec(c)) { bad('SN3069', 'must be an object'); return; }
    const keys = Object.keys(c);
    const combinator = (['and', 'or', 'not'] as const).filter((k) => k in c);
    if (combinator.length > 0) {
      if (keys.length !== 1) { bad('SN3069', `"${combinator[0]}" cannot be combined with other keys (${keys.filter((k) => k !== combinator[0]).join(', ')})`); return; }
      const k = combinator[0]!;
      if (k === 'not') { walk(c.not, depth + 1); return; }
      const list = c[k];
      if (!Array.isArray(list) || list.length === 0 || list.length > VISIBLE_IF_LIMITS.listItems) { bad('SN3069', `"${k}" must be a list of one to ${VISIBLE_IF_LIMITS.listItems} conditions`); return; }
      for (const item of list) walk(item, depth + 1);
      return;
    }
    leaves += 1;
    if (leaves === VISIBLE_IF_LIMITS.leaves + 1) bad('SN3069', `has more than ${VISIBLE_IF_LIMITS.leaves} conditions`);
    const allowed = ['setting', 'token', ...OPERATORS];
    for (const k of keys) if (!allowed.includes(k)) { bad('SN3069', `has an unknown key "${k.slice(0, 30)}"; use setting, token, equals, not_equals, in, not_in, and, or, not`); return; }
    const hasS = typeof c.setting === 'string';
    const hasT = typeof c.token === 'string';
    if (hasS === hasT) { bad('SN3069', 'needs exactly one of "setting" and "token"'); return; }
    if (hasS) {
      if (!cx.settings.has(c.setting as string)) bad('SN3070', `refers to setting '${String(c.setting).slice(0, 40)}', which does not exist`);
    } else if (!TOKEN_PATH.test(c.token as string) || (cx.tokenPaths && !cx.tokenPaths.has(c.token as string))) {
      bad('SN3070', `refers to token '${String(c.token).slice(0, 40)}', which is not a token`);
    }
    const ops = OPERATORS.filter((k) => k in c);
    if (ops.length > 1) { bad('SN3069', `uses more than one of ${ops.join(', ')}; use one, or combine conditions with and / or`); return; }
    const op = ops[0];
    if (op === 'in' || op === 'not_in') {
      const list = c[op];
      if (!Array.isArray(list) || list.length === 0 || list.length > VISIBLE_IF_LIMITS.listItems) { bad('SN3069', `"${op}" must be a list of one to ${VISIBLE_IF_LIMITS.listItems} values`); return; }
      list.forEach((o) => operand(o, `"${op}"`));
    } else if (op) operand(c[op], `"${op}"`);
  };

  walk(v, 1);
  return out;
}

export interface VisibleEnv {
  settings: Record<string, unknown>;
  /** The manifest `tokens`, for `token` references. */
  tokens?: unknown;
}

const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if ((typeof a === 'number' || typeof a === 'string') && (typeof b === 'number' || typeof b === 'string')) return String(a) === String(b);
  return false;
};

/**
 * Whether a setting with this `visible_if` is shown. A missing condition shows
 * it, and so does one this function cannot read, so a bad condition never hides
 * a setting.
 */
export function evaluateVisibleIf(c: unknown, env: VisibleEnv): boolean {
  const read = (o: unknown): unknown => {
    if (isRec(o) && typeof o.setting === 'string') return env.settings[o.setting];
    if (isRec(o) && typeof o.token === 'string') return tokenValue(o.token, env.tokens, env.settings);
    return o;
  };
  const run = (x: unknown, depth: number): boolean => {
    if (!isRec(x) || depth > VISIBLE_IF_LIMITS.depth + 1) return true;
    if (Array.isArray(x.and)) return x.and.every((i) => run(i, depth + 1));
    if (Array.isArray(x.or)) return x.or.some((i) => run(i, depth + 1));
    if ('not' in x) return !run(x.not, depth + 1);
    const left = typeof x.setting === 'string' ? env.settings[x.setting] : typeof x.token === 'string' ? tokenValue(x.token, env.tokens, env.settings) : undefined;
    if (typeof x.setting !== 'string' && typeof x.token !== 'string') return true;
    if ('equals' in x) return same(left, read(x.equals));
    if ('not_equals' in x) return !same(left, read(x.not_equals));
    if (Array.isArray(x.in)) return x.in.some((o) => same(left, read(o)));
    if (Array.isArray(x.not_in)) return !x.not_in.some((o) => same(left, read(o)));
    return Array.isArray(left) ? left.length > 0 : !!left && left !== 'false' && left !== '0';
  };
  return run(c, 1);
}
