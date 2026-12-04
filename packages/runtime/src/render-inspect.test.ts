import { describe, it, expect } from 'vitest';
import { TagRegistry, escapeText, type HkTag, type IRNode } from '@hekana/sneferu-core';
import { renderNodes, Budget, type Env } from './render';
import type { RenderContext } from './context';

const ctx: RenderContext = {
  locale: 'ar', dir: 'rtl', currency: 'EGP', store: {}, settings: {}, data: {}, collections: {}, products: {},
  translations: {}, fallbackTranslations: {}, assetUrl: (p) => p, imageUrl: (r) => String(r),
};
const env = (over: Partial<Env> = {}): Env => ({
  ctx, registry: new TagRegistry(), snippets: {}, slots: {}, budget: new Budget(),
  css: [], controllers: new Set(), diagnostics: [], ids: { n: 0 }, depth: 0, include: 0, ...over,
});
const path = (...p: string[]) => ({ k: 'path' as const, p });

// <h2>{{ section.settings.heading }}</h2> bound to the "heading" setting.
const boundHeading: IRNode = { k: 'el', tag: 'h2', attrs: [], children: [{ k: 'text', e: path('section', 'settings', 'heading') }] };
// <img src="{{ section.settings.image }}"> bound via an attribute.
const boundImg: IRNode = { k: 'el', tag: 'img', void: true, attrs: [{ name: 'src', parts: [path('section', 'settings', 'image')], sink: 'url' }], children: [] };
// <p>{{ product.title }}</p> — not a setting, must NOT get data-hk-field.
const unbound: IRNode = { k: 'el', tag: 'p', attrs: [], children: [{ k: 'text', e: path('product', 'title') }] };

const scope = { section: { settings: { heading: 'Hello', image: 'pic.jpg' } }, product: { title: 'Widget' } };

describe('data-hk-field emission (additive, inspect-gated)', () => {
  it('production render (inspect off) emits NO data-hk-field', () => {
    const prod = env();
    const out = renderNodes([boundHeading, boundImg, unbound], scope, prod);
    expect(out).not.toContain('data-hk-field');
    expect(out).toBe('<h2>Hello</h2><img src="pic.jpg"><p>Widget</p>');
    expect(prod.diagnostics).toEqual([]);
  });

  it('inspect render adds data-hk-field only where the text of an element is a setting, additively', () => {
    const insp = env({ inspect: true });
    const out = renderNodes([boundHeading, boundImg, unbound], scope, insp);
    // An attribute binding (img src) is not the element's text, so it never anchors inline text editing.
    expect(out).toBe('<h2 data-hk-field="heading">Hello</h2><img src="pic.jpg"><p>Widget</p>');
    expect(insp.diagnostics).toEqual([]);
  });

  it('does not override an author-declared data-hk-field attribute', () => {
    const authored: IRNode = {
      k: 'el', tag: 'h2',
      attrs: [{ name: 'data-hk-field', parts: ['custom'], sink: 'text' }],
      children: [{ k: 'text', e: path('section', 'settings', 'heading') }],
    };
    const insp = env({ inspect: true });
    const out = renderNodes([authored], scope, insp);
    expect(out).toBe('<h2 data-hk-field="custom">Hello</h2>');
    // exactly one data-hk-field attribute
    expect(out.match(/data-hk-field/g)).toHaveLength(1);
  });

  it('production output is byte-identical with and without the inspect code path for unbound trees', () => {
    const tree: IRNode[] = [{ k: 'el', tag: 'div', attrs: [{ name: 'class', parts: ['card'], sink: 'text' }], children: [unbound] }];
    expect(renderNodes(tree, scope, env())).toBe(renderNodes(tree, scope, env({ inspect: true })));
  });
});

