---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu-components": minor
---

More flexible section and block schemas, all optional and backward compatible. `settingGroups` (in `<hk-schema>` and `theme.json`) fold settings into labelled, collapsible groups with an optional description. `stylePresets` in `theme.json` define named bundles of setting values; a section or block lists the ones it takes, gets a `style_preset` setting, and resolves default, then preset, then the merchant's saved value. Setting values can be responsive objects `{ base, tablet, desktop, mobile }` for number, range, select, spacing and the new alignment type; they compile to media-query CSS (`desktop` is `min-width`, using the theme breakpoints), and a responsive setting given to a tag's responsive prop now just works. New `spacing` controls store `{ top, end, bottom, start }` and `hk-section` and `hk-container` take them as `padding` and `margin`, written as logical properties so right-to-left is right. New `alignment` type: a block with `align` and `valign` settings is aligned by its wrapper, in logical terms. `visible_if` now takes `not_equals`, `in`, `not_in`, `token`, `and`, `or`, `not` and references to other settings and tokens, is evaluated by `evaluateVisibleIf` and exposed as `section.visible` and `block.visible`. The block nesting limit is now the exported `MAX_BLOCK_DEPTH`. New diagnostics SN3064 to SN3071. See the new Flexible sections guide.
