import { lstatSync } from 'node:fs';
import { runBaseChecks, type Finding } from './checks';
import { CATALOG, type Severity } from './catalog';
import { directivesOf, disabledAt, ignored, levelOf, loadConfig, type CheckConfig, type Directive } from './config';
import { runRules } from './rules';
import { indexTheme, type Overlay, type ThemeIndex } from './theme-index';

export type { Finding };

export interface CheckOptions extends CheckConfig {
  /** Check names to skip (the editor setting). */
  disabled?: string[];
  /** Check only these. */
  only?: string[];
}

/** Every check on an indexed theme, with the config, the ignore globs and inline comments applied. */
export function runChecks(theme: ThemeIndex, opts: CheckOptions = {}): Finding[] {
  const raw = [...runBaseChecks(theme, { assetSizeWarnKb: opts.assetSizeWarnKb }), ...runRules(theme, { contrast: opts.contrast })];
  const off = new Set(opts.disabled ?? []);
  const only = opts.only?.length ? new Set(opts.only) : undefined;
  const cache = new Map<string, { directives: Directive[]; text: string }>();
  const info = (rel: string) => {
    let v = cache.get(rel);
    if (!v) {
      const text = theme.text(rel) ?? '';
      v = { text, directives: directivesOf(text) };
      cache.set(rel, v);
    }
    return v;
  };
  const out: Finding[] = [];
  for (const f of raw) {
    if (off.has(f.check) || (only && !only.has(f.check))) continue;
    const level = levelOf(opts, f.check, f.severity);
    if (level === 'off') continue;
    if (ignored(opts, f.check, f.rel)) continue;
    const { text, directives } = info(f.rel);
    if (directives.length) {
      const line = f.line ?? (f.offset !== undefined ? lineOfOffset(text, f.offset) : 1);
      if (disabledAt(directives, f.check, line)) continue;
    }
    out.push(level === f.severity ? f : { ...f, severity: level });
  }
  return out;
}

export function lineOfOffset(text: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

export function lineColOf(text: string, offset: number): { line: number; col: number } {
  let line = 1;
  let last = -1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) { line++; last = i; }
  return { line, col: offset - last };
}

// ---------- the report the CLI prints ----------

export interface ReportFinding {
  check: string;
  severity: Severity;
  message: string;
  file: string;
  line: number;
  col: number;
  data?: Record<string, unknown>;
}

export interface CheckReport {
  root: string;
  theme: string | undefined;
  findings: ReportFinding[];
  counts: Record<Severity, number>;
  /** Mistakes in .sneferu-check.json. */
  configProblems: string[];
  configFile?: string;
  failOn: 'error' | 'warning' | 'never';
  /** False when the findings reach the failOn level. */
  ok: boolean;
}

export interface CheckThemeOptions extends CheckOptions {
  /** Path of a config file (default <root>/.sneferu-check.json). */
  configPath?: string;
  /** Unsaved file contents, by absolute path. */
  overlay?: Overlay;
  /** Raise the level of these checks to error (used by the publish gate). */
  errorOn?: string[];
}

const ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2, hint: 3 };

export function checkTheme(root: string, opts: CheckThemeOptions = {}): CheckReport {
  try {
    if (!lstatSync(root).isDirectory()) throw new Error('not a folder');
  } catch {
    throw new Error(`${root} is not a theme folder`);
  }
  const loaded = loadConfig(root, opts.configPath);
  const config: CheckOptions = {
    ...loaded.config,
    ...(opts.disabled ? { disabled: opts.disabled } : {}),
    ...(opts.only ? { only: opts.only } : {}),
    ...(opts.assetSizeWarnKb ? { assetSizeWarnKb: opts.assetSizeWarnKb } : {}),
    ...(opts.contrast ? { contrast: opts.contrast } : {}),
    ...(opts.ignore ? { ignore: opts.ignore } : {}),
    checks: { ...loaded.config.checks, ...opts.checks },
  };
  const theme = indexTheme(root, opts.overlay);
  const findings = runChecks(theme, config).map((f): ReportFinding => {
    const text = theme.text(f.rel) ?? '';
    const pos = f.line !== undefined ? { line: f.line, col: f.col ?? 1 } : lineColOf(text, f.offset ?? 0);
    return { check: f.check, severity: opts.errorOn?.includes(f.check) ? 'error' : f.severity, message: f.message, file: f.rel, ...pos, ...(f.data ? { data: f.data } : {}) };
  });
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.col - b.col || ORDER[a.severity] - ORDER[b.severity]);
  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0, hint: 0 };
  for (const f of findings) counts[f.severity]++;
  const failOn = opts.failOn ?? loaded.config.failOn ?? 'error';
  const ok = failOn === 'never' || (failOn === 'error' ? counts.error === 0 : counts.error + counts.warning === 0);
  return { root, theme: theme.manifest.id, findings, counts, configProblems: loaded.problems, ...(loaded.path ? { configFile: loaded.path } : {}), failOn, ok };
}

export const describeCheck = (name: keyof typeof CATALOG) => CATALOG[name];
