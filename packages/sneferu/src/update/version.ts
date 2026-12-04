import { readFileSync } from 'node:fs';

/** The installed CLI's own version, from its package.json: one folder above dist/ when bundled, two above src/update/ in the source tree. */
export function cliVersion(): string {
  for (const rel of ['../package.json', '../../package.json']) {
    try {
      const p = JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8')) as { name?: string; version?: string };
      if (p.name === '@hekana/sneferu' && p.version) return p.version;
    } catch { /* next candidate */ }
  }
  return '0.0.0';
}
