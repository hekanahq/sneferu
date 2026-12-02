import { describe, it, expect } from 'vitest';
import { TagRegistry, type IRNode } from '@hekana/sneferu-core';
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

  it('inspect render adds data-hk-field only on setting-bound elements, additively', () => {
    const insp = env({ inspect: true });
    const out = renderNodes([boundHeading, boundImg, unbound], scope, insp);
    expect(out).toBe('<h2 data-hk-field="heading">Hello</h2><img src="pic.jpg" data-hk-field="image"><p>Widget</p>');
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
