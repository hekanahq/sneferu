import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG, isCheckName, type CheckName, type Severity } from './catalog';

export const CONFIG_FILE = '.sneferu-check.json';

export type Level = Severity | 'off';

export interface CheckConfig {
  /** Check name to its level: error, warning, info, hint or off. */
  checks?: Partial<Record<CheckName, Level>>;
  /** Files a check skips: check name to globs. "*" applies to every check. */
  ignore?: Record<string, string[]>;
  /** Size budget for assets, in KB (default 500). */
  assetSizeWarnKb?: number;
  /** Colour token pairs and the lowest ratio. */
  contrast?: { min?: number; pairs?: [string, string][] };
  /** Lowest severity that makes `sneferu check` exit 1: error (default), warning or never. */
  failOn?: 'error' | 'warning' | 'never';
}

export interface LoadedConfig {
  config: CheckConfig;
  /** The file it came from, when there is one. */
  path?: string;
  /** Mistakes in the file; the rest of it still applies. */
  problems: string[];
}

const LEVELS = ['error', 'warning', 'info', 'hint', 'off'];

export function parseConfig(text: string): LoadedConfig {
  const problems: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { config: {}, problems: [`${CONFIG_FILE} is not valid JSON: ${(e as Error).message}`] };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { config: {}, problems: [`${CONFIG_FILE} must be a JSON object`] };
  const o = raw as Record<string, unknown>;
  const config: CheckConfig = {};
  for (const k of Object.keys(o)) if (!['checks', 'ignore', 'assetSizeWarnKb', 'contrast', 'failOn', '$schema'].includes(k)) problems.push(`unknown key "${k}"`);

  if (o.checks !== undefined) {
    if (!o.checks || typeof o.checks !== 'object' || Array.isArray(o.checks)) problems.push('"checks" must be an object of check name to level');
    else {
      config.checks = {};
      for (const [name, level] of Object.entries(o.checks)) {
        if (!isCheckName(name)) problems.push(`"checks": unknown check "${name}"`);
        else if (typeof level !== 'string' || !LEVELS.includes(level)) problems.push(`"checks.${name}" must be one of ${LEVELS.join(', ')}`);
        else config.checks[name] = level as Level;
      }
    }
  }
  if (o.ignore !== undefined) {
    if (!o.ignore || typeof o.ignore !== 'object' || Array.isArray(o.ignore)) problems.push('"ignore" must be an object of check name to a list of globs');
    else {
      config.ignore = {};
      for (const [name, globs] of Object.entries(o.ignore)) {
        if (name !== '*' && !isCheckName(name)) problems.push(`"ignore": unknown check "${name}"`);
        else if (!Array.isArray(globs) || globs.some((g) => typeof g !== 'string')) problems.push(`"ignore.${name}" must be a list of globs`);
        else config.ignore[name] = globs as string[];
      }
    }
  }
  if (o.assetSizeWarnKb !== undefined) {
    if (typeof o.assetSizeWarnKb === 'number' && o.assetSizeWarnKb > 0) config.assetSizeWarnKb = o.assetSizeWarnKb;
    else problems.push('"assetSizeWarnKb" must be a positive number');
  }
  if (o.contrast !== undefined) {
    const c = o.contrast as { min?: unknown; pairs?: unknown };
    const out: NonNullable<CheckConfig['contrast']> = {};
    if (c && typeof c === 'object') {
      if (c.min !== undefined) {
        if (typeof c.min === 'number' && c.min >= 1 && c.min <= 21) out.min = c.min;
        else problems.push('"contrast.min" must be a number from 1 to 21');
      }
      if (c.pairs !== undefined) {
        const ok = Array.isArray(c.pairs) && c.pairs.every((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'string'));
        if (ok) out.pairs = c.pairs as [string, string][];
        else problems.push('"contrast.pairs" must be a list of [foreground, background] colour token names');
      }
    } else problems.push('"contrast" must be an object');
    config.contrast = out;
  }
  if (o.failOn !== undefined) {
    if (o.failOn === 'error' || o.failOn === 'warning' || o.failOn === 'never') config.failOn = o.failOn;
    else problems.push('"failOn" must be error, warning or never');
  }
  return { config, problems };
}

export function loadConfig(root: string, explicit?: string): LoadedConfig {
  const path = explicit ?? join(root, CONFIG_FILE);
  if (!existsSync(path)) return explicit ? { config: {}, problems: [`config file ${explicit} does not exist`] } : { config: {}, problems: [] };
  const r = parseConfig(readFileSync(path, 'utf8'));
  return { ...r, path };
}

/** Level of a check once the config is applied. */
export const levelOf = (config: CheckConfig, name: CheckName, own?: Severity): Level => config.checks?.[name] ?? own ?? CATALOG[name].severity;

// ---------- globs ----------

export function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') i++;
        re += '(?:.*/)?';
        if (glob[i] !== '/' && glob.slice(i + 1) === '') re += '.*';
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export function ignored(config: CheckConfig, check: string, rel: string): boolean {
  for (const key of [check, '*']) {
    for (const g of config.ignore?.[key] ?? []) if (globToRegExp(g).test(rel)) return true;
  }
  return false;
}

// ---------- inline comments ----------

export interface Directive { line: number; kind: 'disable' | 'enable' | 'disable-next-line'; checks: string[] }

const DIRECTIVE = /(?:<!--|\/\*)\s*sneferu-check-(disable-next-line|disable|enable)\b([^>*]*?)\s*(?:-->|\*\/)/g;

export function directivesOf(text: string): Directive[] {
  const out: Directive[] = [];
  for (const m of text.matchAll(DIRECTIVE)) {
    let line = 1;
    for (let i = 0; i < m.index!; i++) if (text.charCodeAt(i) === 10) line++;
    out.push({ line, kind: m[1] as Directive['kind'], checks: m[2]!.split(/[\s,]+/).filter(Boolean) });
  }
  return out;
}

/** Is the check switched off at this line by a comment in the file? */
export function disabledAt(directives: Directive[], check: string, line: number): boolean {
  let off = false;
  for (const d of directives) {
    const covers = d.checks.length === 0 || d.checks.includes(check);
    if (!covers) continue;
    if (d.kind === 'disable-next-line') {
      if (d.line + 1 === line) return true;
    } else if (d.line <= line) off = d.kind === 'disable';
  }
  return off;
}
