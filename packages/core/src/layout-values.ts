import { DEFAULT_BREAKPOINTS, tokenVar } from './design-tokens';

/**
 * Values the layout controls store: responsive values, spacing boxes and
 * alignment. Every one compiles to media-query CSS with logical properties,
 * so it is right-to-left safe, and none of it needs JavaScript.
 */

/** The media queries of the responsive keys, at the default breakpoints (a theme's own are applied at render, see `applyBreakpoints`). */
export const BP_MEDIA = {
  tablet: `@media (max-width:${DEFAULT_BREAKPOINTS.tablet - 1}px)`,
  mobile: `@media (max-width:${DEFAULT_BREAKPOINTS.mobile - 1}px)`,
  desktop: `@media (min-width:${DEFAULT_BREAKPOINTS.desktop}px)`,
} as const;

/** The keys of a responsive value, in the order their rules are written: `base` first, then `desktop`, `tablet`, `mobile`. */
export const RESPONSIVE_KEYS = ['base', 'desktop', 'tablet', 'mobile'] as const;
export type ResponsiveKey = (typeof RESPONSIVE_KEYS)[number];

export const ALIGNMENTS = ['start', 'center', 'end'] as const;
export type Alignment = (typeof ALIGNMENTS)[number];

/** The four sides of a spacing box, in logical terms: `start` and `end` are the inline sides and flip in right-to-left. */
export const SPACING_SIDES = ['top', 'end', 'bottom', 'start'] as const;
export type SpacingSide = (typeof SPACING_SIDES)[number];
export type SpacingBox = Partial<Record<SpacingSide, number | string>>;

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** True for `{ base?, tablet?, mobile?, desktop? }` (and at least one key). */
export function isResponsiveValue(v: unknown): v is Partial<Record<ResponsiveKey, unknown>> {
  if (!isRec(v)) return false;
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => (RESPONSIVE_KEYS as readonly string[]).includes(k));
}

/** True for an object with at least one of `top`, `end`, `bottom`, `start`. Other keys (such as a physical `left`) are ignored. */
export function isSpacingBox(v: unknown): v is SpacingBox {
  return isRec(v) && Object.keys(v).some((k) => (SPACING_SIDES as readonly string[]).includes(k));
}

const TOKEN_VAR = /^var\(--hk-[a-z0-9-]+(?:,[a-z0-9 .%-]{1,40})?\)$/;
const SPACING_PATH = /^spacing\.([a-z0-9][a-z0-9-]{0,23})$/;

/** One side of a spacing box as CSS: a number of px (clamped), a `spacing.<key>` token path or a `var(--hk-...)` reference. */
export function spacingLength(v: unknown, min = 0, max = 240): string | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? `${Math.min(max, Math.max(min, v))}px` : undefined;
  if (typeof v !== 'string') return undefined;
  if (TOKEN_VAR.test(v)) return v;
  const m = SPACING_PATH.exec(v);
  return m ? (tokenVar(v) ?? `var(--hk-space-${m[1]})`) : undefined;
}

/** The valid sides of a spacing value. A bare number is every side. Returns `undefined` when nothing is valid. */
export function normalizeSpacing(v: unknown, min = 0, max = 240): Partial<Record<SpacingSide, string>> | undefined {
  if (typeof v === 'number' || typeof v === 'string') {
    const all = spacingLength(v, min, max);
    return all === undefined ? undefined : { top: all, end: all, bottom: all, start: all };
  }
  if (!isSpacingBox(v)) return undefined;
  const out: Partial<Record<SpacingSide, string>> = {};
  for (const side of SPACING_SIDES) {
    const l = v[side] === undefined ? undefined : spacingLength(v[side], min, max);
    if (l !== undefined) out[side] = l;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** A stored spacing value, cleaned: only valid sides, numbers clamped. Keeps tokens as paths. */
export function coerceSpacing(v: unknown, min = 0, max = 240): SpacingBox | undefined {
  const box = typeof v === 'number' ? { top: v, end: v, bottom: v, start: v } : v;
  if (!isSpacingBox(box)) return undefined;
  const out: SpacingBox = {};
  for (const side of SPACING_SIDES) {
    const x = box[side];
    if (typeof x === 'number' && Number.isFinite(x)) out[side] = Math.min(max, Math.max(min, x));
    else if (typeof x === 'string' && spacingLength(x) !== undefined) out[side] = x;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * CSS rules for a value that may differ per breakpoint. `toDecl` turns one
 * value into declarations (`a:b;c:d`), or `null` to skip it. The value is
 * either one value (the base) or `{ base, desktop, tablet, mobile }`.
 */
export function responsiveBlocks(selector: string, value: unknown, toDecl: (v: unknown) => string | null): string[] {
  const out: string[] = [];
  const r = isResponsiveValue(value) ? value : { base: value };
  for (const key of RESPONSIVE_KEYS) {
    if (r[key] === undefined) continue;
    const d = toDecl(r[key]);
    if (d === null || d === '') continue;
    out.push(key === 'base' ? `${selector}{${d}}` : `${BP_MEDIA[key]}{${selector}{${d}}}`);
  }
  return out;
}

/** CSS rules that set one property, per breakpoint. */
export const responsiveRules = (selector: string, prop: string, value: unknown, toCss: (v: unknown) => string | null): string[] =>
  responsiveBlocks(selector, value, (v) => { const c = toCss(v); return c === null ? null : `${prop}:${c}`; });

/**
 * CSS rules for a padding or margin box, per breakpoint, in logical
 * properties: `padding-block-start`, `padding-inline-end`,
 * `padding-block-end`, `padding-inline-start`. The inline sides flip in
 * right-to-left on their own.
 */
export function spacingRules(selector: string, kind: 'padding' | 'margin', value: unknown, max = 240): string[] {
  const prop: Record<SpacingSide, string> = {
    top: `${kind}-block-start`, end: `${kind}-inline-end`, bottom: `${kind}-block-end`, start: `${kind}-inline-start`,
  };
  return responsiveBlocks(selector, value, (v) => {
    const box = normalizeSpacing(v, kind === 'margin' ? -max : 0, max);
    if (!box) return null;
    return SPACING_SIDES.filter((s) => box[s] !== undefined).map((s) => `${prop[s]}:${box[s]}`).join(';');
  });
}

const INLINE_FLEX: Record<Alignment, string> = { start: 'flex-start', center: 'center', end: 'flex-end' };

/**
 * CSS rules that align a block's content along the inline axis (`align`) and
 * place the block along the block axis (`valign`). Both are logical: `start`
 * is the right edge in right-to-left. `align` makes the wrapper a column so
 * its children line up on that edge; `valign` positions the wrapper inside a
 * grid or a row and its content inside a wrapper taller than itself.
 */
export function alignmentRules(selector: string, align: unknown, valign: unknown): string[] {
  const ok = (v: unknown): v is Alignment => typeof v === 'string' && (ALIGNMENTS as readonly string[]).includes(v);
  const out: string[] = [];
  if (align !== undefined) out.push(...responsiveBlocks(selector, align, (v) => (ok(v) ? `display:flex;flex-direction:column;align-items:${INLINE_FLEX[v]};text-align:${v}` : null)));
  if (valign !== undefined) out.push(...responsiveBlocks(selector, valign, (v) => (ok(v) ? `align-self:${INLINE_FLEX[v]};justify-content:${INLINE_FLEX[v]}` : null)));
  return out;
}
