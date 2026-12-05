import {
  FIELD_INSPECTORS, HANDLE, PAGE_HANDLE, MAX_PRODUCT_LIST, MAX_COLLECTION_LIST, STYLE_PRESET_SETTING, checkPresetAgainst, err, normalizeSettingGroups, stylePresetField, validateVisibleIf, warn,
  ALIGNMENTS, coerceSpacing, coerceFocal, coerceImagePair, overlayProblem, isResponsiveValue,
  type ColorScheme, type Diagnostic, type FieldSchema, type SettingGroup, type StylePreset,
} from '@hekana/sneferu-core';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export interface SchemaExtrasContext {
  /** The theme's `stylePresets`. */
  presets: Readonly<Record<string, StylePreset>>;
  /** The paths `token()` and `visible_if` accept. */
  tokenPaths: ReadonlySet<string>;
  /** The theme's colour schemes (`tokens.colorSchemes`), for `color_scheme` settings. */
  schemes?: Readonly<Record<string, ColorScheme>>;
}

/** What a `<hk-schema>` (or `theme.json`) adds beyond `settings`: its groups, the style presets it takes, and its settings with `style_preset` added. */
export interface SchemaExtras {
  settings: FieldSchema;
  settingGroups?: Record<string, SettingGroup>;
  stylePresets?: string[];
}

const MAX_PRESETS_PER_SCHEMA = 16;

/**
 * Checks the schema features added after the first release and returns what
 * they contribute. Problems that new syntax can cause are errors; a legacy
 * setting that is merely suspicious (a `visible_if` that names a setting that
 * is not there, `responsive` on a type that cannot be) is a warning, so an
 * existing theme keeps compiling.
 *
 * SN3064 style presets, SN3065 a preset a schema asks for that the theme does
 * not define, SN3066 a preset value the schema cannot take, SN3067 setting
 * groups, SN3068 `responsive` on a type that has no responsive form, SN3069
 * a malformed `visible_if`, SN3070 a `visible_if` that names a setting or
 * token that is not there, SN3071 a spacing or alignment setting with a bad
 * default or option.
 */
