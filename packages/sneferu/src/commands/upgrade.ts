// sneferu upgrade: move every Sneferu package in a theme project to one newer version.

import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { cliName } from '../update/cli-name';
import { capLines, fetchReleaseNotes, RELEASES_URL, type Notes } from '../update/notes';
import { detectPackageManager, installCommand, type PackageManager } from '../update/pm';
import { fetchPackument, NetworkError, resolveRegistry, type FetchFn, type Packument } from '../update/registry';
import { compareSemver, isValidVersion } from '../update/semver';

export type Section = 'dependencies' | 'devDependencies';

export interface UpgradeOptions { dir?: string; to?: string; tag?: string; dryRun?: boolean; yes?: boolean; json?: boolean }

export interface RunOptions { cwd: string; env: NodeJS.ProcessEnv; /** send the child's stdout to stderr (keeps --json output clean) */ quiet: boolean }
export type Runner = (cmd: string, args: string[], o: RunOptions) => Promise<number>;

export interface UpgradeDeps {
  env?: NodeJS.ProcessEnv;
  fetch?: FetchFn;
  run?: Runner;
  confirm?: (question: string) => Promise<boolean>;
  /** can we ask a question? defaults to stdin and stdout both being a TTY */
  interactive?: boolean;
  /** print a line of normal output as it happens (default console.log); not used with --json */
  write?: (line: string) => void;
  writeErr?: (line: string) => void;
  /** the command that checks the project after an upgrade; return null when there is none to run */
  checkCommand?: (dir: string) => { cmd: string; args: string[] } | null;
  cliName?: string;
}

export interface PackageChange { name: string; section: Section; from: string; to: string; range: string; newRange: string }
export interface SkippedPackage { name: string; section: Section; spec: string; reason: string }

export interface UpgradeResult {
  ok: boolean;
  /** 0 on success or already up to date, 1 on any failure */
  exitCode: 0 | 1;
  status: 'up-to-date' | 'dry-run' | 'upgraded' | 'cancelled' | 'failed';
  /** everything printed, or the JSON document under --json */
  output: string;
}

const SNEFERU_NAME = /^(@hekana\/sneferu(-[a-z0-9-]+)?|@hekana\/prettier-plugin-sneferu|sneferu|create-sneferu)$/;
export const isSneferuPackage = (name: string): boolean => SNEFERU_NAME.test(name);

const LOCKFILE_NAME: Record<PackageManager, string> = { npm: 'package-lock.json', pnpm: 'pnpm-lock.yaml', yarn: 'yarn.lock', bun: 'bun.lock' };
const SECTIONS: Section[] = ['dependencies', 'devDependencies'];
const RANGE = /^(\^|~|>=|<=|>|<|=)?\s*v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

/** Split "^0.12.0" into its operator and version; null for specs we will not rewrite (workspace:, file:, git, tags, wide ranges). */
export function parseSpec(spec: string): { prefix: string; version: string } | null {
  const m = RANGE.exec(spec.trim());
  return m && m[2] ? { prefix: m[1] ?? '', version: m[2] } : null;
}

/** The same range style, pointed at a new version: ^ stays ^, ~ stays ~, an exact pin stays exact. */
export const applyVersion = (prefix: string, version: string): string => `${prefix}${version}`;

function skipReason(spec: string): string {
  if (/^(workspace|file|link|portal|git|github|https?|npm):/.test(spec) || /[/#]/.test(spec)) return 'not a registry version';
  return 'not a plain version range';
}

export function findSneferuDeps(pkg: Record<string, unknown>): { changes: { name: string; section: Section; from: string; range: string; prefix: string }[]; skipped: SkippedPackage[] } {
  const changes: { name: string; section: Section; from: string; range: string; prefix: string }[] = [];
  const skipped: SkippedPackage[] = [];
  for (const section of SECTIONS) {
    const deps = pkg[section];
    if (!deps || typeof deps !== 'object') continue;
    for (const [name, spec] of Object.entries(deps as Record<string, unknown>)) {
      if (!isSneferuPackage(name) || typeof spec !== 'string') continue;
      const p = parseSpec(spec);
      if (p) changes.push({ name, section, from: p.version, range: spec, prefix: p.prefix });
      else skipped.push({ name, section, spec, reason: skipReason(spec) });
    }
  }
  return { changes, skipped };
}

const defaultRun: Runner = (cmd, args, o) =>
  new Promise((done) => {
    const child = spawn(cmd, args, {
      cwd: o.cwd,
      env: o.env,
      stdio: ['ignore', o.quiet ? 2 : 'inherit', 'inherit'],
      shell: process.platform === 'win32',
    });
    child.on('error', () => done(127));
    child.on('close', (code) => done(code ?? 1));
  });

async function defaultConfirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer: string = await new Promise((r) => rl.question(question, r));
    return /^y(es)?$/i.test(answer.trim());
  } finally { rl.close(); }
}

