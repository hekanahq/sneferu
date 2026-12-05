import { describe, it, expect } from 'vitest';
import { coerceSchemeGroup, colorSchemeClass, colorSchemeRules, contrastRatio, normalizeColorSchemes, parseGradient, readableOn, schemeSolid } from './color-schemes';
import { validateDesignTokens, designTokenSettings } from './design-tokens';
import { coerceSetting } from './fields';

const light = { label: { en: 'Light', ar: 'فاتح' }, background: '#FFFFFF', text: '#111827', accent: '#B45309', button: '#B45309', buttonText: '#FFFFFF', border: '#E5E7EB' };
const msgs = (raw: unknown) => normalizeColorSchemes(raw).diagnostics.map((d) => `${d.severity} ${d.code} ${d.message}`);

describe('contrast', () => {
  it('computes the WCAG ratio', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#fff', '#fff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#FFFFFF')!).toBeGreaterThan(4.4);
    expect(contrastRatio('red', '#fff')).toBeUndefined();
  });
  it('picks the readable text colour', () => {
    expect(readableOn('#0A1122')).toBe('#FFFFFF');
    expect(readableOn('#F7C9AF')).toBe('#111111');
  });
});

describe('gradients', () => {
  it('reads a restricted linear-gradient and keeps its colours', () => {
    expect(parseGradient('linear-gradient(135deg, #1F2937, #111827 80%)')).toEqual({ css: 'linear-gradient(135deg, #1F2937, #111827 80%)', stops: ['#1F2937', '#111827'] });
    expect(parseGradient('linear-gradient(to bottom,#fff,#000)')!.css).toBe('linear-gradient(to bottom, #fff, #000)');
    expect(schemeSolid('linear-gradient(0deg, #111111, #333333)')).toBe('#111111');
    expect(schemeSolid('#abcdef')).toBe('#abcdef');
  });
  it('rejects anything else, so no CSS can ride along', () => {
    for (const bad of ['linear-gradient(135deg, red, blue)', 'linear-gradient(to right, #fff, #000)', 'linear-gradient(400deg, #fff, #000)', 'linear-gradient(0deg, #fff)',
      'radial-gradient(#fff, #000)', 'linear-gradient(0deg, #fff, url(x))', 'linear-gradient(0deg, #fff, #000); color:red', 'linear-gradient(0deg, #fff 120%, #000)', 4]) {
      expect(parseGradient(bad), String(bad)).toBeUndefined();
    }
  });
});

describe('normalizeColorSchemes', () => {
  it('fills what a scheme leaves out from its text and background', () => {
    const { schemes, diagnostics } = normalizeColorSchemes({ dusk: { label: 'Dusk', background: 'linear-gradient(135deg, #1F2937, #111827)', text: '#F9FAFB' } });
    expect(diagnostics).toEqual([]);
    expect(schemes.dusk).toEqual({
      label: { en: 'Dusk', ar: 'Dusk' }, background: 'linear-gradient(135deg, #1F2937, #111827)', text: '#F9FAFB', accent: '#F9FAFB', button: '#F9FAFB', buttonText: '#111111', border: '#F9FAFB',
    });
  });
  it('accepts a complete scheme', () => {
    expect(msgs({ light })).toEqual([]);
  });
  it('nothing declared is nothing returned', () => {
    expect(normalizeColorSchemes(undefined)).toEqual({ schemes: {}, diagnostics: [] });
  });
  it('errors name the file and the path', () => {
    expect(msgs([])[0]).toContain('SN3095 theme.json: tokens.colorSchemes: must be an object of schemes');
    expect(msgs({ Light: light })[0]).toContain('tokens.colorSchemes.Light: the id must be');
    expect(msgs({ a: 'x' })[0]).toContain('tokens.colorSchemes.a: must be an object');
    expect(msgs({ a: { ...light, label: undefined } })[0]).toContain('tokens.colorSchemes.a.label');
    expect(msgs({ a: { ...light, background: undefined } })[0]).toContain('tokens.colorSchemes.a.background: is required');
    expect(msgs({ a: { ...light, text: undefined } })[0]).toContain('tokens.colorSchemes.a.text: is required');
    expect(msgs({ a: { ...light, accent: 'orange' } })[0]).toContain('tokens.colorSchemes.a.accent: "orange" is not a colour');
    expect(msgs({ a: { ...light, background: 'linear-gradient(to right, #fff, #000)' } })[0]).toContain('tokens.colorSchemes.a.background');
    expect(msgs({ a: { ...light, shadow: '#000' } })[0]).toContain('tokens.colorSchemes.a.shadow: is not a scheme key');
    const many = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`s${i}`, light]));
    expect(msgs(many)[0]).toContain('the most is 12');
  });
  it('warns under 4.5:1 and errors under 3:1, for text on background and button text on button', () => {
    expect(msgs({ a: { ...light, text: '#888888' } })).toEqual(['warning SN3096 theme.json: tokens.colorSchemes.a.text: text #888888 on background has a contrast of 3.5:1; text needs 4.5:1 (WCAG AA)']);
    expect(msgs({ a: { ...light, text: '#CCCCCC' } })[0]).toMatch(/^error SN3096 .*tokens\.colorSchemes\.a\.text: text #CCCCCC on background has a contrast of 1\.6:1/);
    expect(msgs({ a: { ...light, button: '#FFFFFF', buttonText: '#EEEEEE' } })[0]).toContain('tokens.colorSchemes.a.buttonText: buttonText #EEEEEE on button #FFFFFF');
  });
  it('checks every colour of a gradient', () => {
    const m = msgs({ a: { label: 'A', background: 'linear-gradient(0deg, #000000, #FFFFFF)', text: '#222222' } });
    expect(m[0]).toMatch(/^error SN3096 .*on every colour of the gradient/);
    expect(msgs({ a: { label: 'A', background: 'linear-gradient(0deg, #000000, #222222)', text: '#FFFFFF' } })).toEqual([]);
  });
});

