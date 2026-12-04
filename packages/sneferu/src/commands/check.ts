import { CATALOG, CHECK_NAMES, checkTheme, formatJson, formatSarif, formatText, isCheckName } from '@hekana/sneferu-check';
import { writeFileSync } from 'node:fs';
import { cliVersion } from '../update/version';

export interface CheckCommandOptions {
  json?: boolean;
  sarif?: boolean;
  /** Write the report to this file instead of printing it. */
  output?: string;
  config?: string;
  failOn?: string;
  only?: string;
  disable?: string;
  list?: boolean;
}

export interface CheckCommandResult { ok: boolean; output: string; exitCode: number }

const names = (v: string | undefined) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : undefined);

export function formatCheckList(): string {
  const w = Math.max(...CHECK_NAMES.map((n) => n.length));
  return CHECK_NAMES.map((n) => `${n.padEnd(w)}  ${CATALOG[n].severity.padEnd(7)} ${CATALOG[n].summary}`).join('\n');
}

export function runCheck(dir: string, o: CheckCommandOptions = {}): CheckCommandResult {
  if (o.list) return { ok: true, output: o.json ? JSON.stringify(CHECK_NAMES.map((n) => ({ name: n, ...CATALOG[n] })), null, 2) : formatCheckList(), exitCode: 0 };
  if (o.json && o.sarif) return { ok: false, output: 'error choose one of --json and --sarif', exitCode: 2 };
  const only = names(o.only);
  const disabled = names(o.disable);
  for (const n of [...(only ?? []), ...(disabled ?? [])]) {
    if (!isCheckName(n)) return { ok: false, output: `error unknown check "${n}" (run with --list to see them)`, exitCode: 2 };
  }
  if (o.failOn && !['error', 'warning', 'never'].includes(o.failOn)) return { ok: false, output: 'error --fail-on must be error, warning or never', exitCode: 2 };
  let report;
  try {
    report = checkTheme(dir, { ...(o.config ? { configPath: o.config } : {}), ...(only ? { only } : {}), ...(disabled ? { disabled } : {}), ...(o.failOn ? { failOn: o.failOn as 'error' | 'warning' | 'never' } : {}) });
  } catch (e) {
    return { ok: false, output: `error ${(e as Error).message}`, exitCode: 2 };
  }
  const text = o.sarif ? formatSarif(report, cliVersion()) : o.json ? formatJson(report) : formatText(report);
  if (o.output) {
    writeFileSync(o.output, `${text}\n`);
    return { ok: report.ok, output: o.json || o.sarif ? '' : `${text}\nreport written to ${o.output}`, exitCode: report.ok ? 0 : 1 };
  }
  return { ok: report.ok, output: text, exitCode: report.ok ? 0 : 1 };
}