/** Run `validate` with the project's own freshly installed CLI, found the way node would find it. */
function defaultCheckCommand(dir: string): { cmd: string; args: string[] } | null {
  if (!existsSync(join(dir, 'theme.json'))) return null;
  const req = createRequire(join(resolve(dir), 'package.json'));
  for (const pkg of ['@hekana/sneferu', 'sneferu']) {
    try {
      const pj = req.resolve(`${pkg}/package.json`);
      const { bin } = JSON.parse(readFileSync(pj, 'utf8')) as { bin?: string | Record<string, string> };
      const rel = typeof bin === 'string' ? bin : bin?.sneferu ?? bin?.snf;
      if (rel) return { cmd: process.execPath, args: [join(dirname(pj), rel), 'validate', '.'] };
    } catch { /* try the next name */ }
  }
  return null;
}

function table(rows: string[][]): string[] {
  const widths = (rows[0] ?? []).map((_, i) => Math.max(...rows.map((r) => (r[i] ?? '').length)));
  return rows.map((r) => `  ${r.map((c, i) => c.padEnd(widths[i] ?? 0)).join('  ').trimEnd()}`);
}

interface Snapshot { file: string; existed: boolean; content: Buffer | null }

export async function runUpgrade(opts: UpgradeOptions = {}, deps: UpgradeDeps = {}): Promise<UpgradeResult> {
  const env = deps.env ?? process.env;
  const name = deps.cliName ?? cliName();
  const dir = resolve(opts.dir ?? '.');
  const json = opts.json === true;
  const lines: string[] = [];
  const out = (l = '') => { lines.push(l); if (!json) (deps.write ?? console.log)(l); };
  const err = (l: string) => { lines.push(l); if (!json) (deps.writeErr ?? console.error)(l); };

  const state: {
    status: UpgradeResult['status']; error?: string; target?: string; packageManager?: PackageManager;
    packages: PackageChange[]; skipped: SkippedPackage[]; notes: Notes | null;
    check: { ran: boolean; ok?: boolean; skipped?: string } | null; rolledBack: boolean;
  } = { status: 'failed', packages: [], skipped: [], notes: null, check: null, rolledBack: false };

  const finish = (status: UpgradeResult['status'], error?: string): UpgradeResult => {
    state.status = status;
    const ok = status !== 'failed' && status !== 'cancelled';
    if (error) { state.error = error; err(error); }
    const output = json
      ? JSON.stringify({
        ok, status, dryRun: opts.dryRun === true, target: state.target ?? null, packageManager: state.packageManager ?? null,
        packages: state.packages, skipped: state.skipped,
        notes: state.notes ? { text: state.notes.text, url: state.notes.url } : null,
        check: state.check, rolledBack: state.rolledBack, ...(state.error ? { error: state.error } : {}),
      }, null, 2)
      : lines.join('\n');
    return { ok, exitCode: ok ? 0 : 1, status, output };
  };
  const fail = (msg: string) => finish('failed', `✖ ${msg}`);

  if (opts.to && opts.tag) return fail('use either --to <version> or --tag <tag>, not both');
  if (opts.to && !isValidVersion(opts.to)) return fail(`--to ${opts.to} is not a version (expected something like 0.13.0)`);
  const explicit = opts.to ? opts.to.replace(/^v/, '') : undefined;
  const tag = opts.tag ?? 'latest';

  // 1. what the project depends on
  const pkgPath = join(dir, 'package.json');
  if (!existsSync(pkgPath)) return fail(`no package.json in ${dir}; run ${name} upgrade inside a theme project that depends on Sneferu`);
  const pkgText = readFileSync(pkgPath, 'utf8');
  let pkg: Record<string, unknown>;
  try { pkg = JSON.parse(pkgText) as Record<string, unknown>; } catch (e) { return fail(`package.json is not valid JSON (${(e as Error).message})`); }
  const found = findSneferuDeps(pkg);
  state.skipped = found.skipped;
  if (found.changes.length === 0) {
    const why = found.skipped.length ? ` (${found.skipped.map((s) => `${s.name}@${s.spec}`).join(', ')} cannot be upgraded automatically)` : '';
    return fail(`no Sneferu package to upgrade in ${pkgPath}${why}`);
  }

  // 2. what the registry has
  const names = [...new Set(found.changes.map((c) => c.name))];
  const packuments = new Map<string, Packument>();
  try {
    await Promise.all(names.map(async (n) => {
      const cfg = resolveRegistry(n, { cwd: dir, env });
      packuments.set(n, await fetchPackument(n, cfg, deps.fetch ? { fetch: deps.fetch } : {}));
    }));
  } catch (e) {
    const msg = (e as Error).message;
    return fail(e instanceof NetworkError ? `Could not check for a new version: ${msg}. Check your connection and try again.` : msg);
  }

  let target = explicit;
  if (!target) {
    const tags: string[] = [];
    for (const n of names) {
      const v = packuments.get(n)!.distTags[tag];
      if (!v || !isValidVersion(v)) return fail(`${n} has no "${tag}" dist-tag on the registry`);
      tags.push(v);
    }
    target = tags.reduce((a, b) => (compareSemver(a, b) >= 0 ? a : b));
  }
  for (const n of names) {
    if (!packuments.get(n)!.versions.includes(target)) return fail(`${n} has no version ${target} on the registry (all Sneferu packages must share one version)`);
  }
  state.target = target;
  const pm = detectPackageManager(dir, env);
  state.packageManager = pm.name;

  // 3. up to date?
  const behind = found.changes.filter((c) => (explicit ? compareSemver(c.from, target!) !== 0 : compareSemver(c.from, target!) < 0));
  state.packages = behind.map((c) => ({ name: c.name, section: c.section, from: c.from, to: target!, range: c.range, newRange: applyVersion(c.prefix, target!) }));
  if (behind.length === 0) {
    const cur = found.changes.map((c) => c.from).reduce((a, b) => (compareSemver(a, b) >= 0 ? a : b));
    out(`Sneferu is already up to date (${cur}).`);
    return finish('up-to-date');
  }

  // 4. show the plan
  const fromVersions = behind.map((c) => c.from).reduce((a, b) => (compareSemver(a, b) <= 0 ? a : b));
  const downgrade = compareSemver(target, fromVersions) < 0;
  out(`Sneferu ${downgrade ? 'downgrade' : 'upgrade'} for ${dir}`);
  out();
  for (const l of table([['Package', 'Current', 'Target'], ...behind.map((c) => [c.name, c.from, target!])])) out(l);
  for (const s of found.skipped) out(`  skipped ${s.name}@${s.spec}: ${s.reason}`);

  if (!downgrade) {
    state.notes = await fetchReleaseNotes(fromVersions, target, deps.fetch ? { fetch: deps.fetch } : {});
    out();
    if (state.notes) {
      const { lines: body, truncated } = capLines(state.notes.text);
      out(`Release notes, ${fromVersions} to ${target}:`);
      for (const l of body) out(l ? `  ${l}` : '');
      if (truncated) out('  ...');
      out(`  Full notes: ${state.notes.url}`);
    } else {
      out(`Release notes: ${RELEASES_URL}`);
    }
  }

  if (opts.dryRun) {
    out();
    out('Dry run: nothing was changed.');
    return finish('dry-run');
  }

  // 5. confirm
  const install = installCommand(pm.name);
  if (!opts.yes) {
    const interactive = deps.interactive ?? (process.stdin.isTTY === true && process.stdout.isTTY === true);
    if (!interactive || json) return fail(`Not an interactive shell: pass --yes to upgrade without a prompt.`);
    const okToGo = await (deps.confirm ?? defaultConfirm)(`\nUpdate ${behind.length} package${behind.length === 1 ? '' : 's'} to ${target} and run ${install.cmd} install? [y/N] `);
    if (!okToGo) { out('Cancelled. Nothing was changed.'); return finish('cancelled'); }
  }

  // 6. back up, rewrite, install
  const lockfile = pm.lockfile ?? join(dir, LOCKFILE_NAME[pm.name]); // an install may create it
  const snaps: Snapshot[] = [pkgPath, lockfile].map((file) => {
    const existed = existsSync(file);
    return { file, existed, content: existed ? readFileSync(file) : null };
  });
  const restore = () => {
    for (const s of snaps) {
      try { if (s.content) writeFileSync(s.file, s.content); else if (!s.existed) rmSync(s.file, { force: true }); } catch { /* reported below */ }
    }
    state.rolledBack = true;
  };

  const indent = /^\{\r?\n([ \t]+)"/.exec(pkgText)?.[1] ?? '  ';
  const eol = pkgText.endsWith('\n') ? '\n' : '';
  for (const c of behind) (pkg[c.section] as Record<string, string>)[c.name] = applyVersion(c.prefix, target);
  writeFileSync(pkgPath, JSON.stringify(pkg, null, indent) + eol);
  out();
  out(`Updated package.json. Running ${install.cmd} ${install.args.join(' ')}`);

  const run = deps.run ?? defaultRun;
  const runOpts: RunOptions = { cwd: dir, env, quiet: json };
  const code = await run(install.cmd, install.args, runOpts);
  if (code !== 0) {
    restore();
    return fail(`${install.cmd} install failed (exit ${code}). package.json${' and the lockfile were'} restored to ${fromVersions}; nothing else changed. Run ${install.cmd} install to resync node_modules.`);
  }

  // 7. check the theme with the new version
  const checkCmd = (deps.checkCommand ?? defaultCheckCommand)(dir);
  if (!checkCmd) {
    state.check = { ran: false, skipped: 'no theme.json or no installed sneferu CLI to check with' };
    out('Check skipped: no theme to validate here.');
  } else {
    out(`Checking the theme: ${name} validate`);
    const c = await run(checkCmd.cmd, checkCmd.args, runOpts);
    state.check = { ran: true, ok: c === 0 };
    if (c !== 0) {
      restore();
      const again = await run(install.cmd, install.args, runOpts); // put node_modules back in step with the restored files
      return fail(`The theme check failed with ${target} (exit ${c}). package.json${' and the lockfile were'} restored to ${fromVersions}${again === 0 ? ' and dependencies reinstalled' : `; run ${install.cmd} install to resync node_modules`}.`);
    }
    out('Check passed.');
  }
  out();
  out(`Done: ${behind.length} package${behind.length === 1 ? '' : 's'} now at ${target}.`);
  return finish('upgraded');
}
