import { describe, it, expect } from 'vitest';
import { gzipSync } from 'node:zlib';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { renderPage, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();
const gzipSize = (b: Uint8Array) => gzipSync(b).byteLength;

const manifest = {
  id: 'scripted', name: { en: 'Scripted' }, version: '1.0.0', author: 'Hekana', description: { en: 'Theme' }, category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'en', locales: ['en'], settings: {},
  tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#333333', background: '#ffffff', text: '#000000' } },
};
const SECTION = '<section><h1>Hi</h1></section><hk-schema>{"name":{"en":"Hero"},"version":1,"settings":{}}</hk-schema>';
const theme = (o: { manifest?: object; layout?: string; section?: string; extra?: ThemeFile[] } = {}): ThemeFile[] => [
  f('theme.json', JSON.stringify({ ...manifest, ...o.manifest })),
  f('layout/theme.sneferu', o.layout ?? '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"hero","settings":{}}]}</hk-schema>'),
  f('sections/hero.sneferu', o.section ?? SECTION),
  f('locales/en.json', '{}'),
  ...(o.extra ?? []),
];
const compile = (files: ThemeFile[], gz = true) => compileTheme(files, registry, { defaults: false, ...(gz ? { gzipSize } : {}) });
const errors = (files: ThemeFile[], gz = true) => compile(files, gz).diagnostics.filter((d) => d.severity === 'error');
const codes = (files: ThemeFile[]) => errors(files).map((d) => d.code);
const JS = 'export const x=1;document.title="a";';
const withScript = (layout: string, extra: ThemeFile[] = [f('assets/slider.js', JS)], m?: object) => theme({ layout, extra, ...(m ? { manifest: m } : {}) });

describe('theme scripts: accepted', () => {
  it('compiles a theme with a local script and records what it loads', () => {
    const r = compile(withScript('<main><hk-slot name="content" /><hk-script src="assets/slider.js" /></main>'));
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(r.artifact!.scripts!.files.map((x) => x.path)).toEqual(['assets/slider.js']);
    expect(r.artifact!.scripts!.gzipBytes).toBeGreaterThan(0);
    expect(r.artifact!.scripts!.budgetBytes).toBe(100 * 1024);
  });
  it('accepts the bare asset name, and every load mode', () => {
    for (const load of ['defer', 'idle', 'interaction', 'visible']) expect(errors(withScript(`<main><hk-script src="slider.js" load="${load}" /></main>`)), load).toEqual([]);
  });
  it('accepts a remote script on a listed host, and a one-label wildcard', () => {
    const m = { allowedScriptHosts: ['https://cdn.example.com', 'https://*.widgets.example.org'] };
    expect(errors(withScript('<main><hk-script src="https://cdn.example.com/a.js" /></main>', [], m))).toEqual([]);
    expect(errors(withScript('<main><hk-script src="https://eu.widgets.example.org/a.js" /></main>', [], m))).toEqual([]);
  });
  it('a theme with no script has no scripts entry', () => {
    expect(compile(theme()).artifact!.scripts).toBeUndefined();
  });
  it('warns about a script that no hk-script loads', () => {
    const r = compile(theme({ extra: [f('assets/dead.js', JS)] }));
    expect(r.diagnostics.find((d) => d.code === 'SN3088')?.severity).toBe('warning');
    expect(r.artifact).toBeDefined();
  });
});

describe('theme scripts: rejected', () => {
  it('a missing file (SN3084)', () => {
    expect(codes(withScript('<main><hk-script src="assets/nope.js" /></main>', []))).toContain('SN3084');
  });
  it('a path that is not an assets .js file (SN3084)', () => {
    expect(codes(withScript('<main><hk-script src="assets/a.css" /></main>'))).toContain('SN3084');
    expect(codes(withScript('<main><hk-script src="../x.js" /></main>'))).toContain('SN3084');
  });
  it('a computed src (SN3082)', () => {
    expect(codes(withScript('<main><hk-script src="{{ store.name }}" /></main>'))).toContain('SN3082');
  });
  it('an unknown load mode (SN3082)', () => {
    expect(codes(withScript('<main><hk-script src="assets/slider.js" load="now" /></main>'))).toContain('SN3082');
  });
  it('a remote host that is not allowed, or no allow-list at all (SN3083)', () => {
    expect(codes(withScript('<main><hk-script src="https://evil.example.net/a.js" /></main>', [], { allowedScriptHosts: ['https://cdn.example.com'] }))).toContain('SN3083');
    expect(codes(withScript('<main><hk-script src="https://cdn.example.com/a.js" /></main>', []))).toContain('SN3083');
  });
  it('http and protocol-relative sources (SN3083)', () => {
    const m = { allowedScriptHosts: ['https://cdn.example.com'] };
    expect(codes(withScript('<main><hk-script src="http://cdn.example.com/a.js" /></main>', [], m))).toContain('SN3083');
    expect(codes(withScript('<main><hk-script src="//cdn.example.com/a.js" /></main>', [], m))).toContain('SN3083');
  });
  it('a wildcard host does not cover the bare domain or a deeper subdomain', () => {
    const m = { allowedScriptHosts: ['https://*.example.com'] };
    expect(codes(withScript('<main><hk-script src="https://example.com/a.js" /></main>', [], m))).toContain('SN3083');
    expect(codes(withScript('<main><hk-script src="https://a.b.example.com/a.js" /></main>', [], m))).toContain('SN3083');
  });
  it('a script that imports from a host that is not allowed, or a file it did not bundle (SN3083, SN3085)', () => {
    expect(codes(withScript('<main><hk-script src="assets/slider.js" /></main>', [f('assets/slider.js', 'import x from "https://evil.example.net/x.js";x()')]))).toContain('SN3083');
    expect(codes(withScript('<main><hk-script src="assets/slider.js" /></main>', [f('assets/slider.js', 'import {a} from "./util.js";a()')]))).toContain('SN3085');
    expect(codes(withScript('<main><hk-script src="assets/slider.js" /></main>', [f('assets/slider.js', 'import("data:text/javascript,alert(1)")')]))).toContain('SN3085');
  });
  it('bad allowedScriptHosts in theme.json (SN3080)', () => {
    for (const bad of ['http://cdn.example.com', 'https://*', 'https://*.com', 'https://cdn.*.example.com', 'https://cdn.example.com/path', 'https://cdn.example.com:8443', 'https://127.0.0.1', 'cdn.example.com', 'https://a.*.b.com']) {
      expect(codes(theme({ manifest: { allowedScriptHosts: [bad] } })), bad).toContain('SN3080');
    }
    expect(codes(theme({ manifest: { allowedScriptHosts: 'https://cdn.example.com' } }))).toContain('SN3080');
  });
  it('an inline <script> is an error, and so is an on* attribute (SN2001, SN2002)', () => {
    const section = (body: string) => `${body}<hk-schema>{"name":{"en":"Hero"},"version":1,"settings":{}}</hk-schema>`;
    const inline = errors(theme({ section: section('<section><script>alert(2)</script></section>') }));
    expect(inline.map((d) => d.code)).toContain('SN2001');
    const handlers = errors(theme({ section: section('<section onclick="alert(1)"><h1 onmouseover="x()">Hi</h1></section>') }));
    expect(handlers.filter((d) => d.code === 'SN2002').length).toBe(2);
  });
  it('a script tag with src stays rejected', () => {
    expect(codes(theme({ layout: '<main><script src="assets/slider.js"></script></main>', extra: [f('assets/slider.js', JS)] }))).toContain('SN2001');
  });
});

describe('theme script budget', () => {
  // Noise does not compress, so gzip is close to raw size.
  const noise = (n: number) => { let s = 0x2545f491; let out = ''; for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; out += String.fromCharCode(35 + ((s >>> 0) % 85)).replace('\\','x'); } return `var a="${out}";`; };
  const big = (kb: number) => withScript('<main><hk-script src="assets/big.js" /></main>', [f('assets/big.js', noise(kb * 1024))]);
  it('accepts a script under the budget, and warns past 80%', () => {
    expect(errors(big(40))).toEqual([]);
    expect(compile(big(110)).diagnostics.some((d) => d.code === 'SN3087')).toBe(true);
  });
  it('rejects a script over 100 KB gzip (SN3086)', () => {
    expect(codes(big(150))).toContain('SN3086');
  });
  it('a theme can lower the budget with scriptBudgetKb, never raise it', () => {
    const lowered = withScript('<main><hk-script src="assets/big.js" /></main>', [f('assets/big.js', noise(40 * 1024))], { scriptBudgetKb: 20 });
    expect(codes(lowered)).toContain('SN3086');
    expect(codes(theme({ manifest: { scriptBudgetKb: 200 } }))).toContain('SN3081');
    expect(codes(theme({ manifest: { scriptBudgetKb: 0 } }))).toContain('SN3081');
    expect(errors(big(150)).map((d) => d.code)).toContain('SN3086');
  });
  it('without a gzip function the raw size is held to four times the budget', () => {
    expect(errors(big(200), false)).toEqual([]);
    expect(errors(big(450), false).map((d) => d.code)).toContain('SN3086');
  });
});