describe('inline interpolations (inspect on)', () => {
  const html = (s: string): IRNode => ({ k: 'html', s });
  const text = (...p: string[]): IRNode => ({ k: 'text', e: path(...p) });
  const el = (tag: string, children: IRNode[], attrs: Extract<IRNode, { k: 'el' }>['attrs'] = []): IRNode => ({ k: 'el', tag, attrs, children });
  const sc = { section: { settings: { title: 'Ali & Co', link: '/a', label: 'Shop', other: 'x' } }, block: { settings: { q: 'Why?' } } };
  const both = (nodes: IRNode[], s: Record<string, unknown> = sc, over: Partial<Env> = {}) => ({ off: renderNodes(nodes, s, env(over)), on: renderNodes(nodes, s, env({ ...over, inspect: true })) });

  it('wraps a setting inside mixed text in a span; the production render has no span', () => {
    const r = both([el('h2', [html('Welcome '), text('section', 'settings', 'title'), html('!')])]);
    expect(r.off).toBe('<h2>Welcome Ali &amp; Co!</h2>');
    expect(r.on).toBe('<h2>Welcome <span data-hk-field="title" data-hk-inline>Ali &amp; Co</span>!</h2>');
  });
  it('anchors the element itself, without a span, when the setting is its whole text', () => {
    expect(both([el('p', [text('block', 'settings', 'q')])]).on).toBe('<p data-hk-field="q">Why?</p>');
  });
  it('anchors a link on its text setting, not on its href setting', () => {
    const a = el('a', [text('section', 'settings', 'label')], [{ name: 'href', parts: [path('section', 'settings', 'link')], sink: 'url' }]);
    expect(both([a]).on).toBe('<a href="/a" data-hk-field="label">Shop</a>');
  });
  it('wraps a setting printed straight into a section, outside any element', () => {
    expect(both([text('section', 'settings', 'label')]).on).toBe('<span data-hk-field="label" data-hk-inline>Shop</span>');
  });
  it('does not anchor filtered output, product data or locale text', () => {
    const filtered: IRNode = { k: 'text', e: { k: 'filter', name: 'upcase', input: path('section', 'settings', 'label'), args: [] } as never };
    const r = both([el('h2', [html('A '), filtered]), el('p', [html('B '), text('product', 'title')]), { k: 't', key: 'x' }], { ...sc, product: { title: 'P' } });
    expect(r.on).toBe(r.off);
  });
  it('never puts a span inside svg, title, option or textarea', () => {
    const nodes = [el('svg', [el('text', [html('a '), text('section', 'settings', 'label')])]), el('title', [html('a '), text('section', 'settings', 'label')]), el('option', [text('section', 'settings', 'label')])];
    const r = both(nodes);
    expect(r.on).toBe(r.off);
  });
  it('leaves an author-declared data-hk-field and its contents alone', () => {
    const authored = el('div', [html('x '), text('section', 'settings', 'label')], [{ name: 'data-hk-field', parts: ['label'], sink: 'text' }]);
    expect(both([authored]).on).toBe('<div data-hk-field="label">x Shop</div>');
  });
  it('follows a setting passed into a snippet as an argument, until a loop variable hides it', () => {
    const snippets = { button: [el('a', [text('label')]), { k: 'loop', as: 'label', src: path('items'), limit: 2, body: [el('i', [text('label')])] } as IRNode] };
    const call: IRNode = { k: 'render', snippet: 'button', args: { label: path('section', 'settings', 'label') } };
    const r = both([call], { ...sc, items: ['1'] }, { snippets });
    expect(r.off).toBe('<a>Shop</a><i>1</i>');
    expect(r.on).toBe('<a data-hk-field="label">Shop</a><i>1</i>');
  });
  it('anchors the one element of a component whose whole text is a bound prop', () => {
    const heading: HkTag = { name: 'hk-head', version: 1, category: 'typography', props: { text: { type: 'text', label: { ar: 'ن', en: 'T' } }, sub: { type: 'text', label: { ar: 'ن', en: 'S' } } },
      allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', editor: { label: { ar: 'ع', en: 'H' }, group: 'typography', insertable: true },
      render: (p) => `<div class="h"><h2 class="sn-x">${escapeText(String(p.text ?? ''))}</h2><p>${escapeText(String(p.sub ?? ''))} more</p></div>` };
    const registry = new TagRegistry().register(heading);
    const comp: IRNode = { k: 'comp', tag: 'hk-head', props: { text: { k: 'expr', e: path('section', 'settings', 'title') }, sub: { k: 'expr', e: path('section', 'settings', 'label') } }, children: [] };
    const r = both([comp], sc, { registry });
    expect(r.off).toBe('<div class="h"><h2 class="sn-x">Ali &amp; Co</h2><p>Shop more</p></div>');
    // `sub` is not the whole text of an element, so only `text` is anchored.
    expect(r.on).toBe('<div class="h"><h2 class="sn-x" data-hk-field="title">Ali &amp; Co</h2><p>Shop more</p></div>');
  });
  it('does not anchor a component prop whose text appears in more than one element', () => {
    const twice: HkTag = { name: 'hk-twice', version: 1, category: 'typography', props: { text: { type: 'text', label: { ar: 'ن', en: 'T' } } },
      allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', editor: { label: { ar: 'ع', en: 'H' }, group: 'typography', insertable: true },
      render: (p) => `<b>${escapeText(String(p.text))}</b><i>${escapeText(String(p.text))}</i>` };
    const comp: IRNode = { k: 'comp', tag: 'hk-twice', props: { text: { k: 'expr', e: path('section', 'settings', 'label') } }, children: [] };
    const r = both([comp], sc, { registry: new TagRegistry().register(twice) });
    expect(r.on).toBe(r.off);
  });
});
