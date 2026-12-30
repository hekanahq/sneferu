# @hekana/sneferu-check

## 0.15.0

### Patch Changes

- Updated dependencies [765146c]
  - @hekana/sneferu-core@0.15.0
  - @hekana/sneferu-compiler@0.15.0

## 0.14.2

### Patch Changes

- Updated dependencies [2f30234]
- Updated dependencies [ddd9c64]
- Updated dependencies
  - @hekana/sneferu-core@0.14.2
  - @hekana/sneferu-compiler@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [43d11d4]
  - @hekana/sneferu-core@0.14.1
  - @hekana/sneferu-compiler@0.14.1

## 0.14.0

### Minor Changes

- 6ac5fed: Translations with nested keys, plurals and variables. Locale files may nest (`"cart": { "empty": { "title": "..." } }` is `cart.empty.title`, up to 4 parts) and hold plural objects (`zero`, `one`, `two`, `few`, `many`, `other`; `other` required). `t` takes named arguments: `{{ 'items' | t: count: n }}` picks the plural form from `Intl.PluralRules` for the page language (Arabic has all six) and `{{ t('showing', shown: 12, total: 40) }}` fills `{{ shown }}` and `{{ total }}`; values are escaped and never read as template code. Flat files compile unchanged. SN3025 is replaced by SN3090 (not a JSON object), SN3091 (value is not text), SN3092 (plural without `other`), SN3093 (deeper than 4) and SN3094 (duplicate key). `LocaleOverrides` can override one plural form (`'items.one'`), and the `TranslationKeyExists` and `MatchingTranslations` checks understand nested and plural keys.
- c51e93e: `sneferu check --publish-ready` is the Theme Store bar: the required checks at error level, a palette rule (no purple or pink), and Lighthouse (optional peer dependency) over the home, product and collection pages on phone and desktop, averaging at least 60 performance and 90 accessibility. The default theme now meets it (a hero preset, the missing `cart` string, the combined listing block allowed in the product section).
- 4cf1a6d: `sneferu check`: theme checks in the command line. The ten checks that only ran inside VS Code move to a new package, `@hekana/sneferu-check`, which the CLI and the language server now share, so both report the same findings. `snf check` prints text, `--json` or `--sarif` (GitHub code scanning), exits 1 on errors (`--fail-on warning` and `never` change that), and reads `.sneferu-check.json` to turn checks off or change their level, skip files by glob, set the asset budget and list colour token pairs. A comment in a template or CSS file (`sneferu-check-disable`, `-enable`, `-disable-next-line`) switches a check off for part of a file. Fourteen new checks: `HeadingOrder`, `ColorContrast`, `TouchTarget`, `ImgDimensions`, `MissingTemplate`, `MissingGroup`, `UnusedBlock`, `UnusedSection`, `PresetMissing`, `SettingWithoutDefault`, `UntranslatedKey`, `RemoteImageInCss`, `LoopWithoutLimit` and `DeprecatedTag`. `sneferu validate --checks` runs them after the compile. Guide 29 lists every check with its fix.

### Patch Changes

- Updated dependencies [5301f09]
- Updated dependencies [7bcbf79]
- Updated dependencies [45d3ff5]
- Updated dependencies [5cf00ff]
- Updated dependencies [ae4d883]
- Updated dependencies [31c9012]
- Updated dependencies [27d338d]
- Updated dependencies [63cd68d]
- Updated dependencies [72902ae]
- Updated dependencies [458f2fe]
- Updated dependencies [6ac5fed]
- Updated dependencies [ccd3a97]
- Updated dependencies [93f4b88]
- Updated dependencies [0f4ac21]
- Updated dependencies [c6b32a2]
- Updated dependencies [08f94f5]
- Updated dependencies [33b49b5]
- Updated dependencies [d70e9a6]
  - @hekana/sneferu-core@0.14.0
  - @hekana/sneferu-compiler@0.14.0