export function checkSchemaExtras(raw: Record<string, unknown>, settingsIn: FieldSchema, file: string, cx: SchemaExtrasContext, diagnostics: Diagnostic[]): SchemaExtras {
  const at = { file };
  let settings = settingsIn;
  const out: SchemaExtras = { settings };

  // Setting groups.
  const sg = normalizeSettingGroups(raw.settingGroups, at);
  diagnostics.push(...sg.diagnostics);
  const declaredGroups = Object.keys(sg.groups);
  if (declaredGroups.length > 0) out.settingGroups = sg.groups;

  // Style presets this schema takes.
  if (raw.stylePresets !== undefined) {
    const list = raw.stylePresets;
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_PRESETS_PER_SCHEMA || !list.every((x) => typeof x === 'string')) {
      diagnostics.push(err('SN3065', `${file}: stylePresets must be a list of one to ${MAX_PRESETS_PER_SCHEMA} preset ids defined in theme.json`, at));
    } else if (Object.hasOwn(settings, STYLE_PRESET_SETTING)) {
      diagnostics.push(err('SN3065', `${file}: '${STYLE_PRESET_SETTING}' is reserved for style presets; rename that setting`, at));
    } else {
      const ids = [...new Set(list as string[])];
      const known = ids.filter((id) => {
        if (Object.hasOwn(cx.presets, id)) return true;
        const have = Object.keys(cx.presets);
        diagnostics.push(err('SN3065', `${file}: stylePresets names '${id.slice(0, 40)}', which theme.json does not define${have.length ? ` (it defines ${have.join(', ')})` : ' (it defines no stylePresets)'}`, at));
        return false;
      });
      for (const id of known) for (const problem of checkPresetAgainst(settings, cx.presets[id]!)) {
        diagnostics.push(err('SN3066', `${file}: style preset '${id}' ${problem}`, at));
      }
      if (known.length > 0) {
        out.stylePresets = known;
        settings = { ...settings, [STYLE_PRESET_SETTING]: stylePresetField(known, cx.presets) };
        out.settings = settings;
      }
    }
  }

  // Field by field.
  const keys = new Set(Object.keys(settings));
  for (const [k, f] of Object.entries(settings)) {
    if (!isObj(f)) continue;
    const where = `${file}: setting '${k}'`;
    const type = String((f as { type?: unknown }).type);

    if (f.group !== undefined && declaredGroups.length > 0 && typeof f.group === 'string' && !declaredGroups.includes(f.group) && f.group !== 'style') {
      diagnostics.push(warn('SN3067', `${where}: group '${f.group.slice(0, 40)}' is not in settingGroups (${declaredGroups.join(', ')})`, at));
    }

    if (f.responsive === true && !(Object.hasOwn(FIELD_INSPECTORS, type) && FIELD_INSPECTORS[type as keyof typeof FIELD_INSPECTORS].responsive)) {
      diagnostics.push(warn('SN3068', `${where}: responsive is not available for a ${type} setting; it is ignored. Use number, range, select, spacing or alignment`, at));
    }

    if (f.visible_if !== undefined) {
      const found = validateVisibleIf(f.visible_if, { settings: keys, tokenPaths: cx.tokenPaths, file, at: where });
      const legacy = isObj(f.visible_if) && Object.keys(f.visible_if).length === 2 && 'setting' in f.visible_if && 'equals' in f.visible_if;
      // A reference to a setting that is not there has always been ignored; keep a theme that has one compiling.
      diagnostics.push(...(legacy ? found.map((d) => ({ ...d, severity: 'warning' as const })) : found));
    }

    if (type === 'color_scheme') {
      const ids = Object.keys(cx.schemes ?? {});
      if (ids.length === 0) {
        diagnostics.push(err('SN3097', `${where}: a color_scheme setting needs tokens.colorSchemes in theme.json, and it has none`, at));
      } else {
        const d = f.default;
        if (d !== undefined && !ids.includes(String(d))) diagnostics.push(err('SN3097', `${where}: default '${String(d).slice(0, 40)}' is not a colour scheme (${ids.join(', ')})`, at));
        settings = { ...settings, [k]: { ...(f as object), options: ids, optionLabels: Object.fromEntries(ids.map((i) => [i, cx.schemes![i]!.label])), default: d ?? ids[0] } as never };
        out.settings = settings;
      }
    }
    for (const key of ['info', 'placeholder'] as const) {
      const v = (f as Record<string, unknown>)[key];
      if (v === undefined) continue;
      const ok = isObj(v) && typeof v.ar === 'string' && typeof v.en === 'string' && v.ar.length <= 300 && v.en.length <= 300;
      if (!ok) diagnostics.push(err('SN3075', `${where}: ${key} must be { "ar": "…", "en": "…" } with at most 300 characters each`, at));
    }
    if (f.unit !== undefined && !(typeof f.unit === 'string' && f.unit.length >= 1 && f.unit.length <= 12)) diagnostics.push(err('SN3075', `${where}: unit must be a short string such as "px", "%" or "s" (at most 12 characters)`, at));
    if (type === 'radio' && !(Array.isArray(f.options) && f.options.length >= 2 && f.options.length <= 8 && f.options.every((o) => typeof o === 'string' && o !== ''))) {
      diagnostics.push(err('SN3076', `${where}: a radio setting needs 2 to 8 options (use select for more)`, at));
    }
    if (type === 'product_list' || type === 'collection_list') {
      const cap = type === 'product_list' ? MAX_PRODUCT_LIST : MAX_COLLECTION_LIST;
      const d = f.default;
      if (f.max !== undefined && !(typeof f.max === 'number' && Number.isInteger(f.max) && f.max >= 1 && f.max <= cap)) diagnostics.push(err('SN3076', `${where}: max must be a whole number from 1 to ${cap}`, at));
      if (d !== undefined && !(Array.isArray(d) && d.length <= cap && d.every((h) => typeof h === 'string' && HANDLE.test(h)))) diagnostics.push(err('SN3076', `${where}: default must be a list of at most ${cap} handles`, at));
    }
    if (type === 'page' && f.default !== undefined && !(typeof f.default === 'string' && PAGE_HANDLE.test(f.default))) diagnostics.push(err('SN3076', `${where}: default must be a page handle`, at));
    if (type === 'alignment') {
      if (f.options !== undefined) diagnostics.push(err('SN3071', `${where}: an alignment setting has fixed options (${ALIGNMENTS.join(', ')}); remove options`, at));
      if (f.axis !== undefined && f.axis !== 'inline' && f.axis !== 'block') diagnostics.push(err('SN3071', `${where}: axis must be "inline" or "block"`, at));
      const d = f.default;
      const ok = (x: unknown) => typeof x === 'string' && (ALIGNMENTS as readonly string[]).includes(x);
      if (d !== undefined && !(ok(d) || (f.responsive === true && isResponsiveValue(d) && Object.values(d).every(ok)))) {
        diagnostics.push(err('SN3071', `${where}: default must be one of ${ALIGNMENTS.join(', ')}`, at));
      }
    }
    if (type === 'focal_point' && f.default !== undefined && coerceFocal(f.default) === undefined) {
      diagnostics.push(err('SN3073', `${where}: a focal_point default is { "x": 0-100, "y": 0-100 }, the percentages across and down the image`, at));
    }
    const empty = (d: unknown) => d === '' || (isObj(d) && Object.keys(d).length === 0);
    if (type === 'image_pair' && f.default !== undefined && !empty(f.default) && coerceImagePair(f.default) === undefined) {
      diagnostics.push(err('SN3073', `${where}: an image_pair default is empty, an image URL or { "desktop": <image>, "mobile": <image> }`, at));
    }
    if (type === 'overlay' && f.default !== undefined && !empty(f.default)) {
      const problem = overlayProblem(f.default);
      if (problem !== undefined) diagnostics.push(err('SN3073', `${where}: default is not valid; ${problem}`, at));
    }
    if (type === 'spacing') {
      const d = f.default;
      const ok = (x: unknown) => coerceSpacing(x) !== undefined;
      if (d !== undefined && !(ok(d) || (f.responsive === true && isResponsiveValue(d) && Object.values(d).every(ok)))) {
        diagnostics.push(err('SN3071', `${where}: default must be a number or { top, end, bottom, start } with numbers 0-240 or spacing.<key> tokens`, at));
      }
    }
  }
  return out;
}
