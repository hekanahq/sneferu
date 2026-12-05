import { describe, it, expect } from 'vitest';
import { sanitizeSvg } from './svg-sanitize';

const ok = '<svg viewBox="0 0 10 10" width="100" height="100" fill="none"><path d="M0 0L10 10" stroke="currentColor" stroke-width="2"/><circle cx="5" cy="5" r="2"/></svg>';

describe('sanitizeSvg', () => {
  it('keeps drawing primitives, drops root size when there is a viewBox, and marks it decorative', () => {
    const out = sanitizeSvg(ok)!;
    expect(out).toContain('<svg viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">');
    expect(out).toContain('<path d="M0 0L10 10" stroke="currentColor" stroke-width="2"/>');
    expect(out).toContain('<circle cx="5" cy="5" r="2"/>');
  });
  it('restores the camel case SVG needs', () => {
    const out = sanitizeSvg('<SVG VIEWBOX="0 0 4 4"><LINEARGRADIENT id="g" gradientunits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/></LINEARGRADIENT><rect width="4" height="4" fill="url(#g)"/></SVG>')!;
    expect(out).toContain('viewBox="0 0 4 4"');
    expect(out).toContain('<linearGradient id="g" gradientUnits="userSpaceOnUse">');
    expect(out).toContain('fill="url(#g)"');
  });
  it('drops scripts, styles, foreignObject, images, links, animation and filters with their content', () => {
    const bad = '<svg viewBox="0 0 1 1"><script>alert(1)</script><style>*{x:y}</style><foreignObject><div onclick="x()">hi</div></foreignObject><image href="https://evil/x.png"/><a href="javascript:alert(1)"><path d="M0 0"/></a><animate attributeName="x"/><set to="1"/><filter id="f"><feImage/></filter><path d="M1 1"/></svg>';
    const out = sanitizeSvg(bad)!;
    for (const w of ['script', 'style', 'foreignObject', 'image', 'onclick', 'alert', 'animate', 'filter', 'href', '<a', 'div']) expect(out).not.toContain(w);
    expect(out).toContain('<path d="M1 1"/>');
  });
  it('drops event handlers, style attributes and unsafe values', () => {
    const out = sanitizeSvg('<svg viewBox="0 0 1 1" onload="x()"><path d="M0 0" onclick="x()" style="fill:url(https://e/x)" fill="url(https://e/x)" stroke="javascript:1"/><use href="https://e/x.svg#a"/><use href="#a"/><rect fill="u&#114;l(#a)" x="1"/></svg>')!;
    for (const w of ['onload', 'onclick', 'style', 'https', 'javascript', '&#']) expect(out).not.toContain(w);
    expect(out).toContain('<use href="#a"/>');
    expect(out).toContain('<rect x="1"/>');
  });
  it('keeps text but escapes it', () => {
    const out = sanitizeSvg('<svg viewBox="0 0 9 9"><title>A &amp; B</title><text x="1">1 < 2 <b>bold</b></text></svg>')!;
    expect(out).toContain('<title>A &amp; B</title>');
    expect(out).not.toContain('<b>');
  });
  it('refuses what it cannot make safe', () => {
    for (const v of [null, 5, '', '   ', '<div></div>', '<svg></svg>', '<svg viewBox="0 0 1 1"><g></svg>', '<svg viewBox="0 0 1 1"></svg><svg viewBox="0 0 1 1"></svg>', '<svg viewBox="0 0 1 1"></svg>trailing', '<path d="M0 0"/>', `<svg viewBox="0 0 1 1">${'<g>'.repeat(30)}</svg>`, 'x'.repeat(50000)]) expect(sanitizeSvg(v)).toBeNull();
  });
  it('drops nested svg and caps element count', () => {
    expect(sanitizeSvg('<svg viewBox="0 0 1 1"><svg onload="x"><path d="M0 0"/></svg><path d="M2 2"/></svg>')).toBe('<svg viewBox="0 0 1 1" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true"><path d="M2 2"/></svg>');
    expect(sanitizeSvg(`<svg viewBox="0 0 1 1">${'<path d="M0 0"/>'.repeat(900)}</svg>`)).toBeNull();
  });
});
