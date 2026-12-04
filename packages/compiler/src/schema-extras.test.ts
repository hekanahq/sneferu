import { describe, it, expect } from 'vitest';
import { TagRegistry, formatDiagnostic } from '@hekana/sneferu-core';
import { compileTheme, type ThemeFile } from './compile';

const enc = new TextEncoder();
const f = (path: string, text: string): ThemeFile => ({ path, bytes: enc.encode(text) });
const registry = new TagRegistry();

const manifest = (extra: Record<string, unknown> = {}) => ({
  id: 'demo', name: 'Demo', version: '1.0.0', author: 'Hekana', description: 'Schema demo', category: 'general',
  engine: 'hk2', engineCompatibility: '^2.0.0', defaultLocale: 'en', locales: ['en', 'ar'], settings: {},
  tokens: { colors: { primary: '#111827', secondary: '#1F2937', accent: '#B45309', background: '#FFFFFF', text: '#111827' } }, ...extra,
});

const theme = (schema: Record<string, unknown>, extra: Record<string, unknown> = {}, body = '<section>{{ section.settings.title }}</section>'): ThemeFile[] => [
  f('theme.json', JSON.stringify(manifest(extra))),
  f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
  f('templates/index.sneferu', '<hk-sections /><hk-schema>{"sections":[{"type":"demo"}]}</hk-schema>'),
  f('sections/demo.sneferu', `${body}<hk-schema>${JSON.stringify({ name: 'Demo', version: 1, ...schema })}</hk-schema>`),
  f('locales/en.json', '{}'), f('locales/ar.json', '{}'),
];

const run = (schema: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
  const r = compileTheme(theme(schema, extra), registry, { defaults: false });
  return { artifact: r.artifact, out: r.diagnostics.map(formatDiagnostic) };
};
const title = { type: 'text', label: 'Title', default: 'Hi' };

describe('setting groups', () => {
  it('are kept in the artifact schema, with labels in both languages', () => {
    const { artifact, out } = run({ settingGroups: { layout: { label: { en: 'Layout', ar: 'التخطيط' }, description: 'Columns', collapsed: true } }, settings: { title: { ...title, group: 'layout' } } });
    expect(out).toEqual([]);
    expect(artifact!.sections.demo!.schema.settingGroups).toEqual({ layout: { label: { en: 'Layout', ar: 'التخطيط' }, description: { en: 'Columns', ar: 'Columns' }, collapsed: true } });
  });
  it('a theme without them is unchanged', () => {
    const { artifact, out } = run({ settings: { title } });
    expect(out).toEqual([]);
    expect(artifact!.sections.demo!.schema.settingGroups).toBeUndefined();
  });
  it('a malformed group is an error that names the file and the group', () => {
    const { out } = run({ settingGroups: { layout: { description: 'x' } }, settings: { title } });
    expect(out).toEqual(['sections/demo.sneferu error SN3067 sections/demo.sneferu: settingGroups.layout.label: must be a string or { "en", "ar"? }']);
  });
  it('a setting in a group that was not declared is a warning', () => {
    const { out } = run({ settingGroups: { layout: { label: 'Layout' } }, settings: { title: { ...title, group: 'colours' } } });
    expect(out).toEqual(["sections/demo.sneferu warning SN3067 sections/demo.sneferu: setting 'title': group 'colours' is not in settingGroups (layout)"]);
  });
  it('the theme manifest carries the token groups, and its own', () => {
    const { artifact } = run({ settings: { title } }, { settingGroups: { brand: { label: 'Brand' } } });
    const groups = (artifact!.manifest as unknown as { settingGroups: Record<string, { collapsed: boolean }> }).settingGroups;
    expect(Object.keys(groups)).toEqual(expect.arrayContaining(['colors', 'typography', 'spacing', 'buttons', 'cards', 'brand']));
  });
});

