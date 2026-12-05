import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { formatDiagnostic } from '@hekana/sneferu-core';
import { renderPage, type ArtifactLike, type PageNode, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();

const schemes = {
  light: { label: { en: 'Light', ar: 'فاتح' }, background: '#FFFFFF', text: '#111827', accent: '#B45309', button: '#B45309', buttonText: '#FFFFFF', border: '#E5E7EB' },
  dusk: { label: { en: 'Dusk', ar: 'غروب' }, background: 'linear-gradient(135deg, #1F2937, #111827)', text: '#F9FAFB' },
};
const manifest = (colorSchemes: unknown) => ({
  id: 'schemes-demo', name: 'Schemes', version: '1.0.0', author: 'Hekana', description: 'Colour schemes', category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111827', secondary: '#1F2937', accent: '#B45309', background: '#FFFFFF', text: '#111827' }, ...(colorSchemes === undefined ? {} : { colorSchemes }) },
});
const SECTION = `<hk-section scheme="{{ section.settings.scheme }}" padding-y="0"><p class="t">{{ section.settings.title }}</p></hk-section>
<hk-schema>{"name":"Band","version":1,"settings":{"title":{"type":"text","label":"Title","default":"Hi"},"scheme":{"type":"color_scheme","label":"Colour scheme","default":"light"}}}</hk-schema>`;
const files = (colorSchemes: unknown, section = SECTION): ThemeFile[] => [
  f('theme.json', JSON.stringify(manifest(colorSchemes))),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"band"}]}</hk-schema>'),
  f('sections/band.sneferu', section), f('locales/ar.json', '{}'), f('locales/en.json', '{}'),
];
const build = (colorSchemes: unknown, section?: string) => {
  const r = compileTheme(files(colorSchemes, section), registry, { defaults: false });
  return { artifact: r.artifact, out: r.diagnostics.map(formatDiagnostic) };
};
const ctx = (locale: 'ar' | 'en', settings: Record<string, unknown> = {}): RenderContext => ({
  locale, dir: locale === 'ar' ? 'rtl' : 'ltr', currency: 'EGP', store: { name: 'S' }, settings, data: {}, collections: {}, products: {},
  translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r),
});
const band = (props: Record<string, unknown>): PageNode => ({ id: 's1', type: 'band', props });
const render = (artifact: unknown, locale: 'ar' | 'en', props: Record<string, unknown>, settings?: Record<string, unknown>) =>
  renderPage(artifact as ArtifactLike, { template: 'index', ctx: ctx(locale, settings), registry, sections: [band(props)] });

describe('colour schemes', () => {
  const { artifact, out } = build(schemes);

  it('compile, and the scheme setting lists the theme schemes with their labels', () => {
    expect(out).toEqual([]);
    const s = artifact!.sections.band!.schema.settings.scheme!;
    expect(s.options).toEqual(['light', 'dusk']);
    expect(s.optionLabels!.dusk).toEqual({ en: 'Dusk', ar: 'غروب' });
    const theme = (artifact!.manifest as unknown as { settings: Record<string, { type: string }> }).settings;
    expect(theme.token_color_schemes!.type).toBe('color_scheme_group');
  });

  for (const locale of ['ar', 'en'] as const) {
    it(`${locale}: a section takes the class of its scheme and the page carries the scheme CSS, a gradient included`, () => {
      const r = render(artifact, locale, { scheme: 'dusk' });
      expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
      expect(r.html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`);
      expect(r.html).toMatch(/<section class="sn-[a-z0-9-]+ hk-scheme-dusk">/);
      expect(r.tokenCss).toContain('[data-hk-theme="schemes-demo"] .hk-scheme-light{');
      expect(r.tokenCss).toContain('[data-hk-theme="schemes-demo"] .hk-scheme-dusk{');
      expect(r.tokenCss).toContain(':where([data-hk-theme="schemes-demo"] .hk-scheme-dusk){background:linear-gradient(135deg, #1F2937, #111827);color:#F9FAFB}');
    });
  }

  it('an id that is not a scheme falls back to the default', () => {
    expect(render(artifact, 'en', { scheme: 'ghost' }).html).toContain('hk-scheme-light');
  });

  it('the merchant can edit a scheme in the editor; an unreadable edit is ignored', () => {
    const edited = render(artifact, 'en', {}, { token_color_schemes: { light: { background: '#FFF8E1' } } });
    expect(edited.tokenCss).toContain('.hk-scheme-light{--hk-scheme-background:#FFF8E1');
    const bad = render(artifact, 'en', {}, { token_color_schemes: { light: { background: '#111827' } } });
    expect(bad.tokenCss).toContain('.hk-scheme-light{--hk-scheme-background:#FFFFFF');
  });

  it('a theme without schemes renders as before', () => {
    const plain = build(undefined, '<p>{{ section.settings.title }}</p><hk-schema>{"name":"Band","version":1,"settings":{"title":{"type":"text","label":"T","default":"Hi"}}}</hk-schema>');
    expect(plain.out).toEqual([]);
    expect(render(plain.artifact, 'ar', {}).tokenCss).not.toContain('hk-scheme');
    expect((plain.artifact!.manifest as unknown as { settings: object }).settings).not.toHaveProperty('token_color_schemes');
  });
});

describe('colour scheme compile errors', () => {
  it('a color_scheme setting with no schemes in the theme', () => {
    expect(build(undefined).out).toEqual(["sections/band.sneferu error SN3097 sections/band.sneferu: setting 'scheme': a color_scheme setting needs tokens.colorSchemes in theme.json, and it has none"]);
  });
  it('a default that is not a scheme', () => {
    const s = SECTION.replace('"default":"light"', '"default":"neon"');
    expect(build(schemes, s).out).toEqual(["sections/band.sneferu error SN3097 sections/band.sneferu: setting 'scheme': default 'neon' is not a colour scheme (light, dusk)"]);
  });
  it('a scheme with unreadable text stops the compile and names the file and path', () => {
    const r = build({ light: { ...schemes.light, text: '#DDDDDD' } });
    expect(r.artifact).toBeUndefined();
    expect(r.out[0]).toMatch(/^theme\.json error SN3096 theme\.json: tokens\.colorSchemes\.light\.text: text #DDDDDD on background has a contrast of 1\.4:1/);
  });
  it('low but passable contrast is only a warning', () => {
    const r = build({ light: { ...schemes.light, text: '#888888' } });
    expect(r.artifact).toBeDefined();
    expect(r.out.join('\n')).toContain('warning SN3096');
  });
  it('a bad gradient', () => {
    expect(build({ light: { ...schemes.light, background: 'linear-gradient(to right, #fff, #000)' } }).out[0]).toContain('tokens.colorSchemes.light.background');
  });
});
