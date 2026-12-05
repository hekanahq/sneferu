import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { formatDiagnostic } from '@hekana/sneferu-core';
import { renderPage, type ArtifactLike, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();

const manifest = {
  id: 'layout-demo', name: 'Layout', version: '1.0.0', author: 'Hekana', description: 'Layout primitives', category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111827', secondary: '#1F2937', accent: '#B45309', background: '#FFFFFF', text: '#111827' } },
};

const GOOD = `<hk-section>
  <hk-columns ratio="1:2" gap="spacing.4" reverse-on-mobile="true" align="center"><div>a</div><div>b</div></hk-columns>
  <hk-grid columns="4" tablet-columns="2" mobile-columns="1" gap="spacing.3">
    <hk-cell span="2" mobile-span="full"><p>wide</p></hk-cell><hk-cell><p>x</p></hk-cell>
  </hk-grid>
  <hk-stack gap="spacing.2" align="start"><p>1</p><p>2</p></hk-stack>
  <hk-cluster gap="spacing.2" justify="between" mobile-justify="center"><p>1</p><p>2</p></hk-cluster>
</hk-section>`;

const compile = (body: string) => compileTheme([
  f('theme.json', JSON.stringify(manifest)),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"demo"}]}</hk-schema>'),
  f('sections/demo.sneferu', `${body}<hk-schema>{"name":"Demo","version":1,"settings":{}}</hk-schema>`),
  f('locales/ar.json', '{}'), f('locales/en.json', '{}'),
], registry, { defaults: false });

const ctx = (locale: 'ar' | 'en'): RenderContext => ({
  locale, dir: locale === 'ar' ? 'rtl' : 'ltr', currency: 'EGP', store: { name: 'Store' }, settings: {}, data: {}, collections: {}, products: {},
  translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r),
});

describe('layout primitives in a theme', () => {
  const { artifact, diagnostics } = compile(GOOD);
  it('compiles clean', () => expect(diagnostics.map(formatDiagnostic)).toEqual([]));

  for (const locale of ['ar', 'en'] as const) {
    it(`renders the same logical CSS (${locale === 'ar' ? 'RTL' : 'LTR'})`, () => {
      const r = renderPage(artifact as unknown as ArtifactLike, { template: 'index', ctx: ctx(locale), registry, sections: [{ id: 's1', type: 'demo', props: {} }] });
      expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
      expect(r.html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`);
      expect(r.html).toContain('sn-columns');
      expect(r.css).toContain('grid-template-columns:minmax(0,1fr) minmax(0,2fr)');
      expect(r.css).toContain('{gap:var(--hk-space-4,24px)}');
      expect(r.css).toContain('display:flex;flex-direction:column-reverse');
      expect(r.css).toContain('grid-column:span 2/span 2');
      expect(r.css).toContain('grid-column:1/-1');
      expect(r.css).toContain('justify-content:space-between');
      expect(r.css).toContain('@media (max-width:639px)');
      expect(r.css).not.toMatch(/(?:^|[;{])(?:left|right|margin-left|margin-right|padding-left|padding-right):/);
      expect(r.css.replace(/\s+/g, '')).toMatchSnapshot();
    });
  }
});

describe('layout diagnostics', () => {
  const codes = (body: string) => compile(body).diagnostics.filter((d) => d.code === 'SN3072').map(formatDiagnostic);
  it('SN3072 for a ratio that does not fit the column count', () => {
    expect(codes('<hk-columns columns="3" ratio="1:2"><i>a</i></hk-columns>')[0]).toContain('has 2 columns');
  });
  it('SN3072 for an unknown alignment, a span out of range, a bad column count', () => {
    expect(codes('<hk-cluster align="middle"><i>a</i></hk-cluster>')).toHaveLength(1);
    expect(codes('<hk-grid columns="13"><hk-cell span="20"><i>a</i></hk-cell></hk-grid>')).toHaveLength(2);
  });
  it('dynamic values are not checked at compile time', () => {
    expect(codes('<hk-columns columns="{{ section.settings.n }}"><i>a</i></hk-columns>')).toEqual([]);
  });
});