describe('style presets', () => {
  const presets = { 'dark-band': { label: { en: 'Dark band', ar: 'شريط داكن' }, settings: { title: 'Sale', columns: 4 } } };
  const settings = { title, columns: { type: 'number', label: 'Columns', min: 1, max: 6, default: 3 } };

  it('a section that lists a preset gets a style_preset setting and the manifest carries the preset', () => {
    const { artifact, out } = run({ stylePresets: ['dark-band'], settings }, { stylePresets: presets });
    expect(out).toEqual([]);
    const s = artifact!.sections.demo!.schema;
    expect(s.stylePresets).toEqual(['dark-band']);
    expect(s.settings.style_preset).toMatchObject({ type: 'select', options: ['none', 'dark-band'], default: 'none', group: 'style' });
    expect(s.settings.style_preset!.optionLabels!['dark-band']).toEqual({ ar: 'شريط داكن', en: 'Dark band' });
    expect((artifact!.manifest as unknown as { stylePresets: object }).stylePresets).toHaveProperty('dark-band');
  });
  it('a malformed preset in theme.json is an error with the file and path', () => {
    const { artifact, out } = run({ settings }, { stylePresets: { 'dark-band': { label: 'x' } } });
    expect(artifact).toBeUndefined();
    expect(out).toEqual(['theme.json error SN3064 theme.json: stylePresets.dark-band.settings: must be an object with at least one setting']);
  });
  it('asking for a preset the theme does not define is an error that lists what it does define', () => {
    const { out } = run({ stylePresets: ['ghost'], settings }, { stylePresets: presets });
    expect(out).toEqual(["sections/demo.sneferu error SN3065 sections/demo.sneferu: stylePresets names 'ghost', which theme.json does not define (it defines dark-band)"]);
    expect(run({ stylePresets: ['ghost'], settings }).out[0]).toContain('(it defines no stylePresets)');
  });
  it('a preset that sets something the section cannot take is an error', () => {
    const { out } = run({ stylePresets: ['dark-band'], settings: { title } }, { stylePresets: presets });
    expect(out).toEqual(["sections/demo.sneferu error SN3066 sections/demo.sneferu: style preset 'dark-band' sets 'columns', which this schema has no setting for"]);
    const bad = run({ stylePresets: ['dark-band'], settings }, { stylePresets: { 'dark-band': { label: 'x', settings: { columns: 99 } } } });
    expect(bad.out).toEqual(["sections/demo.sneferu error SN3066 sections/demo.sneferu: style preset 'dark-band' sets 'columns' to 99, which a number setting does not accept"]);
  });
  it('stylePresets must be a list, and style_preset is reserved', () => {
    expect(run({ stylePresets: 'dark-band', settings }, { stylePresets: presets }).out[0]).toContain('SN3065');
    expect(run({ stylePresets: ['dark-band'], settings: { ...settings, style_preset: title } }, { stylePresets: presets }).out[0]).toContain("'style_preset' is reserved");
  });
});

describe('responsive, spacing and alignment settings', () => {
  it('compile with defaults in the object form', () => {
    const { out } = run({ settings: {
      gap: { type: 'number', label: 'Gap', min: 0, max: 80, default: { base: 16, desktop: 24 }, responsive: true },
      pad: { type: 'spacing', label: 'Padding', default: { top: 16, end: 'spacing.3' }, responsive: true },
      align: { type: 'alignment', label: 'Align', default: { base: 'start', tablet: 'center' }, responsive: true },
    } });
    expect(out).toEqual([]);
  });
  it('responsive on a type that has no responsive form is a warning, so old themes keep compiling', () => {
    const { artifact, out } = run({ settings: { title: { ...title, responsive: true } } });
    expect(artifact).toBeDefined();
    expect(out).toEqual(["sections/demo.sneferu warning SN3068 sections/demo.sneferu: setting 'title': responsive is not available for a text setting; it is ignored. Use number, range, select, spacing or alignment"]);
  });
  it('bad alignment and spacing settings are errors', () => {
    expect(run({ settings: { a: { type: 'alignment', label: 'A', default: 'left' } } }).out).toEqual(["sections/demo.sneferu error SN3071 sections/demo.sneferu: setting 'a': default must be one of start, center, end"]);
    expect(run({ settings: { a: { type: 'alignment', label: 'A', options: ['x'] } } }).out[0]).toContain('has fixed options (start, center, end)');
    expect(run({ settings: { a: { type: 'alignment', label: 'A', axis: 'up' } } }).out[0]).toContain('axis must be "inline" or "block"');
    expect(run({ settings: { a: { type: 'spacing', label: 'S', default: { top: 'huge' } } } }).out[0]).toContain('default must be a number or { top, end, bottom, start }');
  });
});

