import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LIGHTHOUSE_BAR, checkPublishReady, type PublishReport } from '@hekana/sneferu-check';
import { average, meetsBar, openLighthouse, publishPages, type LighthouseReport, type LighthouseSession, type PageScore } from '../lighthouse';
import { startDev } from './dev';

export interface PublishReadyOptions {
  json?: boolean;
  config?: string;
  skipLighthouse?: boolean;
  /** Tests inject a fake session; real runs open Lighthouse. */
  session?: LighthouseSession;
}

export interface PublishReadyResult { ok: boolean; output: string; exitCode: number; report: { requirements: PublishReport['requirements']; lighthouse: LighthouseReport } }

function defaultLocale(root: string): 'ar' | 'en' {
  try { return (JSON.parse(readFileSync(resolve(root, 'theme.json'), 'utf8')) as { defaultLocale?: string }).defaultLocale === 'en' ? 'en' : 'ar'; } catch { return 'ar'; }
}

async function measure(root: string, session: LighthouseSession): Promise<PageScore[]> {
  const quiet = console.log;
  console.log = () => {};
  let dev: Awaited<ReturnType<typeof startDev>>;
  try { dev = await startDev(root, 0); } finally { console.log = quiet; }
  try {
    const addr = dev.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const out: PageScore[] = [];
    for (const p of publishPages(root, defaultLocale(root))) {
      for (const form of ['mobile', 'desktop'] as const) {
        const url = `http://127.0.0.1:${port}${p.path}`;
        out.push({ page: p.page, form, url: p.path, ...(await session.run(url, form)) });
      }
    }
    return out;
  } finally { dev.close(); }
}

export async function runPublishReady(dir: string, o: PublishReadyOptions = {}): Promise<PublishReadyResult> {
  const root = resolve(dir);
  const checks = checkPublishReady(root, o.config ? { configPath: o.config } : {});
  const lh: LighthouseReport = { ran: false, thresholds: { ...LIGHTHOUSE_BAR }, pages: [], ok: true };
  if (o.skipLighthouse) lh.skipped = 'skipped with --skip-lighthouse';
  else {
    let session = o.session;
    try {
      session ??= await openLighthouse(root);
      try {
        lh.pages = await measure(root, session);
        lh.ran = true;
        lh.average = average(lh.pages);
        lh.ok = meetsBar(lh.average);
      } finally { await session.close(); }
    } catch (e) {
      lh.ok = false;
      lh.error = (e as Error).message;
    }
  }
  const ok = checks.ok && lh.ok;
  const report = { requirements: checks.requirements, lighthouse: lh };
  if (o.json) return { ok, exitCode: ok ? 0 : 1, output: JSON.stringify({ ok, ...report }, null, 2), report };
  const lines: string[] = ['Theme Store requirements'];
  for (const r of checks.requirements) {
    lines.push(`${r.ok ? 'pass' : 'FAIL'}  ${r.title}`);
    for (const f of r.findings.slice(0, 10)) lines.push(`        ${f.file}:${f.line}:${f.col} ${f.check} ${f.message}`);
    if (r.findings.length > 10) lines.push(`        and ${r.findings.length - 10} more (run sneferu check --publish-ready --json)`);
  }
  lines.push('', `Lighthouse (average of home, product and collection, mobile and desktop; bar: performance ${LIGHTHOUSE_BAR.performance}, accessibility ${LIGHTHOUSE_BAR.accessibility})`);
  if (lh.error) lines.push(`FAIL  ${lh.error}`);
  else if (lh.skipped) lines.push(`not run  ${lh.skipped}`);
  else {
    for (const p of lh.pages) lines.push(`      ${p.page.padEnd(10)} ${p.form.padEnd(8)} performance ${String(p.performance).padStart(3)}  accessibility ${String(p.accessibility).padStart(3)}`);
    const a = lh.average!;
    lines.push(`${lh.ok ? 'pass' : 'FAIL'}  average performance ${a.performance}, accessibility ${a.accessibility}`);
  }
  lines.push('', ok ? (lh.skipped ? 'Requirements met (Lighthouse not measured).' : 'Ready to publish.') : 'Not ready to publish.');
  return { ok, exitCode: ok ? 0 : 1, output: lines.join('\n'), report };
}
