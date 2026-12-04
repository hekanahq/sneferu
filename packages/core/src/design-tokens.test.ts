import { describe, it, expect } from 'vitest';
import {
  applyBreakpoints, DEFAULT_BREAKPOINTS, DEFAULT_DESIGN_TOKENS, designTokenDeclarations, designTokenLeaves, designTokenSettings,
  normalizeTokenValue, resolveBreakpoints, tokenPaths, tokenVar, validateDesignTokens,
} from './design-tokens';
import { tokenSettings } from './tokens';
import { coerceSetting } from './fields';

const errors = (t: unknown) => validateDesignTokens(t).map((d) => d.message);

describe('the token table', () => {
  it('derives the path, the CSS variable and the setting id from one place', () => {
    const by = Object.fromEntries(designTokenLeaves().map((l) => [l.path, l]));
    expect(by['spacing.4']).toMatchObject({ cssVar: '--hk-space-4', setting: 'token_space_4', default: '24px' });
    expect(by['typography.sizes.2xl']).toMatchObject({ cssVar: '--hk-font-size-2xl', setting: 'token_font_size_2xl' });
    expect(by['typography.weights.bold']!.cssVar).toBe('--hk-font-weight-bold');
    expect(by['typography.lineHeights.tight']!.cssVar).toBe('--hk-line-height-tight');
    expect(by['shadows.md']!.cssVar).toBe('--hk-shadow-md');
    expect(by['borders.width.thin']!.cssVar).toBe('--hk-border-width-thin');
    expect(by['borders.style']!.cssVar).toBe('--hk-border-style');
    expect(by['borders.color']!.cssVar).toBe('--hk-border-color');
    expect(by['containers.xl']).toMatchObject({ cssVar: '--hk-container-xl', default: '1200px' });
    expect(by['breakpoints.tablet']).toMatchObject({ cssVar: '--hk-bp-tablet', default: '1024px' });
    expect(by['buttons.primary.radius']).toMatchObject({ cssVar: '--hk-btn-primary-radius', setting: 'token_btn_primary_radius' });
    expect(by['buttons.outline.case']!.cssVar).toBe('--hk-btn-outline-transform');
    expect(by['cards.imageRatio']).toMatchObject({ cssVar: '--hk-card-image-ratio', setting: 'token_card_image_ratio' });
  });

  it('has a unique CSS variable and setting id per token, and every default is valid', () => {
    const leaves = designTokenLeaves();
    expect(new Set(leaves.map((l) => l.cssVar)).size).toBe(leaves.length);
    expect(new Set(leaves.map((l) => l.setting)).size).toBe(leaves.length);
    for (const l of leaves) expect(normalizeTokenValue(l, l.default), l.path).toBeDefined();
  });

  it('adds custom keys to the key-value maps, and not the reserved container keys', () => {
    const paths = designTokenLeaves({ spacing: { huge: '200px' }, containers: { width: '1px', wide: '1800px' } }).map((l) => l.path);
    expect(paths).toContain('spacing.huge');
    expect(paths).toContain('containers.wide');
    expect(paths).not.toContain('containers.width');
  });

  it('the defaults object matches the table', () => {
    expect(DEFAULT_DESIGN_TOKENS.spacing['3']).toBe('16px');
    expect(DEFAULT_BREAKPOINTS).toEqual({ mobile: 640, tablet: 1024, desktop: 1280 });
  });
});

