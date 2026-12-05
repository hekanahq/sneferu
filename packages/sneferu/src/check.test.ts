import { describe, expect, it, beforeEach } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInit } from './commands/init';
import { runCheck } from './commands/check';
import { runValidate } from './commands/validate';

let dir: string;
beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'snf-chk-')), 'shop');
  runInit(dir, {});
});

const add = (rel: string, text: string) => {
  const p = join(dir, rel);
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, text);
};

describe('sneferu check', () => {
  it('passes the starter with no errors', () => {
    const r = runCheck(dir);
    expect(r.exitCode).toBe(0);
    expect(r.output).toMatch(/no findings/);
  });

  it('prints findings as file:line:col and exits 0 for warnings', () => {
    add('sections/bad.snf', '<h1>a</h1>\n<h3>b</h3>\n<img src="x">');
    const r = runCheck(dir);
    expect(r.output).toMatch(/sections\/bad\.snf:2:1 +warning +HeadingOrder/);
    expect(r.output).toMatch(/sections\/bad\.snf:3:1 +warning +ImgAltText/);
    expect(r.exitCode).toBe(0);
  });

  it('exits 1 when a check is raised to error, or with --fail-on warning', () => {
    add('sections/bad.snf', '<img src="x" width="1" height="1">');
    expect(runCheck(dir, { failOn: 'warning' }).exitCode).toBe(1);
    add('.sneferu-check.json', JSON.stringify({ checks: { ImgAltText: 'error' } }));
    expect(runCheck(dir).exitCode).toBe(1);
    expect(runCheck(dir, { failOn: 'never' }).exitCode).toBe(0);
  });

  it('--json prints the report', () => {
    add('sections/bad.snf', '<img src="x">');
    const j = JSON.parse(runCheck(dir, { json: true, only: 'ImgAltText' }).output);
    expect(j.counts.warning).toBe(1);
    expect(j.findings[0]).toMatchObject({ check: 'ImgAltText', file: 'sections/bad.snf', line: 1, col: 1 });
    expect(j.ok).toBe(true);
  });

  it('--sarif prints SARIF 2.1.0', () => {
    add('sections/bad.snf', '<img src="x">');
    const s = JSON.parse(runCheck(dir, { sarif: true, only: 'ImgAltText' }).output);
    expect(s.version).toBe('2.1.0');
    expect(s.runs[0].results).toHaveLength(1);
  });

  it('--output writes the file', () => {
    add('sections/bad.snf', '<img src="x">');
    const out = join(dir, '..', 'report.json');
    const r = runCheck(dir, { json: true, output: out });
    expect(r.output).toBe('');
    expect(JSON.parse(readFileSync(out, 'utf8')).findings.length).toBeGreaterThan(0);
  });

  it('--only and --disable pick checks, and an unknown name exits 2', () => {
    add('sections/bad.snf', '<h1>a</h1><h3>b</h3><img src="x">');
    expect(runCheck(dir, { json: true, only: 'HeadingOrder' }).output).not.toContain('ImgAltText');
    expect(runCheck(dir, { json: true, disable: 'HeadingOrder,ImgAltText' }).output).not.toContain('"HeadingOrder"');
    const r = runCheck(dir, { only: 'Nope' });
    expect(r.exitCode).toBe(2);
    expect(r.output).toContain('unknown check "Nope"');
  });

  it('honours the config file and an explicit --config', () => {
    add('sections/bad.snf', '<img src="x" width="1" height="1">');
    add('.sneferu-check.json', JSON.stringify({ checks: { ImgAltText: 'off' } }));
    expect(runCheck(dir, { json: true }).output).not.toContain('"ImgAltText"');
    add('other.json', JSON.stringify({ checks: { ImgAltText: 'error' } }));
    expect(runCheck(dir, { config: join(dir, 'other.json') }).exitCode).toBe(1);
    expect(runCheck(dir, { config: join(dir, 'missing.json') }).output).toContain('does not exist');
  });

  it('--list shows every check', () => {
    expect(runCheck('.', { list: true }).output).toContain('ColorContrast');
    expect(JSON.parse(runCheck('.', { list: true, json: true }).output).length).toBeGreaterThanOrEqual(22);
  });

  it('a folder that is not a theme exits 2', () => {
    expect(runCheck(join(dir, 'nope')).exitCode).toBe(2);
    expect(existsSync(join(dir, 'nope'))).toBe(false);
  });

  it('validate --checks appends the checks and fails only on errors', () => {
    add('sections/bad.snf', '<img src="x" width="1" height="1">\n<hk-schema>{"name":"Bad","version":1,"settings":{}}</hk-schema>');
    const plain = runValidate(dir);
    const withChecks = runValidate(dir, { checks: true });
    expect(withChecks.output).toContain(plain.output);
    expect(withChecks.output).toContain('ImgAltText');
    expect(withChecks.ok).toBe(true);
    add('.sneferu-check.json', JSON.stringify({ checks: { ImgAltText: 'error' } }));
    expect(runValidate(dir, { checks: true }).ok).toBe(false);
  });
});