describe('visible_if', () => {
  const settings = {
    layout: { type: 'select', label: 'Layout', options: ['grid', 'list'], default: 'grid' },
    columns: { type: 'number', label: 'Columns', default: 3 },
  };
  it('accepts and, or, not, equals, not_equals, in and references to settings and tokens', () => {
    const { artifact, out } = run({ settings: {
      ...settings,
      gap: { type: 'number', label: 'Gap', default: 8, visible_if: { and: [{ setting: 'layout', in: ['grid', 'masonry'] }, { or: [{ setting: 'columns', not_equals: 1 }, { token: 'buttons.primary.case', equals: 'uppercase' }] }] } },
      old: { type: 'number', label: 'Old', default: 1, visible_if: { setting: 'layout', equals: 'grid' } },
    } });
    expect(out).toEqual([]);
    expect(artifact!.sections.demo!.schema.settings.gap!.visible_if).toHaveProperty('and');
  });
  it('a new-form condition that names a missing setting is an error with the file and the setting', () => {
    const { out } = run({ settings: { ...settings, gap: { type: 'number', label: 'Gap', visible_if: { and: [{ setting: 'layout', equals: 'grid' }, { setting: 'nope' }] } } } });
    expect(out).toEqual(["sections/demo.sneferu error SN3070 sections/demo.sneferu: setting 'gap': visible_if refers to setting 'nope', which does not exist"]);
  });
  it('the old form with a missing setting is only a warning', () => {
    const { artifact, out } = run({ settings: { ...settings, gap: { type: 'number', label: 'Gap', visible_if: { setting: 'nope', equals: 1 } } } });
    expect(artifact).toBeDefined();
    expect(out).toEqual(["sections/demo.sneferu warning SN3070 sections/demo.sneferu: setting 'gap': visible_if refers to setting 'nope', which does not exist"]);
  });
  it('rejects a bad token and a bad shape', () => {
    expect(run({ settings: { ...settings, g: { type: 'number', label: 'G', visible_if: { token: 'spacing.99', equals: '1px' } } } }).out[0]).toContain("token 'spacing.99', which is not a token");
    expect(run({ settings: { ...settings, g: { type: 'number', label: 'G', visible_if: { setting: 'layout', equals: 'a', in: ['b'] } } } }).out[0]).toContain('SN3069');
    expect(run({ settings: { ...settings, g: { type: 'number', label: 'G', visible_if: 'grid' } } }).out[0]).toContain('visible_if must be an object');
  });
  it('is checked on theme.json settings as well', () => {
    const r = compileTheme(theme({ settings: {} }, { settings: { a: { type: 'boolean', label: 'A', default: true }, b: { type: 'text', label: 'B', visible_if: { and: [{ setting: 'a' }, { setting: 'zzz' }] } } } }), registry, { defaults: false });
    expect(r.diagnostics.map(formatDiagnostic)).toEqual(["theme.json error SN3070 theme.json: setting 'b': visible_if refers to setting 'zzz', which does not exist"]);
  });
});

describe('nested blocks (a container section)', () => {
  const files = (tpl: string): ThemeFile[] => [
    f('theme.json', JSON.stringify(manifest())),
    f('layout/theme.sneferu', '<main><hk-slot name="content" /></main>'),
    f('templates/index.sneferu', `<hk-sections /><hk-schema>${tpl}</hk-schema>`),
    f('sections/box.sneferu', '<div>{% for b in section.blocks %}<hk-block of="{{ b }}" />{% endfor %}</div><hk-schema>{"name":"Box","version":1,"settings":{},"blocks":{"allowed":["panel"],"max":4}}</hk-schema>'),
    f('blocks/panel.sneferu', '<div>{% for b in block.blocks %}<hk-block of="{{ b }}" />{% endfor %}</div><hk-schema>{"name":"Panel","version":1,"settings":{},"blocks":{"allowed":["panel"],"max":4}}</hk-schema>'),
    f('locales/en.json', '{}'), f('locales/ar.json', '{}'),
  ];
  const sections = (depth: number) => {
    let panel = '{"type":"panel"}';
    for (let i = 1; i < depth; i += 1) panel = `{"type":"panel","blocks":[${panel}]}`;
    return `{"sections":[{"type":"box","blocks":[${panel}]}]}`;
  };
  it('allows section > block > block and rejects a third level', () => {
    const ok = compileTheme(files(sections(2)), registry, { defaults: false });
    expect(ok.diagnostics.map(formatDiagnostic)).toEqual([]);
    const deep = compileTheme(files(sections(3)), registry, { defaults: false });
    expect(deep.diagnostics.map(formatDiagnostic).join('\n')).toContain('SN3029');
    expect(deep.diagnostics.map(formatDiagnostic).join('\n')).toContain('blocks nest at most 2 levels deep');
  });
});
