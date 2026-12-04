import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileTheme } from '@hekana/sneferu-compiler';
import { renderPage, type ArtifactLike } from '@hekana/sneferu-runtime';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { resolveDevRoute } from './dev-routes';
import { loadTheme } from './load';
import { sampleContext, withSampleData, pickSampleData } from './sample-data';

// Inline editing anchors (`data-hk-field`) are emitted only when a preview
// renders with `inspect: true`. These tests pin the production render (inspect
// off) of real themes to hashes taken before the inline anchors were added,
// and check that the inspect render differs from it only by the anchors.

const root = fileURLToPath(new URL('../../..', import.meta.url));
const registry = createDefaultRegistry();
type Art = ArtifactLike & { locales: Record<string, Record<string, string>>; manifest: { defaultLocale?: string } };
function compile(dir: string): Art {
  const { artifact, diagnostics } = compileTheme(loadTheme(dir), registry);
  if (!artifact) throw new Error(`${dir}: ${diagnostics.filter((d) => d.severity === 'error').map((d) => `${d.file}:${d.line} ${d.code} ${d.message}`).join('; ')}`);
  return artifact as unknown as Art;
}
function render(a: Art, url: string, locale: 'ar' | 'en', inspect?: boolean): string {
  const dl = (a.manifest.defaultLocale ?? 'en') as 'ar' | 'en';
  const ctx = withSampleData(sampleContext(locale, a.locales, dl, { responsive: true, devLinks: true }), pickSampleData(undefined, locale));
  const u = new URL(url, 'http://dev');
  const route = resolveDevRoute({ path: u.pathname, query: u.searchParams, locale, defaultLocale: dl, products: ctx.products, collections: ctx.collections });
  return renderPage(a, { template: route.template, ctx, registry, scope: route.scope, request: { path: route.path }, ...(inspect === undefined ? {} : { inspect }) }).html;
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
/** The inspect render with its anchors removed: wrapper spans unwrapped, anchor attributes dropped. */
const stripAnchors = (html: string) => html.replace(/<span data-hk-field="[^"]*" data-hk-inline>([^<]*)<\/span>/g, '$1').replace(/ data-hk-field="[^"]*"/g, '');

const THEMES: Record<string, string> = {
  starter: join(root, 'packages/templates-default/theme'),
  arcade: join(root, 'examples/themes/arcade'),
  henna: join(root, 'examples/themes/henna'),
  wekala: join(root, 'examples/themes/wekala'),
};
const PAGES = ['/', '/products/sample-1', '/products', '/search?q=a', '/cart', '/pages/about', '/no-such-page'];

describe('production render is unchanged by the inspect code path', () => {
  for (const [name, dir] of Object.entries(THEMES)) {
    const a = compile(dir);
    it(`${name}: inspect off renders the pinned bytes`, () => {
      const hashes: Record<string, string> = {};
      for (const locale of ['ar', 'en'] as const) for (const p of PAGES) {
        const off = render(a, p, locale);
        expect(off).not.toContain('data-hk-field');
        expect(render(a, p, locale, false)).toBe(off);
        hashes[`${locale} ${p}`] = sha(off);
      }
      expect(hashes).toMatchSnapshot();
    });
  }
});

describe('inspect render adds only the inline-editing anchors', () => {
  for (const [name, dir] of Object.entries(THEMES)) {
    const a = compile(dir);
    it(`${name}: removing the anchors gives back the production render`, () => {
      let anchors = 0;
      for (const locale of ['ar', 'en'] as const) for (const p of PAGES) {
        const on = render(a, p, locale, true);
        anchors += (on.match(/ data-hk-field="/g) ?? []).length;
        expect(stripAnchors(on)).toBe(render(a, p, locale));
      }
      expect(anchors).toBeGreaterThan(0);
    });
  }
  it('starter home: the hero heading and text are anchored to their settings', () => {
    const on = render(compile(THEMES.starter!), '/', 'en', true);
    const fields = [...on.matchAll(/ data-hk-field="([^"]+)"/g)].map((m) => m[1]);
    expect(fields.length).toBeGreaterThan(2);
    expect(on).not.toMatch(/<(img|input|svg|title|option)\b[^>]* data-hk-field=/);
  });
});
