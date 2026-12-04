import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import type { ThemeFile } from '@hekana/sneferu-compiler';
import { bundleThemeScripts, compileWithScripts, scriptEntries } from './bundle-scripts';
import { runBuild } from './commands/build';
import { runValidate } from './commands/validate';

const enc = new TextEncoder();
const dec = new TextDecoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const manifest = {
  id: 'scripted', name: { en: 'Scripted' }, version: '1.0.0', author: 'Hekana', description: { en: 'Theme' }, category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'en', locales: ['en'], settings: {},
  tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#333333', background: '#ffffff', text: '#000000' } },
};
const theme = (extra: ThemeFile[], m: object = {}): ThemeFile[] => [
  f('theme.json', JSON.stringify({ ...manifest, ...m })),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /><hk-script src="assets/slider.js" /></main>'),
  f('templates/index.sneferu', '<p>hi</p>'),
  f('locales/en.json', '{}'),
  ...extra,
];
const registry = createDefaultRegistry();

describe('bundleThemeScripts', () => {
  it('finds the entries named by hk-script, local only', () => {
    const files = [f('layout/theme.sneferu', '<hk-script src="assets/a.js" /><hk-script src=\'b.js\' load="idle"/><hk-script src="https://cdn.example.com/c.js"/>'), f('assets/a.js', ''), f('assets/b.js', ''), f('assets/c.js', '')];
    expect(scriptEntries(files)).toEqual(['assets/a.js', 'assets/b.js']);
  });
  it('folds sibling imports into one minified file and drops the helpers', () => {
    const r = bundleThemeScripts(theme([
      f('assets/slider.js', 'import { slide } from "./lib/slide.js";\n// a long comment that minification removes\nexport function init() { return slide(document.title); }\ninit();'),
      f('assets/lib/slide.js', 'export function slide(title) { const longVariableName = title + "x"; return longVariableName; }'),
    ]));
    expect(r.diagnostics).toEqual([]);
    expect(r.bundled).toEqual(['assets/slider.js']);
    expect(r.files.some((x) => x.path === 'assets/lib/slide.js')).toBe(false);
    const out = dec.decode(r.files.find((x) => x.path === 'assets/slider.js')!.bytes);
    expect(out).not.toMatch(/import |longVariableName|long comment/);
    expect(out).toContain('"x"');
  });
  it('leaves an https import for the compiler to check', () => {
    const r = bundleThemeScripts(theme([f('assets/slider.js', 'import x from "https://cdn.example.com/x.js"; x();')]));
    expect(r.diagnostics).toEqual([]);
    expect(dec.decode(r.files.find((x) => x.path === 'assets/slider.js')!.bytes)).toContain('https://cdn.example.com/x.js');
    const c = compileWithScripts(theme([f('assets/slider.js', 'import x from "https://cdn.example.com/x.js"; x();')]), registry);
    expect(c.all.some((d) => d.code === 'SN3083')).toBe(true);
    const ok = compileWithScripts(theme([f('assets/slider.js', 'import x from "https://cdn.example.com/x.js"; x();')], { allowedScriptHosts: ['https://cdn.example.com'] }), registry);
    expect(ok.all.filter((d) => d.severity === 'error')).toEqual([]);
  });
  it('rejects an npm package and a syntax error, with the script name', () => {
    const npm = bundleThemeScripts(theme([f('assets/slider.js', 'import _ from "lodash"; _.x();')]));
    expect(npm.diagnostics[0]!.code).toBe('SN3089');
    expect(npm.diagnostics[0]!.message).toContain('assets/slider.js');
    const bad = bundleThemeScripts(theme([f('assets/slider.js', 'const = ;')]));
    expect(bad.diagnostics[0]!.code).toBe('SN3089');
    expect(compileWithScripts(theme([f('assets/slider.js', 'const = ;')]), registry).artifact).toBeUndefined();
  });
  it('does not read files outside the theme', () => {
    const r = bundleThemeScripts(theme([f('assets/slider.js', 'import x from "../../../../../../../../etc/hostname.js"; x();')]));
    expect(r.diagnostics.some((d) => d.severity === 'error')).toBe(true);
  });
  it('does nothing when no template loads a script', () => {
    const files = [f('theme.json', '{}'), f('assets/a.js', 'import "./b.js"')];
    expect(bundleThemeScripts(files).files).toBe(files);
  });
});

describe('sneferu build and validate with scripts', () => {
  const write = (dir: string, files: ThemeFile[]) => { for (const x of files) { mkdirSync(join(dir, x.path, '..'), { recursive: true }); writeFileSync(join(dir, x.path), x.bytes); } };
  it('builds, reports the gzip size, and writes the bundled script to dist', () => {
    const dir = mkdtempSync(join(tmpdir(), 'snf-js-'));
    try {
      write(dir, theme([f('assets/slider.js', 'import {a} from "./a.js"; a();'), f('assets/a.js', 'export const a = () => document.title;')]));
      const r = runBuild(dir);
      expect(r.output).toContain('scripts: 1 file');
      expect(r.output).toMatch(/KB gzip of 100 KB/);
      expect(r.ok).toBe(true);
      const shipped = readFileSync(join(dir, 'dist/assets/slider.js'), 'utf8');
      expect(shipped).not.toContain('import');
      expect(runValidate(dir).ok).toBe(true);
      expect(existsSync(join(dir, 'assets/a.js'))).toBe(true);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('validate fails on a script over budget', () => {
    const dir = mkdtempSync(join(tmpdir(), 'snf-js-'));
    try {
      write(dir, theme([f('assets/slider.js', 'document.title="x";')], { scriptBudgetKb: 1 }));
      let s = 0x2545f491; let junk = '';
      for (let i = 0; i < 6000; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; junk += String.fromCharCode(35 + ((s >>> 0) % 85)).replace('\\', 'x'); }
      writeFileSync(join(dir, 'assets/slider.js'), `window.__x="${junk}";`);
      const r = runValidate(dir);
      expect(r.ok).toBe(false);
      expect(r.output).toContain('SN3086');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
