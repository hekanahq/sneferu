import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { get as httpGet, type IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changeKind, startDev } from './commands/dev';
import { HOT_SCRIPT } from './dev-page';
import { loadPlaywright } from './preview-shots';
import type { StoreSample } from './store-data';

const starter = resolve(dirname(fileURLToPath(import.meta.url)), '../../templates-default/theme');

describe('changeKind', () => {
  it('a stylesheet alone is css', () => {
    expect(changeKind(['assets/theme.css'])).toBe('css');
    expect(changeKind(['assets/a.css', 'assets/b.css'])).toBe('css');
  });
  it('markup, groups and locales are html, together with css', () => {
    expect(changeKind(['sections/hero.snf'])).toBe('html');
    expect(changeKind(['blocks/x.sneferu', 'assets/theme.css'])).toBe('html');
    expect(changeKind(['groups/header.json'])).toBe('html');
    expect(changeKind(['locales/en.json', 'templates/index.snf'])).toBe('html');
  });
  it('everything else reloads the page', () => {
    for (const f of [['theme.json'], ['layout/theme.snf'], ['assets/app.js'], ['assets/logo.png'], ['fixtures/a.json'], ['sections/hero.snf', 'theme.json'], ['assets/sub/x.css'], []]) {
      expect(changeKind(f), f.join(',')).toBe('reload');
    }
  });
});

describe('the live reload script', () => {
  it('swaps css and markup in place, and reloads with the scroll position kept', () => {
    expect(HOT_SCRIPT).toContain("fetch('/__theme.css'");
    expect(HOT_SCRIPT).toContain('sessionStorage');
    expect(HOT_SCRIPT).toContain('data-sn-live');
    expect(HOT_SCRIPT).toContain('replaceChildren');
    expect(HOT_SCRIPT).toContain("e.data==='css'");
    expect(HOT_SCRIPT).toContain("e.data==='html'");
    expect(() => new Function(HOT_SCRIPT.replace('__HOT__', 'true'))).not.toThrow();
  });
});

function listen(port: number) {
  const msgs: { data: string; at: number }[] = [];
  let res: IncomingMessage | undefined;
  const ready = new Promise<void>((ok, bad) => {
    httpGet({ host: '127.0.0.1', port, path: '/__events' }, (r) => {
      res = r;
      r.setEncoding('utf8');
      r.on('data', (chunk: string) => {
        for (const m of chunk.matchAll(/^data: (.*)$/gm)) msgs.push({ data: m[1]!, at: performance.now() });
        if (chunk.startsWith(': ok')) ok();
      });
      ok();
    }).on('error', bad);
  });
  return { msgs, ready, close: () => res?.destroy() };
}
const until = async (f: () => boolean, ms = 3000) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await new Promise((r) => setTimeout(r, 5)); return f(); };

describe('dev server hot reload', () => {
  let dir: string;
  let close: () => void;
  let port = 0;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'snf-hot-'));
    cpSync(starter, dir, { recursive: true });
    const s = await startDev(dir, 0);
    close = s.close;
    port = (s.server.address() as { port: number }).port;
    await new Promise((r) => setTimeout(r, 400));
  });
  afterAll(() => close?.());

  const fetchText = async (path: string) => { const r = await fetch(`http://127.0.0.1:${port}${path}`); return { status: r.status, text: await r.text(), headers: r.headers }; };

  it('serves the theme stylesheet with no caching, and marks it in the page', async () => {
    const css = await fetchText('/__theme.css');
    expect(css.status).toBe(200);
    expect(css.headers.get('cache-control')).toBe('no-store');
    expect(css.headers.get('content-type')).toContain('text/css');
    const page = await fetchText('/');
    expect(page.text).toContain('<style data-sn="theme">');
    expect(page.text).toContain('<style data-sn="css">');
    expect(page.text).toMatch(/const hot=(true|false);/);
  });

  it('a stylesheet save reaches the browser as "css" within 300 ms, with no rebuild', async () => {
    const l = listen(port);
    await l.ready;
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const n = l.msgs.length;
      const t0 = performance.now();
      appendFileSync(join(dir, 'assets', 'theme.css'), `\n.hot-${i}{color:red}`);
      expect(await until(() => l.msgs.length > n), `save ${i}`).toBe(true);
      expect(l.msgs[n]!.data).toBe('css');
      times.push(l.msgs[n]!.at - t0);
      await new Promise((r) => setTimeout(r, 60));
    }
    l.close();
    times.sort((a, b) => a - b);
    expect(times[2], `latencies ${times.map((t) => Math.round(t)).join(', ')} ms`).toBeLessThan(300);
    expect((await fetchText('/__theme.css')).text).toContain('.hot-4{color:red}');
  });

  it('several stylesheet saves in a burst are one message', async () => {
    const l = listen(port);
    await l.ready;
    for (let i = 0; i < 4; i++) appendFileSync(join(dir, 'assets', 'theme.css'), `\n.burst-${i}{}`);
    await until(() => l.msgs.length > 0);
    await new Promise((r) => setTimeout(r, 150));
    l.close();
    expect(l.msgs.map((m) => m.data)).toEqual(['css']);
  });

  it('a section edit is "html" and the next request already has it', async () => {
    const l = listen(port);
    await l.ready;
    const file = join(dir, 'sections', 'hero.snf');
    writeFileSync(file, readFileSync(file, 'utf8').replace('<hk-section', '<p>hot-marker-text</p><hk-section'));
    expect(await until(() => l.msgs.length > 0)).toBe(true);
    l.close();
    expect(l.msgs[0]!.data).toBe('html');
    expect((await fetchText('/')).text).toContain('hot-marker-text');
  });

  it('a change to theme.json reloads the whole page', async () => {
    const l = listen(port);
    await l.ready;
    appendFileSync(join(dir, 'theme.json'), '\n');
    expect(await until(() => l.msgs.length > 0)).toBe(true);
    l.close();
    expect(l.msgs[0]!.data).toBe('reload');
  });
});

