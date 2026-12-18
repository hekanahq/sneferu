import { describe, expect, it } from 'vitest';
import { findSlide, imageForSelection, imageKey } from './variant-image';

describe('imageKey / findSlide', () => {
  it('ignores origin, size suffix, extension and query', () => {
    const a = 'https://api.x.test/api/v1/uploads/file/m/1/abc.jpg';
    expect(imageKey(a)).toBe(imageKey('/api/v1/uploads/file/m/1/abc.v2.w400.webp?x=1'));
    expect(imageKey(a)).not.toBe(imageKey('https://api.x.test/api/v1/uploads/file/m/1/abd.jpg'));
  });
  it('prefers an exact match, falls back to the normalised key, else -1', () => {
    const srcs = ['https://x.test/a.png', 'https://x.test/u/b.jpg', null];
    expect(findSlide(srcs, 'https://x.test/a.png')).toBe(0);
    expect(findSlide(srcs, 'https://cdn.test/u/b.webp')).toBe(1);
    expect(findSlide(srcs, 'https://x.test/zzz.png')).toBe(-1);
    expect(findSlide(srcs, '')).toBe(-1);
  });
});

describe('imageForSelection', () => {
  const options = [
    { values: ['S', 'M'], swatches: [{ image: null }, { image: null }] },
    { values: ['Red', 'Blue'], swatches: [{ image: 'red.png' }, { image: 'blue.png' }] },
  ];
  const variants = [
    { options: ['S', 'Red'], image: 'v-sred.png' },
    { options: ['M', 'Red'], image: null },
    { options: ['M', 'Blue'] },
  ];
  it('uses the full variant image first', () => {
    expect(imageForSelection(options, variants, ['S', 'Red'], 0)).toBe('v-sred.png');
  });
  it('falls back to the colour image when the variant has none', () => {
    expect(imageForSelection(options, variants, ['M', 'Red'], 0)).toBe('red.png');
    expect(imageForSelection(options, variants, ['M', 'Blue'], 1)).toBe('blue.png');
  });
  it('shows the colour image on a partial selection, and nothing when no value has one', () => {
    expect(imageForSelection(options, variants, [undefined, 'Blue'], 1)).toBe('blue.png');
    expect(imageForSelection(options, variants, ['M', undefined], 0)).toBeUndefined();
    expect(imageForSelection(undefined, variants, ['M', 'Blue'], 0)).toBeUndefined();
  });
  it('with only the colour chosen, uses the one photo the variants of that colour share (not when the choice is ambiguous) even when no swatch carries one', () => {
    const noSwatches = [{ values: ['S', 'M'] }, { values: ['Red', 'Blue'] }];
    const vs = [
      { options: ['S', 'Red'], image: 'sred.png' },
      { options: ['M', 'Red'], image: 'sred.png' },
      { options: ['S', 'Blue'], image: 'sblue.png' },
      { options: ['M', 'Blue'], image: 'sblue.png' },
    ];
    expect(imageForSelection(noSwatches, vs, [undefined, 'Blue'], 1)).toBe('sblue.png');
    expect(imageForSelection(noSwatches, vs, ['M', undefined], 0)).toBeUndefined();
    expect(imageForSelection(noSwatches, vs, [undefined, 'Red'], 1)).toBe('sred.png');
    expect(imageForSelection(noSwatches, vs, [undefined, undefined], -1)).toBeUndefined();
  });
  it('prefers the value just changed over the other groups', () => {
    const o = [{ values: ['A'], swatches: [{ image: 'a.png' }] }, { values: ['B'], swatches: [{ image: 'b.png' }] }];
    expect(imageForSelection(o, [], ['A', 'B'], 0)).toBe('a.png');
    expect(imageForSelection(o, [], ['A', 'B'], 1)).toBe('b.png');
  });
});
