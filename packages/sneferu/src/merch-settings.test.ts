import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { formatDiagnostic } from '@hekana/sneferu-core';
import { pageDependencies, renderPage, type ArtifactLike, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();
const L = { ar: 'ع', en: 'E' };

const SCHEMA = {
  name: { ar: 'رف', en: 'Shelf' }, version: 1,
  settings: {
    picks: { type: 'product_list', label: L, max: 3, info: { ar: 'اختر حتى ٣', en: 'Pick up to 3' }, unit: 'pcs' },
    shelves: { type: 'collection_list', label: L },
    about: { type: 'page', label: L, default: 'about' },
    layout: { type: 'radio', label: L, options: ['grid', 'list'], default: 'grid', placeholder: { ar: 'ش', en: 'S' } },
    note: { type: 'inline_richtext', label: L, default: 'Hi <b>there</b>' },
  },
};
const BODY = '<ul class="p">{% for p in products(section.settings.picks) %}<li>{{ p.title }}</li>{% endfor %}</ul>'
  + '<ul class="c">{% for c in collections(section.settings.shelves) %}<li>{{ c.title }}|{{ c.handle }}</li>{% endfor %}</ul>'
  + '<div class="pg">{{ page(section.settings.about).title }}</div><i class="l">{{ section.settings.layout }}</i><hk-rich-text html="{{ section.settings.note }}" />';
const theme = (body = BODY, schema: unknown = SCHEMA): ThemeFile[] => [
  f('theme.json', JSON.stringify({
    id: 'merch', name: 'Merch', version: '1.0.0', author: 'Hekana', description: 'Theme', category: 'general', engine: 'hk2', engineCompatibility: '^2.0.0',
    defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
    tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#B45309', background: '#FFFFFF', text: '#111111' } },
  })),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"shelf"}]}</hk-schema>'),
  f('sections/shelf.sneferu', `${body}<hk-schema>${JSON.stringify(schema)}</hk-schema>`),
  f('locales/ar.json', '{}'), f('locales/en.json', '{}'),
];
const product = (h: string, ar: string, en: string) => ({ handle: h, title: { ar, en } });
const ctx = (locale: 'ar' | 'en'): RenderContext => {
  const pick = (a: string, e: string) => (locale === 'ar' ? a : e);
  return {
    locale, dir: locale === 'ar' ? 'rtl' : 'ltr', currency: 'EGP', store: { name: 'S' }, settings: {}, data: {},
    collections: { shoes: { title: pick('أحذية', 'Shoes'), products: [] }, bags: { title: pick('شنط', 'Bags'), products: [] } },
    products: Object.fromEntries([product('a', 'ا', 'A'), product('b', 'ب', 'B'), product('c', 'ج', 'C'), product('d', 'د', 'D')].map((p) => [p.handle, { ...p, title: p.title[locale] }])),
    pages: { about: { handle: 'about', title: pick('من نحن', 'About us'), body_html: '', url: '/pages/about' } },
    translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r), url: (p) => (locale === 'en' ? `/en${p}` : p),
  };
};
const build = (body?: string, schema?: unknown) => {
  const r = compileTheme(theme(body, schema), registry, { defaults: false });
  return { artifact: r.artifact as unknown as ArtifactLike, diagnostics: r.diagnostics.map(formatDiagnostic) };
};
const render = (locale: 'ar' | 'en', props: Record<string, unknown>) => {
  const { artifact, diagnostics } = build();
  expect(diagnostics).toEqual([]);
  return renderPage(artifact, { template: 'index', ctx: ctx(locale), registry, sections: [{ id: 's1', type: 'shelf', props }] });
};

