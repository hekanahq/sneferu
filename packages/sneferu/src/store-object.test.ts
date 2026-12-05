import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { renderPage } from '@hekana/sneferu-runtime';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { sampleContext } from './sample-data';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const manifest = {
  id: 'storeobj', name: 'Store', version: '1.0.0', author: 'Hekana', description: 'Theme', category: 'general', engine: 'hk2', engineCompatibility: '^2.0.0',
  defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#B45309', background: '#FFFFFF', text: '#111111' } },
};
const index = `<footer>{% if store.phone %}<a class="tel" href="{{ store.phone_url }}">{{ store.phone }}</a>{% endif %}`
  + `{% if store.whatsapp %}<a class="wa" href="{{ store.whatsapp_url }}">wa</a>{% endif %}{% if store.email %}<a class="mail" href="{{ store.email_url }}">{{ store.email }}</a>{% endif %}`
  + `{% if store.address %}<address>{{ store.address }}</address>{% endif %}`
  + `{% for p in store.policies %}<a class="pol" href="{{ p.url }}">{{ p.title }}</a>{% endfor %}`
  + `{% for s in store.social %}<a class="soc" href="{{ s.url }}">{{ s.network }}</a>{% endfor %}<hk-payment-icons /></footer>`;
const theme = (): ThemeFile[] => [
  f('theme.json', JSON.stringify(manifest)),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', index),
  f('locales/ar.json', '{}'),
  f('locales/en.json', '{}'),
];
const registry = createDefaultRegistry();
const render = (locale: 'ar' | 'en', store?: Record<string, unknown>) => {
  const { artifact, diagnostics } = compileTheme(theme(), registry);
  expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  const base = sampleContext(locale, artifact!.locales, 'ar');
  const r = renderPage(artifact!, { template: 'index', ctx: store ? { ...base, store } : base, registry });
  expect(r.diagnostics).toEqual([]);
  return r.html;
};

describe('store object in templates', () => {
  it('RTL: contact links, policies, social and payment methods with cash on delivery first', () => {
    const html = render('ar');
    expect(html).toContain('<a class="tel" href="tel:01000000000">01000000000</a>');
    expect(html).toContain('<a class="wa" href="https://wa.me/201000000000">');
    expect(html).toContain('href="mailto:hello@example.com"');
    expect(html).toContain('<address>١٢ شارع التحرير، القاهرة</address>');
    expect(html).toContain('<a class="pol" href="/policy/return">سياسة الإرجاع</a>');
    expect(html).toContain('<a class="soc" href="https://instagram.com/example">instagram</a>');
    expect(html).toMatch(/<ul class="sn-[^"]+ sn-payment-icons" aria-label="طرق الدفع"><li data-method="cod">الدفع عند الاستلام<\/li><li data-method="card">بطاقة بنكية<\/li>/);
  });
  it('LTR: same data in English with the /en prefix', () => {
    const html = render('en');
    expect(html).toContain('<a class="pol" href="/en/policy/return">Return policy</a>');
    expect(html).toMatch(/aria-label="Payment methods"><li data-method="cod">Cash on delivery<\/li><li data-method="card">Bank card<\/li><li data-method="fawry">Fawry<\/li><li data-method="instapay">InstaPay<\/li>/);
  });
  it('a store with nothing public prints none of it', () => {
    const html = render('en', { name: 'Bare' });
    expect(html).not.toMatch(/class="(tel|wa|mail|pol|soc)"|<address>|sn-payment-icons/);
  });
  it('hostile host values never become links', () => {
    const html = render('en', { name: 'X', phone: 'javascript:alert(1)', email: 'a@b.com"onmouseover="x', social: [{ network: 'x', url: 'javascript:alert(1)' }], policies: [{ handle: 'a', title: 'A', url: 'data:text/html,x' }] });
    expect(html).not.toMatch(/javascript:|data:text|onmouseover/);
  });
});
