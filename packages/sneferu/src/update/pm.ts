// Which package manager a project uses, from its lockfile.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export type PackageManager = 'pnpm' | 'npm' | 'yarn' | 'bun';

const LOCKFILES: [string, PackageManager][] = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
];

export interface PmInfo { name: PackageManager; /** absolute path of the lockfile, when one exists */ lockfile: string | null }

/** Nearest lockfile at or above `dir` (a theme can sit inside a workspace); then the package.json "packageManager" field; then npm. */
export function detectPackageManager(dir: string, env: NodeJS.ProcessEnv = process.env): PmInfo {
  let cur = resolve(dir);
  for (;;) {
    for (const [file, name] of LOCKFILES) if (existsSync(join(cur, file))) return { name, lockfile: join(cur, file) };
    const up = dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  try {
    const field = (JSON.parse(readFileSync(join(resolve(dir), 'package.json'), 'utf8')) as { packageManager?: string }).packageManager;
    const m = field && /^(pnpm|npm|yarn|bun)@/.exec(field);
    if (m) return { name: m[1] as PackageManager, lockfile: null };
  } catch { /* no package.json */ }
  const ua = /^(pnpm|npm|yarn|bun)\//.exec(env.npm_config_user_agent ?? '');
  return { name: ua ? (ua[1] as PackageManager) : 'npm', lockfile: null };
}

export function installCommand(pm: PackageManager): { cmd: string; args: string[] } {
  // pnpm refuses to change its lockfile in CI unless told it may; the upgrade changes it on purpose.
  if (pm === 'pnpm') return { cmd: 'pnpm', args: ['install', '--no-frozen-lockfile'] };
  return { cmd: pm, args: ['install'] };
}
