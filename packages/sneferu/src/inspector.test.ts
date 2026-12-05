import { describe, it, expect, afterAll } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { compileTheme } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { loadTheme } from './load';
import { runInit } from './commands/init';
import { startDev } from './commands/dev';
import { runPreview } from './commands/preview';
import { inspectorData, previewWidths } from './inspector-data';
import { captureShots, loadPlaywright } from './preview-shots';

const theme = () => { const dir = join(mkdtempSync(join(tmpdir(), 'snf-insp-')), 'theme'); runInit(dir, {}); return dir; };
const compile = (dir: string) => compileTheme(loadTheme(dir), createDefaultRegistry()).artifact!;
const http = (port: number, path: string, o: { method?: string; headers?: Record<string, string> } = {}) => new Promise<{ status: number; body: Buffer; type: string }>((ok, fail) => {
  const r = request({ host: '127.0.0.1', port, path, method: o.method ?? 'GET', headers: o.headers }, (res) => {
    const chunks: Buffer[] = []; res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => ok({ status: res.statusCode ?? 0, body: Buffer.concat(chunks), type: String(res.headers['content-type'] ?? '') }));
  });
  r.on('error', fail); r.end();
});
const tokenOf = (html: string) => /"token":"([0-9a-f]+)"/.exec(html)![1]!;

describe('previewWidths', () => {
  it('falls back to 390 and 1440', () => {
    expect(previewWidths({})).toEqual({ widths: { mobile: 390, desktop: 1440, mobileFrom: 'default', desktopFrom: 'default' }, breakpoints: {} });
    expect(previewWidths({ tokens: { colors: {} } }).widths.mobile).toBe(390);
  });
  it('uses the theme breakpoints when it declares them', () => {
    const r = previewWidths({ tokens: { breakpoints: { mobile: '412px', tablet: 820, desktop: 1280, bad: 'wide', tiny: 50 } } });
    expect(r.widths).toEqual({ mobile: 412, desktop: 1280, mobileFrom: 'breakpoints', desktopFrom: 'breakpoints' });
    expect(r.breakpoints).toEqual({ mobile: 412, tablet: 820, desktop: 1280 });
  });
});

describe('inspectorData', () => {
  it('lists the sections of a page with names, types and resolved settings', () => {
    const art = compile(theme());
    const d = inspectorData(art, { template: 'index', locale: 'en' });
    expect(d.dir).toBe('ltr');
    expect(d.theme.id).toMatch(/^[a-z]/);
    expect(d.sections.length).toBeGreaterThan(0);
    for (const s of d.sections) {
      expect(typeof s.name).toBe('string');
      expect(s.type).not.toBe('');
      for (const set of s.settings) expect(set).toEqual(expect.objectContaining({ key: expect.any(String), label: expect.any(String), type: expect.any(String) }));
    }
    expect(d.sections.some((s) => s.origin === 'template')).toBe(true);
    expect(inspectorData(art, { template: 'index', locale: 'ar' }).dir).toBe('rtl');
    expect(inspectorData(art, { template: 'nope', locale: 'en' }).sections.every((s) => s.origin === 'group')).toBe(true);
  });
  it('reports the sample data source', () => {
    const art = compile(theme());
    expect(inspectorData(art, { template: 'index', locale: 'en' }).sampleData).toEqual({ source: 'built-in', files: [], override: false, problems: [] });
  });
});

describe('inspector endpoints', () => {
  let close: (() => void) | undefined;
  afterAll(() => close?.());

  it('serves the shell apart from the theme, guards the data API and never touches theme output', async () => {
    const dir = theme();
    const s = await startDev(dir, 0); close = s.close;
    const port = (s.server.address() as { port: number }).port;
    const shell = await http(port, '/__inspector');
    expect(shell.status).toBe(200);
    const html = shell.body.toString('utf8');
    expect(html).toContain('Save all four');
    expect(html).toContain('data-view="mobile"');
    const token = tokenOf(html);

    const page = (await http(port, '/?locale=en')).body.toString('utf8');
    expect(page).not.toContain('__inspector');
    expect(page).not.toContain('Save PNG');
    expect(page).toContain('<meta name="sneferu-template" content="index">');
    expect((await http(port, '/?locale=en&__shot=1')).body.toString('utf8')).not.toContain('/__events');

    expect((await http(port, '/__inspector/data?template=index&locale=en')).status).toBe(403);
    expect((await http(port, '/__inspector/data?template=index&locale=en', { headers: { 'x-sneferu-token': 'wrong' } })).status).toBe(403);
    expect((await http(port, '/__inspector/data?template=index', { headers: { host: 'evil.example:80', 'x-sneferu-token': token } })).status).toBe(403);
    const ok = await http(port, '/__inspector/data?template=index&locale=ar', { headers: { 'x-sneferu-token': token } });
    expect(ok.status).toBe(200);
    const data = JSON.parse(ok.body.toString('utf8'));
    expect(data).toMatchObject({ locale: 'ar', dir: 'rtl', template: 'index', widths: { mobile: 390, desktop: 1440 }, sampleData: { source: 'fixtures' } });
    expect(data.sections.length).toBeGreaterThan(0);
    expect((await http(port, '/__inspector/screenshot?path=/', { method: 'POST' })).status).toBe(403);
    expect((await http(port, '/__inspector/screenshot?path=/', { headers: { 'x-sneferu-token': token } })).status).toBe(405);
  });

  it('escapes the path it was given', async () => {
    const s = await startDev(theme(), 0);
    const port = (s.server.address() as { port: number }).port;
    const html = (await http(port, '/__inspector?path=' + encodeURIComponent('/</script><script>alert(1)'))).body.toString('utf8');
    expect(html).not.toContain('alert(1)');
    expect(html).toContain('"path":"/"');
    s.close();
  });
});

