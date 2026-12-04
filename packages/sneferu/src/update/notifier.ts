// "A new version is out" notice: a cached, non-blocking check that never gets in the way of a command.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { cliName } from './cli-name';
import { fetchPackument, resolveRegistry, type FetchFn } from './registry';
import { isNewer, isValidVersion } from './semver';

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const CHECK_TIMEOUT_MS = 1500;
export const PACKAGE = '@hekana/sneferu';

export interface UpdateCache { checkedAt: number; latest: string }

/** ~/.config/sneferu/update-check.json, or $XDG_CONFIG_HOME/sneferu/..., or %APPDATA%\sneferu\... on Windows. */
export function updateCachePath(env: NodeJS.ProcessEnv = process.env, platform: string = process.platform): string {
  const xdg = env.XDG_CONFIG_HOME;
  let base: string;
  if (xdg && isAbsolute(xdg)) base = xdg;
  else if (platform === 'win32' && env.APPDATA) base = env.APPDATA;
  else base = join(env.HOME || env.USERPROFILE || homedir(), '.config');
  return join(base, 'sneferu', 'update-check.json');
}

export function readUpdateCache(file: string): UpdateCache | null {
  try {
    const o = JSON.parse(readFileSync(file, 'utf8')) as Partial<UpdateCache>;
    if (typeof o.checkedAt !== 'number' || typeof o.latest !== 'string') return null;
    return { checkedAt: o.checkedAt, latest: o.latest };
  } catch { return null; }
}

function writeUpdateCache(file: string, c: UpdateCache): void {
  try {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(c) + '\n');
    renameSync(tmp, file);
  } catch { /* a read-only home must not break the command */ }
}

const truthy = (v: string | undefined) => v !== undefined && v !== '' && v !== '0' && v.toLowerCase() !== 'false';

/** Why the check is skipped, or null when it may run. */
export function skipReason(o: { argv: readonly string[]; env: NodeJS.ProcessEnv; stdoutIsTTY: boolean }): string | null {
  const args = o.argv.slice(2);
  if (truthy(o.env.CI)) return 'CI';
  if (truthy(o.env.NO_UPDATE_NOTIFIER)) return 'NO_UPDATE_NOTIFIER';
  if (truthy(o.env.SNEFERU_NO_UPDATE_CHECK)) return 'SNEFERU_NO_UPDATE_CHECK';
  if (args.includes('--no-update-check')) return '--no-update-check';
  if (args.includes('--json')) return '--json';
  if (!o.stdoutIsTTY) return 'not a TTY';
  // `upgrade` does its own, fuller check
  if (['upgrade', 'update'].includes(args.find((a) => !a.startsWith('-')) ?? '')) return 'upgrade command';
  return null;
}

export function noticeLine(current: string, latest: string, name: string): string {
  return `Sneferu ${latest} is available (you have ${current}). Run: ${name} upgrade`;
}

export interface NotifierOptions {
  currentVersion: string;
  argv?: readonly string[];
  env?: NodeJS.ProcessEnv;
  stdoutIsTTY?: boolean;
  fetch?: FetchFn;
  now?: () => number;
  cwd?: string;
  timeoutMs?: number;
  platform?: string;
}

/**
 * Start the check right away and return a function that, once the command is done, gives the notice line (or null).
 * Fresh cache: no network at all. Stale cache: one request, cut off after 1.5 s; the attempt is cached either way.
 */
export function startUpdateCheck(o: NotifierOptions): () => Promise<string | null> {
  const argv = o.argv ?? process.argv;
  const env = o.env ?? process.env;
  if (skipReason({ argv, env, stdoutIsTTY: o.stdoutIsTTY ?? process.stdout.isTTY === true })) return async () => null;
  const now = o.now ?? Date.now;
  const file = updateCachePath(env, o.platform);
  const cached = readUpdateCache(file);
  const name = cliName(argv[1]);
  const line = (latest: string | undefined) =>
    latest && isValidVersion(latest) && isValidVersion(o.currentVersion) && isNewer(latest, o.currentVersion) ? noticeLine(o.currentVersion, latest, name) : null;

  if (cached && now() - cached.checkedAt < CHECK_INTERVAL_MS && now() >= cached.checkedAt) {
    const l = line(cached.latest);
    return async () => l;
  }
  const work = (async (): Promise<string | null> => {
    const timeoutMs = o.timeoutMs ?? CHECK_TIMEOUT_MS;
    let latest: string | undefined;
    try {
      const cfg = resolveRegistry(PACKAGE, { cwd: o.cwd ?? process.cwd(), env });
      latest = (await fetchPackument(PACKAGE, cfg, { ...(o.fetch ? { fetch: o.fetch } : {}), timeoutMs })).distTags.latest;
    } catch { /* offline or slow: try again tomorrow */ }
    // keep the last known version when this attempt failed, so a stale notice still shows
    writeUpdateCache(file, { checkedAt: now(), latest: latest ?? cached?.latest ?? '' });
    return line(latest ?? cached?.latest);
  })();
  work.catch(() => undefined);
  return async () => {
    // hard ceiling, in case a custom fetch ignores the abort signal
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ceiling = new Promise<null>((r) => { timer = setTimeout(() => r(null), (o.timeoutMs ?? CHECK_TIMEOUT_MS) + 100); timer.unref?.(); });
    try { return await Promise.race([work.catch(() => null), ceiling]); } finally { if (timer) clearTimeout(timer); }
  };
}
