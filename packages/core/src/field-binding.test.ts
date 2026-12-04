import { describe, it, expect } from 'vitest';
import type { Expr, IRNode } from './ir';
import { fieldKeyOf, settingKeyOfExpr, settingKeyOfPath, textFieldKeyOf } from './field-binding';

const path = (p: (string | number)[], from?: Expr): Expr => ({ k: 'path', p, ...(from ? { from } : {}) });
const text = (e: Expr): IRNode => ({ k: 'text', e });
const el = (tag: string, attrs: { name: string; parts: (string | Expr)[]; sink: 'text' | 'url' | 'token' }[], children: IRNode[] = []): IRNode =>
  ({ k: 'el', tag, attrs, children });

describe('settingKeyOfPath', () => {
  it('reads section/block/global setting keys', () => {
    expect(settingKeyOfPath(['section', 'settings', 'heading'])).toBe('heading');
    expect(settingKeyOfPath(['block', 'settings', 'label'])).toBe('label');
    expect(settingKeyOfPath(['settings', 'brand_color'])).toBe('brand_color');
  });
  it('rejects non-setting paths', () => {
    expect(settingKeyOfPath(['section', 'id'])).toBeNull();
    expect(settingKeyOfPath(['product', 'title'])).toBeNull();
    expect(settingKeyOfPath(['section', 'settings'])).toBeNull();
    expect(settingKeyOfPath(['section', 'settings', 'a', 'b'])).toBeNull();
  });
});

describe('settingKeyOfExpr', () => {
  it('only matches a bare setting path (no from base)', () => {
    expect(settingKeyOfExpr(path(['section', 'settings', 'heading']))).toBe('heading');
    expect(settingKeyOfExpr(path(['settings', 'x'], path(['store'])))).toBeNull();
    expect(settingKeyOfExpr({ k: 'lit', v: 'x' })).toBeNull();
  });
});

describe('fieldKeyOf', () => {
  it('maps an element whose lone text child is a bound setting', () => {
    const node = el('h2', [], [text(path(['section', 'settings', 'heading']))]);
    expect(fieldKeyOf(node)).toBe('heading');
  });

  it('maps an element with a single bound attribute', () => {
    const node = el('img', [{ name: 'src', parts: [path(['section', 'settings', 'image'])], sink: 'url' }]);
    expect(fieldKeyOf(node)).toBe('image');
  });

  it('maps a bound attribute and a matching bound text child to the same key', () => {
    const node = el('a',
      [{ name: 'aria-label', parts: [path(['block', 'settings', 'label'])], sink: 'text' }],
      [text(path(['block', 'settings', 'label']))]);
    expect(fieldKeyOf(node)).toBe('label');
  });

  it('returns null when two different settings are bound (ambiguous)', () => {
    const node = el('a',
      [{ name: 'href', parts: [path(['section', 'settings', 'url'])], sink: 'url' }],
      [text(path(['section', 'settings', 'label']))]);
    expect(fieldKeyOf(node)).toBeNull();
  });

  it('ignores attributes mixing literal text with a setting (concatenation)', () => {
    const node = el('a', [{ name: 'href', parts: ['/p/', path(['section', 'settings', 'slug'])], sink: 'url' }]);
    expect(fieldKeyOf(node)).toBeNull();
  });

  it('ignores non-setting bindings (e.g. product fields)', () => {
    const node = el('h2', [], [text(path(['product', 'title']))]);
    expect(fieldKeyOf(node)).toBeNull();
  });

  it('returns null for elements with mixed/multiple children', () => {
    const node = el('p', [], [text(path(['section', 'settings', 'heading'])), { k: 'html', s: '!' }]);
    expect(fieldKeyOf(node)).toBeNull();
  });

  it('returns null for non-element nodes', () => {
    expect(fieldKeyOf(text(path(['section', 'settings', 'heading'])))).toBeNull();
    expect(fieldKeyOf({ k: 'html', s: 'x' })).toBeNull();
  });
});

describe('textFieldKeyOf', () => {
  it('maps an element whose only child prints a setting as-is', () => {
    expect(textFieldKeyOf(el('h2', [], [text(path(['section', 'settings', 'heading']))]))).toBe('heading');
  });
  it('maps the text even when an attribute binds another setting', () => {
    const node = el('a', [{ name: 'href', parts: [path(['section', 'settings', 'link'])], sink: 'url' }], [text(path(['section', 'settings', 'label']))]);
    expect(textFieldKeyOf(node)).toBe('label');
  });
  it('never maps an attribute-only binding, mixed children or a void element', () => {
    expect(textFieldKeyOf(el('img', [{ name: 'src', parts: [path(['section', 'settings', 'image'])], sink: 'url' }]))).toBeNull();
    expect(textFieldKeyOf(el('p', [], [{ k: 'html', s: 'Hi ' }, text(path(['section', 'settings', 'name']))]))).toBeNull();
    expect(textFieldKeyOf({ k: 'el', tag: 'br', attrs: [], children: [], void: true })).toBeNull();
  });
  it('uses the resolver it is given (snippet arguments)', () => {
    const node = el('span', [], [text(path(['label']))]);
    expect(textFieldKeyOf(node)).toBeNull();
    expect(textFieldKeyOf(node, (e) => (e.k === 'path' && e.p[0] === 'label' ? 'button_label' : null))).toBe('button_label');
  });
});
