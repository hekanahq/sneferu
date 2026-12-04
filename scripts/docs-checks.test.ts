import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATALOG, CHECK_NAMES } from '@hekana/sneferu-check';

const guide = readFileSync(fileURLToPath(new URL('../docs/guide/29-theme-checks.mdx', import.meta.url)), 'utf8');

describe('docs/guide/29-theme-checks.mdx', () => {
  it('has a row for every check, with its default level and its fix', () => {
    for (const n of CHECK_NAMES) {
      const row = guide.split('\n').find((l) => l.startsWith(`| \`${n}\` |`));
      expect(row, `${n} is missing from the check table`).toBeTruthy();
      expect(row).toContain(` ${CATALOG[n].severity} `);
      expect(row).toContain(CATALOG[n].fix);
    }
  });
  it('names no check that does not exist', () => {
    const named = [...guide.matchAll(/^\| `([A-Z][A-Za-z]+)` \|/gm)].map((m) => m[1]!);
    expect(named.filter((n) => !(n in CATALOG))).toEqual([]);
  });
});
