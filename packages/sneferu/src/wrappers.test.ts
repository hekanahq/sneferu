import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { updateHelpText } from './update/help';
import { noticeLine } from './update/notifier';
import { cliVersion } from './update/version';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const pkg = (p: string) => JSON.parse(readFileSync(join(root, p, 'package.json'), 'utf8')) as { name: string; version: string; dependencies?: Record<string, string> };

describe('the short-name wrappers follow the CLI', () => {
  const cli = pkg('packages/sneferu');

  it('--version is the package version', () => expect(cliVersion()).toBe(cli.version));

  it('create-sneferu is the same version and pins exactly that CLI, so npm create always scaffolds with the release it came with', () => {
    const w = pkg('wrappers/create-sneferu');
    expect(w.version).toBe(cli.version);
    expect(w.dependencies?.['@hekana/sneferu']).toBe(cli.version);
  });

  it('sneferu is the same version and pins exactly that CLI', () => {
    const w = pkg('wrappers/sneferu');
    expect(w.version).toBe(cli.version);
    expect(w.dependencies?.['@hekana/sneferu']).toBe(cli.version);
  });
});

describe('the unrelated npm package named snf is never suggested', () => {
  it('help and the notice never contain "npx snf", for either command name', () => {
    for (const name of ['snf', 'sneferu']) {
      expect(updateHelpText(name)).not.toMatch(/npx\s+snf/i);
      expect(noticeLine('0.12.0', '0.13.0', name)).not.toMatch(/npx\s+snf/i);
    }
  });

  it('no source file of the CLI or the wrappers tells anyone to run it', () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (n === 'node_modules' || n === 'dist') continue;
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|js)$/.test(n) && !n.endsWith('.test.ts')) files.push(p);
      }
    };
    walk(join(root, 'packages/sneferu/src'));
    walk(join(root, 'wrappers'));
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/npx\s+snf\b/i);
  });
});
