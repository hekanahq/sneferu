import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildSync } from 'esbuild';
import { err, isTemplateFile, localScriptPath, type Diagnostic, type TagRegistry } from '@hekana/sneferu-core';
import { compileTheme, type Artifact, type ThemeFile } from '@hekana/sneferu-compiler';

/** Exact gzip size for the compiler's 100 KB script budget. */
export const gzipSize = (bytes: Uint8Array): number => gzipSync(bytes, { level: 9 }).byteLength;

export interface BundleResult { files: ThemeFile[]; diagnostics: Diagnostic[]; bundled: string[] }

const dec = new TextDecoder();
const HK_SCRIPT = /<hk-script\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** The local `assets/*.js` entries named by an `<hk-script src>` in a template. Remote and computed sources are left to the compiler. */
export function scriptEntries(files: ThemeFile[]): string[] {
  const out = new Set<string>();
  const have = new Set(files.map((f) => f.path));
  for (const f of files) {
    if (!isTemplateFile(f.path)) continue;
    for (const m of dec.decode(f.bytes).matchAll(HK_SCRIPT)) {
      const src = (m[1] ?? m[2] ?? '').trim();
      if (/^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//')) continue;
      const p = localScriptPath(src);
      if (p && have.has(p)) out.add(p);
    }
  }
  return [...out].sort();
}

/**
 * Bundles and minifies each script an `<hk-script>` loads, with esbuild. A script may `import` its sibling files in
 * `assets/`; they are folded in and the helper files are dropped from the package, so the theme ships one
 * self-contained file per script. https imports stay as they are; the compiler checks their hosts.
 * Returns the files unchanged when no template loads a local script.
 */
export function bundleThemeScripts(files: ThemeFile[]): BundleResult {
  const entries = scriptEntries(files);
  if (entries.length === 0) return { files, diagnostics: [], bundled: [] };
  const diagnostics: Diagnostic[] = [];
  const dir = mkdtempSync(join(tmpdir(), 'sneferu-js-'));
  const replaced = new Map<string, Uint8Array>();
  const folded = new Set<string>();
  try {
    for (const f of files) {
      if (!f.path.startsWith('assets/') || !f.path.endsWith('.js') || !localScriptPath(f.path)) continue;
      const abs = join(dir, f.path);
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, f.bytes);
    }
    for (const entry of entries) {
      try {
        const r = buildSync({
          entryPoints: [join(dir, entry)], bundle: true, minify: true, format: 'esm', target: 'es2020', platform: 'browser',
          write: false, metafile: true, legalComments: 'none', logLevel: 'silent', external: ['https://*'], absWorkingDir: dir,
          outdir: join(dir, '.out'), charset: 'utf8',
        });
        const escaped = Object.keys(r.metafile.inputs).filter((p) => { const abs = resolve(dir, p); return abs !== dir && !abs.startsWith(dir + sep); });
        if (escaped.length) { diagnostics.push(err('SN3089', `${entry} imports a file outside the theme: ${escaped[0]!.slice(0, 100)}`, { file: entry })); continue; }
        for (const p of Object.keys(r.metafile.inputs)) {
          const rel = relative(dir, resolve(dir, p)).split(sep).join('/');
          if (rel !== entry && rel.startsWith('assets/')) folded.add(rel);
        }
        replaced.set(entry, r.outputFiles[0]!.contents);
      } catch (e) {
        const msgs = ((e as { errors?: { text: string; location?: { file?: string; line?: number } | null }[] }).errors ?? []).slice(0, 5);
        if (msgs.length === 0) diagnostics.push(err('SN3089', `${entry}: ${(e as Error).message.split('\n')[0]}`, { file: entry }));
        for (const m of msgs) diagnostics.push(err('SN3089', `${entry}${m.location?.line ? `:${m.location.line}` : ''}: ${m.text}`, { file: entry }));
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const out = files
    .filter((f) => !(folded.has(f.path) && !entries.includes(f.path)))
    .map((f) => (replaced.has(f.path) ? { path: f.path, bytes: replaced.get(f.path)! } : f));
  return { files: out, diagnostics, bundled: [...replaced.keys()] };
}

export interface CompiledWithScripts extends BundleResult {
  artifact?: Artifact;
  /** Bundler and compiler diagnostics together. */
  all: Diagnostic[];
}

/** Bundles theme scripts, then compiles with an exact gzip budget. `files` is what ships. */
export function compileWithScripts(files: ThemeFile[], registry: TagRegistry): CompiledWithScripts {
  const b = bundleThemeScripts(files);
  const c = compileTheme(b.files, registry, { gzipSize });
  const bundleFailed = b.diagnostics.some((d) => d.severity === 'error');
  return { ...b, ...(c.artifact && !bundleFailed ? { artifact: c.artifact } : {}), all: [...b.diagnostics, ...c.diagnostics] };
}
