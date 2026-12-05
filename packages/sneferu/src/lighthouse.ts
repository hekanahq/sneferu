import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LIGHTHOUSE_BAR } from '@hekana/sneferu-check';
import { loadFixtures, fixtureSampleData } from './fixtures';
import { sampleProducts } from './sample-data';

export type FormFactor = 'mobile' | 'desktop';
export interface Scores { performance: number; accessibility: number }
export interface PageScore extends Scores { page: 'home' | 'product' | 'collection'; form: FormFactor; url: string }

export interface LighthouseSession {
  run(url: string, form: FormFactor): Promise<Scores>;
  close(): Promise<void>;
}

export const LIGHTHOUSE_HELP =
  'The Theme Store bar needs Lighthouse. Install it in your theme folder: npm i -D lighthouse, and have Chrome installed (set SNEFERU_BROWSER to its path if it is not found). To check everything else first, add --skip-lighthouse.';

const BROWSERS = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];

type LighthouseFn = (url: string, flags: object, config?: object) => Promise<{ lhr: { categories: Record<string, { score: number | null }>; runtimeError?: { message: string } } } | undefined>;
interface ChromeLauncher { launch(o: object): Promise<{ port: number; kill(): Promise<void> | void }> }

/** lighthouse, looked up from the theme folder first, then from the CLI install. Never a hard dependency. */
async function resolveFrom(root: string, name: string, extra?: string): Promise<{ file: string; from: string } | undefined> {
  for (const from of [join(resolve(root), 'package.json'), ...(extra ? [extra] : []), import.meta.url]) {
    try {
      return { file: createRequire(from).resolve(name), from };
    } catch { /* try the next place */ }
  }
  return undefined;
}

export async function openLighthouse(root: string): Promise<LighthouseSession> {
  const lh = await resolveFrom(root, 'lighthouse');
  if (!lh) throw new Error(LIGHTHOUSE_HELP);
  const mod = (await import(pathToFileURL(lh.file).href)) as { default?: LighthouseFn; lighthouse?: LighthouseFn };
  const lighthouse = (mod.default ?? mod.lighthouse) as LighthouseFn | undefined;
  const cl = await resolveFrom(root, 'chrome-launcher', lh.file);
  if (!lighthouse || !cl) throw new Error(LIGHTHOUSE_HELP);
  const launcher = (await import(pathToFileURL(cl.file).href)) as ChromeLauncher & { default?: ChromeLauncher };
  const chromePath = process.env.SNEFERU_BROWSER || BROWSERS.find((p) => existsSync(p));
  const flags = ['--headless=new', '--disable-gpu', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])];
  const chrome = await (launcher.launch ?? launcher.default!.launch)({ chromePath, chromeFlags: flags });
  return {
    async run(url, form) {
      const settings = form === 'desktop'
        ? { formFactor: 'desktop', screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 } }
        : { formFactor: 'mobile' };
      const r = await lighthouse(url, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility'] }, { extends: 'lighthouse:default', settings: { ...settings, onlyCategories: ['performance', 'accessibility'] } });
      if (!r) throw new Error(`Lighthouse returned nothing for ${url}`);
      if (r.lhr.runtimeError) throw new Error(`Lighthouse could not load ${url}: ${r.lhr.runtimeError.message}`);
      const score = (k: string) => Math.round((r.lhr.categories[k]?.score ?? 0) * 100);
      return { performance: score('performance'), accessibility: score('accessibility') };
    },
    async close() { await chrome.kill(); },
  };
}

/** The three pages the bar is measured on, with the data `dev` would show: the fixtures when there are some. */
export function publishPages(root: string, defaultLocale: 'ar' | 'en'): { page: PageScore['page']; path: string }[] {
  const fx = loadFixtures(root);
  const data = fx.fixtures ? fixtureSampleData(fx.fixtures, defaultLocale, defaultLocale) : {};
  const product = Object.keys(data.products ?? {})[0] ?? sampleProducts(defaultLocale)[0]!.handle;
  const collection = Object.keys(data.collections ?? {})[0];
  return [
    { page: 'home', path: '/' },
    { page: 'product', path: `/products/${encodeURIComponent(product)}` },
    { page: 'collection', path: collection ? `/category/${encodeURIComponent(collection)}` : '/products' },
  ];
}

export interface LighthouseReport {
  ran: boolean;
  skipped?: string;
  thresholds: { performance: number; accessibility: number };
  pages: PageScore[];
  average?: Scores;
  ok: boolean;
  error?: string;
}

export function average(pages: readonly Scores[]): Scores {
  const mean = (k: keyof Scores) => Math.round(pages.reduce((a, p) => a + p[k], 0) / Math.max(1, pages.length));
  return { performance: mean('performance'), accessibility: mean('accessibility') };
}

export const meetsBar = (s: Scores) => s.performance >= LIGHTHOUSE_BAR.performance && s.accessibility >= LIGHTHOUSE_BAR.accessibility;
