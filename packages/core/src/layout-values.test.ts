import { describe, it, expect } from 'vitest';
import {
  alignmentRules, BP_MEDIA, coerceSpacing, isResponsiveValue, isSpacingBox, normalizeSpacing, responsiveBlocks, responsiveRules, spacingLength, spacingRules,
} from './layout-values';
import { coerceSetting, type Field } from './fields';

const L = { ar: 'ع', en: 'x' };

describe('responsive values', () => {
  it('tells a responsive value from a spacing box and a plain value', () => {
    expect(isResponsiveValue({ base: 1, tablet: 2, desktop: 3, mobile: 4 })).toBe(true);
    expect(isResponsiveValue({ desktop: 3 })).toBe(true);
    expect(isResponsiveValue({})).toBe(false);
    expect(isResponsiveValue({ top: 1 })).toBe(false);
    expect(isResponsiveValue(4)).toBe(false);
    expect(isResponsiveValue([1])).toBe(false);
    expect(isSpacingBox({ top: 1, end: 2 })).toBe(true);
    expect(isSpacingBox({ top: 1, left: 2 })).toBe(true);
    expect(isSpacingBox({ left: 2 })).toBe(false);
  });

  it('writes the base rule, then desktop, tablet and mobile', () => {
    const rules = responsiveRules('.x', 'gap', { mobile: 4, base: 16, tablet: 8, desktop: 24 }, (v) => `${v}px`);
    expect(rules).toEqual([
      '.x{gap:16px}',
      '@media (min-width:1280px){.x{gap:24px}}',
      '@media (max-width:1023px){.x{gap:8px}}',
      '@media (max-width:639px){.x{gap:4px}}',
    ]);
    expect(BP_MEDIA.desktop).toBe('@media (min-width:1280px)');
  });

  it('a plain value is the base; invalid parts are skipped', () => {
    expect(responsiveRules('.x', 'gap', 12, (v) => `${v}px`)).toEqual(['.x{gap:12px}']);
    expect(responsiveRules('.x', 'gap', { base: 'bad', tablet: 8 }, (v) => (typeof v === 'number' ? `${v}px` : null))).toEqual(['@media (max-width:1023px){.x{gap:8px}}']);
    expect(responsiveBlocks('.x', undefined, () => 'a:b')).toEqual([]);
  });

  it('coerces a responsive number, select and alignment setting per key, and drops a bad key', () => {
    const num: Field = { type: 'number', label: L, min: 0, max: 100, default: 10, responsive: true };
    expect(coerceSetting(num, { base: 5, tablet: 500, desktop: 'x', mobile: 7 })).toEqual({ base: 5, tablet: 100, desktop: 10, mobile: 7 });
    const sel: Field = { type: 'select', label: L, options: ['a', 'b'], default: 'a', responsive: true };
    expect(coerceSetting(sel, { base: 'b', desktop: 'zzz' })).toEqual({ base: 'b', desktop: 'a' });
    const al: Field = { type: 'alignment', label: L, default: 'start', responsive: true };
    expect(coerceSetting(al, { base: 'center', tablet: 'end', desktop: 'left' })).toEqual({ base: 'center', tablet: 'end', desktop: 'start' });
  });

  it('a field that is not responsive ignores the object form', () => {
    const num: Field = { type: 'number', label: L, default: 10 };
    expect(coerceSetting(num, { base: 5 })).toBe(10);
  });
});

