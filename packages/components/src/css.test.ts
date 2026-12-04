import { describe, it, expect } from 'vitest';
import { colorVar, px } from './css';

describe('design token references in props', () => {
  it('px takes a token var() and still rejects other strings', () => {
    expect(px('var(--hk-space-4,24px)')).toBe('var(--hk-space-4,24px)');
    expect(px('var(--hk-space-4)')).toBe('var(--hk-space-4)');
    expect(px('var(--hk-btn-primary-padding,12px 24px)')).toBe('var(--hk-btn-primary-padding,12px 24px)');
    for (const bad of ['var(--evil)', 'var(--hk-x,url(a))', 'var(--hk-x);color:red', 'calc(1px)', 'red']) expect(px(bad), bad).toBeNull();
    expect(px(12)).toBe('12px');
  });
  it('colorVar takes a theme colour var() and still rejects other values', () => {
    expect(colorVar('var(--hk-color-accent)')).toBe('var(--hk-color-accent)');
    expect(colorVar('var(--hk-space-4)')).toBeNull();
    expect(colorVar('var(--hk-color-accent);x')).toBeNull();
    expect(colorVar('theme:accent')).toBe('var(--hk-color-accent)');
  });
});
