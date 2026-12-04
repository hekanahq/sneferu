import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeNet, lockstep, type FakeNetOptions } from '../test-utils/fake-registry';
import { applyVersion, findSneferuDeps, parseSpec, runUpgrade, type Runner, type UpgradeDeps } from './upgrade';

const VERSIONS = ['0.11.0', '0.12.0', '0.13.0', '0.14.0-next.1'];
const CHANGELOG = '# @hekana/sneferu\n\n## 0.13.0\n\n### Minor Changes\n\n- Adds sneferu upgrade\n\n## 0.12.0\n\n### Minor Changes\n\n- old thing\n';

let dir: string;
let env: NodeJS.ProcessEnv;
const PKG = {
  name: 'my-theme',
  dependencies: { '@hekana/sneferu': '^0.12.0', 'left-pad': '^1.0.0' },
  devDependencies: { sneferu: '0.12.0', 'create-sneferu': '~0.12.0' },
};
const writePkg = (p: unknown = PKG) => writeFileSync(join(dir, 'package.json'), JSON.stringify(p, null, 2) + '\n');
const readPkg = () => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snf-up-'));
  env = { HOME: dir, XDG_CONFIG_HOME: join(dir, '.cfg') };
  writePkg();
  writeFileSync(join(dir, 'package-lock.json'), '{"lockfileVersion":3,"old":true}\n');
});

const net = (o: FakeNetOptions = {}) => fakeNet({ packages: lockstep('0.13.0', VERSIONS, { next: '0.14.0-next.1' }), changelog: CHANGELOG, releases: null, ...o });

interface Call { cmd: string; args: string[]; quiet: boolean }
function harness(over: { installCode?: number; checkCode?: number | null; n?: ReturnType<typeof fakeNet>; interactive?: boolean; answer?: boolean } = {}) {
  const calls: Call[] = [];
  const out: string[] = [];
  const errs: string[] = [];
  const n = over.n ?? net();
  const run: Runner = async (cmd, args, o) => {
    calls.push({ cmd, args, quiet: o.quiet });
    if (args[0] === 'install') {
      // a real install rewrites the lockfile
      if (readFileSync(join(dir, 'package.json'), 'utf8').includes('0.13.0')) writeFileSync(join(dir, 'package-lock.json'), '{"lockfileVersion":3,"new":true}\n');
      return over.installCode ?? 0;
    }
    return over.checkCode ?? 0;
  };
  const deps: UpgradeDeps = {
    env, fetch: n.fetch, run, cliName: 'sneferu',
    interactive: over.interactive ?? false,
    write: (l) => out.push(l), writeErr: (l) => errs.push(l),
    confirm: async () => over.answer ?? true,
    checkCommand: () => (over.checkCode === null ? null : { cmd: 'node', args: ['cli.js', 'validate', '.'] }),
  };
  return { calls, out, errs, n, deps };
}

describe('range preservation', () => {
  it('keeps ^, ~ and exact', () => {
    expect(parseSpec('^0.12.0')).toEqual({ prefix: '^', version: '0.12.0' });
    expect(parseSpec('~0.12.0')).toEqual({ prefix: '~', version: '0.12.0' });
    expect(parseSpec('0.12.0')).toEqual({ prefix: '', version: '0.12.0' });
    expect(parseSpec('>=0.12.0')).toEqual({ prefix: '>=', version: '0.12.0' });
    expect(parseSpec('^0.13.0-next.1')).toEqual({ prefix: '^', version: '0.13.0-next.1' });
    for (const s of ['workspace:^', 'file:../x', 'latest', '*', '^0.12.0 || ^0.13.0', 'github:a/b', '0.x']) expect(parseSpec(s)).toBeNull();
    expect(applyVersion('~', '0.13.0')).toBe('~0.13.0');
  });

  it('finds every Sneferu package in both sections and nothing else', () => {
    const r = findSneferuDeps({ ...PKG, dependencies: { ...PKG.dependencies, '@hekana/sneferu-core': 'workspace:^', '@hekana/other': '^1.0.0' } });
    expect(r.changes.map((c) => c.name).sort()).toEqual(['@hekana/sneferu', 'create-sneferu', 'sneferu']);
    expect(r.skipped.map((s) => s.name)).toEqual(['@hekana/sneferu-core']);
  });

  it('writes the new version with each package keeping its style', async () => {
    const h = harness();
    const r = await runUpgrade({ dir, yes: true }, h.deps);
    expect(r).toMatchObject({ ok: true, exitCode: 0, status: 'upgraded' });
    const p = readPkg();
    expect(p.dependencies).toEqual({ '@hekana/sneferu': '^0.13.0', 'left-pad': '^1.0.0' });
    expect(p.devDependencies).toEqual({ sneferu: '0.13.0', 'create-sneferu': '~0.13.0' });
    expect(readFileSync(join(dir, 'package.json'), 'utf8').endsWith('}\n')).toBe(true);
  });
});

