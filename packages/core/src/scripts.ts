/** Rules shared by the compiler, the components and hosts for theme JavaScript. */

/** Total gzip budget for a theme's scripts. A theme may lower it with `scriptBudgetKb`, never raise it. */
export const SCRIPT_BUDGET_GZIP_BYTES = 100 * 1024;
export const MAX_SCRIPT_HOSTS = 10;
export const SCRIPT_LOADS = ['defer', 'idle', 'interaction', 'visible'] as const;
export type ScriptLoad = (typeof SCRIPT_LOADS)[number];

interface ParsedUrl { protocol: string; username: string; password: string; port: string; hash: string; hostname: string; href: string }
declare const URL: new (s: string) => ParsedUrl;

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export interface ScriptHost { host: string; wildcard: boolean }

/**
 * An `allowedScriptHosts` entry: `https://cdn.example.com` or `https://*.example.com`.
 * https only, a bare origin (no path, port, query or credentials), and a wildcard only as the
 * left-most label with a registrable-looking domain behind it. Returns a message when invalid.
 */
export function parseScriptHost(entry: unknown): ScriptHost | string {
  if (typeof entry !== 'string' || entry === '') return 'each host must be a string such as "https://cdn.example.com"';
  const shown = JSON.stringify(entry.slice(0, 80));
  const m = /^https:\/\/([^/?#@:\s]+)$/.exec(entry);
  if (!m) return `${shown} must be https://host, with no path, port, query or credentials (http is not allowed)`;
  const raw = m[1]!;
  const wildcard = raw.startsWith('*.');
  const host = wildcard ? raw.slice(2) : raw;
  if (host.includes('*')) return `${shown}: a wildcard is allowed only as the first label, as in https://*.example.com`;
  const labels = host.split('.');
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l))) return `${shown} is not a valid host name (lower-case letters, digits and dashes, at least two labels)`;
  if (/^\d+$/.test(labels[labels.length - 1]!)) return `${shown}: IP addresses are not allowed`;
  return { host, wildcard };
}

/** Whether `host` (a hostname) is covered by the parsed `allowed` entries. A wildcard covers exactly one extra label. */
export function scriptHostAllowed(host: string, allowed: readonly string[]): boolean {
  const h = host.toLowerCase();
  for (const entry of allowed) {
    const p = parseScriptHost(entry);
    if (typeof p === 'string') continue;
    if (!p.wildcard) { if (h === p.host) return true; continue; }
    if (h.endsWith(`.${p.host}`) && !h.slice(0, -p.host.length - 1).includes('.')) return true;
  }
  return false;
}

/** `https://host/path.js` with no credentials, port or fragment; null for anything else. */
export function remoteScriptUrl(src: string): ParsedUrl | null {
  if (!/^https:\/\//i.test(src)) return null;
  try {
    const u = new URL(src);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash) return null;
    return u;
  } catch {
    return null;
  }
}

/** A script name for logs: the file name without folders or extension. */
export function scriptName(src: string): string {
  const last = src.split('?')[0]!.split('/').pop() ?? src;
  return last.replace(/\.js$/, '').slice(0, 60) || 'script';
}

/** `x.js` and `assets/x.js` are the same asset; null when the path is not a safe `.js` asset path. */
export function localScriptPath(src: string): string | null {
  let p = src.startsWith('./') ? src.slice(2) : src;
  if (p.startsWith('assets/')) p = p.slice(7);
  if (!/^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*\.js$/.test(p)) return null;
  return `assets/${p}`;
}