describe('normalizeTokenValue', () => {
  const k = (kind: string, options?: string[]) => ({ kind: kind as never, ...(options ? { options } : {}) });
  it('lengths', () => {
    expect(normalizeTokenValue(k('length'), '16px')).toBe('16px');
    expect(normalizeTokenValue(k('length'), '1.5rem')).toBe('1.5rem');
    expect(normalizeTokenValue(k('length'), 12)).toBe('12px');
    expect(normalizeTokenValue(k('length'), 0)).toBe('0');
    for (const bad of ['16', 'red', '1e3px', '-4px', 'calc(1px)', '10000px', -1, null, {}]) expect(normalizeTokenValue(k('length'), bad), String(bad)).toBeUndefined();
  });
  it('padding', () => {
    expect(normalizeTokenValue(k('padding'), ' 12px   24px ')).toBe('12px 24px');
    expect(normalizeTokenValue(k('padding'), '1px 2px 3px 4px 5px')).toBeUndefined();
    expect(normalizeTokenValue(k('padding'), '12px; x')).toBeUndefined();
  });
  it('weights and line heights', () => {
    expect(normalizeTokenValue(k('weight'), 600)).toBe('600');
    expect(normalizeTokenValue(k('weight'), '700')).toBe('700');
    expect(normalizeTokenValue(k('weight'), 650)).toBeUndefined();
    expect(normalizeTokenValue(k('weight'), 1000)).toBeUndefined();
    expect(normalizeTokenValue(k('lineHeight'), 1.5)).toBe('1.5');
    expect(normalizeTokenValue(k('lineHeight'), '1.333333')).toBe('1.33');
    expect(normalizeTokenValue(k('lineHeight'), 5)).toBeUndefined();
  });
  it('shadows reject anything that is not plain box-shadow syntax', () => {
    expect(normalizeTokenValue(k('shadow'), 'none')).toBe('none');
    expect(normalizeTokenValue(k('shadow'), '0 4px 12px rgba(0,0,0,.1)')).toBe('0 4px 12px rgba(0,0,0,.1)');
    for (const bad of ['0 0 1px url(x)', '0 0 1px;color:red', '0 0 1px}', 'a'.repeat(200), 4]) expect(normalizeTokenValue(k('shadow'), bad)).toBeUndefined();
  });
  it('colours, ratios, breakpoints and references', () => {
    expect(normalizeTokenValue(k('color'), '#aabbcc')).toBe('#aabbcc');
    expect(normalizeTokenValue(k('color'), 'theme:accent')).toBe('theme:accent');
    expect(normalizeTokenValue(k('color'), 'red')).toBeUndefined();
    expect(normalizeTokenValue(k('ratio'), '4/3')).toBe('4 / 3');
    expect(normalizeTokenValue(k('ratio'), '0 / 3')).toBeUndefined();
    expect(normalizeTokenValue(k('breakpoint'), 900)).toBe('900px');
    expect(normalizeTokenValue(k('breakpoint'), '900px')).toBe('900px');
    expect(normalizeTokenValue(k('breakpoint'), 100)).toBeUndefined();
    expect(normalizeTokenValue(k('enum', ['a']), 'a')).toBe('a');
    expect(normalizeTokenValue(k('enum', ['a']), 'b')).toBeUndefined();
  });
});

