import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { applyMigrations, type Migration } from '../../core/src/migrations';

// A theme that has migrations must have one that leads out of the version before this one. Without it the
// update planner answers "missing-path" and no store is moved, although nothing in the theme would stop it.
const root = fileURLToPath(new URL('../../..', import.meta.url));
const dirs = ['examples/themes', 'docs/examples']
  .flatMap((d) => readdirSync(join(root, d)).map((t) => `${d}/${t}`))
  .concat('packages/templates-default/theme')
  .filter((d) => existsSync(join(root, d, 'theme.json')) && existsSync(join(root, d, 'migrations')));
const json = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'));

describe('theme migration paths', () => {
  it('finds the themes that have migrations', () => {
    expect(dirs.length).toBeGreaterThanOrEqual(6);
  });

  it.each(dirs)('%s can be updated from the version before', (dir) => {
    const { version } = json(`${dir}/theme.json`) as { version: string };
    const steps = readdirSync(join(root, dir, 'migrations')).map((f) => json(`${dir}/migrations/${f}`) as Migration);
    const [major, minor, patch] = version.split('.').map(Number) as [number, number, number];
    if (patch === 0) {
      // the version before a new minor or major cannot be read from the number: a step must end here
      expect(steps.map((s) => s.to)).toContain(version);
      return;
    }
    const previous = `${major}.${minor}.${patch - 1}`;
    const { report } = applyMigrations({ settings: {}, pages: {}, groups: {} }, steps, previous, version);
    expect(report.missingPath, `${dir}: add migrations/${previous}-${version}.json ({ "from": "${previous}", "to": "${version}" })`).toBe(false);
  });
});
