import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { formatDiagnostic } from '@hekana/sneferu-core';
import { renderPage, type ArtifactLike, type PageNode, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();

const manifest = (tokens: Record<string, unknown> = {}) => ({
  id: 'schemas-demo', name: 'Schemas', version: '1.0.0', author: 'Hekana', description: 'Schema features demo', category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111827', secondary: '#1F2937', accent: '#B45309', background: '#FFFFFF', text: '#111827' }, ...tokens },
  stylePresets: { 'dark-band': { label: { en: 'Dark band', ar: 'شريط داكن' }, settings: { title: 'Sale', gap: { base: 8 }, pad: { base: { top: 40, bottom: 40 } } } } },
});

const BOX = `<hk-section padding-y="0" padding="{{ section.settings.pad }}">
  <hk-stack gap="{{ section.settings.gap }}">
    <h2 class="t">{{ section.settings.title }}</h2>
    <p class="sub">{{ section.visible.sub }}</p>
    {% for b in section.blocks %}<hk-block of="{{ b }}" />{% endfor %}
  </hk-stack>
</hk-section>
<hk-schema>{
  "name": { "en": "Box", "ar": "صندوق" }, "version": 1, "stylePresets": ["dark-band"],
  "settingGroups": { "layout": { "label": { "en": "Layout", "ar": "التخطيط" }, "collapsed": true } },
  "blocks": { "allowed": ["panel"], "max": 4 },
  "settings": {
    "title": { "type": "text", "label": "Title", "default": "Hi" },
    "gap": { "type": "number", "label": "Gap", "min": 0, "max": 80, "default": { "base": 16 }, "responsive": true, "group": "layout" },
    "pad": { "type": "spacing", "label": "Padding", "default": { "top": 8, "end": 16, "bottom": 8, "start": 16 }, "responsive": true, "group": "layout" },
    "show_sub": { "type": "boolean", "label": "Show sub", "default": false },
    "sub": { "type": "text", "label": "Sub", "default": "", "visible_if": { "and": [{ "setting": "show_sub" }, { "not": { "setting": "title", "equals": "" } }] } }
  }
}</hk-schema>`;

const PANEL = `<div class="p">{{ block.settings.text }}{% for b in block.blocks %}<hk-block of="{{ b }}" />{% endfor %}</div>
<hk-schema>{
  "name": "Panel", "version": 1, "blocks": { "allowed": ["panel"], "max": 4 },
  "settings": {
    "text": { "type": "text", "label": "Text", "default": "" },
    "align": { "type": "alignment", "label": "Align", "default": "start", "responsive": true },
    "valign": { "type": "alignment", "label": "Vertical align", "axis": "block", "default": "start", "responsive": true }
  }
}</hk-schema>`;

const files = (tokens: Record<string, unknown> = {}): ThemeFile[] => [
  f('theme.json', JSON.stringify(manifest(tokens))),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"box"}]}</hk-schema>'),
  f('sections/box.sneferu', BOX), f('blocks/panel.sneferu', PANEL),
  f('locales/ar.json', '{}'), f('locales/en.json', '{}'),
];

const build = (tokens: Record<string, unknown> = {}) => compileTheme(files(tokens), registry, { defaults: false });

const ctx = (locale: 'ar' | 'en'): RenderContext => ({
  locale, dir: locale === 'ar' ? 'rtl' : 'ltr', currency: 'EGP', store: { name: 'Store' }, settings: {}, data: {}, collections: {}, products: {},
  translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r),
});

const panel = (id: string, props: Record<string, unknown>, children?: PageNode[]): PageNode => ({ id, type: 'panel', props, ...(children ? { children } : {}) });
const box = (props: Record<string, unknown>, children?: PageNode[]): PageNode => ({ id: 's1', type: 'box', props, ...(children ? { children } : {}) });

const render = (artifact: unknown, locale: 'ar' | 'en', sections: PageNode[]) =>
  renderPage(artifact as ArtifactLike, { template: 'index', ctx: ctx(locale), registry, sections });