describe('hk-script render', () => {
  const ctxOf = (extra: object = {}) => ({ locale: 'en', dir: 'ltr', currency: 'EGP', store: {}, settings: {}, data: {}, collections: {}, products: {}, translations: {}, fallbackTranslations: {}, assetUrl: (p: string) => `/assets/v1/${p}`, imageUrl: (x: unknown) => String(x), ...extra }) as unknown as RenderContext;
  const art = () => compile(withScript('<main><hk-slot name="content" /><hk-script src="assets/slider.js" load="idle" /></main>')).artifact!;
  it('renders an inert marker with the served URL', () => {
    const html = renderPage(art() as never, { template: 'index', ctx: ctxOf(), registry }).html;
    expect(html).toContain('data-hk-controller="theme-script"');
    expect(html).toContain('/assets/v1/slider.js');
    expect(html).toContain('&quot;load&quot;:&quot;idle&quot;');
    expect(html).not.toMatch(/<script/i);
  });
  it('renders no script marker when the host disables theme scripts, and marks the root', () => {
    const r = renderPage(art() as never, { template: 'index', ctx: ctxOf({ disableThemeScripts: true }), registry });
    expect(r.html).not.toContain('theme-script');
    expect(r.html).not.toContain('slider.js');
    expect(r.html).toContain('data-hk-scripts="off"');
  });
});
