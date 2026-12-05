import { describe, expect, it } from 'vitest';
import { SECTION_RENDER_MAX, extractSection, extractSections, parseSectionRequest } from './sections';

describe('parseSectionRequest', () => {
  it('reads a list, trims, drops empties and repeats', () => {
    expect(parseSectionRequest(' a, b ,,a,c')).toEqual({ ok: true, ids: ['a', 'b', 'c'], single: false });
  });
  it('reads section_id as one bare section; sections wins when both are given', () => {
    expect(parseSectionRequest(null, 'hero')).toEqual({ ok: true, ids: ['hero'], single: true });
    expect(parseSectionRequest('a', 'hero')).toEqual({ ok: true, ids: ['a'], single: false });
    expect(parseSectionRequest(undefined, 'a,b')).toEqual({ ok: false, reason: 'invalid' });
  });
  it(`allows ${SECTION_RENDER_MAX} and refuses more`, () => {
    expect(parseSectionRequest('a,b,c,d,e').ok).toBe(true);
    expect(parseSectionRequest('a,b,c,d,e,f')).toEqual({ ok: false, reason: 'too_many' });
    expect(parseSectionRequest('a,a,a,a,a,a')).toMatchObject({ ok: true, ids: ['a'] });
  });
  it('refuses empty and odd ids', () => {
    expect(parseSectionRequest('')).toEqual({ ok: false, reason: 'none' });
    expect(parseSectionRequest(',,')).toEqual({ ok: false, reason: 'none' });
    for (const bad of ['a b', '<x>', '../x', 'a"b', 'x'.repeat(65), '-a']) expect(parseSectionRequest(bad)).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('extractSection', () => {
  const page = '<div data-hk-theme="t"><section data-hk-section="a" class="x"><div><div>in</div></div></section><section data-hk-section="b"><p>b</p></section><img data-hk-section="v" src="x.png"><div data-hk-section="a2"></div></div>';
  it('cuts the element out, nested same-name tags included', () => {
    expect(extractSection(page, 'a')).toBe('<section data-hk-section="a" class="x"><div><div>in</div></div></section>');
    expect(extractSection(page, 'b')).toBe('<section data-hk-section="b"><p>b</p></section>');
  });
  it('handles void elements, prefixes of other ids and missing sections', () => {
    expect(extractSection(page, 'v')).toBe('<img data-hk-section="v" src="x.png">');
    expect(extractSection(page, 'a2')).toBe('<div data-hk-section="a2"></div>');
    expect(extractSection(page, 'nope')).toBeNull();
  });
  it('is the same slice the full page contains, in order', () => {
    const got = extractSections(page, ['b', 'a']);
    expect(Object.keys(got)).toEqual(['b', 'a']);
    for (const html of Object.values(got)) expect(page).toContain(html);
  });
  it('does not match the id inside text or another attribute value', () => {
    expect(extractSection('<p>data-hk-section="a"</p>', 'a')).toBeNull();
  });
});