describe('validateDesignTokens', () => {
  it('accepts no tokens, the defaults and a full theme', () => {
    expect(errors(undefined)).toEqual([]);
    expect(errors({})).toEqual([]);
    expect(errors(DEFAULT_DESIGN_TOKENS)).toEqual([]);
    expect(errors({ colors: { primary: '#111111' }, fonts: { body: 'Cairo' }, radius: { md: '8px' }, layout: { contentWidth: '1200px' } })).toEqual([]);
  });

  it('names the file and the full path of an invalid value', () => {
    const [d] = validateDesignTokens({ buttons: { primary: { radius: 'round' } } });
    expect(d).toMatchObject({ code: 'SN3061', severity: 'error', file: 'theme.json' });
    expect(d!.message).toBe('theme.json: tokens.buttons.primary.radius: "round" is not valid; expected a length such as "16px", "1rem", "0" or a number of px');
  });

  it('lists the allowed values for an enum', () => {
    expect(errors({ buttons: { link: { case: 'shout' } } })[0]).toContain('tokens.buttons.link.case: "shout" is not valid; expected one of the listed values (none, uppercase, lowercase, capitalize)');
    expect(errors({ borders: { style: 'wavy' } })[0]).toContain('(solid, dashed, dotted)');
  });

  it('rejects unknown groups, variants and keys', () => {
    expect(errors({ colours: {} })[0]).toContain('tokens.colours: is not a token group');
    expect(errors({ buttons: { ghost: {} } })[0]).toContain('tokens.buttons.ghost: is not a valid key; use primary, secondary, outline, link');
    expect(errors({ buttons: { primary: { colour: 'x' } } })[0]).toContain('tokens.buttons.primary.colour');
    expect(errors({ cards: { margin: '1px' } })[0]).toContain('tokens.cards.margin');
    expect(errors({ breakpoints: { wide: 1 } })[0]).toContain('tokens.breakpoints.wide');
    expect(errors({ spacing: { 'Big Gap': '1px' } })[0]).toContain('key must be lower-case letters');
    expect(errors({ containers: { width: '1px' } })[0]).toContain('is a reserved key');
  });

  it('rejects groups of the wrong shape', () => {
    expect(errors({ spacing: [] })[0]).toContain('tokens.spacing: must be an object');
    expect(errors({ typography: 4 })[0]).toContain('tokens.typography: must be an object');
    expect(errors({ buttons: { primary: 'big' } })[0]).toContain('tokens.buttons.primary: must be an object');
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, '1px']));
    expect(errors({ spacing: many })[0]).toContain('has 30 keys; the most is 24');
  });

  it('checks every kind of value with its path', () => {
    expect(errors({ spacing: { '3': 'big' } })[0]).toContain('tokens.spacing.3: "big"');
    expect(errors({ typography: { weights: { bold: 650 } } })[0]).toContain('tokens.typography.weights.bold: 650');
    expect(errors({ typography: { lineHeights: { tight: 9 } } })[0]).toContain('tokens.typography.lineHeights.tight');
    expect(errors({ shadows: { md: 'url(x)' } })[0]).toContain('tokens.shadows.md');
    expect(errors({ borders: { color: 'blue' } })[0]).toContain('tokens.borders.color: "blue"');
    expect(errors({ cards: { border: 'huge' } })[0]).toContain('tokens.cards.border: "huge"');
    expect(errors({ cards: { shadow: 'huge' } })[0]).toContain('tokens.cards.shadow: "huge"');
    expect(errors({ cards: { imageRatio: 'wide' } })[0]).toContain('tokens.cards.imageRatio');
    expect(errors({ containers: { xl: 'wide' } })[0]).toContain('tokens.containers.xl');
  });

  it('lets a card point at a border width or shadow the theme defines', () => {
    expect(errors({ borders: { width: { hair: '1px' } }, cards: { border: 'hair' } })).toEqual([]);
    expect(errors({ shadows: { float: '0 8px 24px rgba(0,0,0,.2)' }, cards: { shadow: 'float' } })).toEqual([]);
  });

  it('requires breakpoints to increase', () => {
    expect(errors({ breakpoints: { mobile: 900, tablet: 800 } })[0]).toBe('theme.json: tokens.breakpoints: must grow: mobile (900) < tablet (800) < desktop (1280)');
    expect(errors({ breakpoints: { mobile: 480, tablet: 900, desktop: 1400 } })).toEqual([]);
    expect(errors({ breakpoints: { mobile: 100 } })[0]).toContain('tokens.breakpoints.mobile: 100');
  });

  it('uses the file it is given', () => {
    expect(validateDesignTokens({ spacing: { '1': 'x' } }, { file: 'brand/theme.json' })[0]!.message.startsWith('brand/theme.json: tokens.spacing.1')).toBe(true);
  });
});

