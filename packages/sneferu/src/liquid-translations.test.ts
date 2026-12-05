import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flattenLocale } from '@hekana/sneferu-core';
import { compileSnippet, renderSnippet } from './liquid-fixture';

const AR = {
  items: { zero: 'لا عناصر', one: 'عنصر واحد', two: 'عنصران', few: '{{ count }} عناصر', many: '{{ count }} عنصرًا', other: '{{ count }} عنصر' },
  cart: { empty: { title: 'السلة فارغة' } },
  showing: 'عرض {{ shown }} من {{ total }}',
  greeting: 'أهلا {{ name }}',
};
const EN = {
  items: { one: '{{ count }} item', other: '{{ count }} items' },
  cart: { empty: { title: 'Your cart is empty' } },
  showing: 'Showing {{ shown }} of {{ total }}',
  greeting: 'Hello {{ name }}',
};
const run = (body: string, locale: 'ar' | 'en', store: Record<string, unknown> = {}, extra: Parameters<typeof renderSnippet>[2] = {}) =>
  renderSnippet(body, locale, { ar: AR, en: EN, store, ...extra });
const errors = (ar: unknown, en: unknown = {}) => compileSnippet('x', { ar, en }).diagnostics.filter((d) => d.severity === 'error').map((d) => d.code);

describe('plurals', () => {
  it('picks one and other in English', () => {
    expect(run("{{ 'items' | t: count: store.n }}", 'en', { n: 1 }).html).toBe('1 item');
    expect(run("{{ 'items' | t: count: store.n }}", 'en', { n: 3 }).html).toBe('3 items');
    expect(run("{{ 'items' | t: count: store.n }}", 'en', { n: 0 }).html).toBe('0 items');
  });
  it('picks all six Arabic forms for 0, 1, 2, 3, 11 and 100', () => {
    const at = (n: number) => run("{{ 'items' | t: count: store.n }}", 'ar', { n }).html;
    expect(at(0)).toBe('لا عناصر');
    expect(at(1)).toBe('عنصر واحد');
    expect(at(2)).toBe('عنصران');
    expect(at(3)).toBe('3 عناصر');
    expect(at(11)).toBe('11 عنصرًا');
    expect(at(100)).toBe('100 عنصر');
    expect(at(10)).toBe('10 عناصر');
    expect(at(99)).toBe('99 عنصرًا');
    expect(at(102)).toBe('102 عنصر');
  });
  it('renders right to left for ar and left to right for en', () => {
    expect(run("{{ 'items' | t: count: 2 }}", 'ar').dir).toBe('rtl');
    expect(run("{{ 'items' | t: count: 2 }}", 'en').dir).toBe('ltr');
  });
  it('falls back to other when the language has no such form', () => {
    expect(run("{{ 'items' | t: count: 2 }}", 'en').html).toBe('2 items');
  });
  it('uses a plain key when there is no count, preferring the key itself, then other', () => {
    expect(run("{{ 'items' | t }}", 'en').html).toBe('{{ count }} items');
    expect(run("{{ 'greeting' | t: count: 5, name: 'x' }}", 'en').html).toBe('Hello x');
  });
  it('accepts a number given as text and ignores a count that is not a number', () => {
    expect(run("{{ 'items' | t: count: '1' }}", 'en').html).toBe('1 item');
    expect(run("{{ 'items' | t: count: 'many' }}", 'en').html).toBe('many items');
  });
});

describe('nested keys and arguments', () => {
  it('resolves nested keys with dots in both forms', () => {
    expect(run("{{ 'cart.empty.title' | t }}", 'en').html).toBe('Your cart is empty');
    expect(run("{{ t('cart.empty.title') }}", 'ar').html).toBe('السلة فارغة');
  });
  it('fills named arguments in the filter and in the lookup', () => {
    expect(run("{{ 'showing' | t: shown: 12, total: 40 }}", 'en').html).toBe('Showing 12 of 40');
    expect(run("{{ t('showing', shown: 12, total: store.total) }}", 'en', { total: 40 }).html).toBe('Showing 12 of 40');
    expect(run("{{ t('showing', shown: 12, total: 40) }}", 'ar').html).toBe('عرض 12 من 40');
  });
  it('uses arguments from the page data and from assigned variables', () => {
    expect(run("{% assign who = store.name %}{{ 'greeting' | t: name: who }}", 'en', { name: 'Sara' }).html).toBe('Hello Sara');
  });
  it('leaves a name that is not passed empty and never throws', () => {
    expect(run("{{ 'showing' | t: shown: 1 }}", 'en').html).toBe('Showing 1 of ');
  });
  it('keeps the output escaped and does not run arguments as a template', () => {
    const out = run("{{ 'greeting' | t: name: store.evil }}", 'en', { evil: '<img src=x onerror=1>' }).html;
    expect(out).not.toContain('<img');
    expect(out).toContain('&lt;img');
    expect(run("{{ 'greeting' | t: name: store.tpl }}", 'en', { tpl: '{{ store.name }}' }).html).toBe('Hello {{ store.name }}');
  });
  it('does not re-expand a value that looks like a placeholder', () => {
    const out = run("{{ 'showing' | t: shown: store.v, total: 'T' }}", 'en', { v: '{{ total }}' }).html;
    expect(out).toBe('Showing {{ total }} of T');
  });
  it('caps what one argument can add', () => {
    const out = run("{{ 'greeting' | t: name: store.long }}", 'en', { long: 'x'.repeat(5000) }).html;
    expect(out.length).toBeLessThanOrEqual('Hello '.length + 200);
  });
  it('rejects named arguments on any other filter, duplicates and positional after named (compile errors)', () => {
    expect(compileSnippet("{{ 'a' | upcase: x: 1 }}").diagnostics.map((d) => d.code)).toContain('SN1105');
    expect(compileSnippet("{{ 'a' | t: x: 1, x: 2 }}").diagnostics.map((d) => d.code)).toContain('SN1105');
    expect(compileSnippet("{{ 'a' | t: x: 1, 2 }}").diagnostics.map((d) => d.code)).toContain('SN1105');
    expect(compileSnippet("{{ t(store.key, x: 1) }}").diagnostics.map((d) => d.code)).toContain('SN1105');
  });
  it('old calls keep working', () => {
    expect(run("{{ 'greeting' | t }}", 'en').html).toBe('Hello {{ name }}');
    expect(run("{{ t('cart.empty.title') }}", 'en').html).toBe('Your cart is empty');
  });
});