describe('dev server with store data', () => {
  it('shows the products and menus of the store instead of the sample ones', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'snf-store-dev-'));
    cpSync(starter, dir, { recursive: true });
    const product = { id: 'z1', handle: 'zebra-mug', title: 'Zebra Mug From The Store', price: 99, url: '/products/zebra-mug' };
    const en = { products: { 'zebra-mug': product }, collections: { all: { title: 'All', products: [product] }, featured: { title: 'Featured', products: [product] } }, menus: { main: { handle: 'main', title: 'Main', items: [{ title: 'Store Menu Entry', url: '/products' }] } } };
    const store = { en, ar: en } as unknown as StoreSample;
    const s = await startDev(dir, 0, { store });
    try {
      const port = (s.server.address() as { port: number }).port;
      const home = await (await fetch(`http://127.0.0.1:${port}/?locale=en`)).text();
      expect(home).toContain('Zebra Mug From The Store');
      expect(home).toContain('Store Menu Entry');
      const product404 = await fetch(`http://127.0.0.1:${port}/products/zebra-mug?locale=en`);
      expect(product404.status).toBe(200);
      expect(await product404.text()).toContain('Zebra Mug From The Store');
    } finally {
      s.close();
    }
  });
});

const browser = process.env.SNEFERU_BROWSER || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => existsSync(p));
const playwright = await loadPlaywright(tmpdir()).then(() => true, () => false);

describe.skipIf(!browser || !playwright)('hot reload in a browser', () => {
  it('swaps the stylesheet in under 300 ms without a reload, then swaps markup and keeps the scroll', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'snf-hot-b-'));
    cpSync(starter, dir, { recursive: true });
    const s = await startDev(dir, 0);
    const port = (s.server.address() as { port: number }).port;
    const pw = await loadPlaywright(dir);
    const b = await (pw.chromium as unknown as { launch(o: object): Promise<any> }).launch({ headless: true, executablePath: browser });
    try {
      const page = await b.newPage({ viewport: { width: 1200, height: 800 } });
      await page.goto(`http://127.0.0.1:${port}/?locale=en`);
      await page.waitForSelector('html[data-sn-live]', { state: 'attached', timeout: 15000 });
      await new Promise((r) => setTimeout(r, 300));
      const css = join(dir, 'assets', 'theme.css');
      appendFileSync(css, '\nbody{min-height:6000px}');
      await page.waitForFunction("getComputedStyle(document.body).minHeight==='6000px'", undefined, { timeout: 10000 });
      await page.evaluate('window.scrollTo(0, 700); window.__same = 1');
      const times: number[] = [];
      for (const color of ['rgb(1, 2, 3)', 'rgb(4, 5, 6)', 'rgb(7, 8, 9)']) {
        // File watchers on shared CI disks can swallow a write; save again (a new mtime) if nothing arrives within a second.
        let ms = -1;
        for (let attempt = 0; attempt < 4 && ms < 0; attempt++) {
          const t0 = Date.now();
          appendFileSync(css, `\nbody{background-color:${color}}/*${attempt}*/`);
          const seen = await page.waitForFunction(`getComputedStyle(document.body).backgroundColor==='${color}'`, undefined, { timeout: 1500, polling: 5 }).then(() => true, () => false);
          if (seen) ms = Date.now() - t0;
        }
        expect(ms, `no css update for ${color}`).toBeGreaterThanOrEqual(0);
        times.push(ms);
      }
      times.sort((x, y) => x - y);
      expect(times[1], `latencies ${times.join(', ')} ms`).toBeLessThan(300);
      expect(await page.evaluate('window.__same')).toBe(1);
      expect(await page.evaluate('window.scrollY')).toBe(700);

      const hot = /const hot=(true|false);/.exec(await page.content())?.[1] === 'true';
      const file = join(dir, 'sections', 'hero.snf');
      writeFileSync(file, readFileSync(file, 'utf8').replace('<hk-section', '<p id="edited">edited in place</p><hk-section'));
      await page.waitForSelector('#edited', { timeout: 4000 });
      expect(await page.evaluate('window.scrollY')).toBeGreaterThanOrEqual(600);
      expect(await page.evaluate('window.__same')).toBe(hot ? 1 : undefined);
    } finally {
      await b.close();
      s.close();
    }
  }, 60000);
});
