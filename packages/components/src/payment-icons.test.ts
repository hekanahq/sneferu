import { describe, it, expect } from 'vitest';
import type { TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry } from './index';

const tag = createDefaultRegistry().get('hk-payment-icons')!;
const ctx = (locale: 'ar' | 'en', data: Record<string, unknown> = {}): TagRenderContext => ({
  id: 'p1', css: () => {}, controller: () => {}, data, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => k, url: (p) => p, renderChildren: () => '',
});

describe('hk-payment-icons', () => {
  it('prints cash on delivery first, from the prop or from store.payment_methods', () => {
    const a = tag.render({ methods: ['card', 'cod'] }, ctx('en'));
    expect(a).toContain('<li data-method="cod">Cash on delivery</li><li data-method="card">Bank card</li>');
    const b = tag.render({}, ctx('ar', { store: { payment_methods: [{ id: 'fawry', label: 'Fawry' }, { id: 'cod', label: 'x' }] } }));
    expect(b).toContain('<li data-method="cod">الدفع عند الاستلام</li><li data-method="fawry">فوري</li>');
    expect(b).toContain('aria-label="طرق الدفع"');
  });
  it('escapes host labels and prints nothing when there are no methods', () => {
    expect(tag.render({ methods: [{ id: 'valu', label: '<img src=x onerror=1>' }] }, ctx('en'))).toContain('&lt;img src=x onerror=1&gt;');
    expect(tag.render({}, ctx('en'))).toBe('');
  });
});
