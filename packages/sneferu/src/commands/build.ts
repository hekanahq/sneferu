import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { formatDiagnostic } from '@hekana/sneferu-core';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { loadTheme } from '../load';
import { compileWithScripts } from '../bundle-scripts';

export function runBuild(dir: string, outDir = 'dist'): { ok: boolean; output: string; artifactPath?: string } {
  const root = resolve(dir);
  const dist = resolve(root, outDir);
  let files;
  try { files = loadTheme(root, { exclude: [dist] }); } catch (e) { return { ok: false, output: `error ${(e as Error).message}\n✖ build failed` }; }
  const { artifact, all: diagnostics, files: shipped, bundled } = compileWithScripts(files, createDefaultRegistry());
  const out = diagnostics.map(formatDiagnostic);
  if (!artifact) return { ok: false, output: [...out, '✖ build failed'].join('\n') };
  mkdirSync(dist, { recursive: true });
  const artifactPath = join(dist, `${artifact.manifest.id}-${artifact.manifest.version}.sneferu.json`);
  writeFileSync(artifactPath, JSON.stringify(artifact));
  if (existsSync(join(root, 'assets'))) cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
  for (const f of shipped) if (bundled.includes(f.path)) writeFileSync(join(dist, f.path), f.bytes);
  if (artifact?.scripts) out.push(`  scripts: ${artifact.scripts.files.length} file${artifact.scripts.files.length === 1 ? '' : 's'}, ${(artifact.scripts.gzipBytes / 1024).toFixed(1)} KB gzip of ${(artifact.scripts.budgetBytes / 1024).toFixed(0)} KB`);
  out.push(`✔ built ${artifact.manifest.id}@${artifact.manifest.version} → ${artifactPath} (hash ${artifact.hash})`);
  return { ok: true, output: out.join('\n'), artifactPath };
}
