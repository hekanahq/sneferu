import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeNet, lockstep } from '../test-utils/fake-registry';
import { cliName } from './cli-name';
import { updateHelpText } from './help';
import { CHECK_INTERVAL_MS, noticeLine, skipReason, startUpdateCheck, updateCachePath } from './notifier';

const HOUR = 60 * 60 * 1000;
let home: string;
let env: NodeJS.ProcessEnv;
let cache: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'snf-notify-'));
  env = { XDG_CONFIG_HOME: join(home, 'cfg'), HOME: home };
  cache = join(home, 'cfg', 'sneferu', 'update-check.json');
});

const newest = () => fakeNet({ packages: lockstep('0.13.0', ['0.12.0', '0.13.0']) });
const start = (o: Partial<Parameters<typeof startUpdateCheck>[0]> = {}) =>
  startUpdateCheck({ currentVersion: '0.12.0', argv: ['node', '/x/node_modules/.bin/sneferu', 'validate'], env, stdoutIsTTY: true, cwd: home, ...o });

describe('update notice', () => {
  it('prints the one-line notice from a fresh check and caches it', async () => {
    const net = newest();
    const line = await start({ fetch: net.fetch, now: () => 1_000_000 })();
    expect(line).toBe('Sneferu 0.13.0 is available (you have 0.12.0). Run: sneferu upgrade');
    expect(JSON.parse(readFileSync(cache, 'utf8'))).toEqual({ checkedAt: 1_000_000, latest: '0.13.0' });
    expect(net.calls).toHaveLength(1);
  });

  it('asks the registry at most once in 24 hours', async () => {
    const net = newest();
    await start({ fetch: net.fetch, now: () => 5_000_000 })();
    const again = await start({ fetch: net.fetch, now: () => 5_000_000 + 23 * HOUR })();
    expect(again).toContain('0.13.0 is available');
    expect(net.calls).toHaveLength(1);
    await start({ fetch: net.fetch, now: () => 5_000_000 + CHECK_INTERVAL_MS + 1 })();
    expect(net.calls).toHaveLength(2);
  });

  it('says nothing when up to date, or when the registry has an older version', async () => {
    expect(await start({ fetch: newest().fetch, currentVersion: '0.13.0' })()).toBeNull();
    expect(await start({ fetch: newest().fetch, currentVersion: '0.14.0-next.1' })()).toBeNull();
  });

  it('uses the command name the user typed, and never suggests npx snf', async () => {
    const snf = await start({ fetch: newest().fetch, argv: ['node', '/usr/local/bin/snf', 'dev'] })();
    expect(snf).toBe('Sneferu 0.13.0 is available (you have 0.12.0). Run: snf upgrade');
    for (const l of [snf!, noticeLine('0.12.0', '0.13.0', 'sneferu'), updateHelpText('snf'), updateHelpText('sneferu')]) expect(l).not.toMatch(/npx snf/i);
    expect(updateHelpText('sneferu')).toContain('npx sneferu');
  });

  it('never shows an emoji or a box', () => {
    expect(noticeLine('0.12.0', '0.13.0', 'sneferu')).toMatch(/^[\x20-\x7e]+$/);
  });

  it('keeps showing the last known version when a later check fails', async () => {
    mkdirSync(dirname(cache), { recursive: true });
    writeFileSync(cache, JSON.stringify({ checkedAt: 1, latest: '0.13.0' }));
    const line = await start({ fetch: fakeNet({ offline: true }).fetch, now: () => 1 + 2 * CHECK_INTERVAL_MS })();
    expect(line).toContain('0.13.0 is available');
    expect(JSON.parse(readFileSync(cache, 'utf8')).checkedAt).toBe(1 + 2 * CHECK_INTERVAL_MS);
  });

  it('gives up after 1.5 seconds and stays quiet', async () => {
    const t0 = Date.now();
    const line = await start({ fetch: fakeNet({ hang: true }).fetch, timeoutMs: 50 })();
    expect(line).toBeNull();
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(existsSync(cache)).toBe(true); // the failed attempt is remembered, so the next command is not delayed
  });

  it('uses the 1.5 second limit by default', async () => {
    const { CHECK_TIMEOUT_MS } = await import('./notifier');
    expect(CHECK_TIMEOUT_MS).toBe(1500);
  });

  it('survives a corrupt cache and an unwritable config dir', async () => {
    mkdirSync(dirname(cache), { recursive: true });
    writeFileSync(cache, '{not json');
    expect(await start({ fetch: newest().fetch })()).toContain('0.13.0');
    writeFileSync(join(home, 'file'), '');
    const blocked = { ...env, XDG_CONFIG_HOME: join(home, 'file') };
    expect(await start({ fetch: newest().fetch, env: blocked })()).toContain('0.13.0');
  });
});

