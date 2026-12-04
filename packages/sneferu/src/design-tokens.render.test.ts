import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { formatDiagnostic } from '@hekana/sneferu-core';
import { renderPage, themeTokenCss, type ArtifactLike, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();

const manifest = (tokens: Record<string, unknown>) => ({
  id: 'tokens-demo', name: 'Tokens', version: '1.0.0', author: 'Hekana', description: 'Design token demo', category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111827', secondary: '#1F2937', accent: '#B45309', background: '#FFFFFF', text: '#111827' }, ...tokens },
});

const files = (tokens: Record<string, unknown>, section: string): ThemeFile[] => [
  f('theme.json', JSON.stringify(manifest(tokens))),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"demo"}]}</hk-schema>'),
  f('sections/demo.sneferu', `${section}<hk-schema>{"name":"Demo","version":1,"settings":{}}</hk-schema>`),
  f('locales/ar.json', '{}'), f('locales/en.json', '{}'),
];

const build = (tokens: Record<string, unknown>, section: string) => {
  const { artifact, diagnostics } = compileTheme(files(tokens, section), registry, { defaults: false });
  return { artifact, diagnostics: diagnostics.map(formatDiagnostic) };
};

const ctx = (locale: 'ar' | 'en', settings: Record<string, unknown> = {}): RenderContext => ({
  locale, dir: locale === 'ar' ? 'rtl' : 'ltr', currency: 'EGP', store: { name: 'Store' }, settings, data: {}, collections: {}, products: {},
  translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r),
});

const render = (artifact: unknown, locale: 'ar' | 'en', settings?: Record<string, unknown>) =>
  renderPage(artifact as ArtifactLike, { template: 'index', ctx: ctx(locale, settings), registry });

describe('token() in templates', () => {
  const section = `<hk-stack gap="{{ token('spacing.4') }}"><hk-text text="{{ token('typography.sizes.lg') }}" /></hk-stack><p class="x">{{ token('buttons.primary.radius') }}</p>`;
  const tokens = { spacing: { '4': '30px' }, buttons: { primary: { radius: '999px' } } };

  it('compiles with no diagnostics', () => {
    const { artifact, diagnostics } = build(tokens, section);
    expect(diagnostics).toEqual([]);
    expect(artifact).toBeDefined();
  });

  for (const locale of ['ar', 'en'] as const) {
    it(`${locale}: renders the var() with its default as the fallback`, () => {
      const { artifact } = build(tokens, section);
      const r = render(artifact, locale);
      expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
      expect(r.html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`);
      expect(r.html).toContain('<p class="x">var(--hk-btn-primary-radius,8px)</p>');
      expect(r.html).toContain('var(--hk-font-size-lg,18px)');
      expect(r.css).toContain('{gap:var(--hk-space-4,24px)}');
    });
  }

  it('rejects a path that is not a token, with the file, line and a suggestion', () => {
    const { diagnostics } = build({}, `<p>{{ token('spacing.44') }}</p>`);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatch(/^sections\/demo\.sneferu:\d+:\d+ error SN3063 token\("spacing\.44"\): not a token; did you mean 'spacing\.4'\?$/);
  });

  it('accepts a theme custom key', () => {
    expect(build({ spacing: { huge: '200px' } }, `<p>{{ token('spacing.huge') }}</p>`).diagnostics).toEqual([]);
  });

  it('rejects a call with no argument', () => {
    expect(build({}, `<p>{{ token() }}</p>`).diagnostics.join('\n')).toContain('SN3063');
  });
});

describe('the token CSS of a rendered page', () => {
  const tokens = {
    spacing: { '3': '20px' }, shadows: { md: '0 2px 8px rgba(0,0,0,.2)' },
    breakpoints: { mobile: 480, tablet: 900, desktop: 1440 },
    buttons: { primary: { radius: '999px', case: 'uppercase' } }, cards: { border: 'thin', shadow: 'md', imageRatio: '4/3' },
  };
  const { artifact } = build(tokens, '<p>x</p>');

  it('is the same in RTL and LTR, scoped to the theme', () => {
    const ar = render(artifact, 'ar').tokenCss;
    const en = render(artifact, 'en').tokenCss;
    expect(ar).toBe(en);
    expect(ar.startsWith('[data-hk-theme="tokens-demo"]{')).toBe(true);
    for (const d of [
      '--hk-space-3:20px', '--hk-shadow-md:0 2px 8px rgba(0,0,0,.2)', '--hk-bp-mobile:480px', '--hk-bp-tablet:900px', '--hk-bp-desktop:1440px',
      '--hk-btn-primary-radius:999px', '--hk-btn-primary-transform:uppercase', '--hk-card-shadow:var(--hk-shadow-md)', '--hk-card-image-ratio:4 / 3',
      '--hk-card-border:var(--hk-border-width-thin,1px) var(--hk-border-style,solid) var(--hk-border-color,#E5E7EB)',
    ]) expect(ar, d).toContain(d);
  });

  it('a theme that declares no design tokens emits none of them', () => {
    const css = themeTokenCss({ id: 'plain', tokens: { colors: { primary: '#111827' } } });
    expect(css).not.toMatch(/--hk-(space-7|font-|shadow-|bp-|btn-|card-|container-)/);
  });

  it('a stored editor setting changes the output', () => {
    expect(render(artifact, 'ar', { token_space_3: 32 }).tokenCss).toContain('--hk-space-3:32px');
  });

  it('the rendered section CSS uses the theme breakpoints', () => {
    const { artifact: a } = build(tokens, '<hk-stack direction="row" tablet-direction="column" mobile-direction="column"><p>x</p></hk-stack>');
    const r = render(a, 'en');
    expect(r.css).toContain('@media (max-width:899px)');
    expect(r.css).toContain('@media (max-width:479px)');
    expect(r.css).not.toContain('@media (max-width:1023px)');
  });

  it('keeps the default breakpoints when the theme sets none', () => {
    const { artifact: a } = build({}, '<hk-stack direction="row" tablet-direction="column"><p>x</p></hk-stack>');
    expect(render(a, 'ar').css).toContain('@media (max-width:1023px)');
  });
});

describe('theme.json errors', () => {
  it('reports each invalid token with the file and path, and does not compile', () => {
    const { artifact, diagnostics } = build({ spacing: { '2': 'big' }, buttons: { ghost: {} }, breakpoints: { mobile: 1100 } }, '<p>x</p>');
    expect(artifact).toBeUndefined();
    expect(diagnostics).toEqual([
      'theme.json error SN3061 theme.json: tokens.spacing.2: "big" is not valid; expected a length such as "16px", "1rem", "0" or a number of px',
      'theme.json error SN3062 theme.json: tokens.breakpoints: must grow: mobile (1100) < tablet (1024) < desktop (1280)',
      'theme.json error SN3060 theme.json: tokens.buttons.ghost: is not a valid key; use primary, secondary, outline, link',
    ]);
  });

  it('exposes the tokens to the editor with Arabic and English labels', () => {
    const { artifact } = build({}, '<p>x</p>');
    const s = (artifact!.manifest as { settings: Record<string, { label: { ar: string; en: string }; group: string }> }).settings;
    expect(s.token_space_4!.label).toEqual({ ar: 'المسافة 4', en: 'Space 4' });
    expect(s.token_btn_primary_radius!.label.en).toBe('Button primary radius');
    expect(s.token_card_shadow!.group).toBe('cards');
  });
});