describe('colour scheme CSS', () => {
  const { schemes } = normalizeColorSchemes({ light, dusk: { label: 'Dusk', background: 'linear-gradient(135deg, #1F2937, #111827)', text: '#F9FAFB' } });
  const rules = colorSchemeRules(schemes, '[data-hk-theme="x"]');
  it('writes one rule per scheme that sets the scheme variables, remaps the theme variables and paints', () => {
    expect(rules).toHaveLength(4);
    expect(rules[0]).toBe(
      '[data-hk-theme="x"] .hk-scheme-light{--hk-scheme-background:#FFFFFF;--hk-scheme-fill:#FFFFFF;--hk-scheme-text:#111827;--hk-scheme-accent:#B45309;--hk-scheme-button:#B45309;--hk-scheme-button-text:#FFFFFF;--hk-scheme-border:#E5E7EB;'
      + '--hk-color-background:#FFFFFF;--hk-color-text:#111827;--hk-color-accent:#B45309;--hk-color-on-accent:#FFFFFF;--color-background:#FFFFFF;--color-text:#111827;--color-accent:#B45309;'
      + '--hk-btn-bg:#B45309;--hk-btn-fg:#FFFFFF;--hk-btn-border:#B45309;--hk-border-color:#E5E7EB}',
    );
    expect(rules[1]).toBe(':where([data-hk-theme="x"] .hk-scheme-light){background:#FFFFFF;color:#111827}');
  });
  it('a gradient paints the background and a solid stands in for the colour variables', () => {
    expect(rules[3]).toBe(':where([data-hk-theme="x"] .hk-scheme-dusk){background:linear-gradient(135deg, #1F2937, #111827);color:#F9FAFB}');
    expect(rules[2]).toContain('--hk-scheme-fill:linear-gradient(135deg, #1F2937, #111827)');
    expect(rules[2]).toContain('--hk-scheme-background:#1F2937;');
    expect(rules[2]).toContain('--hk-color-background:#1F2937');
    expect(rules[2]).toContain('--hk-border-color:color-mix(in srgb,#F9FAFB 20%,transparent)');
  });
  it('the paint has no specificity, so a media overlay that mixes --hk-scheme-background keeps its own translucent fill', () => {
    expect(rules.filter((r) => r.includes('background:') && !r.includes('--hk-scheme')).every((r) => r.startsWith(':where('))).toBe(true);
  });
  it('uses no physical properties', () => {
    expect(rules.join('')).not.toMatch(/left|right/);
  });
  it('the class is for valid ids only', () => {
    expect(colorSchemeClass('light')).toBe('hk-scheme-light');
    for (const bad of ['Light', 'a b', '"><x', 4, undefined]) expect(colorSchemeClass(bad)).toBeUndefined();
  });
});

describe('colour scheme settings', () => {
  const { schemes } = normalizeColorSchemes({ light });
  it('a color_scheme setting takes one of its options, else the default', () => {
    const f = { type: 'color_scheme' as const, label: { ar: 'ع', en: 'x' }, options: ['light', 'dusk'], default: 'light' };
    expect(coerceSetting(f, 'dusk')).toBe('dusk');
    expect(coerceSetting(f, 'gone')).toBe('light');
  });
  it('a color_scheme_group keeps known schemes, valid colours, and drops edits that are unreadable', () => {
    expect(coerceSchemeGroup(undefined, schemes)).toEqual(schemes);
    const edited = coerceSchemeGroup({ light: { text: '#000000' }, ghost: { text: '#fff' } }, schemes);
    expect(Object.keys(edited)).toEqual(['light']);
    expect(edited.light!.text).toBe('#000000');
    expect(coerceSchemeGroup({ light: { text: 'javascript:1' } }, schemes).light!.text).toBe('#111827');
    expect(coerceSchemeGroup({ light: { text: '#FEFEFE' } }, schemes).light!.text).toBe('#111827');
  });
  it('are part of the token validation and the editor settings', () => {
    expect(validateDesignTokens({ colorSchemes: { light: { ...light, accent: 'orange' } } }).map((d) => d.message)[0]).toContain('tokens.colorSchemes.light.accent');
    expect(validateDesignTokens({ colorSchemes: { light } })).toEqual([]);
    expect(designTokenSettings({}).token_color_schemes).toBeUndefined();
    const s = designTokenSettings({ colorSchemes: { light } }).token_color_schemes!;
    expect(s).toMatchObject({ type: 'color_scheme_group', group: 'colors' });
    expect(s.label.ar && s.label.en).toBeTruthy();
    expect((s.default as Record<string, unknown>).light).toBeDefined();
  });
});