describe('merchandising settings in a theme', () => {
  for (const locale of ['ar', 'en'] as const) {
    it(`${locale}: lists keep the merchant's order, skip missing items and honour max`, () => {
      const r = render(locale, { picks: ['c', 'zzz', 'a', 'b', 'd'], shelves: ['bags', 'nope', 'shoes'], about: 'about', layout: 'list', note: 'Free <b>delivery</b><script>x</script>' });
      expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
      const t = (a: string, e: string) => (locale === 'ar' ? a : e);
      expect(r.html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`);
      expect(r.html).toContain(`<ul class="p"><li>${t('ج', 'C')}</li><li>${t('ا', 'A')}</li></ul>`);
      expect(r.html).toContain(`<ul class="c"><li>${t('شنط', 'Bags')}|bags</li><li>${t('أحذية', 'Shoes')}|shoes</li></ul>`);
      expect(r.html).toContain(`<div class="pg">${t('من نحن', 'About us')}</div>`);
      expect(r.html).toContain('<i class="l">list</i>');
      expect(r.html).toContain('Free <b>delivery</b>');
      expect(r.html).not.toContain('<script>');
    });
  }
  it('falls back to defaults, and a bad radio value to the default', () => {
    const r = render('en', { layout: 'masonry' });
    expect(r.html).toContain('<ul class="p"></ul>');
    expect(r.html).toContain('<div class="pg">About us</div><i class="l">grid</i>');
    expect(r.html).toContain('Hi <b>there</b>');
  });
  it('preloads the handles of list and page settings, with caps', () => {
    const { artifact } = build();
    const deps = pageDependencies(artifact, { template: 'index', sections: [{ id: 's1', type: 'shelf', props: { picks: ['a', 'b', 'Bad Handle', 'c'], shelves: ['bags', 'shoes'], about: 'about' } }] });
    expect(deps.products).toEqual(['a', 'b', 'c']);
    expect(deps.collections).toEqual(['bags', 'shoes']);
    expect(deps.pages).toEqual(['about']);
    const many = Array.from({ length: 90 }, (_, i) => `p${i}`);
    const wide = pageDependencies(artifact, { template: 'index', sections: [{ id: 's1', type: 'shelf', props: { picks: many, shelves: many } }] });
    expect(wide.products).toHaveLength(3);
    expect(wide.collections).toHaveLength(25);
  });
  it('the default of a list setting is preloaded when nothing is stored', () => {
    const { artifact } = build(BODY, { ...SCHEMA, settings: { ...SCHEMA.settings, picks: { type: 'product_list', label: L, default: ['x', 'y'] } } });
    expect(pageDependencies(artifact, { template: 'index', sections: [{ id: 's1', type: 'shelf', props: {} }] }).products).toEqual(['x', 'y']);
  });
  it('compile errors name the setting: wrong setting type for a lookup, bad info, bad radio, bad list default', () => {
    expect(build('{% for p in products(section.settings.about) %}x{% endfor %}').diagnostics.join('\n')).toMatch(/SN2012.*must be of type product_list/);
    expect(build('x', { ...SCHEMA, settings: { a: { type: 'text', label: L, info: 'plain' } } }).diagnostics.join('\n')).toMatch(/SN3075.*info must be/);
    expect(build('x', { ...SCHEMA, settings: { a: { type: 'text', label: L, unit: 'a very long unit' } } }).diagnostics.join('\n')).toMatch(/SN3075.*unit/);
    expect(build('x', { ...SCHEMA, settings: { a: { type: 'radio', label: L, options: ['one'] } } }).diagnostics.join('\n')).toMatch(/SN3076.*radio/);
    expect(build('x', { ...SCHEMA, settings: { a: { type: 'product_list', label: L, default: ['Not A Handle'] } } }).diagnostics.join('\n')).toMatch(/SN3076.*default/);
    expect(build('x', { ...SCHEMA, settings: { a: { type: 'product_list', label: L, max: 51 } } }).diagnostics.join('\n')).toMatch(/SN3076.*max/);
  });
  it('collections() with no argument still lists the categories; a literal list is refused', () => {
    expect(build('{% for c in collections() %}x{% endfor %}').diagnostics).toEqual([]);
    expect(build("{% for c in products('a') %}x{% endfor %}").diagnostics.join('\n')).toMatch(/product_list/);
  });
});