describe('spacing', () => {
  it('a length is px, a spacing token or a var()', () => {
    expect(spacingLength(16)).toBe('16px');
    expect(spacingLength(999)).toBe('240px');
    expect(spacingLength(-4)).toBe('0px');
    expect(spacingLength(-4, -240)).toBe('-4px');
    expect(spacingLength('spacing.4')).toBe('var(--hk-space-4,24px)');
    expect(spacingLength('spacing.custom')).toBe('var(--hk-space-custom)');
    expect(spacingLength('var(--hk-space-2,8px)')).toBe('var(--hk-space-2,8px)');
    for (const bad of ['red', 'calc(1px)', 'var(--x)', 'spacing.A', NaN, null, {}]) expect(spacingLength(bad as never), String(bad)).toBeUndefined();
  });

  it('a number is every side; a box keeps the sides it has', () => {
    expect(normalizeSpacing(8)).toEqual({ top: '8px', end: '8px', bottom: '8px', start: '8px' });
    expect(normalizeSpacing({ top: 4, start: 'spacing.2', end: 'junk' })).toEqual({ top: '4px', start: 'var(--hk-space-2,8px)' });
    expect(normalizeSpacing({ left: 4 })).toBeUndefined();
    expect(normalizeSpacing({})).toBeUndefined();
  });

  it('writes logical padding properties, so right-to-left flips on its own', () => {
    expect(spacingRules('.s', 'padding', { top: 8, end: 16, bottom: 8, start: 24 })).toEqual([
      '.s{padding-block-start:8px;padding-inline-end:16px;padding-block-end:8px;padding-inline-start:24px}',
    ]);
    const css = spacingRules('.s', 'padding', { base: { top: 8 }, tablet: { top: 4, start: 12 }, desktop: { top: 16 } }).join('');
    expect(css).not.toMatch(/\b(left|right)\b|padding-(top|bottom)/);
    expect(css).toBe('.s{padding-block-start:8px}@media (min-width:1280px){.s{padding-block-start:16px}}@media (max-width:1023px){.s{padding-block-start:4px;padding-inline-start:12px}}');
  });

  it('margin allows negative values and uses margin-block and margin-inline', () => {
    expect(spacingRules('.m', 'margin', { top: -12, bottom: 'spacing.3' })).toEqual(['.m{margin-block-start:-12px;margin-block-end:var(--hk-space-3,16px)}']);
  });

  it('skips a value with no valid side', () => {
    expect(spacingRules('.s', 'padding', { top: 'junk' })).toEqual([]);
    expect(spacingRules('.s', 'padding', 'junk')).toEqual([]);
  });

  it('coerces a stored spacing setting', () => {
    const f: Field = { type: 'spacing', label: L, max: 100, responsive: true, default: { top: 8 } };
    expect(coerceSetting(f, { top: 500, end: 'spacing.3', bottom: 'x', left: 3 })).toEqual({ top: 100, end: 'spacing.3' });
    expect(coerceSetting(f, 12)).toEqual({ top: 12, end: 12, bottom: 12, start: 12 });
    expect(coerceSetting(f, 'nope')).toEqual({ top: 8 });
    expect(coerceSetting(f, { base: { top: 4 }, desktop: { start: 400 } })).toEqual({ base: { top: 4 }, desktop: { start: 100 } });
    expect(coerceSpacing({})).toBeUndefined();
  });
});

describe('alignment', () => {
  it('aligns the content on the inline axis and places the block on the block axis, in logical terms', () => {
    expect(alignmentRules('.b', 'center', 'end')).toEqual([
      '.b{display:flex;flex-direction:column;align-items:center;text-align:center}',
      '.b{align-self:flex-end;justify-content:flex-end}',
    ]);
    expect(alignmentRules('.b', 'start', undefined)).toEqual(['.b{display:flex;flex-direction:column;align-items:flex-start;text-align:start}']);
  });

  it('is responsive and rejects physical values', () => {
    expect(alignmentRules('.b', { base: 'start', tablet: 'center' }, undefined).join('')).toBe(
      '.b{display:flex;flex-direction:column;align-items:flex-start;text-align:start}@media (max-width:1023px){.b{display:flex;flex-direction:column;align-items:center;text-align:center}}',
    );
    expect(alignmentRules('.b', 'left', 'top')).toEqual([]);
    expect(alignmentRules('.b', undefined, undefined)).toEqual([]);
  });

  it('coerces an alignment setting to start, center or end', () => {
    const f: Field = { type: 'alignment', label: L, default: 'start' };
    expect(coerceSetting(f, 'end')).toBe('end');
    expect(coerceSetting(f, 'right')).toBe('start');
  });
});
