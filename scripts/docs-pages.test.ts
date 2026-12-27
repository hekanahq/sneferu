import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every page of docs/ starts with its title, description and type, and its links open.
// hekana.dev reads the same block and runs the same checks on the copies it publishes.

const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const SKIP = new Set(['internal', 'examples', 'images']);
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  if (statSync(p).isDirectory()) return SKIP.has(f) ? [] : walk(p);
  return f.endsWith('.mdx') ? [p] : [];
});
const pages = walk(docs).sort();

const TYPES = ['tutorial', 'how-to', 'reference', 'explanation'];

function pageProblems(text: string): string[] {
  const block = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1];
  if (block === undefined) return ['no frontmatter: start the file with title, description and type between two --- lines'];
  const out: string[] = [];
  const value = (key: string) => {
    const raw = new RegExp(`^${key}: (.+)$`, 'm').exec(block)?.[1] ?? '';
    return (raw.startsWith('"') ? JSON.parse(raw) as string : raw).trim();
  };
  for (const key of ['title', 'description', 'type']) if (!value(key)) out.push(`the frontmatter has no ${key}`);
  if (value('type') && !TYPES.includes(value('type'))) out.push(`type "${value('type')}" is not one of ${TYPES.join(', ')}`);
  const h1 = /^# (?:\d+\. )?(.+)$/m.exec(text)?.[1]?.replace(/`/g, '');
  if (value('title') && value('title') !== h1) out.push(`the title "${value('title')}" is not the heading "${h1}"`);
  return out;
}

const withoutCode = (text: string) => text.replace(/^([ \t]*)```[\s\S]*?^\1```$/gm, '').replace(/`[^`\n]*`/g, (c) => ' '.repeat(c.length));

/** GitHub's heading ids, as hekana.dev computes them, and the ids written in the page. */
function anchors(text: string): Set<string> {
  const ids = new Set<string>();
  const seen = new Map<string, number>();
  for (const m of text.replace(/^([ \t]*)```[\s\S]*?^\1```$/gm, '').matchAll(/^#{1,6} (.+)$/gm)) {
    const slug = m[1]!.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\\/g, '').toLowerCase().trim()
      .replace(/<[^>]*>/g, (tag) => tag.replace(/[<>/]/g, '')).replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    const n = seen.get(slug) ?? 0;
    seen.set(slug, n + 1);
    ids.add(n ? `${slug}-${n}` : slug);
  }
  for (const m of text.matchAll(/^\|\s*(SN\d{4})\s*\|/gm)) ids.add(m[1]!);
  for (const m of text.matchAll(/<TagProps tag="([^"]+)"/g)) ids.add(m[1]!);
  return ids;
}

function linkProblems(file: string, text: string): string[] {
  const out: string[] = [];
  for (const m of withoutCode(text).matchAll(/\]\(([^)\s]+)\)/g)) {
    const href = m[1]!;
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) continue;
    const [path, hash] = href.split('#');
    const target = path ? resolve(dirname(file), path) : file;
    if (!existsSync(target)) out.push(`${href} opens a file that does not exist`);
    else if (hash && target.endsWith('.mdx') && !anchors(readFileSync(target, 'utf8')).has(hash)) out.push(`${href}: there is no #${hash} on that page`);
  }
  return out;
}

describe('docs pages', () => {
  it('finds them', () => { expect(pages.length).toBeGreaterThan(35); });

  for (const p of pages) {
    const name = relative(docs, p);
    it(`${name} has a title, a description, a type and working links`, () => {
      const text = readFileSync(p, 'utf8');
      expect([...pageProblems(text), ...linkProblems(p, text)]).toEqual([]);
    });
  }

  it('the checks fail on a bad page', () => {
    expect(pageProblems('# X\n')[0]).toContain('no frontmatter');
    expect(pageProblems('---\ntitle: "X"\ndescription: "d"\n---\n\n# X\n')).toEqual(['the frontmatter has no type']);
    expect(pageProblems('---\ntitle: "Y"\ndescription: "d"\ntype: how-to\n---\n\n# 3. X\n')[0]).toContain('is not the heading');
    const p = join(docs, 'guide', 'x.mdx');
    expect(linkProblems(p, '[a](99-nope.mdx) [b](20-menus.mdx#nope) [c](20-menus.mdx) `[d](nope.mdx)`')).toHaveLength(2);
  });
});
