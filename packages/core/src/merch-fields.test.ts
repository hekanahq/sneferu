import { describe, it, expect } from 'vitest';
import { coerceSetting, FIELD_INSPECTORS, FIELD_TYPES, type Field } from './fields';
import { sanitizeInlineRich } from './inline-rich';

const L = { ar: 'ع', en: 'E' };
const f = (over: Partial<Field> & Pick<Field, 'type'>): Field => ({ label: L, ...over });

describe('merchandising setting types', () => {
  it('every field type has an inspector entry', () => {
    for (const t of FIELD_TYPES) expect(FIELD_INSPECTORS[t], t).toBeDefined();
    for (const t of ['product_list', 'collection_list', 'page', 'radio', 'inline_richtext']) expect(FIELD_TYPES).toContain(t);
  });
  it('product_list keeps handles in order, drops junk and duplicates, caps at 50', () => {
    const fld = f({ type: 'product_list' });
    expect(coerceSetting(fld, ['b', 'a', 'b', 'Bad Handle', 5, '../x', 'c'])).toEqual(['b', 'a', 'c']);
    expect(coerceSetting(fld, Array.from({ length: 80 }, (_, i) => `p${i}`))).toHaveLength(50);
    expect(coerceSetting(f({ type: 'product_list', max: 3 }), ['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c']);
    expect(coerceSetting(f({ type: 'product_list', max: 500 }), Array.from({ length: 80 }, (_, i) => `p${i}`))).toHaveLength(50);
    expect(coerceSetting(f({ type: 'product_list', default: ['d'] }), 'nope')).toEqual(['d']);
  });
  it('collection_list caps at 25', () => {
    expect(coerceSetting(f({ type: 'collection_list' }), Array.from({ length: 40 }, (_, i) => `c${i}`))).toHaveLength(25);
  });
  it('page accepts Arabic and Latin handles, refuses paths and markup', () => {
    const fld = f({ type: 'page', default: 'about' });
    expect(coerceSetting(fld, 'من-نحن')).toBe('من-نحن');
    expect(coerceSetting(fld, 'return-policy')).toBe('return-policy');
    expect(coerceSetting(fld, '../etc/passwd')).toBe('about');
    expect(coerceSetting(fld, '<b>x</b>')).toBe('about');
  });
  it('radio is a select with its own type', () => {
    const fld = f({ type: 'radio', options: ['grid', 'list'], default: 'grid' });
    expect(coerceSetting(fld, 'list')).toBe('list');
    expect(coerceSetting(fld, 'masonry')).toBe('grid');
  });
  it('inline_richtext keeps b i em strong a br and nothing else', () => {
    const fld = f({ type: 'inline_richtext', default: '' });
    expect(coerceSetting(fld, 'Free <b>delivery</b><br>today')).toBe('Free <b>delivery</b><br>today');
    expect(coerceSetting(fld, '<script>alert(1)</script><img src=x onerror=alert(1)>hi')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;&lt;img src=x onerror=alert(1)&gt;hi');
    expect(coerceSetting(fld, '<p onclick="x">a</p>')).toBe('&lt;p onclick="x"&gt;a&lt;/p&gt;');
  });
  it('inline_richtext localizes and sanitises each language', () => {
    const fld = f({ type: 'inline_richtext', localized: true, default: { ar: 'أهلاً', en: 'Hi' } });
    expect(coerceSetting(fld, { ar: '<i>ب</i><u>x</u>', en: '<em>E</em>' }, 'ar')).toBe('<i>ب</i>&lt;u&gt;x&lt;/u&gt;');
    expect(coerceSetting(fld, { ar: 'ا', en: '<em>E</em>' }, 'en')).toBe('<em>E</em>');
  });
});

describe('sanitizeInlineRich', () => {
  it('checks links and adds rel', () => {
    expect(sanitizeInlineRich('<a href="https://x.com/a?b=1&amp;c=2" onclick="x" target="_blank">go</a>')).toBe('<a href="https://x.com/a?b=1&amp;c=2" rel="noopener">go</a>');
    expect(sanitizeInlineRich('<a href="javascript:alert(1)">go</a>')).toBe('<a>go</a>');
    expect(sanitizeInlineRich("<a href='/products'>p</a>")).toBe('<a href="/products" rel="noopener">p</a>');
    expect(sanitizeInlineRich('<a href="//evil.com">p</a>')).not.toContain('evil');
  });
  it('closes what is left open and drops stray closers', () => {
    expect(sanitizeInlineRich('<b>one <i>two')).toBe('<b>one <i>two</i></b>');
    expect(sanitizeInlineRich('x</b></a>y')).toBe('xy');
    expect(sanitizeInlineRich('<b><i>x</b>y')).toBe('<b><i>x</i></b>y');
  });
  it('escapes everything else, including broken tags', () => {
    expect(sanitizeInlineRich('1 < 2 > 0 <')).toBe('1 &lt; 2 &gt; 0 &lt;');
    expect(sanitizeInlineRich('<svg onload=x>')).toBe('&lt;svg onload=x&gt;');
    expect(sanitizeInlineRich('<b/onclick=x>t')).not.toMatch(/onclick="/);
    expect(sanitizeInlineRich('')).toBe('');
  });
});
