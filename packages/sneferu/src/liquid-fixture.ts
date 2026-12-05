import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { renderPage } from '@hekana/sneferu-runtime';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import type { Diagnostic } from '@hekana/sneferu-core';
import { sampleContext } from './sample-data';

/**
 * Shared by the template-language tests: compile one template (plus optional
 * snippets and locale files) as a tiny theme and render it in Arabic (RTL) and
 * English (LTR) against caller-supplied store data.
 */
const enc = new TextEncoder();
const file = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const manifest = {
  id: 'liquid', name: 'Liquid', version: '1.0.0', author: 'Hekana', description: 'Theme', category: 'general', engine: 'hk2', engineCompatibility: '^2.0.0',
  defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
  tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#B45309', background: '#FFFFFF', text: '#111111' } },
};
const registry = createDefaultRegistry();

export interface FixtureOptions {
  /** Extra theme files, e.g. `{ 'snippets/row.sneferu': '...' }`. */
  files?: Record<string, string>;
  /** Locale file bodies; default empty. */
  ar?: unknown;
  en?: unknown;
  /** Values for `store.*` in the template. */
  store?: Record<string, unknown>;
  /** Pins `'now' | date` (epoch milliseconds). */
  now?: number;
  /** The merchant's locale overrides (`{ en: { 'items.one': '...' } }`). */
  overrides?: Record<string, Record<string, string>>;
  /** Page sections for `<hk-sections />` (ids and types). */
  sections?: { id: string; type: string; settings?: Record<string, unknown> }[];
}

export function compileSnippet(body: string, opts: FixtureOptions = {}) {
  const files: ThemeFile[] = [
    file('theme.json', JSON.stringify(manifest)),
    file('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
    file('templates/index.sneferu', body),
    file('locales/ar.json', JSON.stringify(opts.ar ?? {})),
    file('locales/en.json', JSON.stringify(opts.en ?? {})),
    ...Object.entries(opts.files ?? {}).map(([p, t]) => file(p, t)),
  ];
  return compileTheme(files, registry);
}

export function renderSnippet(body: string, locale: 'ar' | 'en', opts: FixtureOptions = {}): { html: string; dir: 'rtl' | 'ltr'; compile: Diagnostic[]; render: Diagnostic[] } {
  const { artifact, diagnostics } = compileSnippet(body, opts);
  if (!artifact) return { html: '', dir: locale === 'ar' ? 'rtl' : 'ltr', compile: diagnostics, render: [] };
  const base = sampleContext(locale, artifact.locales, 'ar');
  const ctx = { ...base, store: { ...base.store, ...(opts.store ?? {}) }, ...(opts.now !== undefined ? { now: opts.now } : {}) };
  const r = renderPage(artifact, { template: 'index', ctx, registry, ...(opts.sections ? { sections: opts.sections } : {}), ...(opts.overrides ? { locale_overrides: opts.overrides } : {}) });
  return { html: /<main>([\s\S]*)<\/main>/.exec(r.html)?.[1] ?? r.html, dir: ctx.dir, compile: diagnostics, render: r.diagnostics };
}

/** Render in both directions and require the same result (templates here do not depend on the language). */
export function renderBoth(body: string, opts: FixtureOptions = {}): string {
  const ar = renderSnippet(body, 'ar', opts);
  const en = renderSnippet(body, 'en', opts);
  if (ar.dir !== 'rtl' || en.dir !== 'ltr') throw new Error('expected rtl for ar and ltr for en');
  if (ar.html !== en.html) throw new Error(`ar and en differ:\n${ar.html}\n${en.html}`);
  return ar.html;
}