describe('sneferu upgrade', () => {
  it('shows a table and the release notes, installs with the detected manager, then checks the theme', async () => {
    const h = harness();
    await runUpgrade({ dir, yes: true }, h.deps);
    const text = h.out.join('\n');
    expect(text).toMatch(/@hekana\/sneferu\s+0\.12\.0\s+0\.13\.0/);
    expect(text).toMatch(/create-sneferu\s+0\.12\.0\s+0\.13\.0/);
    expect(text).toContain('Release notes, 0.12.0 to 0.13.0');
    expect(text).toContain('Adds sneferu upgrade');
    expect(text).not.toContain('old thing');
    expect(text).toContain('Full notes: https://github.com/hekanahq/sneferu/blob/main/packages/sneferu/CHANGELOG.md');
    expect(h.calls.map((c) => [c.cmd, c.args[0]])).toEqual([['npm', 'install'], ['node', 'cli.js']]);
    expect(text).toContain('Check passed.');
    expect(text).toContain('3 packages now at 0.13.0');
  });

  it('prefers GitHub Releases and caps the notes at 15 lines plus a link', async () => {
    const body = Array.from({ length: 40 }, (_, i) => `- change ${i}`).join('\n');
    const h = harness({ n: net({ releases: [{ tag_name: '@hekana/sneferu@0.13.0', body, html_url: 'https://github.com/hekanahq/sneferu/releases/tag/x' }, { tag_name: '@hekana/sneferu@0.12.0', body: 'old' }, { tag_name: '@hekana/sneferu-core@0.13.0', body: 'other' }] }) });
    await runUpgrade({ dir, dryRun: true }, h.deps);
    const notes = h.out.filter((l) => l.startsWith('  - change') || l.startsWith('  0.13.0'));
    expect(notes.length).toBeLessThanOrEqual(15);
    expect(h.out.join('\n')).toContain('  ...');
    expect(h.out).toContain('  Full notes: https://github.com/hekanahq/sneferu/releases/tag/x');
    expect(h.out.join('\n')).not.toContain('other');
  });

  it('works when no notes can be fetched', async () => {
    const h = harness({ n: net({ changelog: null }) });
    const r = await runUpgrade({ dir, dryRun: true }, h.deps);
    expect(r.ok).toBe(true);
    expect(h.out.join('\n')).toContain('Release notes: https://github.com/hekanahq/sneferu/releases');
  });

  it('detects pnpm, yarn and bun from the lockfile', async () => {
    for (const [lock, cmd, args] of [['pnpm-lock.yaml', 'pnpm', ['install', '--no-frozen-lockfile']], ['yarn.lock', 'yarn', ['install']], ['bun.lockb', 'bun', ['install']]] as const) {
      dir = mkdtempSync(join(tmpdir(), 'snf-up-'));
      writePkg();
      writeFileSync(join(dir, lock), '');
      const h = harness();
      await runUpgrade({ dir, yes: true }, h.deps);
      expect(h.calls[0]).toMatchObject({ cmd, args });
    }
  });

  it('says so in one line and exits 0 when already up to date', async () => {
    writePkg({ ...PKG, dependencies: { '@hekana/sneferu': '^0.13.0' }, devDependencies: {} });
    const h = harness();
    const r = await runUpgrade({ dir, yes: true }, h.deps);
    expect(r).toMatchObject({ ok: true, exitCode: 0, status: 'up-to-date' });
    expect(h.out).toEqual(['Sneferu is already up to date (0.13.0).']);
    expect(h.calls).toHaveLength(0);
  });

  it('does not downgrade from a newer prerelease to latest, but --tag next upgrades to it', async () => {
    writePkg({ dependencies: { '@hekana/sneferu': '^0.14.0-next.1' } });
    expect((await runUpgrade({ dir, yes: true }, harness().deps)).status).toBe('up-to-date');
    writePkg({ dependencies: { '@hekana/sneferu': '^0.12.0' } });
    const h = harness();
    await runUpgrade({ dir, yes: true, tag: 'next' }, h.deps);
    expect(readPkg().dependencies['@hekana/sneferu']).toBe('^0.14.0-next.1');
  });

  it('--to pins a version, and refuses one the registry lacks', async () => {
    await runUpgrade({ dir, yes: true, to: '0.11.0' }, harness().deps);
    expect(readPkg().dependencies['@hekana/sneferu']).toBe('^0.11.0');
    writePkg();
    const h = harness();
    const r = await runUpgrade({ dir, yes: true, to: '9.9.9' }, h.deps);
    expect(r.exitCode).toBe(1);
    expect(r.output).toContain('no version 9.9.9');
    expect((await runUpgrade({ dir, to: 'soon' }, harness().deps)).output).toContain('not a version');
    expect((await runUpgrade({ dir, to: '0.13.0', tag: 'next' }, harness().deps)).exitCode).toBe(1);
  });

  it('fails clearly and exits 1 when the registry cannot be reached, touching nothing', async () => {
    const before = readFileSync(join(dir, 'package.json'), 'utf8');
    const h = harness({ n: fakeNet({ offline: true }) });
    const r = await runUpgrade({ dir, yes: true }, h.deps);
    expect(r).toMatchObject({ ok: false, exitCode: 1 });
    expect(r.output).toContain('Could not check for a new version');
    expect(h.errs.join('\n')).toContain('Check your connection');
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(before);
    expect(h.calls).toHaveLength(0);
  });

  it('honours a registry from the project .npmrc', async () => {
    writeFileSync(join(dir, '.npmrc'), 'registry=https://mirror.example/npm/\n');
    const n = net({ registry: 'https://mirror.example/npm' });
    const h = harness({ n });
    const r = await runUpgrade({ dir, dryRun: true }, h.deps);
    expect(r.ok).toBe(true);
    expect(n.calls.some((u) => u.startsWith('https://mirror.example/npm/'))).toBe(true);
    expect(n.calls.some((u) => u.startsWith('https://registry.npmjs.org/'))).toBe(false);
  });

  it('errors when there is no package.json or no Sneferu dependency', async () => {
    writePkg({ dependencies: { 'left-pad': '1.0.0' } });
    expect((await runUpgrade({ dir, yes: true }, harness().deps)).output).toContain('no Sneferu package to upgrade');
    expect((await runUpgrade({ dir: join(dir, 'missing'), yes: true }, harness().deps)).output).toContain('no package.json');
  });
});

