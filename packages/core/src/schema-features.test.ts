import { describe, it, expect } from 'vitest';
import { normalizeSettingGroups, MAX_SETTING_GROUPS } from './setting-groups';
import { checkPresetAgainst, normalizeStylePresets, NO_STYLE_PRESET, resolveStylePreset, stylePresetField } from './style-presets';
import { TOKEN_SETTING_GROUPS, tokenSettings } from './index';
import type { FieldSchema } from './fields';

const L = { ar: 'ع', en: 'x' };

describe('normalizeSettingGroups', () => {
  it('reads a label, an optional description and whether it starts folded', () => {
    const { groups, diagnostics } = normalizeSettingGroups({
      layout: { label: { en: 'Layout', ar: 'التخطيط' }, description: 'Columns and spacing', collapsed: true },
      text: { label: 'Text' },
    }, { file: 'sections/a.sneferu' });
    expect(diagnostics).toEqual([]);
    expect(groups.layout).toEqual({ label: { en: 'Layout', ar: 'التخطيط' }, description: { en: 'Columns and spacing', ar: 'Columns and spacing' }, collapsed: true });
    expect(groups.text).toEqual({ label: { en: 'Text', ar: 'Text' }, collapsed: false });
  });

  it('nothing declared is nothing returned', () => {
    expect(normalizeSettingGroups(undefined, {})).toEqual({ groups: {}, diagnostics: [] });
  });

  it('errors name the file and the group', () => {
    const run = (raw: unknown) => normalizeSettingGroups(raw, { file: 'theme.json' }).diagnostics.map((d) => `${d.code} ${d.file} ${d.message}`);
    expect(run([])).toEqual(['SN3067 theme.json theme.json: settingGroups must be an object of groups']);
    expect(run({ Bad: { label: 'x' } })[0]).toContain('settingGroups.Bad: the id must be lower-case');
    expect(run({ a: 'x' })[0]).toContain('settingGroups.a: must be an object with a label');
    expect(run({ a: {} })[0]).toContain('settingGroups.a.label: must be a string or { "en", "ar"? }');
    expect(run({ a: { label: 'x', description: 4 } })[0]).toContain('settingGroups.a.description');
    expect(run({ a: { label: 'x', collapsed: 'yes' } })[0]).toContain('settingGroups.a.collapsed: must be true or false');
    expect(run({ a: { label: 'x', icon: 'y' } })[0]).toContain('settingGroups.a.icon: is not a group key');
    const many = Object.fromEntries(Array.from({ length: MAX_SETTING_GROUPS + 1 }, (_, i) => [`g${i}`, { label: 'x' }]));
    expect(run(many)[0]).toContain(`the most is ${MAX_SETTING_GROUPS}`);
  });

  it('the token settings use groups that all have a label', () => {
    for (const f of Object.values(tokenSettings({ colors: { primary: '#111111' } }))) expect(Object.keys(TOKEN_SETTING_GROUPS), f.group).toContain(f.group);
    for (const g of Object.values(TOKEN_SETTING_GROUPS)) { expect(g.label.ar).toBeTruthy(); expect(g.label.en).toBeTruthy(); }
  });
});

describe('style presets', () => {
  const good = { 'dark-band': { label: { en: 'Dark band', ar: 'شريط داكن' }, settings: { background: '#111111', align: 'center' } } };

  it('normalises the presets of a manifest', () => {
    const { presets, diagnostics } = normalizeStylePresets({ ...good, soft: { label: 'Soft', description: 'Light', settings: { background: '#eeeeee' } } });
    expect(diagnostics).toEqual([]);
    expect(Object.keys(presets)).toEqual(['dark-band', 'soft']);
    expect(presets.soft!.description).toEqual({ en: 'Light', ar: 'Light' });
  });

  it('errors name the file and the preset', () => {
    const run = (raw: unknown) => normalizeStylePresets(raw).diagnostics.map((d) => `${d.code} ${d.message}`);
    expect(run([])[0]).toBe('SN3064 theme.json: stylePresets must be an object of presets');
    expect(run({ [NO_STYLE_PRESET]: { label: 'x', settings: { a: 1 } } })[0]).toContain('stylePresets.none: the id must be');
    expect(run({ Big: { label: 'x', settings: { a: 1 } } })[0]).toContain('stylePresets.Big');
    expect(run({ a: 'x' })[0]).toContain('stylePresets.a: must be { "label", "settings" }');
    expect(run({ a: { settings: { a: 1 } } })[0]).toContain('stylePresets.a.label');
    expect(run({ a: { label: 'x' } })[0]).toContain('stylePresets.a.settings: must be an object with at least one setting');
    expect(run({ a: { label: 'x', settings: {} } })[0]).toContain('stylePresets.a.settings');
    expect(run({ a: { label: 'x', settings: { a: 1 }, extra: 1 } })[0]).toContain('stylePresets.a.extra: is not a preset key');
  });

  const schema: FieldSchema = {
    background: { type: 'color', label: L, default: '#ffffff' },
    align: { type: 'alignment', label: L, default: 'start' },
    columns: { type: 'number', label: L, min: 1, max: 6, default: 3 },
    title: { type: 'text', label: L, default: 'Hi', localized: true },
  };
  const { presets } = normalizeStylePresets(good);

  it('builds the style_preset field with a label per preset', () => {
    const f = stylePresetField(['dark-band'], presets);
    expect(f).toMatchObject({ type: 'select', options: ['none', 'dark-band'], default: 'none' });
    expect(f.optionLabels!['dark-band']).toEqual({ ar: 'شريط داكن', en: 'Dark band' });
    expect(f.optionLabels!.none).toEqual({ ar: 'بدون', en: 'None' });
  });

  it('checks a preset against the schema that takes it', () => {
    expect(checkPresetAgainst(schema, presets['dark-band']!)).toEqual([]);
    const bad = { label: L, settings: { nope: 1, columns: 99, align: 'left', title: { en: 'x' }, background: '#abc' } };
    expect(checkPresetAgainst(schema, bad)).toEqual([
      "sets 'nope', which this schema has no setting for",
      "sets 'columns' to 99, which a number setting does not accept",
      "sets 'align' to \"left\", which an alignment setting does not accept",
    ]);
  });

  it('resolves a preset to coerced values, and nothing for none or an unknown id', () => {
    expect(resolveStylePreset(schema, 'dark-band', presets)).toEqual({ background: '#111111', align: 'center' });
    expect(resolveStylePreset(schema, NO_STYLE_PRESET, presets)).toEqual({});
    expect(resolveStylePreset(schema, 'ghost', presets)).toEqual({});
    expect(resolveStylePreset(schema, 'dark-band', undefined)).toEqual({});
    expect(resolveStylePreset(schema, 'toString', presets)).toEqual({});
  });
});
