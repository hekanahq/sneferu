// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { idStore, storeKey } from './store';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('idStore', () => {
  it('keeps unique ids, caps the list and tells subscribers', () => {
    const s = idStore('t:a');
    const seen: string[][] = [];
    const off = s.subscribe((ids) => seen.push(ids));
    s.add('1');
    s.add('1');
    s.add('2');
    expect(s.get()).toEqual(['1', '2']);
    expect(s.add('3', 2)).toBe(false);
    s.remove('1');
    expect(seen).toEqual([['1'], ['1', '2'], ['2']]);
    off();
    s.set(Array.from({ length: 300 }, (_, i) => String(i)));
    expect(s.get()).toHaveLength(200);
  });

  it('ignores a damaged value and values that are not text ids', () => {
    localStorage.setItem('t:b', '{not json');
    expect(idStore('t:b').get()).toEqual([]);
    localStorage.setItem('t:c', JSON.stringify(['ok', 5, '', null, 'x'.repeat(200)]));
    expect(idStore('t:c').get()).toEqual(['ok']);
  });

  it('falls back to memory when storage refuses writes', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const s = idStore('t:d');
    s.add('1');
    expect(s.get()).toEqual(['1']);
  });

  it('namespaces by store scope', () => {
    expect(storeKey('wishlist')).toBe('hk:wishlist');
    expect(storeKey('wishlist', 'shop')).toBe('hk:wishlist:shop');
  });
});
