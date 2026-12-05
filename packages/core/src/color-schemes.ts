import { err, warn, type Diagnostic } from './diagnostics';
import { normalizeLabel, type Label } from './labels';

/**
 * Colour schemes: named sets of colours a section can pick, such as a light
 * band, a dark band and an accent band. A theme declares them under
 * `tokens.colorSchemes`; a `color_scheme` setting lets a section choose one;
 * a `color_scheme_group` setting lets the merchant edit them.
 *
 *     "colorSchemes": {
 *       "light": { "label": { "en": "Light", "ar": "فاتح" }, "background": "#FFFFFF", "text": "#111827", "accent": "#B45309",
 *                  "button": "#B45309", "buttonText": "#FFFFFF", "border": "#E5E7EB" },
 *       "dusk": { "label": "Dusk", "background": "linear-gradient(135deg, #1F2937, #111827)", "text": "#F9FAFB" }
 *     }
 *
 * A scheme with `accent`, `button`, `buttonText` or `border` left out gets
 * them from `text` and `background` (see {@link resolveColorScheme}).
 */
export interface ColorSchemeInput {
  label: string | { en: string; ar?: string };
  /** `#rgb`, `#rrggbb`, or `linear-gradient(<angle>deg | to top | to bottom, <colour> [<n>%], ...)` with 2 to 6 colours. */
  background: string;
  text: string;
  accent?: string;
  button?: string;
  buttonText?: string;
  border?: string;
}

export interface ColorScheme {
  label: Label;
  background: string;
  text: string;
  accent: string;
  button: string;
  buttonText: string;
  border: string;
}

export const COLOR_SCHEME_KEYS = ['background', 'text', 'accent', 'button', 'buttonText', 'border'] as const;
export const MAX_COLOR_SCHEMES = 12;
/** WCAG AA for normal text. Below it is a warning; below {@link CONTRAST_FLOOR} it is an error. */
export const CONTRAST_AA = 4.5;
export const CONTRAST_FLOOR = 3;
export const COLOR_SCHEME_CLASS_PREFIX = 'hk-scheme-';

