import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SHOT_LOCALES = ['ar', 'en'] as const;
export type ShotLocale = (typeof SHOT_LOCALES)[number];

export const PLAYWRIGHT_HELP =
  'Screenshots need Playwright. Install it in your theme folder: npm i -D playwright-core, then a browser: npx playwright-core install chromium ' +
  '(or point SNEFERU_BROWSER at a Chrome or Chromium binary). The rest of the CLI works without it.';

interface Page { goto(u: string, o?: object): Promise<unknown>; screenshot(o: object): Promise<Uint8Array>; evaluate(f: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void> }
interface Browser { newContext(o: object): Promise<{ newPage(): Promise<Page>; close(): Promise<void> }>; close(): Promise<void> }
interface Playwright { chromium: { launch(o: object): Promise<Browser> } }

const BROWSERS = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];

/** playwright-core (or playwright), looked up from the theme folder first, then from the CLI install. Never a hard dependency. */
export async function loadPlaywright(root: string): Promise<Playwright> {
  for (const name of ['playwright-core', 'playwright']) {
    for (const from of [join(resolve(root), 'package.json'), import.meta.url]) {
      try {
        const file = createRequire(from).resolve(name);
        const mod = (await import(pathToFileURL(file).href)) as { chromium?: unknown; default?: { chromium?: unknown } };
        const pw = (mod.chromium ? mod : mod.default) as Playwright | undefined;
        if (pw?.chromium) return pw;
      } catch { /* try the next place */ }
    }
  }
  throw new Error(PLAYWRIGHT_HELP);
}

export interface ShotRequest { locale: ShotLocale; width: number; kind: 'desktop' | 'mobile' }

/** One full-page PNG per request, rendered from the dev server at `base`. */
export async function captureShots(o: { root: string; base: string; path: string; shots: ShotRequest[]; height?: number }): Promise<Uint8Array[]> {
  const pw = await loadPlaywright(o.root);
  const exe = process.env.SNEFERU_BROWSER || BROWSERS.find((p) => existsSync(p));
  let browser: Browser;
  try { browser = await pw.chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) }); } catch (e) {
    throw new Error(`could not start a browser: ${(e as Error).message.split('\n')[0]}. ${PLAYWRIGHT_HELP}`);
  }
  try {
    const out: Uint8Array[] = [];
    for (const s of o.shots) {
      const ctx = await browser.newContext({ viewport: { width: s.width, height: o.height ?? 900 }, deviceScaleFactor: 1 });
      try {
        const page = await ctx.newPage();
        const sep = o.path.includes('?') ? '&' : '?';
        await page.goto(`${o.base}${o.path}${sep}locale=${s.locale}&__shot=1`, { waitUntil: 'load', timeout: 30000 });
        await page.evaluate('document.fonts ? document.fonts.ready.then(() => 0) : 0');
        await page.waitForTimeout(150);
        out.push(await page.screenshot({ fullPage: true, type: 'png' }));
      } finally { await ctx.close(); }
    }
    return out;
  } finally { await browser.close(); }
}

export const shotName = (s: ShotRequest): string => `${s.kind}-${s.locale}.png`;

/** desktop and mobile, each in Arabic and English */
export const allFour = (widths: { desktop: number; mobile: number }): ShotRequest[] =>
  (['desktop', 'mobile'] as const).flatMap((kind) => SHOT_LOCALES.map((locale) => ({ kind, locale, width: widths[kind] })));

export async function writeShots(o: { root: string; base: string; path: string; widths: { desktop: number; mobile: number }; dir: string }): Promise<string[]> {
  const shots = allFour(o.widths);
  const pngs = await captureShots({ root: o.root, base: o.base, path: o.path, shots });
  const dir = resolve(o.dir);
  mkdirSync(dir, { recursive: true });
  return shots.map((s, i) => { const f = join(dir, shotName(s)); writeFileSync(f, pngs[i]!); return f; });
}