describe('designTokenDeclarations', () => {
  it('emits nothing for a theme with no design tokens, so existing themes render the same', () => {
    expect(designTokenDeclarations(undefined)).toEqual([]);
    expect(designTokenDeclarations({ colors: { primary: '#111111' } })).toEqual([]);
  });

  it('emits what the theme declares, with the documented names', () => {
    const d = designTokenDeclarations({
      spacing: { '3': '20px' }, typography: { sizes: { lg: '1.25rem' }, weights: { bold: 800 }, lineHeights: { normal: 1.6 } },
      shadows: { md: '0 2px 8px rgba(0,0,0,.2)' }, borders: { width: { thin: '2px' }, style: 'dashed', color: 'theme:accent' },
      containers: { xl: '1280px' }, breakpoints: { tablet: 900 },
      buttons: { primary: { padding: '14px 28px', radius: '999px', weight: 700, case: 'uppercase' } },
      cards: { padding: '20px', radius: '12px', shadow: 'md', imageRatio: '4/3' },
    });
    expect(d).toEqual([
      '--hk-space-3:20px', '--hk-font-size-lg:1.25rem', '--hk-font-weight-bold:800', '--hk-line-height-normal:1.6',
      '--hk-shadow-md:0 2px 8px rgba(0,0,0,.2)', '--hk-border-width-thin:2px', '--hk-container-xl:1280px',
      '--hk-border-style:dashed', '--hk-border-color:var(--hk-color-accent)', '--hk-bp-tablet:900px',
      '--hk-btn-primary-padding:14px 28px', '--hk-btn-primary-radius:999px', '--hk-btn-primary-weight:700', '--hk-btn-primary-transform:uppercase',
      '--hk-card-padding:20px', '--hk-card-radius:12px', '--hk-card-shadow:var(--hk-shadow-md)', '--hk-card-image-ratio:4 / 3',
    ]);
  });

  it('turns a card border into the border width, style and colour tokens', () => {
    expect(designTokenDeclarations({ cards: { border: 'medium' } })).toEqual(['--hk-card-border:var(--hk-border-width-medium,2px) var(--hk-border-style,solid) var(--hk-border-color,#E5E7EB)']);
  });

  it('an editor setting moves a token off its default; a setting at the default adds nothing', () => {
    expect(designTokenDeclarations({}, { token_space_3: 20, token_btn_link_case: 'uppercase', token_card_padding: 16 })).toEqual(['--hk-space-3:20px', '--hk-btn-link-transform:uppercase']);
  });

  it('a setting equal to the theme value keeps the theme unit', () => {
    expect(designTokenDeclarations({ spacing: { '3': '1.5rem' } }, { token_space_3: 24 })).toEqual(['--hk-space-3:1.5rem']);
  });

  it('ignores invalid values from settings and the manifest', () => {
    expect(designTokenDeclarations({ spacing: { '3': 'junk' } }, { token_space_4: 'url(x)', token_shadow_md: 'a;b' })).toEqual([]);
  });
});

describe('tokenVar and tokenPaths', () => {
  it('reads a design token as a var() that carries the default', () => {
    expect(tokenVar('spacing.4')).toBe('var(--hk-space-4,24px)');
    expect(tokenVar('typography.sizes.lg')).toBe('var(--hk-font-size-lg,18px)');
    expect(tokenVar('buttons.primary.padding')).toBe('var(--hk-btn-primary-padding,12px 24px)');
    expect(tokenVar('borders.color')).toBe('var(--hk-border-color,#E5E7EB)');
    expect(tokenVar('cards.shadow')).toBe('var(--hk-card-shadow,none)');
  });
  it('reads colours, radius and the content width', () => {
    expect(tokenVar('colors.accent')).toBe('var(--hk-color-accent)');
    expect(tokenVar('radius.md')).toBe('var(--hk-radius,8px)');
    expect(tokenVar('layout.contentWidth')).toBe('var(--hk-content-width,1200px)');
  });
  it('knows a theme custom key and rejects unknown paths', () => {
    expect(tokenVar('spacing.huge', { spacing: { huge: '200px' } })).toBe('var(--hk-space-huge,0)');
    expect(tokenVar('spacing.huge')).toBeUndefined();
    expect(tokenVar('spacing.99')).toBeUndefined();
    expect(tokenVar('nope')).toBeUndefined();
    expect(tokenVar(4)).toBeUndefined();
  });
  it('lists the paths a theme can read', () => {
    const p = tokenPaths({ colors: { primary: '#111111', Bad: '#000' } });
    expect(p).toContain('colors.primary');
    expect(p).not.toContain('colors.Bad');
    expect(p).toContain('spacing.1');
    expect(p).toContain('cards.imageRatio');
  });
});

