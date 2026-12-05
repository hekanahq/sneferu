import { describe, it, expect } from 'vitest';
import { coerceFocal, coerceImagePair, coerceOverlay, focalPosition, overlayProblem } from './media-values';
import { coerceSetting, FIELD_TYPES } from './fields';

const label = { ar: 'x', en: 'x' };

describe('focal point', () => {
  it('clamps to 0-100 and accepts numeric strings', () => {
    expect(coerceFocal({ x: 120, y: -5 })).toEqual({ x: 100, y: 0 });
    expect(coerceFocal({ x: '30', y: '70.5' })).toEqual({ x: 30, y: 70.5 });
    expect(focalPosition({ x: 30, y: 70 })).toBe('30% 70%');
  });
  it('rejects anything else', () => {
    for (const v of [undefined, null, 'center', 5, [], { x: 1 }, { x: 'a', y: 2 }]) expect(coerceFocal(v)).toBeUndefined();
    expect(focalPosition('50% 50%')).toBeUndefined();
  });
});

describe('image pair', () => {
  it('takes a single image as the desktop one', () => {
    expect(coerceImagePair('/a.png')).toEqual({ desktop: '/a.png' });
    expect(coerceImagePair({ url: '/a.png', width: 10 })).toEqual({ desktop: { url: '/a.png', width: 10 } });
  });
  it('takes desktop and mobile, or either alone', () => {
    expect(coerceImagePair({ desktop: '/d.png', mobile: '/m.png' })).toEqual({ desktop: '/d.png', mobile: '/m.png' });
    expect(coerceImagePair({ mobile: '/m.png' })).toEqual({ mobile: '/m.png' });
    expect(coerceImagePair({ desktop: '', mobile: 5 })).toBeUndefined();
    expect(coerceImagePair(null)).toBeUndefined();
  });
});

describe('overlay', () => {
  it('a colour alone is a 40 percent colour overlay', () => {
    expect(coerceOverlay('#000000')).toEqual({ type: 'color', color: '#000000', opacity: 40 });
    expect(coerceOverlay('theme:primary')).toEqual({ type: 'color', color: 'theme:primary', opacity: 40 });
  });
  it('infers the type and clamps opacity', () => {
    expect(coerceOverlay({ color: '#111', opacity: 250 })).toEqual({ type: 'color', color: '#111', opacity: 100 });
    expect(coerceOverlay({ scheme: 'dark', opacity: 30 })).toEqual({ type: 'scheme', scheme: 'dark', opacity: 30 });
    expect(coerceOverlay({ from: '#000', to: 'colors.primary' })).toEqual({ type: 'gradient', from: '#000', to: 'colors.primary', fromOpacity: 0, toOpacity: 60, direction: 'to-bottom' });
  });
  it('rejects unsafe colours and shapes', () => {
    for (const v of ['red', 'url(x)', { color: 'expression(1)' }, { type: 'gradient', from: '#000' }, { type: 'scheme', scheme: 'A B' }, { type: 'wat' }, 5, []]) expect(coerceOverlay(v)).toBeUndefined();
    expect(overlayProblem('red')).toContain('an overlay is');
    expect(overlayProblem('#000')).toBeUndefined();
  });
});

describe('setting types', () => {
  it('are known field types and coerce through coerceSetting', () => {
    for (const t of ['focal_point', 'image_pair', 'overlay']) expect(FIELD_TYPES).toContain(t);
    expect(coerceSetting({ type: 'focal_point', label, default: { x: 50, y: 50 } }, { x: 'bad' })).toEqual({ x: 50, y: 50 });
    expect(coerceSetting({ type: 'focal_point', label }, { x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
    expect(coerceSetting({ type: 'image_pair', label }, { desktop: '/d.png' })).toEqual({ desktop: '/d.png' });
    expect(coerceSetting({ type: 'overlay', label, default: '#000' }, 'nope')).toBe('#000');
  });
});
