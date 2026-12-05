import { err, type Diagnostic } from './diagnostics';
import type { Field, FieldSchema } from './fields';
import { normalizeColorSchemes, type ColorSchemeInput } from './color-schemes';

/**
 * Design tokens: spacing, typography, shadows, borders, containers, breakpoints,
 * button variants and card styles. A theme declares them under `tokens` in
 * `theme.json`; every one has a default, so a theme that declares none renders
 * exactly as before.
 *
 * Each token has a path (`spacing.4`), a CSS custom property (`--hk-space-4`)
 * and, for the editor, a setting id (`token_space_4`). The three are derived
 * from one table, {@link designTokenLeaves}.
 */

/** The shape of the design tokens in `theme.json` (`tokens.*`). Every key is optional. */
export interface DesignTokens {
  /** Named colour sets a section can pick (`color_scheme` setting). See color-schemes.ts. */
  colorSchemes?: Record<string, ColorSchemeInput>;
  /** `--hk-space-<key>`. Keys: `1`..`8` or your own (`a-z`, `0-9`, `-`). */
  spacing?: Record<string, string | number>;
  typography?: {
    /** `--hk-font-size-<key>`. */
    sizes?: Record<string, string | number>;
    /** `--hk-font-weight-<key>`. */
    weights?: Record<string, string | number>;
    /** `--hk-line-height-<key>`. */
    lineHeights?: Record<string, string | number>;
  };
  /** `--hk-shadow-<key>`: a CSS box-shadow or `none`. */
  shadows?: Record<string, string>;
  borders?: {
    /** `--hk-border-width-<key>`. */
    width?: Record<string, string | number>;
    /** `--hk-border-style`. */
    style?: string;
    /** `--hk-border-color`: `#rrggbb` or `theme:<colour>`. */
    color?: string;
  };
  /** `--hk-container-<key>`. */
  containers?: Record<string, string | number>;
  /** `--hk-bp-<name>`: the widths that responsive values switch at, in px. */
  breakpoints?: { mobile?: string | number; tablet?: string | number; desktop?: string | number };
  /** `--hk-btn-<variant>-<padding|radius|weight|transform>`. */
  buttons?: Partial<Record<ButtonVariant, { padding?: string; radius?: string; weight?: string | number; case?: string }>>;
  /** `--hk-card-<padding|radius|border|shadow|image-ratio>`. */
  cards?: { padding?: string; radius?: string; border?: string; shadow?: string; imageRatio?: string };
}

export const BUTTON_VARIANTS = ['primary', 'secondary', 'outline', 'link'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];
export const TEXT_CASES = ['none', 'uppercase', 'lowercase', 'capitalize'] as const;
export const BORDER_STYLES = ['solid', 'dashed', 'dotted'] as const;
export const IMAGE_RATIOS = ['1 / 1', '4 / 3', '3 / 4', '3 / 2', '2 / 3', '16 / 9'] as const;
export const BREAKPOINT_NAMES = ['mobile', 'tablet', 'desktop'] as const;
export type BreakpointName = (typeof BREAKPOINT_NAMES)[number];
export const DEFAULT_BREAKPOINTS: Readonly<Record<BreakpointName, number>> = { mobile: 640, tablet: 1024, desktop: 1280 };

/** The default for every design token, in manifest form. */
export const DEFAULT_DESIGN_TOKENS = {
  spacing: { '1': '4px', '2': '8px', '3': '16px', '4': '24px', '5': '40px', '6': '64px', '7': '96px', '8': '128px' },
  typography: {
    sizes: { xs: '12px', sm: '14px', base: '16px', lg: '18px', xl: '22px', '2xl': '28px', '3xl': '36px', '4xl': '48px' },
    weights: { regular: '400', medium: '500', semibold: '600', bold: '700' },
    lineHeights: { tight: '1.2', snug: '1.35', normal: '1.5', relaxed: '1.7' },
  },
  shadows: { sm: '0 1px 2px rgba(0,0,0,.08)', md: '0 4px 12px rgba(0,0,0,.10)', lg: '0 12px 32px rgba(0,0,0,.14)' },
  borders: { width: { thin: '1px', medium: '2px', thick: '4px' }, style: 'solid', color: '#E5E7EB' },
  containers: { sm: '640px', md: '768px', lg: '1024px', xl: '1200px', '2xl': '1440px' },
  breakpoints: { mobile: '640px', tablet: '1024px', desktop: '1280px' },
  buttons: {
    primary: { padding: '12px 24px', radius: '8px', weight: '600', case: 'none' },
    secondary: { padding: '12px 24px', radius: '8px', weight: '600', case: 'none' },
    outline: { padding: '11px 23px', radius: '8px', weight: '600', case: 'none' },
    link: { padding: '0', radius: '0', weight: '500', case: 'none' },
  },
  cards: { padding: '16px', radius: '8px', border: 'none', shadow: 'none', imageRatio: '1 / 1' },
} as const;

