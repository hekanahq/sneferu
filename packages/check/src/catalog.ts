export type Severity = 'error' | 'warning' | 'info' | 'hint';

export interface CheckInfo {
  /** One line: what the check finds. */
  summary: string;
  /** What to do about it. */
  fix: string;
  /** Severity when the config does not say otherwise. */
  severity: Severity;
  area: 'accessibility' | 'structure' | 'translations' | 'performance' | 'hygiene';
}

/** Every check, with its default severity. Order is the order in the docs. */
export const CATALOG = {
  UnusedSetting: {
    summary: 'A setting declared in a schema (or theme.json) that no template reads.',
    fix: 'Read it (section.settings.x, block.settings.x or settings.x) or delete the declaration.',
    severity: 'warning', area: 'hygiene',
  },
  UndefinedSetting: {
    summary: 'A template reads section.settings.x or block.settings.x that its schema does not declare.',
    fix: 'Declare the setting in `<hk-schema>` or fix the name; today it is always empty.',
    severity: 'warning', area: 'structure',
  },
  TranslationKeyExists: {
    summary: "t('key') or 'key' | t names a key the default locale does not have.",
    fix: 'Add the key to `locales/<default>.json` or fix the spelling.',
    severity: 'warning', area: 'translations',
  },
  MatchingTranslations: {
    summary: 'A key is in one locale file and missing from another (ar and en).',
    fix: 'Add the key to the other locale file.',
    severity: 'warning', area: 'translations',
  },
  MissingLocaleFile: {
    summary: 'theme.json lists a locale with no `locales/<code>.json`.',
    fix: 'Create the locale file or remove the code from theme.json.',
    severity: 'warning', area: 'translations',
  },
  UntranslatedKey: {
    summary: 'A key exists in a non-default locale but its text is empty, or is the default-language text copied over.',
    fix: 'Translate the value. In ar.json a value with only Latin letters is reported.',
    severity: 'info', area: 'translations',
  },
  ImgAltText: {
    summary: '`<hk-image>` or `<img>` without an alt attribute (alt="" marks a decorative image).',
    fix: 'Describe the image in alt, or write alt="" when it is decoration.',
    severity: 'warning', area: 'accessibility',
  },
  ImgDimensions: {
    summary: '`<img>` without width and height, or `<hk-image>` with neither width and height nor aspect-ratio.',
    fix: 'Give the image its size or a ratio so the page does not jump while it loads.',
    severity: 'warning', area: 'performance',
  },
  HeadingOrder: {
    summary: 'A heading that skips a level inside one file (an h1 followed by an h3).',
    fix: 'Use the next level down, and style it with size instead of skipping a level.',
    severity: 'warning', area: 'accessibility',
  },
  ColorContrast: {
    summary: 'A pair of colour tokens (text on background and the pairs you list) is below the WCAG contrast ratio.',
    fix: 'Darken the foreground or lighten the background until the ratio reaches 4.5.',
    severity: 'warning', area: 'accessibility',
  },
  TouchTarget: {
    summary: 'A button, link or input rule in CSS sets a height or width under 44 px.',
    fix: 'Use at least 44 px (min-height: 44px), or pad the element up to that size.',
    severity: 'warning', area: 'accessibility',
  },
  SchemaLabelEnglish: {
    summary: 'A schema name or label with no English text (Arabic only, or `{ ar }` without en).',
    fix: 'Write `{ "en": "…", "ar": "…" }`.',
    severity: 'warning', area: 'translations',
  },
  SettingWithoutDefault: {
    summary: 'A setting of a type that needs a value (text, number, select, colour and so on) with no default.',
    fix: 'Add a "default" so a new section looks right before the merchant edits it.',
    severity: 'warning', area: 'structure',
  },
  PresetMissing: {
    summary: 'A section that takes blocks and can be added from the editor, but has no presets.',
    fix: 'Add "presets" to the schema so the editor can offer it with starting blocks.',
    severity: 'info', area: 'structure',
  },
  MissingTemplate: {
    summary: 'The theme has no template for one of the seven page types.',
    fix: 'Add `templates/<type>.snf` (index, product, collection, search, cart, page, 404).',
    severity: 'warning', area: 'structure',
  },
  MissingGroup: {
    summary: 'The theme has no groups/header.json or groups/footer.json (groups/announcement.json is optional).',
    fix: 'Add the group file with the sections that sit in it.',
    severity: 'warning', area: 'structure',
  },
  UnusedBlock: {
    summary: 'A block file that no section lists in blocks.allowed.',
    fix: 'Allow it in a section schema or delete the file.',
    severity: 'warning', area: 'hygiene',
  },
  UnusedSection: {
    summary: 'A section file that no template and no group places by default.',
    fix: 'Place it in a template or group, or delete it. A section only the editor adds is fine: disable this check.',
    severity: 'hint', area: 'hygiene',
  },
  OrphanedSnippet: {
    summary: 'A snippet no template renders.',
    fix: "Render it with `{% render 'name' %}` or delete the file.",
    severity: 'hint', area: 'hygiene',
  },
  MissingAsset: {
    summary: "asset_url('file') names a file that is not in assets/.",
    fix: 'Add the file to assets/ or fix the name.',
    severity: 'warning', area: 'structure',
  },
  AssetSize: {
    summary: 'An asset over the size budget (default 500 KB; the compiler rejects 2 MB).',
    fix: 'Compress it or serve a smaller file. Set assetSizeWarnKb in .sneferu-check.json to change the budget.',
    severity: 'warning', area: 'performance',
  },
  RemoteImageInCss: {
    summary: 'CSS that loads an image or other file from another site with url(https://…).',
    fix: 'Put the file in assets/ and use asset_url, so the page makes no third-party request.',
    severity: 'warning', area: 'performance',
  },
  LoopWithoutLimit: {
    summary: 'A `{% for %}` loop with no limit.',
    fix: 'Add limit: N so a large catalogue cannot make the page huge.',
    severity: 'info', area: 'performance',
  },
  DeprecatedTag: {
    summary: 'An obsolete HTML element (center, font, marquee and so on) or a Sneferu tag marked deprecated.',
    fix: 'Use the replacement the message names.',
    severity: 'warning', area: 'hygiene',
  },
} as const satisfies Record<string, CheckInfo>;

export type CheckName = keyof typeof CATALOG;

export const CHECK_NAMES = Object.keys(CATALOG) as CheckName[];

export const isCheckName = (v: unknown): v is CheckName => typeof v === 'string' && Object.prototype.hasOwnProperty.call(CATALOG, v);

/** Check name to one-line summary (the shape the first ten checks had in the editor). */
export const CHECKS: Readonly<Record<CheckName, string>> = Object.freeze(
  Object.fromEntries(CHECK_NAMES.map((n) => [n, CATALOG[n].summary])) as Record<CheckName, string>,
);
