---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu-check": minor
---

Translations with nested keys, plurals and variables. Locale files may nest (`"cart": { "empty": { "title": "..." } }` is `cart.empty.title`, up to 4 parts) and hold plural objects (`zero`, `one`, `two`, `few`, `many`, `other`; `other` required). `t` takes named arguments: `{{ 'items' | t: count: n }}` picks the plural form from `Intl.PluralRules` for the page language (Arabic has all six) and `{{ t('showing', shown: 12, total: 40) }}` fills `{{ shown }}` and `{{ total }}`; values are escaped and never read as template code. Flat files compile unchanged. SN3025 is replaced by SN3090 (not a JSON object), SN3091 (value is not text), SN3092 (plural without `other`), SN3093 (deeper than 4) and SN3094 (duplicate key). `LocaleOverrides` can override one plural form (`'items.one'`), and the `TranslationKeyExists` and `MatchingTranslations` checks understand nested and plural keys.
