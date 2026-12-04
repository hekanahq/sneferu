import { resolve } from 'node:path';
import { previewWidths } from '../inspector-data';
import { writeShots } from '../preview-shots';
import { startDev } from './dev';

/**
 * `sneferu preview`: the dev server with the inspector at /__inspector. With `--screenshots <dir>`
 * it renders desktop and mobile in Arabic and English once, writes four PNGs and exits.
 */
export async function runPreview(dir: string, o: { port: number; data?: string; screenshots?: string; path?: string }): Promise<void> {
  const root = resolve(dir);
  if (!o.screenshots) { await startDev(root, o.port, o.data ? { data: o.data } : {}); return; }
  const path = o.path && /^\/(?!\/)[^\s\\]*$/.test(o.path) ? o.path : '/';
  const quiet = console.log;
  console.log = () => {};
  let dev: Awaited<ReturnType<typeof startDev>>;
  try { dev = await startDev(root, 0, o.data ? { data: o.data } : {}); } finally { console.log = quiet; }
  try {
    const addr = dev.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const manifest = await readManifest(root);
    const files = await writeShots({ root, base: `http://127.0.0.1:${port}`, path, widths: previewWidths(manifest).widths, dir: o.screenshots });
    for (const f of files) console.log(`✔ ${f}`);
  } finally { dev.close(); }
}

async function readManifest(root: string): Promise<{ tokens?: unknown }> {
  const { readFileSync } = await import('node:fs');
  try { return JSON.parse(readFileSync(resolve(root, 'theme.json'), 'utf8')) as { tokens?: unknown }; } catch { return {}; }
}