describe('confirmation', () => {
  it('asks in a terminal and stops on no', async () => {
    const h = harness({ interactive: true, answer: false });
    const r = await runUpgrade({ dir }, h.deps);
    expect(r.status).toBe('cancelled');
    expect(readPkg().dependencies['@hekana/sneferu']).toBe('^0.12.0');
    expect(h.calls).toHaveLength(0);
  });

  it('goes ahead on yes', async () => {
    const h = harness({ interactive: true, answer: true });
    expect((await runUpgrade({ dir }, h.deps)).status).toBe('upgraded');
  });

  it('requires --yes when the shell is not interactive', async () => {
    const h = harness({ interactive: false });
    const r = await runUpgrade({ dir }, h.deps);
    expect(r.exitCode).toBe(1);
    expect(r.output).toContain('pass --yes');
    expect(readPkg().dependencies['@hekana/sneferu']).toBe('^0.12.0');
  });
});

describe('rollback', () => {
  it('restores package.json and the lockfile when the install fails', async () => {
    const pkgBefore = readFileSync(join(dir, 'package.json'), 'utf8');
    const lockBefore = readFileSync(join(dir, 'package-lock.json'), 'utf8');
    const h = harness({ installCode: 1 });
    const r = await runUpgrade({ dir, yes: true }, h.deps);
    expect(r).toMatchObject({ ok: false, exitCode: 1, status: 'failed' });
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(pkgBefore);
    expect(readFileSync(join(dir, 'package-lock.json'), 'utf8')).toBe(lockBefore);
    expect(r.output).toMatch(/npm install failed \(exit 1\).*restored/);
    expect(h.calls).toHaveLength(1); // no check after a failed install
  });

  it('restores everything, and reinstalls, when the theme check fails', async () => {
    const pkgBefore = readFileSync(join(dir, 'package.json'), 'utf8');
    const lockBefore = readFileSync(join(dir, 'package-lock.json'), 'utf8');
    const h = harness({ checkCode: 3 });
    const r = await runUpgrade({ dir, yes: true }, h.deps);
    expect(r.exitCode).toBe(1);
    expect(r.output).toContain('The theme check failed with 0.13.0');
    expect(r.output).toContain('restored to 0.12.0 and dependencies reinstalled');
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(pkgBefore);
    expect(readFileSync(join(dir, 'package-lock.json'), 'utf8')).toBe(lockBefore);
    expect(h.calls.map((c) => c.args[0])).toEqual(['install', 'cli.js', 'install']);
  });

  it('removes a lockfile the failed install created', async () => {
    const h = harness({ installCode: 1 });
    const lock = join(dir, 'package-lock.json');
    writeFileSync(lock, 'x');
    // no lockfile at all before the run
    const dir2 = mkdtempSync(join(tmpdir(), 'snf-up-'));
    writeFileSync(join(dir2, 'package.json'), JSON.stringify(PKG));
    const runner: Runner = async () => { writeFileSync(join(dir2, 'package-lock.json'), 'new'); return 1; };
    await runUpgrade({ dir: dir2, yes: true }, { ...h.deps, run: runner, env: { ...env, npm_config_user_agent: 'npm/10' } });
    expect(existsSync(join(dir2, 'package-lock.json'))).toBe(false);
  });

  it('skips the check when there is no theme here', async () => {
    const h = harness({ checkCode: null });
    const r = await runUpgrade({ dir, yes: true }, h.deps);
    expect(r.status).toBe('upgraded');
    expect(h.out.join('\n')).toContain('Check skipped');
  });
});