describe('screenshots', () => {
  it('say what to install when no browser can start', async () => {
    const old = process.env.SNEFERU_BROWSER;
    process.env.SNEFERU_BROWSER = '/nonexistent/browser';
    try { await expect(captureShots({ root: tmpdir(), base: 'http://127.0.0.1:1', path: '/', shots: [{ locale: 'en', width: 390, kind: 'mobile' }] })).rejects.toThrow(/playwright-core/); }
    finally { if (old === undefined) delete process.env.SNEFERU_BROWSER; else process.env.SNEFERU_BROWSER = old; }
  });
});

const browser = process.env.SNEFERU_BROWSER || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => existsSync(p));
const playwright = await loadPlaywright(tmpdir()).then(() => true, () => false);

describe.skipIf(!browser || !playwright)('inspector in a browser', () => {
  it('writes four PNGs with preview --screenshots', async () => {
    const dir = theme();
    const out = join(mkdtempSync(join(tmpdir(), 'snf-shots-')), 'out');
    await runPreview(dir, { port: 0, screenshots: out });
    for (const n of ['desktop-ar', 'desktop-en', 'mobile-ar', 'mobile-en']) {
      const f = join(out, `${n}.png`);
      expect(existsSync(f)).toBe(true);
      expect(readFileSync(f).subarray(0, 4).toString('hex')).toBe('89504e47');
    }
  }, 120000);

  it('shows boundaries, flips the language, and lists settings and tokens on click', async () => {
    const dir = theme();
    const s = await startDev(dir, 0);
    const port = (s.server.address() as { port: number }).port;
    const pw = await loadPlaywright(dir);
    const b = await (pw.chromium as unknown as { launch(o: object): Promise<any> }).launch({ headless: true, executablePath: browser });
    try {
      const page = await b.newPage({ viewport: { width: 1500, height: 900 } });
      await page.goto(`http://127.0.0.1:${port}/__inspector?view=desktop&locale=en`);
      await page.waitForSelector('.bx i');
      expect(await page.locator('.bx i').count()).toBeGreaterThan(0);
      expect(await page.locator('.bx i').first().innerText()).toContain('·');
      const frame = page.frames().find((f: { url(): string }) => f.url().includes('/?locale=en'));
      expect(await frame.evaluate('document.documentElement.dir')).toBe('ltr');
      await page.click('[data-loc="ar"]');
      await page.waitForFunction("document.querySelector('iframe').contentDocument.documentElement.dir === 'rtl'");
      await page.waitForSelector('.bx i');
      await page.locator('#stage .ov').first().click({ position: { x: 300, y: 120 } });
      await page.waitForSelector('#panel h3');
      const panel = await page.locator('#panel').innerText();
      expect(panel).toMatch(/Settings/i);
      expect(panel).toMatch(/Tokens in effect/i);
      expect(panel).toContain('--hk-');
    } finally { await b.close(); s.close(); }
  }, 120000);
});

describe.skipIf(!browser || !playwright)('starter header on a phone', () => {
  it('has no horizontal overflow from 360 to 430 px and keeps the menu in a drawer; desktop keeps the nav row', async () => {
    const dir = theme();
    const s = await startDev(dir, 0);
    const port = (s.server.address() as { port: number }).port;
    const pw = await loadPlaywright(dir);
    const b = await (pw.chromium as unknown as { launch(o: object): Promise<any> }).launch({ headless: true, executablePath: browser });
    try {
      for (const locale of ['ar', 'en']) {
        for (const width of [360, 390, 430]) {
          const page = await b.newPage({ viewport: { width, height: 800 } });
          for (const path of ['/', '/products', '/cart', '/search', '/no-such-page']) {
            await page.goto(`http://127.0.0.1:${port}${path === '/' ? '/' : path}${path.includes('?') ? '&' : '?'}locale=${locale}`);
            const over = await page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
            expect(over, `${locale} ${width}px ${path}`).toBeLessThanOrEqual(0);
          }
          await page.goto(`http://127.0.0.1:${port}/?locale=${locale}`);
          expect(await page.locator('.sf-nav').isVisible()).toBe(false);
          const toggle = page.locator('.sf-header .sn-menu-toggle');
          expect(await toggle.isVisible()).toBe(true);
          await toggle.click();
          await page.waitForSelector('.sf-header dialog[open] .sf-drawer-link', { timeout: 5000 });
          const links = await page.locator('.sf-header dialog[open] .sf-drawer-link').count();
          expect(links).toBeGreaterThan(2);
          await page.close();
        }
      }
      const wide = await b.newPage({ viewport: { width: 1280, height: 800 } });
      await wide.goto(`http://127.0.0.1:${port}/?locale=en`);
      expect(await wide.locator('.sf-nav').isVisible()).toBe(true);
      expect(await wide.locator('.sf-header .sn-menu-toggle').isVisible()).toBe(false);
    } finally { await b.close(); s.close(); }
  }, 180000);
});
