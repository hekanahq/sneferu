import { describe, it, expect } from 'vitest';
import { compileTheme, type ThemeFile } from '@hekana/sneferu-compiler';
import { createDefaultRegistry } from '@hekana/sneferu-components';
import { blockAllowed, allowedBlockTypes, formatDiagnostic, MAX_BLOCK_DEPTH } from '@hekana/sneferu-core';
import { pageDependencies, renderPage, type ArtifactLike, type PageNode, type RenderContext } from '@hekana/sneferu-runtime';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = createDefaultRegistry();
const L = { ar: 'ع', en: 'E' };
const S = (o: unknown) => `<hk-schema>${JSON.stringify(o)}</hk-schema>`;

const files = (over: Record<string, string> = {}, entries?: unknown): ThemeFile[] => {
  const base: Record<string, string> = {
    'theme.json': JSON.stringify({
      id: 'tblocks', name: 'TB', version: '1.0.0', author: 'Hekana', description: 'Theme', category: 'general', engine: 'hk2', engineCompatibility: '^2.0.0',
      defaultLocale: 'ar', locales: ['ar', 'en'], settings: {},
      tokens: { colors: { primary: '#111111', secondary: '#222222', accent: '#B45309', background: '#FFFFFF', text: '#111111' } },
    }),
    'layout/theme.sneferu': '<main><hk-slot name="content" /></main>',
    'templates/index.sneferu': `<hk-sections />${S({ sections: entries ?? [{ type: 'row' }] })}`,
    'sections/row.sneferu': `<div class="row">{% for b in section.blocks %}<hk-block of="{{ b }}" />{% endfor %}<aside>{% hk-never %}</aside></div>`.replace('<aside>{% hk-never %}</aside>', '<hk-block static="badge" />')
      + S({ name: { ar: 'ص', en: 'Row' }, version: 1, settings: {}, blocks: { allowed: ['@theme'], max: 12 }, staticBlocks: [{ id: 'badge', type: 'tag' }] }),
    'blocks/box.sneferu': `<section class="box" data-text="{{ block.settings.text }}">{% for c in block.blocks %}<hk-block of="{{ c }}" />{% endfor %}</section>`
      + S({ name: { ar: 'ب', en: 'Box' }, version: 1, settings: { text: { type: 'text', label: L, default: 'box' } }, blocks: { allowed: ['@theme'], max: 6 } }),
    'blocks/tag.sneferu': `<em class="tag">{{ block.settings.label }}</em>` + S({ name: { ar: 'و', en: 'Tag' }, version: 1, settings: { label: { type: 'text', label: L, default: 'New' } } }),
    'blocks/secret.sneferu': `<i class="secret">s</i>` + S({ name: { ar: 'س', en: 'Secret' }, version: 1, settings: {}, private: true }),
    'locales/ar.json': '{}', 'locales/en.json': '{}',
    ...over,
  };
  return Object.entries(base).map(([p, t]) => f(p, t));
};
const build = (over?: Record<string, string>, entries?: unknown) => {
  const r = compileTheme(files(over, entries), registry, { defaults: false });
  return { artifact: r.artifact as unknown as ArtifactLike, diagnostics: r.diagnostics.map(formatDiagnostic) };
};
const ctx = (locale: 'ar' | 'en'): RenderContext => ({
  locale, dir: locale === 'ar' ? 'rtl' : 'ltr', currency: 'EGP', store: { name: 'S' }, settings: {}, data: {}, collections: {}, products: {},
  translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r),
});
const nest = (levels: number): PageNode => {
  let node: PageNode = { id: `b${levels}`, type: 'box', props: { text: `L${levels}` } };
  for (let i = levels - 1; i >= 1; i--) node = { id: `b${i}`, type: 'box', props: { text: `L${i}` }, children: [node] };
  return node;
};
const render = (locale: 'ar' | 'en', children: PageNode[]) => {
  const { artifact, diagnostics } = build();
  expect(diagnostics).toEqual([]);
  return renderPage(artifact, { template: 'index', ctx: ctx(locale), registry, sections: [{ id: 's1', type: 'row', children }] });
};