export type TokenKind = 'length' | 'padding' | 'weight' | 'lineHeight' | 'shadow' | 'enum' | 'color' | 'ratio' | 'breakpoint' | 'borderRef' | 'shadowRef';

export interface TokenLeaf {
  /** Dotted manifest path under `tokens`, such as `spacing.4` or `buttons.primary.radius`. */
  path: string;
  /** The CSS custom property, such as `--hk-space-4`. */
  cssVar: string;
  /** The editor setting id, such as `token_space_4`. */
  setting: string;
  kind: TokenKind;
  /** The default, in manifest form. */
  default: string;
  options?: readonly string[];
  /** Editor range for numeric kinds. */
  min?: number;
  max?: number;
  step?: number;
  label: { ar: string; en: string };
  group: string;
  /** True for a key the theme added beyond the defaults. */
  custom?: boolean;
}

const KEY = /^[a-z0-9][a-z0-9-]{0,23}$/;
const MAX_KEYS = 24;
const LENGTH = /^(?:0|\d{1,4}(?:\.\d{1,3})?(?:px|rem|em))$/;
const HEX = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const COLOR_REF = /^theme:([a-z][a-z0-9-]*)$/;
const SHADOW = /^[-#a-zA-Z0-9.,%() ]{1,160}$/;
const RATIO = /^(\d{1,2}) ?\/ ?(\d{1,2})$/;

const L = (ar: string, en: string) => ({ ar, en });
const titleCase = (k: string) => k.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
const snake = (s: string) => s.replace(/-/g, '_');

interface MapSpec {
  path: string[];
  cssPrefix: string;
  setting: string;
  kind: TokenKind;
  group: string;
  label: (k: string) => { ar: string; en: string };
  min?: number;
  max?: number;
  step?: number;
  defaults: Readonly<Record<string, string>>;
  customDefault: string;
}

const MAPS: readonly MapSpec[] = [
  { path: ['spacing'], cssPrefix: '--hk-space-', setting: 'token_space_', kind: 'length', group: 'spacing', min: 0, max: 200, step: 2, defaults: DEFAULT_DESIGN_TOKENS.spacing, customDefault: '0', label: (k) => L(`المسافة ${k}`, `Space ${k}`) },
  { path: ['typography', 'sizes'], cssPrefix: '--hk-font-size-', setting: 'token_font_size_', kind: 'length', group: 'typography', min: 8, max: 120, step: 1, defaults: DEFAULT_DESIGN_TOKENS.typography.sizes, customDefault: '16px', label: (k) => L(`حجم الخط ${k}`, `Font size ${k}`) },
  { path: ['typography', 'weights'], cssPrefix: '--hk-font-weight-', setting: 'token_font_weight_', kind: 'weight', group: 'typography', defaults: DEFAULT_DESIGN_TOKENS.typography.weights, customDefault: '400', label: (k) => L(`سمك الخط ${k}`, `Font weight ${titleCase(k)}`) },
  { path: ['typography', 'lineHeights'], cssPrefix: '--hk-line-height-', setting: 'token_line_height_', kind: 'lineHeight', group: 'typography', min: 0.8, max: 3, step: 0.05, defaults: DEFAULT_DESIGN_TOKENS.typography.lineHeights, customDefault: '1.5', label: (k) => L(`ارتفاع السطر ${k}`, `Line height ${titleCase(k)}`) },
  { path: ['shadows'], cssPrefix: '--hk-shadow-', setting: 'token_shadow_', kind: 'shadow', group: 'shadows', defaults: DEFAULT_DESIGN_TOKENS.shadows, customDefault: 'none', label: (k) => L(`الظل ${k}`, `Shadow ${k}`) },
  { path: ['borders', 'width'], cssPrefix: '--hk-border-width-', setting: 'token_border_width_', kind: 'length', group: 'borders', min: 0, max: 12, step: 1, defaults: DEFAULT_DESIGN_TOKENS.borders.width, customDefault: '1px', label: (k) => L(`سمك الحدود ${k}`, `Border width ${titleCase(k)}`) },
  { path: ['containers'], cssPrefix: '--hk-container-', setting: 'token_container_', kind: 'length', group: 'layout', min: 320, max: 2560, step: 10, defaults: DEFAULT_DESIGN_TOKENS.containers, customDefault: '1200px', label: (k) => L(`عرض الحاوية ${k}`, `Container ${k}`) },
];

const hasOwn = (o: object, k: string): boolean => Object.hasOwn(o, k);
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function get(tokens: unknown, path: readonly string[]): unknown {
  let cur: unknown = tokens;
  for (const p of path) { if (!isRec(cur) || !hasOwn(cur, p)) return undefined; cur = cur[p]; }
  return cur;
}

/** `containers.width` and `containers.fit` are the older `token_container_width` and `token_container_fit` settings. */
const reserved = (path: readonly string[], k: string): boolean => path.join('.') === 'containers' && (k === 'width' || k === 'fit');

function mapKeys(tokens: unknown, m: Pick<MapSpec, 'path' | 'defaults'>): string[] {
  const declared = get(tokens, m.path);
  const custom = isRec(declared) ? Object.keys(declared).filter((k) => KEY.test(k) && !hasOwn(m.defaults, k) && !reserved(m.path, k)).slice(0, MAX_KEYS) : [];
  return [...Object.keys(m.defaults), ...custom];
}

/** Every design token the theme has: all defaults, plus any custom keys it declared in the key-value maps. */
export function designTokenLeaves(tokens?: unknown): TokenLeaf[] {
  const out: TokenLeaf[] = [];
  for (const m of MAPS) {
    for (const k of mapKeys(tokens, m)) {
      const isCustom = !hasOwn(m.defaults, k);
      out.push({
        path: [...m.path, k].join('.'), cssVar: m.cssPrefix + k, setting: m.setting + snake(k), kind: m.kind,
        default: isCustom ? m.customDefault : m.defaults[k]!,
        ...(m.min !== undefined ? { min: m.min } : {}), ...(m.max !== undefined ? { max: m.max } : {}), ...(m.step !== undefined ? { step: m.step } : {}),
        label: m.label(k), group: m.group, ...(isCustom ? { custom: true } : {}),
      });
    }
  }
  out.push(
    { path: 'borders.style', cssVar: '--hk-border-style', setting: 'token_border_style', kind: 'enum', default: DEFAULT_DESIGN_TOKENS.borders.style, options: BORDER_STYLES, label: L('نمط الحدود', 'Border style'), group: 'borders' },
    { path: 'borders.color', cssVar: '--hk-border-color', setting: 'token_border_color', kind: 'color', default: DEFAULT_DESIGN_TOKENS.borders.color, label: L('لون الحدود', 'Border colour'), group: 'borders' },
  );
  for (const bp of BREAKPOINT_NAMES) {
    out.push({ path: `breakpoints.${bp}`, cssVar: `--hk-bp-${bp}`, setting: `token_bp_${bp}`, kind: 'breakpoint', default: DEFAULT_DESIGN_TOKENS.breakpoints[bp], min: 320, max: 2560, step: 10, label: L(`نقطة التوقف ${bp}`, `Breakpoint ${bp}`), group: 'layout' });
  }
  const VAR_AR: Record<ButtonVariant, string> = { primary: 'الأساسي', secondary: 'الثانوي', outline: 'المحدد', link: 'الرابط' };
  for (const v of BUTTON_VARIANTS) {
    const d = DEFAULT_DESIGN_TOKENS.buttons[v];
    const base = `buttons.${v}`;
    out.push(
      { path: `${base}.padding`, cssVar: `--hk-btn-${v}-padding`, setting: `token_btn_${v}_padding`, kind: 'padding', default: d.padding, label: L(`حشو الزر ${VAR_AR[v]}`, `Button ${v} padding`), group: 'buttons' },
      { path: `${base}.radius`, cssVar: `--hk-btn-${v}-radius`, setting: `token_btn_${v}_radius`, kind: 'length', default: d.radius, min: 0, max: 40, step: 2, label: L(`استدارة الزر ${VAR_AR[v]}`, `Button ${v} radius`), group: 'buttons' },
      { path: `${base}.weight`, cssVar: `--hk-btn-${v}-weight`, setting: `token_btn_${v}_weight`, kind: 'weight', default: d.weight, label: L(`سمك خط الزر ${VAR_AR[v]}`, `Button ${v} weight`), group: 'buttons' },
      { path: `${base}.case`, cssVar: `--hk-btn-${v}-transform`, setting: `token_btn_${v}_case`, kind: 'enum', default: d.case, options: TEXT_CASES, label: L(`حالة أحرف الزر ${VAR_AR[v]}`, `Button ${v} text case`), group: 'buttons' },
    );
  }
  const c = DEFAULT_DESIGN_TOKENS.cards;
  const widthKeys = mapKeys(tokens, { path: ['borders', 'width'], defaults: DEFAULT_DESIGN_TOKENS.borders.width });
  const shadowKeys = mapKeys(tokens, { path: ['shadows'], defaults: DEFAULT_DESIGN_TOKENS.shadows });
  out.push(
    { path: 'cards.padding', cssVar: '--hk-card-padding', setting: 'token_card_padding', kind: 'length', default: c.padding, min: 0, max: 64, step: 2, label: L('حشو البطاقة', 'Card padding'), group: 'cards' },
    { path: 'cards.radius', cssVar: '--hk-card-radius', setting: 'token_card_radius', kind: 'length', default: c.radius, min: 0, max: 40, step: 2, label: L('استدارة البطاقة', 'Card radius'), group: 'cards' },
    { path: 'cards.border', cssVar: '--hk-card-border', setting: 'token_card_border', kind: 'borderRef', default: c.border, options: ['none', ...widthKeys], label: L('حدود البطاقة', 'Card border'), group: 'cards' },
    { path: 'cards.shadow', cssVar: '--hk-card-shadow', setting: 'token_card_shadow', kind: 'shadowRef', default: c.shadow, options: ['none', ...shadowKeys], label: L('ظل البطاقة', 'Card shadow'), group: 'cards' },
    { path: 'cards.imageRatio', cssVar: '--hk-card-image-ratio', setting: 'token_card_image_ratio', kind: 'ratio', default: c.imageRatio, options: IMAGE_RATIOS, label: L('نسبة صورة البطاقة', 'Card image ratio'), group: 'cards' },
  );
  return out;
}

const toNum = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);