describe('a theme with every schema feature', () => {
  const { artifact, diagnostics } = build();

  it('compiles with no diagnostics', () => {
    expect(diagnostics.map(formatDiagnostic)).toEqual([]);
    expect(artifact!.sections.box!.schema.settingGroups!.layout!.collapsed).toBe(true);
    expect(artifact!.sections.box!.schema.settings.style_preset).toBeDefined();
  });

  for (const locale of ['ar', 'en'] as const) {
    describe(locale === 'ar' ? 'right to left' : 'left to right', () => {
      it('writes responsive values and the spacing box as media-query CSS in logical properties', () => {
        const r = render(artifact, locale, [box({ gap: { base: 12, tablet: 8, desktop: 20, mobile: 4 }, pad: { base: { top: 4, end: 8, bottom: 4, start: 12 }, tablet: { start: 2 } } })]);
        expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
        expect(r.html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`);
        const rule = (re: RegExp) => (re.exec(r.css) ?? [''])[0];
        expect(rule(/\.sn-[a-z0-9-]+\{gap:12px\}/)).toBeTruthy();
        expect(r.css).toMatch(/@media \(min-width:1280px\)\{\.sn-[a-z0-9-]+\{gap:20px\}\}/);
        expect(r.css).toMatch(/@media \(max-width:1023px\)\{\.sn-[a-z0-9-]+\{gap:8px\}\}/);
        expect(r.css).toMatch(/@media \(max-width:639px\)\{\.sn-[a-z0-9-]+\{gap:4px\}\}/);
        expect(r.css).toMatch(/\{padding-block-start:4px;padding-inline-end:8px;padding-block-end:4px;padding-inline-start:12px\}/);
        expect(r.css).toMatch(/@media \(max-width:1023px\)\{\.sn-[a-z0-9-]+\{padding-inline-start:2px\}\}/);
        expect(r.css).not.toMatch(/padding-(left|right|top|bottom)/);
      });

      it('aligns a block in logical terms, per breakpoint, and nests blocks two levels', () => {
        const r = render(artifact, locale, [box({}, [panel('b1', { text: 'outer', align: 'center', valign: { base: 'start', desktop: 'end' } }, [panel('b2', { text: 'inner' })])])]);
        expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
        expect(r.html).toContain('data-hk-block="b1"');
        expect(r.html).toContain('data-hk-block="b2"');
        expect(r.html.indexOf('data-hk-block="b2"')).toBeGreaterThan(r.html.indexOf('data-hk-block="b1"'));
        expect(r.css).toContain('[data-hk-block="b1"]{display:flex;flex-direction:column;align-items:center;text-align:center}');
        expect(r.css).toContain('[data-hk-block="b1"]{align-self:flex-start;justify-content:flex-start}');
        expect(r.css).toContain('@media (min-width:1280px){[data-hk-block="b1"]{align-self:flex-end;justify-content:flex-end}}');
        expect(r.css).toContain('[data-hk-block="b2"]{display:flex;flex-direction:column;align-items:flex-start;text-align:start}');
        expect(r.css).not.toMatch(/(text-align|align-items|align-self):\s*(left|right|top|bottom)/);
      });

      it('applies a style preset between the defaults and the saved values', () => {
        const preset = render(artifact, locale, [box({ style_preset: 'dark-band' })]);
        expect(preset.html).toContain('>Sale<');
        expect(preset.css).toMatch(/\{gap:8px\}/);
        expect(preset.css).toMatch(/\{padding-block-start:40px;padding-block-end:40px\}/);
        const saved = render(artifact, locale, [box({ style_preset: 'dark-band', title: 'Mine', gap: { base: 20 } })]);
        expect(saved.html).toContain('>Mine<');
        expect(saved.css).toMatch(/\{gap:20px\}/);
        expect(saved.css).not.toMatch(/\{gap:8px\}/);
        const none = render(artifact, locale, [box({ style_preset: 'none' })]);
        expect(none.html).toContain('>Hi<');
        expect(render(artifact, locale, [box({ style_preset: 'ghost' })]).html).toContain('>Hi<');
      });

      it('exposes visible_if as section.visible', () => {
        expect(render(artifact, locale, [box({ show_sub: true, title: 'x' })]).html).toContain('<p class="sub">true</p>');
        expect(render(artifact, locale, [box({ show_sub: false })]).html).toContain('<p class="sub">false</p>');
        expect(render(artifact, locale, [box({ show_sub: true, title: '' })]).html).toContain('<p class="sub">false</p>');
      });
    });
  }

  it('the CSS is the same in both directions', () => {
    const sections = [box({ gap: { base: 12, desktop: 20 } }, [panel('b1', { align: 'end' })])];
    expect(render(artifact, 'ar', sections).css).toBe(render(artifact, 'en', sections).css);
  });
});

describe('theme breakpoints and responsive values', () => {
  it('write the theme breakpoints into the media queries, including desktop', () => {
    const { artifact } = build({ breakpoints: { mobile: 480, tablet: 900, desktop: 1440 } });
    const r = render(artifact, 'en', [box({ gap: { base: 12, tablet: 8, desktop: 20, mobile: 4 } })]);
    expect(r.css).toContain('@media (min-width:1440px)');
    expect(r.css).toContain('@media (max-width:899px)');
    expect(r.css).toContain('@media (max-width:479px)');
    expect(r.css).not.toContain('@media (max-width:1023px)');
    expect(r.css).not.toContain('@media (min-width:1280px)');
  });
});