describe('theme blocks parity', () => {
  it('@theme accepts every block except private ones; a private block must be named', () => {
    const all = [{ type: 'box' }, { type: 'tag' }, { type: 'secret', private: true }];
    expect(blockAllowed(['@theme'], 'box')).toBe(true);
    expect(blockAllowed(['@theme'], 'secret', true)).toBe(false);
    expect(blockAllowed(['@theme', 'secret'], 'secret', true)).toBe(true);
    expect(blockAllowed(['tag'], 'box')).toBe(false);
    expect(allowedBlockTypes(['@theme'], all)).toEqual(['box', 'tag']);
    expect(allowedBlockTypes(['@theme', 'secret'], all)).toEqual(['box', 'tag', 'secret']);
    expect(allowedBlockTypes(undefined, all)).toEqual([]);
  });
  it('the depth limit is 4 and a theme compiles with @theme (no SN3042)', () => {
    expect(MAX_BLOCK_DEPTH).toBe(4);
    expect(build().diagnostics).toEqual([]);
  });
  for (const locale of ['ar', 'en'] as const) {
    it(`${locale}: blocks nest four levels deep and no deeper`, () => {
      const r = render(locale, [nest(6)]);
      expect(r.diagnostics.map(formatDiagnostic)).toEqual([]);
      expect(r.html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`);
      for (const n of [1, 2, 3, 4]) expect(r.html).toContain(`data-text="L${n}"`);
      expect(r.html).not.toContain('data-text="L5"');
      expect(r.html.match(/<section class="box"/g)).toHaveLength(4);
    });
    it(`${locale}: a static block renders in place with its saved settings, or its defaults, and not in the block list`, () => {
      const saved = render(locale, [{ id: 'badge', type: 'tag', static: true, props: { label: 'Sale' } }, { id: 'b1', type: 'box' }]);
      expect(saved.html).toContain('<em class="tag">Sale</em>');
      expect(saved.html.match(/class="tag"/g)).toHaveLength(1);
      expect(saved.html).toContain('data-hk-block="badge"');
      expect(saved.html).toContain('data-text="box"');
      expect(render(locale, []).html).toContain('<em class="tag">New</em>');
      expect(render(locale, [{ id: 'badge', type: 'tag', static: true, hidden: true }]).html).not.toContain('class="tag"');
      expect(render(locale, [{ id: 'badge', type: 'box', static: true }]).html).toContain('<em class="tag">New</em>');
    });
  }
  it('depth 5 default entries are refused and depth 4 accepted', () => {
    const entry = (n: number): unknown => ({ type: 'row', blocks: [deep(n)] });
    const deep = (n: number): unknown => (n === 1 ? { type: 'box', settings: {} } : { type: 'box', settings: {}, blocks: [deep(n - 1)] });
    expect(build(undefined, [entry(4)]).diagnostics).toEqual([]);
    expect(build(undefined, [entry(5)]).diagnostics.join('\n')).toMatch(/SN3029.*at most 4 levels/);
    expect(build(undefined, [{ type: 'row', blocks: [{ type: 'secret', settings: {} }] }]).diagnostics.join('\n')).toMatch(/SN3029.*not allowed/);
  });
  it('compile errors: bad staticBlocks, an undeclared static id, static outside a schema', () => {
    const sec = (body: string, schema: unknown) => ({ 'sections/row.sneferu': body + S(schema) });
    const ok = { name: { ar: 'ص', en: 'Row' }, version: 1, settings: {}, blocks: { allowed: ['@theme'], max: 2 } };
    expect(build(sec('<hk-block static="nope" />', { ...ok, staticBlocks: [{ id: 'badge', type: 'tag' }] })).diagnostics.join('\n')).toMatch(/SN3077.*staticBlocks \(badge\)/);
    expect(build(sec('<hk-block static="badge" />', ok)).diagnostics.join('\n')).toMatch(/SN3077/);
    expect(build(sec('x', { ...ok, staticBlocks: [{ id: 'Bad Id', type: 'tag' }] })).diagnostics.join('\n')).toMatch(/SN3077.*staticBlocks must be/);
    expect(build(sec('x', { ...ok, staticBlocks: [{ id: 'a', type: 'tag' }, { id: 'a', type: 'tag' }] })).diagnostics.join('\n')).toMatch(/SN3077/);
    expect(build(sec('x', { ...ok, blocks: { allowed: 'all', max: 2 } })).diagnostics.join('\n')).toMatch(/SN3042.*@theme/);
    expect(build({ 'templates/index.sneferu': '<hk-block static="badge" />' + S({ sections: [] }) }).diagnostics.join('\n')).toMatch(/SN3077.*only allowed in a section/);
  });
  it('preloads what the blocks four levels down and the static blocks pick', () => {
    const over = {
      'blocks/tag.sneferu': `<em>{{ product(block.settings.p).title }}</em>` + S({ name: { ar: 'و', en: 'Tag' }, version: 1, settings: { p: { type: 'product', label: L, default: 'deep-default' } } }),
    };
    const { artifact } = build(over);
    const four = pageDependencies(artifact, { template: 'index', sections: [{ id: 's1', type: 'row', children: [{ id: 'a', type: 'box', children: [{ id: 'b', type: 'box', children: [{ id: 'c', type: 'box', children: [{ id: 'd', type: 'tag', props: { p: 'four-deep' } }] }] }] }] }] });
    expect(four.products).toContain('four-deep');
    expect(four.products).toContain('deep-default');
  });
});