/**
 * Normalises one raw value (from `theme.json` or an editor setting) to its
 * canonical manifest form, or `undefined` when it is not valid for the kind.
 * A bare number is px for lengths and breakpoints.
 */
export function normalizeTokenValue(leaf: Pick<TokenLeaf, 'kind' | 'options' | 'min' | 'max'>, raw: unknown): string | undefined {
  switch (leaf.kind) {
    case 'length': {
      if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 && raw <= 9999 ? (raw === 0 ? '0' : `${raw}px`) : undefined;
      return typeof raw === 'string' && LENGTH.test(raw) ? raw : undefined;
    }
    case 'padding': {
      if (typeof raw !== 'string') return undefined;
      const parts = raw.trim().split(/\s+/);
      return parts.length >= 1 && parts.length <= 4 && parts.every((p) => LENGTH.test(p)) ? parts.join(' ') : undefined;
    }
    case 'weight': {
      const n = toNum(raw);
      return Number.isInteger(n) && n >= 100 && n <= 900 && n % 100 === 0 ? String(n) : undefined;
    }
    case 'lineHeight': {
      const n = toNum(raw);
      return Number.isFinite(n) && n >= 0.8 && n <= 3 ? String(Math.round(n * 100) / 100) : undefined;
    }
    case 'shadow': {
      if (typeof raw !== 'string') return undefined;
      const s = raw.trim();
      return s === 'none' || (SHADOW.test(s) && !/url\(|expression|@import/i.test(s)) ? s : undefined;
    }
    case 'enum':
    case 'borderRef':
    case 'shadowRef':
      return typeof raw === 'string' && (leaf.options ?? []).includes(raw) ? raw : undefined;
    case 'color':
      return typeof raw === 'string' && (HEX.test(raw) || COLOR_REF.test(raw)) ? raw : undefined;
    case 'ratio': {
      const m = typeof raw === 'string' ? RATIO.exec(raw.trim()) : null;
      return m && Number(m[1]) > 0 && Number(m[2]) > 0 ? `${Number(m[1])} / ${Number(m[2])}` : undefined;
    }
    case 'breakpoint': {
      const n = typeof raw === 'string' ? Number(/^(\d{3,4})(?:px)?$/.exec(raw.trim())?.[1] ?? NaN) : toNum(raw);
      return Number.isInteger(n) && n >= (leaf.min ?? 320) && n <= (leaf.max ?? 2560) ? `${n}px` : undefined;
    }
  }
}

const KIND_HINT: Record<TokenKind, string> = {
  length: 'a length such as "16px", "1rem", "0" or a number of px',
  padding: 'one to four lengths such as "12px 24px"',
  weight: 'a weight from 100 to 900 in steps of 100',
  lineHeight: 'a number from 0.8 to 3',
  shadow: '"none" or a CSS shadow such as "0 4px 12px rgba(0,0,0,.1)"',
  enum: 'one of the listed values',
  color: 'a "#rrggbb" colour or "theme:<colour>"',
  ratio: 'a ratio such as "4 / 3"',
  breakpoint: 'a width from 320 to 2560, such as 1024 or "1024px"',
  borderRef: '"none" or the key of a border width',
  shadowRef: '"none" or the key of a shadow',
};

const short = (v: unknown): string => { const s = JSON.stringify(v); return s === undefined ? 'undefined' : s.length > 60 ? `${s.slice(0, 57)}...` : s; };

/**
 * Checks the design tokens in a manifest. Every problem is an error that names
 * the file and the dotted path (`theme.json: tokens.buttons.primary.radius: ...`).
 * Colours, fonts, radius and layout are checked elsewhere.
 *
 * Codes: SN3060 unknown group, key or wrong shape; SN3061 invalid value;
 * SN3062 breakpoints not increasing.
 */
export function validateDesignTokens(tokens: unknown, at: { file?: string } = { file: 'theme.json' }): Diagnostic[] {
  const out: Diagnostic[] = [];
  if (!isRec(tokens)) return out;
  const bad = (code: string, path: string, msg: string) => out.push(err(code, `${at.file ?? 'theme.json'}: tokens.${path}: ${msg}`, at));
  const leaves = designTokenLeaves(tokens);
  const byPath = new Map(leaves.map((l) => [l.path, l]));

  const CATEGORIES = ['colors', 'fonts', 'radius', 'layout', 'spacing', 'typography', 'shadows', 'borders', 'containers', 'breakpoints', 'buttons', 'cards', 'colorSchemes'];
  for (const k of Object.keys(tokens)) if (!CATEGORIES.includes(k)) bad('SN3060', k.slice(0, 40), `is not a token group; use ${CATEGORIES.join(', ')}`);

  const group = (path: string[], allowed: readonly string[] | 'keys'): Record<string, unknown> | undefined => {
    const v = get(tokens, path);
    if (v === undefined) return undefined;
    if (!isRec(v)) { bad('SN3060', path.join('.'), `must be an object, got ${short(v)}`); return undefined; }
    const keys = Object.keys(v);
    if (allowed === 'keys') {
      if (keys.length > MAX_KEYS) bad('SN3060', path.join('.'), `has ${keys.length} keys; the most is ${MAX_KEYS}`);
      for (const k of keys) if (!KEY.test(k) || reserved(path, k)) bad('SN3060', `${path.join('.')}.${k.slice(0, 40)}`, reserved(path, k) ? 'is a reserved key' : 'key must be lower-case letters, digits and dashes (1-24 characters)');
    } else {
      for (const k of keys) if (!allowed.includes(k)) bad('SN3060', `${path.join('.')}.${k.slice(0, 40)}`, `is not a valid key; use ${allowed.join(', ')}`);
    }
    return v;
  };

  const checkLeaf = (path: string, raw: unknown) => {
    const leaf = byPath.get(path);
    if (!leaf) return;
    if (normalizeTokenValue(leaf, raw) === undefined) {
      const opts = leaf.options ? ` (${leaf.options.join(', ')})` : '';
      bad('SN3061', path, `${short(raw)} is not valid; expected ${KIND_HINT[leaf.kind]}${opts}`);
    }
  };

  for (const m of MAPS) {
    const g = group(m.path, 'keys');
    if (g) for (const [k, v] of Object.entries(g)) if (KEY.test(k) && !reserved(m.path, k)) checkLeaf([...m.path, k].join('.'), v);
  }
  const borders = group(['borders'], ['width', 'style', 'color']);
  if (borders) { if (borders.style !== undefined) checkLeaf('borders.style', borders.style); if (borders.color !== undefined) checkLeaf('borders.color', borders.color); }
  group(['typography'], ['sizes', 'weights', 'lineHeights']);

  const bps = group(['breakpoints'], BREAKPOINT_NAMES);
  if (bps) {
    for (const bp of BREAKPOINT_NAMES) if (bps[bp] !== undefined) checkLeaf(`breakpoints.${bp}`, bps[bp]);
    const r = rawBreakpoints(tokens);
    if (!(r.mobile < r.tablet && r.tablet < r.desktop)) bad('SN3062', 'breakpoints', `must grow: mobile (${r.mobile}) < tablet (${r.tablet}) < desktop (${r.desktop})`);
  }

  const buttons = group(['buttons'], BUTTON_VARIANTS);
  if (buttons) {
    for (const v of BUTTON_VARIANTS) {
      if (buttons[v] === undefined) continue;
      if (!isRec(buttons[v])) { bad('SN3060', `buttons.${v}`, `must be an object, got ${short(buttons[v])}`); continue; }
      const b = buttons[v] as Record<string, unknown>;
      for (const k of Object.keys(b)) {
        if (!['padding', 'radius', 'weight', 'case'].includes(k)) bad('SN3060', `buttons.${v}.${k.slice(0, 40)}`, 'is not a valid key; use padding, radius, weight, case');
        else checkLeaf(`buttons.${v}.${k}`, b[k]);
      }
    }
  }
  if (tokens.colorSchemes !== undefined) out.push(...normalizeColorSchemes(tokens.colorSchemes, at).diagnostics);
  const CARD_KEYS = ['padding', 'radius', 'border', 'shadow', 'imageRatio'];
  const cards = group(['cards'], CARD_KEYS);
  if (cards) for (const [k, v] of Object.entries(cards)) if (CARD_KEYS.includes(k)) checkLeaf(`cards.${k}`, v);

  return out;
}

const BP_LEAF = { kind: 'breakpoint' as const, min: 320, max: 2560 };

function rawBreakpoints(tokens: unknown, settings?: Record<string, unknown>): Record<BreakpointName, number> {
  const out = { ...DEFAULT_BREAKPOINTS };
  for (const bp of BREAKPOINT_NAMES) {
    const v = normalizeTokenValue(BP_LEAF, settings?.[`token_bp_${bp}`]) ?? normalizeTokenValue(BP_LEAF, get(tokens, ['breakpoints', bp]));
    if (v !== undefined) out[bp] = parseInt(v, 10);
  }
  return out;
}

/** The breakpoints a manifest (and optional editor settings) sets, defaults for the rest. Out-of-order values fall back to the defaults. */
export function resolveBreakpoints(tokens: unknown, settings?: Record<string, unknown>): Record<BreakpointName, number> {
  const out = rawBreakpoints(tokens, settings);
  return out.mobile < out.tablet && out.tablet < out.desktop ? out : { ...DEFAULT_BREAKPOINTS };
}

function leafCss(leaf: TokenLeaf, value: string, tokens: unknown): string {
  switch (leaf.kind) {
    case 'color': { const r = COLOR_REF.exec(value); return r ? `var(--hk-color-${r[1]})` : value; }
    case 'borderRef': {
      if (value === 'none') return 'none';
      const w = normalizeTokenValue({ kind: 'length' }, get(tokens, ['borders', 'width', value])) ?? (hasOwn(DEFAULT_DESIGN_TOKENS.borders.width, value) ? (DEFAULT_DESIGN_TOKENS.borders.width as Record<string, string>)[value]! : '1px');
      return `var(--hk-border-width-${value},${w}) var(--hk-border-style,solid) var(--hk-border-color,${DEFAULT_DESIGN_TOKENS.borders.color})`;
    }
    case 'shadowRef': return value === 'none' ? 'none' : `var(--hk-shadow-${value})`;
    default: return value;
  }
}

/**
 * `var(--hk-...)` for a token path, with the default as the fallback, or
 * `undefined` when the path is not a token. Backs the `token()` lookup.
 * Paths: every design token (`spacing.4`, `typography.sizes.lg`,
 * `buttons.primary.radius`, ...), plus `colors.<name>`, `radius.<sm|md|lg>`
 * and `layout.contentWidth`.
 */
export function tokenVar(path: unknown, tokens?: unknown): string | undefined {
  if (typeof path !== 'string') return undefined;
  const color = /^colors\.([a-z][a-z0-9-]*)$/.exec(path);
  if (color) return `var(--hk-color-${color[1]})`;
  const radius = /^radius\.(sm|md|lg)$/.exec(path);
  if (radius) return radius[1] === 'md' ? 'var(--hk-radius,8px)' : radius[1] === 'sm' ? 'var(--hk-radius-sm,4px)' : 'var(--hk-radius-lg,12px)';
  if (path === 'layout.contentWidth') return 'var(--hk-content-width,1200px)';
  const leaf = designTokenLeaves(tokens).find((l) => l.path === path);
  return leaf ? `var(${leaf.cssVar},${leafCss(leaf, leaf.default, tokens)})` : undefined;
}

/** Every token path a theme can read with `token()`. */
export function tokenPaths(tokens?: unknown): string[] {
  const t = isRec(tokens) ? tokens : {};
  const colors = isRec(t.colors) ? Object.keys(t.colors).filter((k) => /^[a-z][a-z0-9-]*$/.test(k)).map((k) => `colors.${k}`) : [];
  return [...colors, 'radius.sm', 'radius.md', 'radius.lg', 'layout.contentWidth', ...designTokenLeaves(tokens).map((l) => l.path)];
}

/**
 * The CSS declarations (`--hk-...:value`) for the design tokens. A token is
 * emitted when the theme declares it or an editor setting moves it off its
 * default. A token left at its default is not emitted: `token()` carries the
 * default as the `var()` fallback, so existing themes produce the same CSS.
 */
export function designTokenDeclarations(tokens: unknown, settings?: Record<string, unknown>): string[] {
  const s = settings ?? {};
  const decl: string[] = [];
  const bps = resolveBreakpoints(tokens, s);
  for (const leaf of designTokenLeaves(tokens)) {
    const path = leaf.path.split('.');
    const raw = get(tokens, path);
    const declared = normalizeTokenValue(leaf, raw);
    const fromSetting = normalizeTokenValue(leaf, s[leaf.setting]);
    const sameLength = leaf.kind === 'length' && fromSetting !== undefined && declared !== undefined && lengthToPx(fromSetting) === lengthToPx(declared);
    const value = leaf.kind === 'breakpoint' ? `${bps[path[1] as BreakpointName]}px` : sameLength ? declared : fromSetting ?? declared;
    if (value === undefined) continue;
    if (value === normalizeTokenValue(leaf, leaf.default) && raw === undefined) continue;
    decl.push(`${leaf.cssVar}:${leafCss(leaf, value, tokens)}`);
  }
  return decl;
}

const lengthToPx = (v: string): number | undefined => {
  const m = /^(\d+(?:\.\d+)?)(px|rem|em)$/.exec(v);
  return m ? Math.round(Number(m[1]) * (m[2] === 'px' ? 1 : 16)) : v === '0' ? 0 : undefined;
};

/**
 * The editor settings for the design tokens, labelled in Arabic and English.
 * Lengths are edited in px; a theme value in rem or em is shown converted.
 */
export function designTokenSettings(tokens?: unknown): FieldSchema {
  const out: FieldSchema = {};
  for (const leaf of designTokenLeaves(tokens)) {
    const declared = normalizeTokenValue(leaf, get(tokens, leaf.path.split('.'))) ?? normalizeTokenValue(leaf, leaf.default) ?? leaf.default;
    const base = { label: leaf.label, group: leaf.group };
    let f: Field;
    switch (leaf.kind) {
      case 'length': f = { type: 'range', ...base, min: leaf.min ?? 0, max: Math.max(leaf.max ?? 200, lengthToPx(declared) ?? 0), step: leaf.step ?? 1, default: lengthToPx(declared) ?? 0 }; break;
      case 'breakpoint': f = { type: 'range', ...base, min: leaf.min ?? 320, max: leaf.max ?? 2560, step: leaf.step ?? 10, default: parseInt(declared, 10) }; break;
      case 'lineHeight': f = { type: 'range', ...base, min: leaf.min ?? 0.8, max: leaf.max ?? 3, step: leaf.step ?? 0.05, default: Number(declared) }; break;
      case 'weight': f = { type: 'select', ...base, options: ['100', '200', '300', '400', '500', '600', '700', '800', '900'], default: declared }; break;
      case 'enum': case 'borderRef': case 'shadowRef': f = { type: 'select', ...base, options: [...(leaf.options ?? [])], default: declared }; break;
      case 'ratio': f = { type: 'select', ...base, options: [...new Set<string>([...IMAGE_RATIOS, declared])], default: declared }; break;
      case 'color': f = { type: 'color', ...base, default: declared }; break;
      default: f = { type: 'text', ...base, maxLength: leaf.kind === 'shadow' ? 160 : 40, default: declared };
    }
    out[leaf.setting] = f;
  }
  const schemes = normalizeColorSchemes(isRec(tokens) ? tokens.colorSchemes : undefined).schemes;
  if (Object.keys(schemes).length > 0) {
    out.token_color_schemes = { type: 'color_scheme_group', label: L('مجموعات الألوان', 'Colour schemes'), default: schemes, group: 'colors' };
  }
  return out;
}

/**
 * Rewrites the media queries the built-in tags emit (`max-width:1023px` for
 * tablet, `max-width:639px` for mobile, `min-width:1280px` for desktop) to a
 * theme's own breakpoints. Media queries cannot read custom properties, so
 * the numbers are substituted into the CSS at render time. Returns the CSS
 * unchanged when the breakpoints are the defaults.
 */
export function applyBreakpoints(css: string, bps: Readonly<Record<BreakpointName, number>>): string {
  if (bps.mobile === DEFAULT_BREAKPOINTS.mobile && bps.tablet === DEFAULT_BREAKPOINTS.tablet && bps.desktop === DEFAULT_BREAKPOINTS.desktop) return css;
  return css
    .replaceAll(`@media (max-width:${DEFAULT_BREAKPOINTS.tablet - 1}px)`, `@media (max-width:${bps.tablet - 1}px)`)
    .replaceAll(`@media (max-width:${DEFAULT_BREAKPOINTS.mobile - 1}px)`, `@media (max-width:${bps.mobile - 1}px)`)
    .replaceAll(`@media (min-width:${DEFAULT_BREAKPOINTS.desktop}px)`, `@media (min-width:${bps.desktop}px)`);
}

/**
 * The value a token has for this theme and these editor settings, as `visible_if`
 * reads it. Colours and design tokens give their normalised text (`"16px"`,
 * `"#B45309"`, `"600"`); `radius.md` and `layout.contentWidth` give the
 * theme's value or the default. Returns `undefined` for a path that is not a token.
 */
export function tokenValue(path: unknown, tokens?: unknown, settings?: Record<string, unknown>): string | undefined {
  if (typeof path !== 'string') return undefined;
  const s = settings ?? {};
  const color = /^colors\.([a-z][a-z0-9-]*)$/.exec(path);
  if (color) {
    const own = s[`token_color_${color[1]!.replace(/-/g, '_')}`];
    const declared = get(tokens, ['colors', color[1]!]);
    const v = typeof own === 'string' && own !== '' ? own : declared;
    return typeof v === 'string' ? v : undefined;
  }
  const radius = /^radius\.(sm|md|lg)$/.exec(path);
  if (radius) {
    const base = normalizeTokenValue({ kind: 'length' }, s.token_radius) ?? normalizeTokenValue({ kind: 'length' }, get(tokens, ['radius', 'md'])) ?? '8px';
    const n = lengthToPx(base) ?? 8;
    return radius[1] === 'md' ? base : radius[1] === 'sm' ? `${Math.round(n / 2)}px` : `${Math.round(n * 1.5)}px`;
  }
  if (path === 'layout.contentWidth') {
    const v = get(tokens, ['layout', 'contentWidth']);
    return typeof v === 'string' ? v : '1200px';
  }
  const leaf = designTokenLeaves(tokens).find((l) => l.path === path);
  if (!leaf) return undefined;
  return (leaf.kind === 'breakpoint' ? `${resolveBreakpoints(tokens, s)[path.split('.')[1] as BreakpointName]}px` : undefined)
    ?? normalizeTokenValue(leaf, s[leaf.setting]) ?? normalizeTokenValue(leaf, get(tokens, path.split('.'))) ?? normalizeTokenValue(leaf, leaf.default);
}

/** The groups the token settings are filed under in the editor, with their labels. A theme can override one in `settingGroups`. */
export const TOKEN_SETTING_GROUPS: Readonly<Record<string, { label: { ar: string; en: string }; description?: { ar: string; en: string }; collapsed: boolean }>> = {
  colors: { label: L('الألوان', 'Colours'), collapsed: false },
  typography: { label: L('الخطوط', 'Typography'), description: L('الخط وأحجام النص وأوزانه وارتفاع الأسطر', 'Fonts, text sizes, weights and line heights'), collapsed: true },
  shape: { label: L('الشكل', 'Shape'), collapsed: true },
  layout: { label: L('التخطيط', 'Layout'), description: L('المسافات وعرض المحتوى ونقاط التوقف', 'Spacing, content width and breakpoints'), collapsed: true },
  spacing: { label: L('المسافات', 'Spacing'), description: L('مقياس المسافات الذي تستخدمه الأقسام', 'The spacing scale the sections use'), collapsed: true },
  shadows: { label: L('الظلال', 'Shadows'), collapsed: true },
  borders: { label: L('الحدود', 'Borders'), collapsed: true },
  buttons: { label: L('الأزرار', 'Buttons'), description: L('أنماط الأزرار: أساسي وثانوي ومحدد ورابط', 'Button styles: primary, secondary, outline and link'), collapsed: true },
  cards: { label: L('البطاقات', 'Cards'), collapsed: true },
};
