import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { formatDiagnostic } from '@hekana/sneferu-core';
import { renderPage, type ArtifactLike, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();

const manifest = {
  id: 'media-demo', name: 'Media', version: '1.0.0', author: 'Hekana', description: 'Media controls', category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111827', secondary: '#1F2937', accent: '#B45309', background: '#FFFFFF', text: '#111827' } },
};

const HERO = `<hk-section
  background-image="{{ section.settings.image }}"
  background-focal="{{ section.settings.focal }}"
  background-overlay="{{ section.settings.overlay }}"
  background-priority="true">
  <hk-image src="{{ section.settings.image }}" alt="Hero" focal="{{ section.settings.focal }}" aspect-ratio="16/9" fit="cover" />
  <hk-illustration svg="{{ section.settings.art }}" label="Art" width="120" />
</hk-section>
<hk-schema>{
  "name": "Hero", "version": 1,
  "settings": {
    "image": { "type": "image_pair", "label": "Image", "default": { "desktop": { "url": "https://cdn.x/d.jpg", "srcset": "https://cdn.x/d-640.jpg 640w, https://cdn.x/d-1280.jpg 1280w", "width": 1280, "height": 720 }, "mobile": { "url": "https://cdn.x/m.jpg", "width": 640, "height": 800 } } },
    "focal": { "type": "focal_point", "label": "Focal point", "default": { "x": 30, "y": 40 } },
    "overlay": { "type": "overlay", "label": "Overlay", "default": { "type": "gradient", "from": "#000000", "to": "theme:primary", "fromOpacity": 0, "toOpacity": 70, "direction": "to-end" } },
    "art": { "type": "textarea", "label": "Art", "default": "<svg viewBox='0 0 4 4'><path d='M0 0L4 4' stroke='currentColor'/><script>alert(1)</script></svg>" }
  }
}</hk-schema>`;

const compile = (body: string) => compileTheme([
  f('theme.json', JSON.stringify(manifest)),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"hero"}]}</hk-schema>'),
  f('sections/hero.sneferu', body),
  f('locales/ar.json', '{}'), f('locales/en.json', '{}'),
], registry, { defaults: false });

const ctx = (locale: 'ar' | 'en'): RenderContext => ({
  locale, dir: locale === 'ar' ? 'rtl' : 'ltr', currency: 'EGP', store: { name: 'Store' }, settings: {}, data: {}, collections: {}, products: {},
  translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r),
});

describe('media controls in a theme', () => {
  const { artifact, diagnostics } = compile(HERO);
  it('compiles clean, with the new setting types', () => {
    expect(diagnostics.map(formatDiagnostic)).toEqual([]);
    expect(artifact!.sections.hero!.schema.settings.focal!.type).toBe('focal_point');
  });

  for (const locale of ['ar', 'en'] as const) {
    describe(locale === 'ar' ? 'right to left' : 'left to right', () => {
      const r = renderPage(artifact as unknown as ArtifactLike, { template: 'index', ctx: ctx(locale), registry, sections: [{ id: 's1', type: 'hero', props: {} }] });
      it('renders with no diagnostics', () => expect(r.diagnostics.map(formatDiagnostic)).toEqual([]));
      it('draws the backdrop: mobile picture, focal point, eager hero image, gradient overlay', () => {
        expect(r.html).toContain('sn-has-bg');
        expect(r.html).toContain('<source media="(max-width:639px)" srcset="https://cdn.x/m.jpg" width="640" height="800">');
        expect(r.html).toContain('srcset="https://cdn.x/d-640.jpg 640w, https://cdn.x/d-1280.jpg 1280w" sizes="100vw" width="1280" height="720"');
        expect(r.html).toContain('loading="eager" decoding="async" fetchpriority="high"');
        expect(r.css).toContain('object-fit:cover;object-position:30% 40%');
        expect(r.css).toContain(`linear-gradient(${locale === 'ar' ? 'to left' : 'to right'},color-mix(in srgb,#000000 0%,transparent),color-mix(in srgb,var(--hk-color-primary) 70%,transparent))`);
      });
      it('keeps hk-image lazy with a ratio, and sanitises the illustration', () => {
        expect(r.html).toContain('alt="Hero" loading="lazy"');
        expect(r.css).toContain('aspect-ratio:16/9');
        expect(r.html).toContain('<svg viewBox="0 0 4 4"');
        expect(r.html).not.toContain('<script');
        expect(r.html).not.toContain('alert');
      });
      it('writes no physical left or right', () => {
        expect(r.css).not.toMatch(/(?:^|[;{ ])(?:left|right|margin-left|margin-right|padding-left|padding-right):/);
      });
      it('is a golden render', () => {
        expect(r.css.replace(/\s+/g, '')).toMatchSnapshot();
        expect(r.html.replace(/\s+/g, ' ')).toMatchSnapshot();
      });
    });
  }

  it('a merchant value of the wrong shape falls back to the default', () => {
    const r = renderPage(artifact as unknown as ArtifactLike, { template: 'index', ctx: ctx('en'), registry, sections: [{ id: 's1', type: 'hero', props: { focal: { x: 'left', y: 1 }, overlay: 'url(x)', image: 5 } }] });
    expect(r.css).toContain('object-position:30% 40%');
    expect(r.html).toContain('src="https://cdn.x/d.jpg"');
  });
});

describe('media diagnostics', () => {
  const settings = (body: string) => `<hk-section><i>x</i></hk-section><hk-schema>{"name":"S","version":1,"settings":{${body}}}</hk-schema>`;
  const codes = (src: string, code: string) => compile(src).diagnostics.filter((d) => d.code === code).map(formatDiagnostic);
  it('SN3073 for a default of the wrong shape', () => {
    expect(codes(settings('"f":{"type":"focal_point","label":"F","default":{"x":500}}'), 'SN3073')).toHaveLength(1);
    expect(codes(settings('"i":{"type":"image_pair","label":"I","default":42}'), 'SN3073')).toHaveLength(1);
    expect(codes(settings('"o":{"type":"overlay","label":"O","default":"red"}'), 'SN3073')[0]).toContain('an overlay is');
    expect(codes(settings('"f":{"type":"focal_point","label":"F","default":{"x":10,"y":90}},"o":{"type":"overlay","label":"O","default":"#000"}'), 'SN3073')).toEqual([]);
  });
  it('SN3072 for a bad literal on a media tag', () => {
    expect(codes('<hk-image src="/a.png" aspect-ratio="wide" fit="stretch" />', 'SN3072')).toHaveLength(2);
    expect(codes('<hk-section background-fit="stretch"><i>x</i></hk-section>', 'SN3072')).toHaveLength(1);
    expect(codes('<hk-video src="https://youtu.be/dQw4w9WgXcQ" background="true" />', 'SN3072')).toHaveLength(1);
    expect(codes('<hk-illustration svg="<div>no</div>" />', 'SN3072')).toHaveLength(1);
  });
});
