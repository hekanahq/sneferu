import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { filterReferenceData, renderFilterDocsMdx } from './filter-docs';

for (const [file, body] of [
  ['filters.mdx', renderFilterDocsMdx()],
  ['filters.json', filterReferenceData()],
] as const) {
  const out = fileURLToPath(new URL(`../docs/reference/${file}`, import.meta.url));
  writeFileSync(out, body);
  console.log(`wrote ${out}`);
}
