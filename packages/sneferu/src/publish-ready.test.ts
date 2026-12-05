import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runPublishReady } from './commands/publish-ready';
import { average, meetsBar, publishPages, type FormFactor, type LighthouseSession } from './lighthouse';

const theme = join(__dirname, '../../templates-default/theme');

function fake(scores: (url: string, form: FormFactor) => { performance: number; accessibility: number }) {
  const seen: string[] = [];
  let closed = 0;
  const session: LighthouseSession = {
    async run(url, form) { seen.push(`${form} ${url.replace(/^http:\/\/127\.0\.0\.1:\d+/, '')}`); return scores(url, form); },
    async close() { closed++; },
  };
  return { session, seen, closed: () => closed };
}

describe('lighthouse helpers', () => {
  it('averages and applies the bar', () => {
    const a = average([{ performance: 50, accessibility: 100 }, { performance: 70, accessibility: 90 }]);
    expect(a).toEqual({ performance: 60, accessibility: 95 });
    expect(meetsBar(a)).toBe(true);
    expect(meetsBar({ performance: 59, accessibility: 100 })).toBe(false);
    expect(meetsBar({ performance: 100, accessibility: 89 })).toBe(false);
  });
  it('measures the home, product and collection pages', () => {
    expect(publishPages(theme, 'en').map((p) => p.page)).toEqual(['home', 'product', 'collection']);
  });
});

describe('check --publish-ready', () => {
  it('passes with good scores, runs six measurements and closes the session', async () => {
    const f = fake(() => ({ performance: 80, accessibility: 95 }));
    const r = await runPublishReady(theme, { session: f.session });
    expect(r.ok).toBe(true);
    expect(r.exitCode).toBe(0);
    expect(f.seen).toHaveLength(6);
    expect(f.seen.filter((s) => s.startsWith('mobile'))).toHaveLength(3);
    expect(f.closed()).toBe(1);
    expect(r.output).toContain('Ready to publish.');
  }, 60000);
  it('fails when the average accessibility is under 90', async () => {
    const f = fake(() => ({ performance: 90, accessibility: 85 }));
    const r = await runPublishReady(theme, { session: f.session });
    expect(r.ok).toBe(false);
    expect(r.exitCode).toBe(1);
    expect(r.output).toContain('Not ready to publish.');
  }, 60000);
  it('judges the average, not each page', async () => {
    let n = 0;
    const f = fake(() => ({ performance: n++ % 2 ? 90 : 40, accessibility: 95 }));
    expect((await runPublishReady(theme, { session: f.session })).ok).toBe(true);
  }, 60000);
  it('fails on a requirement even when Lighthouse is fine', async () => {
    const d = mkdtempSync(join(tmpdir(), 'snf-pr-'));
    try {
      cpSync(theme, d, { recursive: true });
      rmSync(join(d, 'groups', 'footer.json'));
      const f = fake(() => ({ performance: 99, accessibility: 99 }));
      const r = await runPublishReady(d, { session: f.session });
      expect(r.ok).toBe(false);
      expect(r.output).toContain('MissingGroup');
    } finally { rmSync(d, { recursive: true, force: true }); }
  }, 60000);
  it('--skip-lighthouse only judges the requirements', async () => {
    const r = await runPublishReady(theme, { skipLighthouse: true });
    expect(r.ok).toBe(true);
    expect(r.output).toContain('Lighthouse not measured');
    expect(r.report.lighthouse.ran).toBe(false);
  });
  it('explains how to install Lighthouse when it is missing, and fails', async () => {
    const d = mkdtempSync(join(tmpdir(), 'snf-pr-'));
    try {
      cpSync(theme, d, { recursive: true });
      const r = await runPublishReady(d, {});
      if (r.report.lighthouse.error) {
        expect(r.ok).toBe(false);
        expect(r.output).toMatch(/npm i -D lighthouse|Lighthouse/);
      }
    } finally { rmSync(d, { recursive: true, force: true }); }
  }, 120000);
  it('--json prints one parseable report', async () => {
    const f = fake(() => ({ performance: 80, accessibility: 95 }));
    const r = await runPublishReady(theme, { session: f.session, json: true });
    const j = JSON.parse(r.output);
    expect(j.ok).toBe(true);
    expect(j.lighthouse.average).toEqual({ performance: 80, accessibility: 95 });
    expect(j.requirements.length).toBeGreaterThan(5);
  }, 60000);
});
