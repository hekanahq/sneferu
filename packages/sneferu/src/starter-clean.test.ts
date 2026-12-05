import { describe, it, expect } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { compileTheme } from '@hekana/sneferu-compiler';
import { renderPage, type ArtifactLike } from '@hekana/sneferu-runtime';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { INIT_TEMPLATES, runInit } from './commands/init';
import { runCheck } from './commands/check';
import { loadTheme } from './load';
import { resolveDevRoute } from './dev-routes';
import { sampleContext, withSampleData, pickSampleData } from './sample-data';

const registry = createDefaultRegistry();
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

/** Words only Egyptian dialect uses; the Arabic copy of every template has to read as plain Modern Standard Arabic. */
const DIALECT = ['اللي', 'دلوقتي', 'مفيش', 'عايز', 'بتاع', 'بيقدم', 'لحد عندك'];
const AR = '\\u0600-\\u06FF';
const marker = (w: string) => new RegExp(`(?<![${AR}])${w}(?![${AR}])`);

function scaffold(template: (typeof INIT_TEMPLATES)[number]): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'snf-clean-')), 'my-store');
  runInit(dir, { template });
  return dir;
}

function render(dir: string, url: string, locale: 'ar' | 'en'): string {
  const a = compileTheme(loadTheme(dir), registry).artifact as unknown as ArtifactLike & { locales: Record<string, Record<string, string>>; manifest: { defaultLocale?: string } };
  const dl = (a.manifest.defaultLocale ?? 'en') as 'ar' | 'en';
  const ctx = withSampleData(sampleContext(locale, a.locales, dl, { responsive: true, devLinks: true }), pickSampleData(undefined, locale));
  const u = new URL(url, 'http://dev');
  const route = resolveDevRoute({ path: u.pathname, query: u.searchParams, locale, defaultLocale: dl, products: ctx.products, collections: ctx.collections });
  return renderPage(a, { template: route.template, ctx, registry, scope: route.scope, request: { path: route.path } }).html;
}

describe.each(INIT_TEMPLATES)('fresh %s scaffold', (template) => {
  const dir = scaffold(template);

  it('passes check with no errors, warnings or infos', () => {
    const r = runCheck(dir, { json: true });
    const findings = (JSON.parse(r.output) as { findings: { severity: string; rule?: string; check?: string; file?: string; line?: number; message: string }[] }).findings;
    expect(findings.filter((f) => f.severity !== 'hint').map((f) => `${f.severity} ${f.rule ?? f.check} ${f.file}:${f.line} ${f.message}`)).toEqual([]);
    expect(r.ok).toBe(true);
  });

  for (const locale of ['ar', 'en'] as const) {
    it(`renders exactly one payment-methods group in the ${locale} footer`, () => {
      const label = (JSON.parse(readFileSync(join(dir, 'locales', `${locale}.json`), 'utf8')) as Record<string, string>).payment_methods;
      expect(label).toBeTruthy();
      const html = render(dir, '/', locale);
      expect(html.split(`aria-label="${label}"`).length - 1).toBe(1);
      const methods = [...html.matchAll(/<(?:li|span)[^>]*data-method="([^"]+)"/g)].map((m) => m[1]);
      if (methods.length > 0) expect(methods[0]).toBe('cod');
      expect(new Set(methods).size).toBe(methods.length);
    });
  }

  it('keeps Egyptian dialect out of the Arabic locale', () => {
    const files = walk(dir).filter((p) => /locales[\\/]ar\.json$/.test(p));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const w of DIALECT) expect(marker(w).test(text), `${relative(dir, f)} has «${w}»`).toBe(false);
    }
  });

  it('keeps Egyptian dialect out of the Arabic pages', () => {
    for (const url of ['/', '/products', '/search', '/cart', '/no-such-page']) {
      const html = render(dir, url, 'ar');
      for (const w of DIALECT) expect(marker(w).test(html), `${url} has «${w}»`).toBe(false);
    }
  });
});
