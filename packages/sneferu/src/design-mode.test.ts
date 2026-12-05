import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { renderPage } from '@hekana/sneferu-runtime';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { sampleContext } from './sample-data';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();
const files = (): ThemeFile[] => [
  f('theme.json', JSON.stringify({
    id: 'design-mode', name: 'DM', version: '1.0.0', author: 'Hekana', description: 'Theme', category: 'general', engine: 'hk2', engineCompatibility: '^2.0.0',
    defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
    tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#B45309', background: '#FFFFFF', text: '#111111' } },
  })),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<p class="m">{% if request.design_mode %}design{% else %}live{% endif %}|{% if request.visual_preview_mode %}thumb{% else %}full{% endif %}</p>'),
  f('locales/ar.json', '{}'), f('locales/en.json', '{}'),
];
const render = (locale: 'ar' | 'en', extra: Record<string, unknown> = {}) => {
  const { artifact, diagnostics } = compileTheme(files(), registry, { defaults: false });
  expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  return renderPage(artifact!, { template: 'index', ctx: sampleContext(locale, artifact!.locales, 'ar'), registry, ...extra }).html;
};

describe('request.design_mode and request.visual_preview_mode', () => {
  for (const locale of ['ar', 'en'] as const) {
    it(`${locale}: false on every ordinary render, whatever the host data holds`, () => {
      expect(render(locale)).toContain('<p class="m">live|full</p>');
      expect(render(locale, { request: { path: '/', design_mode: true, visual_preview_mode: true }, scope: { request: { design_mode: true } } })).toContain('live|full');
      expect(render(locale, { designMode: 'yes', visualPreviewMode: 1 })).toContain('live|full');
    });
    it(`${locale}: true only when the host asks for the editor`, () => {
      expect(render(locale, { designMode: true })).toContain('design|full');
      expect(render(locale, { designMode: true, visualPreviewMode: true })).toContain('design|thumb');
      expect(render(locale, { visualPreviewMode: true })).toContain('live|thumb');
    });
  }
});