describe('designTokenSettings', () => {
  const s = designTokenSettings({ spacing: { '2': '0.5rem' }, cards: { imageRatio: '5 / 4' } });
  it('labels every setting in Arabic and English and groups it', () => {
    for (const [k, f] of Object.entries(s)) {
      expect(k.startsWith('token_'), k).toBe(true);
      expect(f.label.ar && f.label.en, k).toBeTruthy();
      expect(f.group, k).toBeTruthy();
      expect(f.default, k).toBeDefined();
    }
  });
  it('shows lengths in px, converting rem', () => {
    expect(s.token_space_2).toMatchObject({ type: 'range', default: 8 });
    expect(s.token_space_3).toMatchObject({ type: 'range', default: 16, min: 0, step: 2 });
  });
  it('uses the right control per kind', () => {
    expect(s.token_font_weight_bold).toMatchObject({ type: 'select', default: '700' });
    expect(s.token_line_height_normal).toMatchObject({ type: 'range', default: 1.5 });
    expect(s.token_btn_primary_case).toMatchObject({ type: 'select', options: ['none', 'uppercase', 'lowercase', 'capitalize'] });
    expect(s.token_border_color).toMatchObject({ type: 'color', default: '#E5E7EB' });
    expect(s.token_shadow_md!.type).toBe('text');
    expect(s.token_card_border!.options).toEqual(['none', 'thin', 'medium', 'thick']);
    expect(s.token_card_image_ratio!.options).toContain('5 / 4');
    expect(s.token_bp_desktop).toMatchObject({ type: 'range', default: 1280 });
  });
  it('is part of the theme settings, after the existing ones', () => {
    const all = tokenSettings({ colors: { primary: '#111111' } });
    expect(Object.keys(all).indexOf('token_container_fit')).toBeLessThan(Object.keys(all).indexOf('token_space_1'));
  });
  it('the values the editor stores survive coercion', () => {
    expect(coerceSetting(s.token_space_3!, 20)).toBe(20);
    expect(coerceSetting(s.token_btn_primary_case!, 'uppercase')).toBe('uppercase');
    expect(coerceSetting(s.token_btn_primary_case!, 'shout')).toBe('none');
  });
});

describe('breakpoints', () => {
  it('default, theme and setting values', () => {
    expect(resolveBreakpoints(undefined)).toEqual({ mobile: 640, tablet: 1024, desktop: 1280 });
    expect(resolveBreakpoints({ breakpoints: { tablet: 900 } })).toEqual({ mobile: 640, tablet: 900, desktop: 1280 });
    expect(resolveBreakpoints({ breakpoints: { tablet: 900 } }, { token_bp_tablet: 960 })).toEqual({ mobile: 640, tablet: 960, desktop: 1280 });
  });
  it('falls back to the defaults when the order is broken', () => {
    expect(resolveBreakpoints({ breakpoints: { mobile: 1200 } })).toEqual(DEFAULT_BREAKPOINTS);
  });
  it('rewrites the media queries of built-in tags to the theme breakpoints', () => {
    const css = '@media (max-width:1023px){.a{gap:8px}}@media (max-width:639px){.a{gap:4px}}@media (min-width:1280px){.a{gap:16px}}';
    expect(applyBreakpoints(css, DEFAULT_BREAKPOINTS)).toBe(css);
    expect(applyBreakpoints(css, { mobile: 480, tablet: 900, desktop: 1440 })).toBe('@media (max-width:899px){.a{gap:8px}}@media (max-width:479px){.a{gap:4px}}@media (min-width:1440px){.a{gap:16px}}');
  });
});
