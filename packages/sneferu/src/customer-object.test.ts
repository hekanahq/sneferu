import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { renderPage } from '@hekana/sneferu-runtime';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { sampleContext } from './sample-data';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const manifest = {
  id: 'cust', name: 'Cust', version: '1.0.0', author: 'Hekana', description: 'Theme', category: 'general', engine: 'hk2', engineCompatibility: '^2.0.0',
  defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#B45309', background: '#FFFFFF', text: '#111111' } },
};
const index = '<p class="direct">{% if customer.logged_in %}in:{{ customer.first_name }}{% else %}out{% endif %}</p>'
  + '<hk-customer><hk-part name="out"><a href="/account/login">{{ t(\'sign_in\') }}</a></hk-part><hk-part name="in">{{ t(\'hi\') }} <hk-customer-name fallback="friend" /></hk-part></hk-customer>';
const theme = (): ThemeFile[] => [
  f('theme.json', JSON.stringify(manifest)),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', index),
  f('locales/ar.json', JSON.stringify({ sign_in: 'تسجيل الدخول', hi: 'أهلاً' })),
  f('locales/en.json', JSON.stringify({ sign_in: 'Sign in', hi: 'Hi' })),
];
const registry = createDefaultRegistry();
const render = (locale: 'ar' | 'en', hostile = false) => {
  const { artifact, diagnostics } = compileTheme(theme(), registry);
  expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  const ctx = { ...sampleContext(locale, artifact!.locales, 'ar'), ...(hostile ? { customer: { logged_in: true, first_name: 'Mona', email: 'mona@example.com' } } : {}) };
  const scope = hostile ? { customer: { logged_in: true, first_name: 'Mona' } } : undefined;
  const r = renderPage(artifact!, { template: 'index', ctx, registry, ...(scope ? { scope } : {}) });
  expect(r.diagnostics).toEqual([]);
  return r.html;
};

describe('customer object', () => {
  it('RTL: the server prints the signed-out state and a hidden signed-in part with no name', () => {
    const html = render('ar');
    expect(html).toContain('<p class="direct">out</p>');
    expect(html).toContain('data-hk-customer-state="out" style="display:contents"><a href="/account/login">تسجيل الدخول</a>');
    expect(html).toMatch(/data-hk-customer-state="in" style="display:contents" hidden>أهلاً <span [^>]*data-hk-customer-name[^>]*>friend<\/span>/);
  });
  it('LTR: same, in English', () => {
    const html = render('en');
    expect(html).toContain('Sign in</a>');
    expect(html).toContain('Hi <span');
  });
  it('no input from the host can put a name or an email into the shared HTML', () => {
    for (const locale of ['ar', 'en'] as const) {
      const html = render(locale, true);
      expect(html).not.toMatch(/Mona|mona@example\.com|in:/);
      expect(html).toContain('<p class="direct">out</p>');
    }
  });
});
