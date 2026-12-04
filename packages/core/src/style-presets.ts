import { err, type Diagnostic } from './diagnostics';
import { coerceSetting, type Field, type FieldSchema } from './fields';
import { normalizeLabel, type Label } from './labels';

/**
 * Style presets: named bundles of setting values, defined once per theme in
 * `theme.json` and applied by a section or block.
 *
 *     // theme.json
 *     "stylePresets": {
 *       "dark-band": { "label": { "en": "Dark band", "ar": "شريط داكن" }, "settings": { "background": "theme:primary", "align": "center" } }
 *     }
 *     // sections/banner.snf, in <hk-schema>
 *     "stylePresets": ["dark-band"]
 *
 * The section then has a `style_preset` setting. The value a setting has is, in
 * order: its default, the preset's value, the value the merchant saved. A
 * preset never overrides something the merchant set.
 */
export interface StylePreset {
  label: Label;
  description?: Label;
  settings: Record<string, unknown>;
}

/** The setting a section or block gets when it lists style presets. */
export const STYLE_PRESET_SETTING = 'style_preset';
/** The value of `style_preset` that applies nothing. Not a valid preset id. */
export const NO_STYLE_PRESET = 'none';
export const MAX_STYLE_PRESETS = 32;
export const MAX_PRESET_SETTINGS = 40;
const PRESET_ID = /^[a-z][a-z0-9-]{0,31}$/;
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Normalises `stylePresets` of a manifest. Errors are SN3064, each naming the file and the preset. */
export function normalizeStylePresets(raw: unknown, at: { file?: string } = { file: 'theme.json' }): { presets: Record<string, StylePreset>; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  const presets: Record<string, StylePreset> = {};
  if (raw === undefined) return { presets, diagnostics };
  const bad = (msg: string) => diagnostics.push(err('SN3064', `${at.file ?? 'theme.json'}: ${msg}`, at));
  if (!isRec(raw)) { bad('stylePresets must be an object of presets'); return { presets, diagnostics }; }
  const entries = Object.entries(raw);
  if (entries.length > MAX_STYLE_PRESETS) bad(`stylePresets has ${entries.length} presets; the most is ${MAX_STYLE_PRESETS}`);
  for (const [id, p] of entries.slice(0, MAX_STYLE_PRESETS)) {
    const path = `stylePresets.${id.slice(0, 40)}`;
    if (!PRESET_ID.test(id) || id === NO_STYLE_PRESET) { bad(`${path}: the id must be lower-case letters, digits and "-", starting with a letter, and not "${NO_STYLE_PRESET}"`); continue; }
    if (!isRec(p)) { bad(`${path}: must be { "label", "settings" }`); continue; }
    const label = normalizeLabel(p.label);
    if (!label) { bad(`${path}.label: must be a string or { "en", "ar"? }`); continue; }
    let description: Label | undefined;
    if (p.description !== undefined) {
      description = normalizeLabel(p.description);
      if (!description) { bad(`${path}.description: must be a string or { "en", "ar"? }`); continue; }
    }
    if (!isRec(p.settings) || Object.keys(p.settings).length === 0) { bad(`${path}.settings: must be an object with at least one setting`); continue; }
    if (Object.keys(p.settings).length > MAX_PRESET_SETTINGS) { bad(`${path}.settings: has more than ${MAX_PRESET_SETTINGS} settings`); continue; }
    for (const k of Object.keys(p)) if (!['label', 'description', 'settings'].includes(k)) bad(`${path}.${k.slice(0, 30)}: is not a preset key; use label, description, settings`);
    presets[id] = { label, ...(description ? { description } : {}), settings: { ...p.settings } };
  }
  return { presets, diagnostics };
}

/** The `style_preset` field for a schema that lists these preset ids. */
export function stylePresetField(ids: readonly string[], presets: Readonly<Record<string, StylePreset>>): Field {
  const optionLabels: Record<string, Label> = { [NO_STYLE_PRESET]: { ar: 'بدون', en: 'None' } };
  for (const id of ids) optionLabels[id] = presets[id]?.label ?? { ar: id, en: id };
  return { type: 'select', label: { ar: 'نمط جاهز', en: 'Style preset' }, options: [NO_STYLE_PRESET, ...ids], optionLabels, default: NO_STYLE_PRESET, group: 'style' };
}

/**
 * Checks a preset against the schema of a section or block that lists it:
 * every setting must exist there and the value must be one that setting
 * accepts (SN3066). Returns the problems as messages.
 */
export function checkPresetAgainst(schema: FieldSchema, preset: StylePreset): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(preset.settings)) {
    const f = Object.hasOwn(schema, k) ? schema[k] : undefined;
    if (!f || k === STYLE_PRESET_SETTING) { out.push(`sets '${k.slice(0, 40)}', which this schema has no setting for`); continue; }
    const coerced = coerceSetting(f, v, 'en');
    if (JSON.stringify(coerced) !== JSON.stringify(v) && !(f.localized && typeof coerced === 'string' && typeof v === 'object')) {
      const shown = JSON.stringify(v);
      out.push(`sets '${k}' to ${shown && shown.length > 40 ? `${shown.slice(0, 37)}...` : shown}, which ${/^[aeiou]/.test(f.type) ? 'an' : 'a'} ${f.type} setting does not accept`);
    }
  }
  return out;
}

/** The values of a preset that apply to this schema, coerced. Unknown settings and the preset field itself are skipped. */
export function resolveStylePreset(schema: FieldSchema, id: unknown, presets: Readonly<Record<string, StylePreset>> | undefined, locale?: 'ar' | 'en'): Record<string, unknown> {
  if (typeof id !== 'string' || id === NO_STYLE_PRESET || !presets || !Object.hasOwn(presets, id)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(presets[id]!.settings)) {
    if (k === STYLE_PRESET_SETTING || !Object.hasOwn(schema, k)) continue;
    out[k] = coerceSetting(schema[k]!, v, locale);
  }
  return out;
}
