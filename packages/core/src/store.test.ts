import { describe, it, expect } from 'vitest';
import { normalizeStore, paymentMethods, phoneHref, whatsappHref } from './store';

describe('store object', () => {
  it('builds tel, wa.me and mailto links from plain values', () => {
    const s = normalizeStore({ name: 'X', phone: '01012345678', whatsapp: '01012345678', email: 'a@b.com' }, 'ar');
    expect(s.phone_url).toBe('tel:01012345678');
    expect(s.whatsapp_url).toBe('https://wa.me/201012345678');
    expect(s.email_url).toBe('mailto:a@b.com');
  });
  it('drops anything that is not a number or an email', () => {
    expect(phoneHref('javascript:alert(1)')).toBe('');
    expect(phoneHref('123')).toBe('');
    expect(whatsappHref('https://evil.example')).toBe('');
    const s = normalizeStore({ email: 'x"><script>@a.com', phone: 'call me', whatsapp: 'abc' }, 'en');
    expect([s.email, s.phone, s.whatsapp, s.email_url, s.phone_url, s.whatsapp_url]).toEqual(['', '', '', '', '', '']);
  });
  it('keeps only https social links and site or https policy links', () => {
    const s = normalizeStore({
      social: [{ network: 'Instagram', url: 'https://instagram.com/x' }, { network: 'x', url: 'javascript:1' }, { network: 'tiktok', url: 'http://tiktok.com/x' }, { network: 'bad net', url: 'https://a.com' }, 'nope'],
      policies: [{ handle: 'return', title: 'Returns', url: '/policy/return' }, { handle: 'terms', title: 'T', url: '//evil.com' }, { handle: 'privacy', title: '', url: '/p' }, { handle: 'ok', title: 'Ok', url: 'javascript:x' }],
    }, 'en');
    expect(s.social).toEqual([{ network: 'instagram', url: 'https://instagram.com/x' }]);
    expect(s.policies).toEqual([{ handle: 'return', title: 'Returns', url: '/policy/return' }]);
  });
  it('is empty, not undefined, when the host gives nothing', () => {
    const s = normalizeStore(undefined, 'ar');
    expect(s).toMatchObject({ name: '', email: '', phone: '', whatsapp: '', address: '', social: [], policies: [], payment_methods: [] });
  });
  it('lists cash on delivery first, labelled in the page language', () => {
    expect(paymentMethods(['card', 'fawry', 'cod', 'card'], 'en')).toEqual([
      { id: 'cod', label: 'Cash on delivery' }, { id: 'card', label: 'Bank card' }, { id: 'fawry', label: 'Fawry' },
    ]);
    expect(paymentMethods(['cod', 'instapay'], 'ar').map((m) => m.label)).toEqual(['الدفع عند الاستلام', 'إنستاباي']);
  });
  it('needs a label from the host for an unknown method, and rejects odd ids', () => {
    expect(paymentMethods([{ id: 'mystery' }, { id: 'valu', label: 'valU' }, { id: '<b>', label: 'x' }], 'en')).toEqual([{ id: 'valu', label: 'valU' }]);
  });
});
