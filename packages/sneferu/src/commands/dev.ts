import { createServer, type Server, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { watch } from 'chokidar';
import { APP_BLOCKS, escapeText, formatDiagnostic } from '@hekana/sneferu-core';
import { type Artifact } from '@hekana/sneferu-compiler';
import { renderPage } from '@hekana/sneferu-runtime';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { loadTheme } from '../load';
import { compileWithScripts } from '../bundle-scripts';
import { DEV_IMAGE_ROUTE, DEV_IMAGE_TYPES, localizeDevImages, resolveDevImage } from '../dev-images';
import { pickSampleData, sampleContext, withSampleData } from '../sample-data';
import { fixtureSampleData, loadFixtures, mergeSample } from '../fixtures';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { inspectorData, previewWidths } from '../inspector-data';
import { inspectorPage } from '../inspector-page';
import { captureShots, writeShots } from '../preview-shots';
import { appBlockPlaceholder, checkoutEmbedPlaceholder, devPage } from '../dev-page';
import { controllersBundle, devHostScript } from '../dev-controllers';
import { fetchStoreData, type StoreSample } from '../store-data';
import { RELATED_COLLECTION, plainNotFound, relatedProducts, resolveDevRoute, splitLocale } from '../dev-routes';
import { SAMPLE_VIDEO_PATH, sampleVideo } from '../sample-video';

const TYPES: Record<string, string> = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

/** Resolve a URL-supplied asset path inside `assets`; undefined when unsafe. */
export function resolveAsset(assets: string, raw: string): string | undefined {
  let rel = raw;
  // decode repeatedly so double-encoded dots cannot slip through
  for (let i = 0; i < 3 && /%/.test(rel); i++) {
    try { rel = decodeURIComponent(rel); } catch { return undefined; }
  }
  if (/%/.test(rel) || rel.includes('\0') || rel.includes('\\') || rel.startsWith('/')) return undefined;
  if (rel.split('/').some((s) => s === '..')) return undefined;
  const base = resolve(assets);
  const file = resolve(base, rel);
  return file.startsWith(base + sep) ? file : undefined;
}

/** ?locale= when the theme ships it, otherwise the theme's default locale. */
export function pickLocale(requested: string | null, manifest: { defaultLocale: 'ar' | 'en'; locales: readonly string[] }): 'ar' | 'en' {
  return (requested === 'ar' || requested === 'en') && manifest.locales.includes(requested) ? requested : manifest.defaultLocale;
}

/** The sample data file for this run: `--data` when given, else `.sneferu-dev/data.json` when it exists. */
export function sampleDataPath(root: string, data?: string): string | undefined {
  if (data) return resolve(data);
  const p = join(root, '.sneferu-dev', 'data.json');
  return existsSync(p) ? p : undefined;
}

/** Read on every request, so editing the file and reloading the page shows it. A bad file is reported, not fatal. */
export function readSampleData(path: string | undefined): { raw: unknown; error?: string } {
  if (!path) return { raw: undefined };
  try { return { raw: JSON.parse(readFileSync(path, 'utf8')) }; } catch (e) { return { raw: undefined, error: `${path}: ${(e as Error).message}` }; }
}

/** What a batch of saved files needs: only stylesheets, section/template markup, or a full reload. */
export function changeKind(files: readonly string[]): 'css' | 'html' | 'reload' {
  if (files.length === 0) return 'reload';
  if (files.every((f) => /^assets\/[^/]+\.css$/.test(f))) return 'css';
  if (files.every((f) => /^assets\/[^/]+\.css$/.test(f) || /^(sections|blocks|snippets|templates|groups)\/.+\.(snf|sneferu|json)$/.test(f) || /^locales\/[^/]+\.json$/.test(f))) return 'html';
  return 'reload';
}

export async function startDev(dir: string, port: number, opts: { data?: string; store?: StoreSample } = {}): Promise<{ server: Server; close: () => void }> {
  const root = resolve(dir);
  const dataPath = sampleDataPath(root, opts.data);
  const registry = createDefaultRegistry();
  let artifact: Artifact | undefined;
  let problems = '';
  let bundledScripts = new Map<string, Uint8Array>();
  const clients = new Set<ServerResponse>();
  const warned = new Set<string>();
  const warnOnce = (m: string) => { if (!warned.has(m)) { warned.add(m); console.warn(`Sneferu dev: ${m}`); } };
  let fx = loadFixtures(root);
  const token = randomBytes(18).toString('hex');
  let boundPort = port;
  const compile = () => {
    fx = loadFixtures(root);
    try {
      const r = compileWithScripts(loadTheme(root), registry);
      artifact = r.artifact;
      bundledScripts = new Map(r.files.filter((f) => r.bundled.includes(f.path)).map((f) => [f.path, f.bytes]));
      problems = r.artifact ? '' : r.all.map(formatDiagnostic).join('\n');
    } catch (e) { artifact = undefined; problems = (e as Error).message; }
  };
  compile();
  const themeCss = () => (existsSync(join(root, 'assets')) ? readdirSync(join(root, 'assets')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(root, 'assets', f), 'utf8')).join('\n') : '');
  const errorPage = (msg: string) => `<!doctype html><meta charset="utf-8"><title>Sneferu: errors</title><pre style="padding:24px;font:14px/1.5 monospace;white-space:pre-wrap">${escapeText(msg)}</pre><script>new EventSource('/__events').onmessage=e=>{if(e.data==='reload')location.reload()}</script>`;

  const sampleOverride = () => dataPath !== undefined;
  const loopback = (req: { headers: { host?: string } }) => /^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(req.headers.host ?? '');
  const authed = (req: { headers: Record<string, string | string[] | undefined> }) => {
    const got = Buffer.from(String(req.headers['x-sneferu-token'] ?? ''));
    const want = Buffer.from(token);
    return got.length === want.length && timingSafeEqual(got, want);
  };
  const json = (res: ServerResponse, status: number, body: unknown) => res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(body));
  const localeOf = (v: string | null, fallback: 'ar' | 'en'): 'ar' | 'en' => (v === 'ar' || v === 'en' ? v : fallback);
  const safePath = (v: string | null): string => (v && /^\/(?!\/)[^\s\\<>"']*$/.test(v) && !v.startsWith('/__') ? v : '/');
  const inspector = async (req: import('node:http').IncomingMessage, res: ServerResponse, url: URL, rawPath: string): Promise<void> => {
    if (!artifact) { json(res, 500, { error: problems }); return; }
    const def = artifact.manifest.defaultLocale;
    if (!loopback(req)) { json(res, 403, { error: 'the inspector only answers on localhost' }); return; }
    if (rawPath === '/__inspector' && req.method === 'GET') {
      const widths = previewWidths(artifact.manifest).widths;
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        .end(inspectorPage({ token, themeId: artifact.manifest.id, path: safePath(url.searchParams.get('path')), locale: localeOf(url.searchParams.get('locale'), def), locales: artifact.manifest.locales, widths }));
      return;
    }
    if (!authed(req)) { json(res, 403, { error: 'missing or wrong inspector token' }); return; }
    if (rawPath === '/__inspector/data' && req.method === 'GET') {
      const t = url.searchParams.get('template') ?? 'index';
      const locale = localeOf(url.searchParams.get('locale'), def);
      json(res, 200, inspectorData(artifact, { template: /^[a-z0-9_.-]{1,60}$/i.test(t) ? t : 'index', locale, fixtures: fx, override: sampleOverride() }));
      return;
    }
    if (req.method !== 'POST') { json(res, 405, { error: 'method not allowed' }); return; }
    const base = `http://127.0.0.1:${boundPort}`;
    const path = safePath(url.searchParams.get('path'));
    if (rawPath === '/__inspector/screenshot') {
      const width = Math.min(3000, Math.max(200, parseInt(url.searchParams.get('width') ?? '', 10) || 1440));
      const locale = localeOf(url.searchParams.get('locale'), def);
      const [png] = await captureShots({ root, base, path, shots: [{ locale, width, kind: 'desktop' }] });
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' }).end(Buffer.from(png!));
      return;
    }
    if (rawPath === '/__inspector/screenshots') {
      const dir = join(root, '.sneferu-dev', 'screenshots');
      const files = await writeShots({ root, base, path, widths: previewWidths(artifact.manifest).widths, dir });
      json(res, 200, { dir, files });
      return;
    }
    json(res, 404, { error: 'not found' });
  };

  const server = createServer((req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname === '/__theme.css') { res.writeHead(200, { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' }); res.end(themeCss()); return; }
      if (url.pathname === '/__events') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
        res.write(': ok\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
      }
      // WHATWG URL folds %2e%2e dot-segments, so take the raw path for assets
      const rawPath = (req.url ?? '/').split(/[?#]/)[0] ?? '/';
      if (rawPath === SAMPLE_VIDEO_PATH) {
        const video = sampleVideo(req.headers.range);
        res.writeHead(video.status, video.headers).end(video.body);
        return;
      }
      if (rawPath.startsWith('/__assets/')) {
      const bundled = bundledScripts.get(`assets/${rawPath.slice('/__assets/'.length)}`);
      if (bundled) { res.writeHead(200, { 'content-type': 'text/javascript' }).end(bundled); return; }
        const file = resolveAsset(join(root, 'assets'), rawPath.slice('/__assets/'.length));
        if (!file || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' }).end(readFileSync(file)); return;
      }
      if (rawPath.startsWith(DEV_IMAGE_ROUTE)) {
        const file = resolveDevImage(root, rawPath.slice(DEV_IMAGE_ROUTE.length));
        if (!file || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'content-type': DEV_IMAGE_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' }).end(readFileSync(file)); return;
      }
      if (rawPath === '/__controllers.js') { const js = controllersBundle(); if (!js) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': 'text/javascript' }).end(js); return; }
      if (rawPath === '/checkout/embed' || rawPath === '/en/checkout/embed' || rawPath === '/ar/checkout/embed') {
        const loc = rawPath.startsWith('/en/') ? 'en' : rawPath.startsWith('/ar/') ? 'ar' : (artifact?.manifest.defaultLocale ?? 'ar');
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(checkoutEmbedPlaceholder(loc)); return;
      }
      const framed = /^(?:\/(en|ar))?(\/hk2\/app-block\/[a-z0-9-]+\/[a-z0-9-]+)$/.exec(rawPath);
      const framedDef = framed ? APP_BLOCKS.find((d) => d.path === framed[2]) : undefined;
      if (framed && framedDef) {
        const loc = (framed[1] as 'en' | 'ar' | undefined) ?? artifact?.manifest.defaultLocale ?? 'ar';
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(appBlockPlaceholder(loc, framedDef.name)); return;
      }
      if (!artifact) { res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' }).end(errorPage(problems)); return; }
      if (rawPath === '/favicon.ico') { res.writeHead(404).end(); return; }
      if (rawPath === '/__inspector' || rawPath.startsWith('/__inspector/')) {
        void inspector(req, res, url, rawPath).catch((e: Error) => { if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: e.message })); });
        return;
      }
      const split = splitLocale(url.pathname);
      const cookie = /(?:^|;\s*)sn_locale=(ar|en)\b/.exec(req.headers.cookie ?? '')?.[1];
      const explicit = url.searchParams.get('locale') ?? split.locale;
      // an unprefixed link follows the language of the page you came from (cookie), else the theme's default
      const locale = pickLocale(explicit ?? cookie ?? null, artifact.manifest);
      const sample = readSampleData(dataPath);
      if (fx.issues.length) { res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' }).end(errorPage(fx.issues.map((i) => i.text).join('\n'))); return; }
      if (sample.error) { res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' }).end(errorPage(`sample data: ${sample.error}`)); return; }
      const override = pickSampleData(dataPath ? localizeDevImages(sample.raw, { root, dataDir: dirname(dataPath) }, warnOnce) : sample.raw, locale);
      const fromFixtures = fx.fixtures ? localizeDevImages(fixtureSampleData(fx.fixtures, locale, artifact.manifest.defaultLocale), { root, dataDir: fx.dir ?? root }, warnOnce) as ReturnType<typeof fixtureSampleData> : {};
      const fromStore = (opts.store?.[locale] ?? {}) as ReturnType<typeof fixtureSampleData>;
      const merged = mergeSample(mergeSample(fromStore, fromFixtures), override);
      const replace = new Set((['products', 'collections', 'menus'] as const).filter((k) => fromFixtures[k] !== undefined || fromStore[k] !== undefined));
      let ctx = withSampleData(sampleContext(locale, artifact.locales, artifact.manifest.defaultLocale, { responsive: true, devLinks: true }), merged, replace);
      let template = 'index';
      let status = 200;
      let scope: Record<string, unknown> = {};
      let path = split.path;
      if (url.pathname.startsWith('/__template/')) {
        try { template = decodeURIComponent(url.pathname.slice('/__template/'.length)); } catch { template = ''; }
      } else {
        const route = resolveDevRoute({ path: split.path, query: url.searchParams, locale, defaultLocale: artifact.manifest.defaultLocale, products: ctx.products, collections: ctx.collections, ...(merged.pages ? { pages: merged.pages } : {}) });
        if (plainNotFound(route, artifact.templates)) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404 Not found'); return; }
        ({ template, status, scope, path } = route);
        // like the host: on a product page `collection('related')` is the product's category minus itself
        if (scope.product && !Object.hasOwn(ctx.collections, RELATED_COLLECTION)) {
          ctx = { ...ctx, collections: { ...ctx.collections, [RELATED_COLLECTION]: { products: relatedProducts(scope.product, ctx.products) } } };
        }
      }
      const other = locale === 'ar' ? 'en' : 'ar';
      const keep = new URLSearchParams(url.searchParams); keep.delete('locale');
      const alternateUrl = artifact.manifest.locales.includes(other) ? `/${other}${path === '/' ? '' : path}${keep.size ? `?${keep}` : ''}` : '';
      const r = renderPage(artifact, { template, ctx, registry, scope, request: { path }, localization: { alternateUrl } });
      const body = r.html || `<pre style="padding:24px;white-space:pre-wrap">${escapeText(r.diagnostics.map(formatDiagnostic).join('\n') || 'empty page')}</pre>`;
      res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...(explicit ? { 'set-cookie': `sn_locale=${locale}; Path=/; SameSite=Lax` } : {}) })
        .end(devPage(artifact, { body, locale, css: r.css, themeCss: themeCss(), reloadScript: !url.searchParams.has('__shot'), template, ...(r.controllers.length ? { hostScript: devHostScript(locale) } : {}) }));
    } catch (e) {
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' });
      res.end(errorPage((e as Error).message));
    }
  });

  let timer: NodeJS.Timeout | undefined;
  const pending = new Set<string>();
  const send = (msg: string) => { for (const c of clients) c.write(`data: ${msg}\n\n`); };
  const watcher = watch(root, { ignored: (p) => /(^|[/\\])(node_modules|dist|\.git|\.sneferu-dev)([/\\]|$)/.test(p), ignoreInitial: true })
    .on('all', (_event, file) => {
      pending.add(relative(root, file).split(sep).join('/'));
      const kind = changeKind([...pending]);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const k = changeKind([...pending]);
        pending.clear();
        if (k === 'css') { send('css'); return; }
        compile();
        send(k === 'html' && artifact ? 'html' : 'reload');
      }, kind === 'css' ? 25 : 80);
    });

  // A save made before the watcher has scanned the folder would be missed, so wait for it (but never for long).
  await Promise.race([new Promise<void>((ok) => watcher.once('ready', () => ok())), new Promise<void>((ok) => setTimeout(ok, 4000).unref())]);
  await new Promise<void>((ok) => server.listen(port, '127.0.0.1', ok));
  const addr = server.address();
  const actual = typeof addr === 'object' && addr ? addr.port : port;
  boundPort = actual;
  const other = artifact?.manifest.locales.filter((l) => l !== artifact?.manifest.defaultLocale) ?? [];
  const hint = artifact ? `  (${[artifact.manifest.defaultLocale, ...other.map((l) => `/?locale=${l}`)].join(' · ')})` : '';
  console.log(`Sneferu dev → http://127.0.0.1:${actual}${hint}${dataPath ? `\nSample data: ${dataPath}` : ''}${artifact ? `\nInspector → http://127.0.0.1:${actual}/__inspector` : ''}${artifact ? '' : '\n' + problems}`);
  return { server, close: () => { clearTimeout(timer); void watcher.close(); for (const c of clients) c.end(); server.close(); } };
}

export async function runDev(dir: string, port: number, opts: { data?: string; store?: string; fetchImpl?: typeof fetch; env?: NodeJS.ProcessEnv } = {}): Promise<void> {
  let store: StoreSample | undefined;
  if (opts.store) {
    const r = await fetchStoreData({ slug: opts.store, root: resolve(dir), ...(opts.fetchImpl ? { fetchImpl: opts.fetchImpl } : {}), ...(opts.env ? { env: opts.env } : {}) });
    if (!r.ok) { console.error(r.message); process.exitCode = 1; return; }
    store = r.data;
    console.log(r.message);
  }
  await startDev(dir, port, { ...(opts.data ? { data: opts.data } : {}), ...(store ? { store } : {}) });
}
