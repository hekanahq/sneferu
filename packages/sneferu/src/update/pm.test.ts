import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectPackageManager, installCommand } from './pm';

const project = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'snf-pm-'));
  for (const [f, c] of Object.entries(files)) writeFileSync(join(dir, f), c);
  return dir;
};
const NO_UA = {} as NodeJS.ProcessEnv;

describe('detectPackageManager', () => {
  it.each([
    ['pnpm-lock.yaml', 'pnpm'],
    ['yarn.lock', 'yarn'],
    ['bun.lockb', 'bun'],
    ['bun.lock', 'bun'],
    ['package-lock.json', 'npm'],
    ['npm-shrinkwrap.json', 'npm'],
  ])('%s means %s', (lock, pm) => {
    const dir = project({ [lock]: '' });
    expect(detectPackageManager(dir, NO_UA)).toEqual({ name: pm, lockfile: join(dir, lock) });
  });

  it('finds a lockfile in a parent workspace', () => {
    const root = project({ 'pnpm-lock.yaml': '' });
    const theme = join(root, 'themes', 'shop');
    mkdirSync(theme, { recursive: true });
    expect(detectPackageManager(theme, NO_UA).name).toBe('pnpm');
  });

  it('falls back to the packageManager field, then the user agent, then npm', () => {
    expect(detectPackageManager(project({ 'package.json': '{"packageManager":"yarn@4.1.0"}' }), NO_UA)).toEqual({ name: 'yarn', lockfile: null });
    expect(detectPackageManager(project({ 'package.json': '{}' }), { npm_config_user_agent: 'bun/1.1.0 npm/? node/v22' })).toEqual({ name: 'bun', lockfile: null });
    expect(detectPackageManager(project({ 'package.json': '{}' }), NO_UA).name).toBe('npm');
  });

  it('builds the install command', () => {
    expect(installCommand('npm')).toEqual({ cmd: 'npm', args: ['install'] });
    expect(installCommand('pnpm').args).toContain('--no-frozen-lockfile');
    expect(installCommand('yarn').cmd).toBe('yarn');
    expect(installCommand('bun').cmd).toBe('bun');
  });
});
