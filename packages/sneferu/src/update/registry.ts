// Talk to the npm registry with built-in fetch, honouring the registry set in a project or user .npmrc.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const DEFAULT_REGISTRY = 'https://registry.npmjs.org';

export type FetchFn = typeof fetch;

export interface RegistryConfig { registry: string; token?: string }
export interface Packument { name: string; distTags: Record<string, string>; versions: string[] }

/** The registry could not be reached (offline, DNS, timeout, 5xx). */
export class NetworkError extends Error {}
/** The registry answered, but not with what we need (package missing, bad payload). */
export class RegistryError extends Error {}

export function parseNpmrc(text: string, env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    out[key] = value.replace(/\$\{([^}]+)\}/g, (_, name: string) => env[name] ?? '');
  }
  return out;
}

function readNpmrc(file: string, env: NodeJS.ProcessEnv): Record<string, string> {
  try { return parseNpmrc(readFileSync(file, 'utf8'), env); } catch { return {}; }
}

/** The nearest .npmrc at or above `dir`. */
function projectNpmrc(dir: string, env: NodeJS.ProcessEnv): Record<string, string> {
  let cur = resolve(dir);
  for (;;) {
    const found = readNpmrc(join(cur, '.npmrc'), env);
    if (Object.keys(found).length > 0) return found;
    const up = dirname(cur);
    if (up === cur) return {};
    cur = up;
  }
}

const withSlash = (u: string) => (u.endsWith('/') ? u : `${u}/`);

function tokenFor(registry: string, rc: Record<string, string>): string | undefined {
  let host: string;
  try { const u = new URL(registry); host = `//${u.host}${u.pathname}`; } catch { return undefined; }
  host = withSlash(host);
  // try /a/b/, /a/, then the bare host
  for (;;) {
    const t = rc[`${host}:_authToken`];
    if (t) return t;
    const trimmed = host.replace(/[^/]+\/$/, '');
    if (trimmed === host || trimmed === '//') return undefined;
    host = trimmed;
  }
}

/** Registry (and auth token, if any) for a package: environment, then project .npmrc, then user .npmrc. */
export function resolveRegistry(pkg: string, o: { cwd: string; env?: NodeJS.ProcessEnv; home?: string }): RegistryConfig {
  const env = o.env ?? process.env;
  const userFile = env.NPM_CONFIG_USERCONFIG || env.npm_config_userconfig || join(o.home ?? env.HOME ?? homedir(), '.npmrc');
  // later wins: user < project < environment
  const rc = { ...readNpmrc(userFile, env), ...projectNpmrc(o.cwd, env) };
  const scope = pkg.startsWith('@') ? pkg.slice(0, pkg.indexOf('/')) : '';
  const envRegistry = env.npm_config_registry || env.NPM_CONFIG_REGISTRY;
  const registry = (scope && rc[`${scope}:registry`]) || envRegistry || rc.registry || DEFAULT_REGISTRY;
  const token = tokenFor(registry, rc);
  return { registry: registry.replace(/\/+$/, ''), ...(token ? { token } : {}) };
}

export async function fetchPackument(pkg: string, cfg: RegistryConfig, o: { fetch?: FetchFn; timeoutMs?: number } = {}): Promise<Packument> {
  const doFetch = o.fetch ?? fetch;
  const url = `${cfg.registry}/${pkg.replace('/', '%2f')}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? 10_000);
  let res: Response;
  try {
    res = await doFetch(url, {
      signal: ctl.signal,
      headers: {
        accept: 'application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8',
        ...(cfg.token ? { authorization: `Bearer ${cfg.token}` } : {}),
      },
    });
  } catch (e) {
    const why = ctl.signal.aborted ? 'timed out' : (e as Error)?.message ?? String(e);
    throw new NetworkError(`could not reach ${cfg.registry} (${why})`);
  } finally { clearTimeout(timer); }
  if (res.status === 404) throw new RegistryError(`${pkg} was not found on ${cfg.registry}`);
  if (res.status === 401 || res.status === 403) throw new RegistryError(`${cfg.registry} refused access to ${pkg} (HTTP ${res.status}); check the auth token in your .npmrc`);
  if (!res.ok) throw new NetworkError(`${cfg.registry} answered HTTP ${res.status} for ${pkg}`);
  let body: unknown;
  try { body = await res.json(); } catch { throw new RegistryError(`${cfg.registry} returned an unreadable answer for ${pkg}`); }
  const b = body as { 'dist-tags'?: Record<string, string>; versions?: Record<string, unknown> } | null;
  if (!b || typeof b !== 'object' || !b['dist-tags'] || typeof b['dist-tags'] !== 'object') throw new RegistryError(`${cfg.registry} returned no dist-tags for ${pkg}`);
  return { name: pkg, distTags: b['dist-tags'], versions: Object.keys(b.versions ?? {}) };
}
