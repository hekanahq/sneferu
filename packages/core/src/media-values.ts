/**
 * Values of the media setting types: `focal_point`, `image_pair` and `overlay`.
 *
 * Each has one stored shape, and one `coerce*` that turns anything a merchant or a
 * theme might hand over into that shape (or `undefined`), so a renderer never has to
 * guess. Colours are the same safe forms every other colour setting takes.
 */

export interface FocalPoint { x: number; y: number }
export type ImageValue = string | { url?: unknown; srcset?: unknown; alt?: unknown; width?: unknown; height?: unknown };
export interface ImagePair { desktop?: ImageValue; mobile?: ImageValue }

export const OVERLAY_TYPES = ['color', 'scheme', 'gradient'] as const;
export type OverlayType = (typeof OVERLAY_TYPES)[number];
export const OVERLAY_DIRECTIONS = ['to-bottom', 'to-top', 'to-start', 'to-end'] as const;
export type OverlayDirection = (typeof OVERLAY_DIRECTIONS)[number];

/** A normalised overlay. Colours are as written (`#hex`, `theme:<name>`, `colors.<name>`); opacities are 0 to 100. */
export interface Overlay {
  type: OverlayType;
  color?: string;
  scheme?: string;
  opacity?: number;
  from?: string;
  to?: string;
  fromOpacity?: number;
  toOpacity?: number;
  direction?: OverlayDirection;
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^-?\d{1,4}(?:\.\d{1,3})?$/.test(v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number) => Math.round(n * 100) / 100;

/** `{ x, y }` as percentages, 0 to 100, from the top inline-start corner. Anything else is `undefined`. */
export function coerceFocal(v: unknown): FocalPoint | undefined {
  if (!isRec(v)) return undefined;
  const x = num(v.x), y = num(v.y);
  if (x === undefined || y === undefined) return undefined;
  return { x: round(clamp(x, 0, 100)), y: round(clamp(y, 0, 100)) };
}

/** The `object-position` for a focal point: `50% 30%`. */
export const focalPosition = (v: unknown): string | undefined => { const f = coerceFocal(v); return f ? `${f.x}% ${f.y}%` : undefined; };

const COLOR = /^(?:#[0-9a-fA-F]{3,8}|theme:[a-z][a-z0-9-]*|colors\.[a-z][a-z0-9-]*|var\(--hk-color-[a-z][a-z0-9-]*\))$/;
export const isOverlayColor = (v: unknown): v is string => typeof v === 'string' && COLOR.test(v);
const SCHEME = /^[a-z][a-z0-9-]{0,31}$/;

/** One image: a URL string or an object with a `url`. */
export function coerceImageValue(v: unknown): ImageValue | undefined {
  if (typeof v === 'string') return v.trim() !== '' && v.length <= 2048 ? v : undefined;
  if (isRec(v) && typeof v.url === 'string' && v.url.trim() !== '' && v.url.length <= 2048) return v as ImageValue;
  return undefined;
}

/** `{ desktop, mobile }`. A single image counts as the desktop one. */
export function coerceImagePair(v: unknown): ImagePair | undefined {
  const single = coerceImageValue(v);
  if (single !== undefined) return { desktop: single };
  if (!isRec(v)) return undefined;
  const desktop = coerceImageValue(v.desktop), mobile = coerceImageValue(v.mobile);
  if (desktop === undefined && mobile === undefined) return undefined;
  return { ...(desktop !== undefined ? { desktop } : {}), ...(mobile !== undefined ? { mobile } : {}) };
}

/** A colour string alone is a colour overlay at the default opacity. */
export function coerceOverlay(v: unknown): Overlay | undefined {
  if (isOverlayColor(v)) return { type: 'color', color: v, opacity: 40 };
  if (!isRec(v)) return undefined;
  const op = (x: unknown, d: number) => { const n = num(x); return n === undefined ? d : round(clamp(n, 0, 100)); };
  const type = (v.type === undefined ? (v.scheme !== undefined ? 'scheme' : v.from !== undefined || v.to !== undefined ? 'gradient' : 'color') : v.type) as unknown;
  if (type === 'color') return isOverlayColor(v.color) ? { type, color: v.color, opacity: op(v.opacity, 40) } : undefined;
  if (type === 'scheme') return typeof v.scheme === 'string' && SCHEME.test(v.scheme) ? { type, scheme: v.scheme, opacity: op(v.opacity, 40) } : undefined;
  if (type === 'gradient') {
    if (!isOverlayColor(v.from) || !isOverlayColor(v.to)) return undefined;
    const direction = (OVERLAY_DIRECTIONS as readonly unknown[]).includes(v.direction) ? (v.direction as OverlayDirection) : 'to-bottom';
    return { type, from: v.from, to: v.to, fromOpacity: op(v.fromOpacity, 0), toOpacity: op(v.toOpacity, 60), direction };
  }
  return undefined;
}

/** Why a value is not a valid overlay, for the compiler; `undefined` when it is fine. */
export function overlayProblem(v: unknown): string | undefined {
  if (coerceOverlay(v) !== undefined) return undefined;
  return 'an overlay is a colour, { type: "color", color, opacity }, { type: "scheme", scheme, opacity } or { type: "gradient", from, to, fromOpacity, toOpacity, direction }, with colours as #hex, theme:<name> or colors.<name> and opacity from 0 to 100';
}