describe('--dry-run and --json', () => {
  it('dry-run prints the plan and changes nothing', async () => {
    const pkgBefore = readFileSync(join(dir, 'package.json'), 'utf8');
    const h = harness();
    const r = await runUpgrade({ dir, dryRun: true }, h.deps);
    expect(r).toMatchObject({ ok: true, exitCode: 0, status: 'dry-run' });
    expect(h.out.join('\n')).toContain('Dry run: nothing was changed.');
    expect(h.out.join('\n')).toMatch(/@hekana\/sneferu\s+0\.12\.0\s+0\.13\.0/);
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(pkgBefore);
    expect(h.calls).toHaveLength(0);
  });

  it('--json prints one document and nothing else', async () => {
    const h = harness();
    const r = await runUpgrade({ dir, dryRun: true, json: true }, h.deps);
    expect(h.out).toEqual([]);
    const j = JSON.parse(r.output);
    expect(j).toMatchObject({ ok: true, status: 'dry-run', dryRun: true, target: '0.13.0', packageManager: 'npm', rolledBack: false });
    expect(j.packages).toContainEqual({ name: '@hekana/sneferu', section: 'dependencies', from: '0.12.0', to: '0.13.0', range: '^0.12.0', newRange: '^0.13.0' });
    expect(j.packages).toContainEqual(expect.objectContaining({ name: 'create-sneferu', newRange: '~0.13.0' }));
    expect(j.notes.text).toContain('Adds sneferu upgrade');
  });

  it('--json reports an upgrade, a failure with rollback, and the install output goes to stderr', async () => {
    const h = harness();
    const ok = JSON.parse((await runUpgrade({ dir, yes: true, json: true }, h.deps)).output);
    expect(ok).toMatchObject({ ok: true, status: 'upgraded', check: { ran: true, ok: true } });
    expect(h.calls.every((c) => c.quiet)).toBe(true);

    writePkg();
    const bad = JSON.parse((await runUpgrade({ dir, yes: true, json: true }, harness({ installCode: 1 }).deps)).output);
    expect(bad).toMatchObject({ ok: false, status: 'failed', rolledBack: true });
    expect(bad.error).toContain('restored');
  });

  it('--json without --yes does not prompt', async () => {
    const r = await runUpgrade({ dir, json: true }, harness({ interactive: true }).deps);
    expect(JSON.parse(r.output)).toMatchObject({ ok: false });
  });

  it('--json for an up-to-date project and an unreachable registry', async () => {
    writePkg({ dependencies: { '@hekana/sneferu': '0.13.0' } });
    expect(JSON.parse((await runUpgrade({ dir, json: true }, harness().deps)).output)).toMatchObject({ ok: true, status: 'up-to-date' });
    const off = JSON.parse((await runUpgrade({ dir, json: true }, harness({ n: fakeNet({ offline: true }) }).deps)).output);
    expect(off).toMatchObject({ ok: false, status: 'failed' });
  });
});

describe('names', () => {
  it('uses the name the user ran and never prints npx snf', async () => {
    const h = harness();
    const r = await runUpgrade({ dir: join(dir, 'none'), yes: true }, { ...h.deps, cliName: 'snf' });
    expect(r.output).toContain('snf upgrade inside a theme project');
    expect(r.output).not.toMatch(/npx snf/);
  });
});
