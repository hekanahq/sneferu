// Runs the real `sneferu validate` on every complete theme the docs send people to:
// the example themes, the store the guide's pictures come from, and the starter `init` copies.
// Needs `pnpm build` first. Run: pnpm docs:validate-themes
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = join(root, 'packages/sneferu/dist/cli.js');
if (!existsSync(cli)) { console.error('Run pnpm build first: packages/sneferu/dist/cli.js is missing.'); process.exit(1); }

const isTheme = (dir) => existsSync(join(root, dir, 'theme.json'));
const themes = [
  ...readdirSync(join(root, 'examples/themes')).map((t) => `examples/themes/${t}`),
  ...readdirSync(join(root, 'docs/examples')).map((t) => `docs/examples/${t}`),
  'packages/templates-default/theme',
].filter(isTheme);
if (themes.length < 40) { console.error(`Found only ${themes.length} complete themes; expected at least 40.`); process.exit(1); }

const validate = (dir) => new Promise((done) => {
  const p = spawn(process.execPath, [cli, 'validate', join(root, dir)]);
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ dir, code, out: out.trim() }));
});

const queue = [...themes];
const results = [];
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, async () => {
  while (queue.length) results.push(await validate(queue.shift()));
}));

const failed = results.filter((r) => r.code !== 0);
const warned = results.filter((r) => r.code === 0 && / warning /.test(r.out));
for (const r of failed) console.error(`✖ ${r.dir}\n${r.out}\n`);
for (const r of warned) console.log(`! ${r.dir}: ${r.out.split('\n').at(-1)}`);
console.log(`${results.length - failed.length} of ${results.length} complete themes pass sneferu validate${warned.length ? `, ${warned.length} with warnings` : ''}.`);
process.exit(failed.length ? 1 : 0);
