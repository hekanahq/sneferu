import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDefaultRegistry } from '@hekana/sneferu-components';

const read = (f: string) => readFileSync(fileURLToPath(new URL(`../docs/${f}`, import.meta.url)), 'utf8');

describe('docs/language.mdx tag list', () => {
  const section = (() => {
    const md = read('language.mdx');
    const start = md.indexOf('## Built-in tags');
    expect(start).toBeGreaterThan(-1);
    const next = md.indexOf('\n## ', start + 5);
    return md.slice(start, next === -1 ? undefined : next);
  })();

  it('names every tag in the registry', () => {
    const missing = [...createDefaultRegistry().names()].filter((n) => !section.includes(`\`${n}\``));
    expect(missing, `tags missing from "Built-in tags" in docs/language.mdx`).toEqual([]);
  });

  it('states the right tag count', () => {
    const n = [...createDefaultRegistry().names()].length;
    expect(section).toContain(`There are ${n} built-in tags`);
  });

  it('names no tag that does not exist', () => {
    const known = new Set([...createDefaultRegistry().names()]);
    const named = [...section.matchAll(/`(hk-[a-z-]+)`/g)].map((m) => m[1]!);
    expect(named.filter((t) => !known.has(t))).toEqual([]);
  });
});

describe('docs/guide/03-sections-and-blocks.mdx', () => {
  it('does not say default sections cannot carry blocks', () => {
    expect(read('guide/03-sections-and-blocks.mdx')).not.toMatch(/default sections cannot carry blocks/i);
  });
});