describe('when the check is skipped', () => {
  const base = { argv: ['node', 'sneferu', 'validate'], env: {} as NodeJS.ProcessEnv, stdoutIsTTY: true };
  it('runs on an interactive terminal', () => expect(skipReason(base)).toBeNull());
  it.each([
    ['CI', { CI: 'true' }],
    ['NO_UPDATE_NOTIFIER', { NO_UPDATE_NOTIFIER: '1' }],
    ['SNEFERU_NO_UPDATE_CHECK', { SNEFERU_NO_UPDATE_CHECK: '1' }],
  ])('skips with %s', (why, e) => expect(skipReason({ ...base, env: e })).toBe(why));
  it('does not skip when the variable is 0 or empty', () => {
    expect(skipReason({ ...base, env: { CI: '', NO_UPDATE_NOTIFIER: '0' } })).toBeNull();
  });
  it('skips with --no-update-check, --json, a pipe, and the upgrade command itself', () => {
    expect(skipReason({ ...base, argv: ['node', 'sneferu', 'build', '--no-update-check'] })).toBe('--no-update-check');
    expect(skipReason({ ...base, argv: ['node', 'sneferu', 'upgrade', '--json'] })).toBe('--json');
    expect(skipReason({ ...base, stdoutIsTTY: false })).toBe('not a TTY');
    expect(skipReason({ ...base, argv: ['node', 'sneferu', 'update'] })).toBe('upgrade command');
  });

  it('makes no request and writes no cache when skipped', async () => {
    const net = newest();
    for (const o of [{ env: { ...env, CI: '1' } }, { stdoutIsTTY: false }, { argv: ['node', 'sneferu', 'x', '--json'] }, { env: { ...env, NO_UPDATE_NOTIFIER: '1' } }]) {
      expect(await start({ fetch: net.fetch, ...o })()).toBeNull();
    }
    expect(net.calls).toHaveLength(0);
    expect(existsSync(cache)).toBe(false);
  });
});

describe('names and paths', () => {
  it('reads snf or sneferu from how the CLI was started', () => {
    expect(cliName('/usr/bin/snf')).toBe('snf');
    expect(cliName('/p/.bin/snf.cmd')).toBe('snf');
    expect(cliName('/p/node_modules/.bin/sneferu')).toBe('sneferu');
    expect(cliName('/p/dist/cli.js')).toBe('sneferu');
    expect(cliName(undefined)).toBe('sneferu');
  });
  it('puts the cache in the XDG, Windows or home config dir', () => {
    expect(updateCachePath({ XDG_CONFIG_HOME: '/xdg' }, 'linux')).toBe('/xdg/sneferu/update-check.json');
    expect(updateCachePath({ HOME: '/home/a' }, 'linux')).toBe('/home/a/.config/sneferu/update-check.json');
    expect(updateCachePath({ APPDATA: '/AppData/Roaming', HOME: '/h' }, 'win32')).toBe('/AppData/Roaming/sneferu/update-check.json');
  });
});