describe('locale file errors', () => {
  it('accepts nested and plural files', () => {
    expect(errors(AR, EN)).toEqual([]);
  });
  it('a plural object without other is SN3092', () => {
    expect(errors({ items: { one: 'x', two: 'y' } })).toEqual(['SN3092']);
  });
  it('a value that is not a string is SN3091', () => {
    expect(errors({ a: 1 })).toEqual(['SN3091']);
    expect(errors({ a: { b: [] } })).toEqual(['SN3091']);
    expect(errors({ items: { one: 'x', other: 2 } })).toEqual(['SN3091']);
  });
  it('depth over 4 is SN3093; 4 is fine', () => {
    expect(errors({ a: { b: { c: { d: 'x' } } } })).toEqual([]);
    expect(errors({ a: { b: { c: { d: { e: 'x' } } } } })).toEqual(['SN3093']);
    expect(errors({ a: { b: { c: { d: { one: 'x', other: 'y' } } } } })).toEqual([]);
  });
  it('a nested and a dotted key that collide are SN3094', () => {
    expect(errors({ 'a.b': 'x', a: { b: 'y' } })).toEqual(['SN3094']);
  });
  it('flattens into the same dotted keys the runtime reads', () => {
    expect(flattenLocale(AR).flat['cart.empty.title']).toBe('السلة فارغة');
    expect(flattenLocale(AR).flat['items.few']).toBe('{{ count }} عناصر');
    expect(Object.keys(flattenLocale(EN).flat).sort()).toEqual(['cart.empty.title', 'greeting', 'items.one', 'items.other', 'showing']);
  });
});

describe('locale overrides', () => {
  it('can override one plural form and leave the others', () => {
    const o = { en: { 'items.one': 'a single piece' } };
    expect(run("{{ 'items' | t: count: 1 }}", 'en', {}, { overrides: o }).html).toBe('a single piece');
    expect(run("{{ 'items' | t: count: 4 }}", 'en', {}, { overrides: o }).html).toBe('4 items');
  });
  it('can override a nested key and a form that only the other language defines is not invented', () => {
    expect(run("{{ 'cart.empty.title' | t }}", 'en', {}, { overrides: { en: { 'cart.empty.title': 'Nothing here' } } }).html).toBe('Nothing here');
    expect(run("{{ 'items' | t: count: 0 }}", 'en', {}, { overrides: { en: { 'items.zero': 'none' } } }).html).toBe('0 items');
  });
});

describe('flat files keep compiling', () => {
  const repo = fileURLToPath(new URL('../../../', import.meta.url));
  const dirs = [join(repo, 'packages/vscode-sneferu/test/fixtures/starter'), ...(existsSync(join(repo, 'examples/themes')) ? readdirSync(join(repo, 'examples/themes')).map((d) => join(repo, 'examples/themes', d)) : [])];
  const files = dirs.flatMap((d) => (existsSync(join(d, 'locales')) ? readdirSync(join(d, 'locales')).filter((f) => f.endsWith('.json')).map((f) => join(d, 'locales', f)) : []));
  it('finds the starter and the example themes', () => {
    expect(dirs.length).toBeGreaterThanOrEqual(41);
    expect(files.length).toBeGreaterThanOrEqual(80);
  });
  it('flattens every existing locale file to exactly itself, with no diagnostics', () => {
    for (const f of files) {
      const json = JSON.parse(readFileSync(f, 'utf8')) as unknown;
      const { flat, problems } = flattenLocale(json);
      expect(problems, f).toEqual([]);
      expect(flat, f).toEqual(json);
    }
  });
});
