import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FILTERS } from '@hekana/sneferu-core';
import { filterReferenceData, renderFilterDocsMdx } from './filter-docs';

const read = (f: string) => readFileSync(fileURLToPath(new URL(`../docs/reference/${f}`, import.meta.url)), 'utf8');

describe('docs/reference/filters.mdx + filters.json', () => {
  it('are up to date with the filter reference (run `pnpm docs:filters` if this fails)', () => {
    expect(read('filters.mdx')).toBe(renderFilterDocsMdx());
    expect(read('filters.json')).toBe(filterReferenceData());
  });
  it('list every filter with a heading', () => {
    const mdx = renderFilterDocsMdx();
    for (const name of FILTERS) expect(mdx).toContain(`### \`${name}\``);
  });
  it('language.mdx points at the reference and names every filter group', () => {
    const lang = readFileSync(fileURLToPath(new URL('../docs/language.mdx', import.meta.url)), 'utf8');
    expect(lang).toContain('reference/filters');
    expect(lang).toContain(`There are ${FILTERS.length} filters`);
    for (const name of FILTERS) expect(lang, name).toContain(`\`${name}\``);
  });
});