const ID = /^[a-z][a-z0-9-]{0,31}$/;
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const STOP = /^(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))(?: (\d{1,3})%)?$/;
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function rgb(hex: string): [number, number, number] {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two `#rgb` / `#rrggbb` colours, 1 to 21. `undefined` if either is not a hex colour. */
export function contrastRatio(a: string, b: string): number | undefined {
  if (!HEX.test(a) || !HEX.test(b)) return undefined;
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** `#111111` or `#FFFFFF`, whichever reads better on `bg`. */
export function readableOn(bg: string): string {
  return (contrastRatio('#111111', bg) ?? 0) >= (contrastRatio('#FFFFFF', bg) ?? 0) ? '#111111' : '#FFFFFF';
}

export interface Gradient { css: string; stops: string[] }

/** Reads a restricted `linear-gradient(...)`: an angle or `to top` / `to bottom`, then 2 to 6 hex colours with optional `%` positions. */
export function parseGradient(v: unknown): Gradient | undefined {
  if (typeof v !== 'string') return undefined;
  const m = /^linear-gradient\(\s*(?:(\d{1,3})deg|to (top|bottom))\s*,\s*([^()]+)\)$/.exec(v.trim());
  if (!m) return undefined;
  const angle = m[1] !== undefined ? Number(m[1]) : undefined;
  if (angle !== undefined && angle > 360) return undefined;
  const parts = m[3]!.split(',').map((s) => s.trim());
  if (parts.length < 2 || parts.length > 6) return undefined;
  const stops: string[] = [];
  const out: string[] = [];
  for (const p of parts) {
    const s = STOP.exec(p);
    if (!s || (s[2] !== undefined && Number(s[2]) > 100)) return undefined;
    stops.push(s[1]!);
    out.push(s[2] !== undefined ? `${s[1]} ${s[2]}%` : s[1]!);
  }
  return { css: `linear-gradient(${angle !== undefined ? `${angle}deg` : `to ${m[2]}`}, ${out.join(', ')})`, stops };
}

const short = (v: unknown): string => { const s = JSON.stringify(v); return s === undefined ? 'undefined' : s.length > 50 ? `${s.slice(0, 47)}...` : s; };

/**
 * Checks `tokens.colorSchemes` and fills the defaults. Errors name the file and
 * the path. Codes: SN3095 shape and value problems; SN3096 contrast (a
 * warning under 4.5:1, an error under 3:1) of `text` on `background` (every
 * colour of a gradient) and of `buttonText` on `button`.
 */
export function normalizeColorSchemes(raw: unknown, at: { file?: string } = { file: 'theme.json' }): { schemes: Record<string, ColorScheme>; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  const schemes: Record<string, ColorScheme> = {};
  if (raw === undefined) return { schemes, diagnostics };
  const file = at.file ?? 'theme.json';
  const bad = (path: string, msg: string) => diagnostics.push(err('SN3095', `${file}: tokens.colorSchemes${path}: ${msg}`, at));
  if (!isRec(raw)) { bad('', `must be an object of schemes, got ${short(raw)}`); return { schemes, diagnostics }; }
  const entries = Object.entries(raw);
  if (entries.length > MAX_COLOR_SCHEMES) bad('', `has ${entries.length} schemes; the most is ${MAX_COLOR_SCHEMES}`);
  for (const [id, s] of entries.slice(0, MAX_COLOR_SCHEMES)) {
    const p = `.${id.slice(0, 40)}`;
    if (!ID.test(id)) { bad(p, 'the id must be lower-case letters, digits and "-", starting with a letter (1-32 characters)'); continue; }
    if (!isRec(s)) { bad(p, 'must be an object with a label, background and text'); continue; }
    const allowed = ['label', ...COLOR_SCHEME_KEYS];
    for (const k of Object.keys(s)) if (!allowed.includes(k)) bad(`${p}.${k.slice(0, 30)}`, `is not a scheme key; use ${allowed.join(', ')}`);
    const label = normalizeLabel(s.label);
    if (!label) bad(`${p}.label`, 'must be a string or { "en", "ar"? }');
    const solid = (k: string): string | undefined => {
      const v = s[k];
      if (v === undefined) return undefined;
      if (typeof v === 'string' && HEX.test(v)) return v;
      bad(`${p}.${k}`, `${short(v)} is not a colour; use "#rrggbb" or "#rgb"`);
      return undefined;
    };
    let background: string | undefined;
    let stops: string[] = [];
    if (s.background === undefined) bad(`${p}.background`, 'is required: a colour or a linear-gradient');
    else if (typeof s.background === 'string' && HEX.test(s.background)) { background = s.background; stops = [background]; }
    else {
      const g = parseGradient(s.background);
      if (g) { background = g.css; stops = g.stops; }
      else bad(`${p}.background`, `${short(s.background)} is not a colour or a gradient; use "#rrggbb" or "linear-gradient(135deg, #111111, #333333)" (an angle or "to top" / "to bottom", 2 to 6 hex colours)`);
    }
    let text: string | undefined;
    if (s.text === undefined) bad(`${p}.text`, 'is required: a colour');
    else text = solid('text');
    const accent = solid('accent');
    const button = solid('button');
    const buttonText = solid('buttonText');
    const border = solid('border');
    if (!label || background === undefined || text === undefined) continue;

    const resolved: ColorScheme = {
      label, background, text, accent: accent ?? text, button: button ?? accent ?? text,
      buttonText: buttonText ?? readableOn(button ?? accent ?? text), border: border ?? text,
    };
    const check = (fg: string, bgs: string[], what: string, path: string) => {
      const worst = Math.min(...bgs.map((b) => contrastRatio(fg, b) ?? 21));
      if (worst >= CONTRAST_AA) return;
      const msg = `${what} has a contrast of ${worst.toFixed(1)}:1; text needs ${CONTRAST_AA}:1 (WCAG AA)${bgs.length > 1 ? ' on every colour of the gradient' : ''}`;
      diagnostics.push(worst < CONTRAST_FLOOR ? err('SN3096', `${file}: tokens.colorSchemes${path}: ${msg}`, at) : warn('SN3096', `${file}: tokens.colorSchemes${path}: ${msg}`, at));
    };
    check(text, stops, `text ${text} on background`, `${p}.text`);
    check(resolved.buttonText, [resolved.button], `buttonText ${resolved.buttonText} on button ${resolved.button}`, `${p}.buttonText`);
    schemes[id] = resolved;
  }
  return { schemes, diagnostics };
}

/** The solid colour that stands in for the background where a gradient cannot go (the first colour). */
export function schemeSolid(background: string): string {
  return parseGradient(background)?.stops[0] ?? background;
}

/**
 * The CSS for the schemes, a variables rule and a paint rule per scheme on `.hk-scheme-<id>` under the
 * given scope. The rule sets the scheme variables, remaps the theme colour
 * and button variables so the section's own CSS follows, and paints the
 * background and text colour.
 */
export function colorSchemeRules(schemes: Readonly<Record<string, ColorScheme>>, scope: string): string[] {
  return Object.entries(schemes).map(([id, s]) => {
    const solid = schemeSolid(s.background);
    const border = s.border === s.text ? 'color-mix(in srgb,' + s.text + ' 20%,transparent)' : s.border;
    const d = [
      `--hk-scheme-background:${solid}`, `--hk-scheme-fill:${s.background}`, `--hk-scheme-text:${s.text}`, `--hk-scheme-accent:${s.accent}`, `--hk-scheme-button:${s.button}`,
      `--hk-scheme-button-text:${s.buttonText}`, `--hk-scheme-border:${border}`,
      `--hk-color-background:${solid}`, `--hk-color-text:${s.text}`, `--hk-color-accent:${s.accent}`, `--hk-color-on-accent:${s.buttonText}`,
      `--color-background:${solid}`, `--color-text:${s.text}`, `--color-accent:${s.accent}`,
      `--hk-btn-bg:${s.button}`, `--hk-btn-fg:${s.buttonText}`, `--hk-btn-border:${s.button}`, `--hk-border-color:${border}`,
    ];
    // The paint is zero-specificity so a tag that uses the scheme variables itself (a media overlay
    // mixing --hk-scheme-background) or a section with its own background is not overridden.
    return [`${scope} .${COLOR_SCHEME_CLASS_PREFIX}${id}{${d.join(';')}}`, `:where(${scope} .${COLOR_SCHEME_CLASS_PREFIX}${id}){background:${s.background};color:${s.text}}`];
  }).flat();
}

/** The class a section carries to use a scheme, or `undefined` for an id that is not valid. */
export const colorSchemeClass = (id: unknown): string | undefined => (typeof id === 'string' && ID.test(id) ? `${COLOR_SCHEME_CLASS_PREFIX}${id}` : undefined);

/** Cleans a stored `color_scheme_group` value (the merchant's edits) against the theme's schemes: known ids only, valid colours only; the rest falls back. */
export function coerceSchemeGroup(v: unknown, fallback: Readonly<Record<string, ColorScheme>>): Record<string, ColorScheme> {
  if (!isRec(v)) return { ...fallback };
  const out: Record<string, ColorScheme> = { ...fallback };
  for (const [id, base] of Object.entries(fallback)) {
    const e = v[id];
    if (!isRec(e)) continue;
    const merged: Record<string, unknown> = { ...base, label: base.label };
    for (const k of COLOR_SCHEME_KEYS) if (e[k] !== undefined) merged[k] = e[k];
    const r = normalizeColorSchemes({ [id]: merged }, {});
    if (r.schemes[id] && !r.diagnostics.some((d) => d.severity === 'error')) out[id] = r.schemes[id];
  }
  return out;
}
