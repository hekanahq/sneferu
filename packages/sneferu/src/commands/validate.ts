import { formatDiagnostic } from '@hekana/sneferu-core';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { loadTheme } from '../load';
import { compileWithScripts } from '../bundle-scripts';
import { loadFixtures } from '../fixtures';
import { checkTheme, formatText } from '@hekana/sneferu-check';

export function runValidate(dir: string, opts: { checks?: boolean } = {}): { ok: boolean; output: string } {
  const base = validateTheme(dir);
  if (!opts.checks) return base;
  try {
    const report = checkTheme(dir);
    return { ok: base.ok && report.counts.error === 0, output: `${base.output}\n${formatText(report)}` };
  } catch (e) {
    return { ok: false, output: `${base.output}\nerror ${(e as Error).message}` };
  }
}

function validateTheme(dir: string): { ok: boolean; output: string } {
  let files;
  try { files = loadTheme(dir); } catch (e) { return { ok: false, output: `error ${(e as Error).message}` }; }
  const { artifact, all: diagnostics } = compileWithScripts(files, createDefaultRegistry());
  const fx = loadFixtures(dir);
  const diagErrors = diagnostics.filter((d) => d.severity === 'error').length;
  const errors = diagErrors + fx.issues.length;
  const warnings = diagnostics.length - diagErrors;
  const lines = [...diagnostics.map(formatDiagnostic), ...fx.issues.map((i) => i.text)];
  lines.push(artifact && fx.issues.length === 0 ? `✔ theme ${artifact.manifest.id}@${artifact.manifest.version} is valid${warnings ? ` (${warnings} warning${warnings > 1 ? 's' : ''})` : ''}` : `✖ ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}`);
  return { ok: !!artifact && fx.issues.length === 0, output: lines.join('\n') };
}
