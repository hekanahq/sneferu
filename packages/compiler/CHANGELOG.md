# Changelog

## 0.15.0

### Patch Changes

- Updated dependencies [765146c]
  - @hekana/sneferu-core@0.15.0
  - @hekana/sneferu-templates-default@0.15.0

## 0.14.2

### Patch Changes

- 2f30234: Add the merchant-only checkout background settings `background_image` (image), `background_mode` (`none`, `cover` or `side_panel`, default `none`) and `background_overlay` (0 to 90, step 5, default 55). They are in `CHECKOUT_SETTING_IDS`, the editor schema and the defaults, and a theme.json `checkout` block that sets them is dropped (SN3051), like `logo_image`.
- ddd9c64: Add the `shipping_estimate` checkout setting (`on` or `off`, default `on`): the platform's switch for the shipping line on the product page and the cart estimate. It is in `CHECKOUT_SETTING_IDS`, the editor schema, the defaults, and theme.json `checkout` validation, so the SDK and the platform list the same ids in the same order.
- Updated dependencies [2f30234]
- Updated dependencies [ddd9c64]
- Updated dependencies
  - @hekana/sneferu-core@0.14.2
  - @hekana/sneferu-templates-default@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [43d11d4]
  - @hekana/sneferu-templates-default@0.14.1
  - @hekana/sneferu-core@0.14.1

## 0.14.0

### Minor Changes

- 5301f09: Colour schemes and gradient backgrounds. `tokens.colorSchemes` in `theme.json` defines named schemes (background, text, accent, button, button text, border); a background can be a restricted `linear-gradient(...)`. A section picks one with a `color_scheme` setting (options and labels come from the theme) and `hk-section` and `hk-container` take a `scheme` prop that adds `hk-scheme-<id>`; the page carries one rule per scheme that sets `--hk-scheme-*` and remaps the `--hk-color-*` and `--hk-btn-*` variables. A `color_scheme_group` setting lets the merchant edit each scheme's colours. The compiler checks contrast: text on background (every colour of a gradient) and button text on button warn under 4.5:1 and fail under 3:1 (SN3096). New diagnostics SN3095 to SN3097. A theme.json warning no longer drops the whole manifest.
- 45d3ff5: Design tokens. `theme.json` `tokens` now takes `spacing`, `typography` (`sizes`, `weights`, `lineHeights`), `shadows`, `borders` (`width`, `style`, `color`), `containers`, `breakpoints` (`mobile`, `tablet`, `desktop`), `buttons` (`primary`, `secondary`, `outline`, `link`: `padding`, `radius`, `weight`, `case`) and `cards` (`padding`, `radius`, `border`, `shadow`, `imageRatio`). Each has a default, is validated with an error that names the file and path (SN3060 to SN3063), compiles to a documented `--hk-*` custom property, and appears in the settings schema with Arabic and English labels. Templates read one with `{{ token('spacing.4') }}`, which gives `var(--hk-space-4,24px)`; length and colour props of the built-in tags accept it. The theme breakpoints are written into the media queries of the built-in tags at render time. A token left at its default writes no CSS, so existing themes render as before. The starter and the bento example use the tokens. See the new Design tokens guide.
- ae4d883: `hk-filters`: collection and search filters (price range, in stock, product options, tags). A plain GET form without JavaScript; with it, results update in place through the new optional host method `fetchPage(url, signal)`, and controllers inside swapped content start through the new `hk:content-replaced` event. New `facets` on the collection and search context (`ThemeFacets`) and a `pageSize` setting in `theme.json` (SN3090) so the theme chooses the page size.

  The controllers bundle budget goes from 18 KB to 20 KB gzip: the filters controller and the in-place content swap are the last piece of the interaction set (tabs, accordion, modal, sticky add to cart, quick view, wishlist, compare, predictive search, filters). Controllers start only for tags present on the page.

- 31c9012: More flexible section and block schemas, all optional and backward compatible. `settingGroups` (in `<hk-schema>` and `theme.json`) fold settings into labelled, collapsible groups with an optional description. `stylePresets` in `theme.json` define named bundles of setting values; a section or block lists the ones it takes, gets a `style_preset` setting, and resolves default, then preset, then the merchant's saved value. Setting values can be responsive objects `{ base, tablet, desktop, mobile }` for number, range, select, spacing and the new alignment type; they compile to media-query CSS (`desktop` is `min-width`, using the theme breakpoints), and a responsive setting given to a tag's responsive prop now just works. New `spacing` controls store `{ top, end, bottom, start }` and `hk-section` and `hk-container` take them as `padding` and `margin`, written as logical properties so right-to-left is right. New `alignment` type: a block with `align` and `valign` settings is aligned by its wrapper, in logical terms. `visible_if` now takes `not_equals`, `in`, `not_in`, `token`, `and`, `or`, `not` and references to other settings and tokens, is evaluated by `evaluateVisibleIf` and exposed as `section.visible` and `block.visible`. The block nesting limit is now the exported `MAX_BLOCK_DEPTH`. New diagnostics SN3064 to SN3071. See the new Flexible sections guide.
- 27d338d: Layout primitives. New tags `hk-cluster` (a wrapping horizontal row), `hk-columns` (two to four columns with ratio presets, stack-on-mobile and reverse-on-mobile) and `hk-cell` (column and row spans inside `hk-grid`). `hk-stack` and `hk-grid` gain responsive `align` and `justify`, `hk-grid` gains `auto-fit`, and every `gap` takes a number, a `spacing.*` token or a `var(--hk-*)` token, per breakpoint. All of it compiles to CSS with logical properties only. A tag can now carry a `validate` hook that checks literal attribute values at compile time; the new tags use it and report SN3072. Existing markup renders as before, except that a `min-item` grid now never overflows a narrow screen. The default theme's footer social links use `hk-cluster`. New guide, Layout primitives.
- 63cd68d: `{% assign name = expr %}` and `{% capture name %}...{% endcapture %}`. A variable is visible from where it is set, also after the `if` or `for` it was set in, and keeps its value from loop pass to loop pass. Each section has its own scope, and a snippet sees its caller's variables only when they are passed with `render`. Text values are cut at 10 KB, a scope holds at most 100 variables (SN4015), and captured output counts against the output budget. New diagnostics: SN1113 (malformed assign or capture), SN2023 (name the page provides, such as `section`, `block`, `product`, `settings`, `store`), SN2024 (read before assigned, warning), SN9021 (invalid name in the IR). The formatter, language server completion and snippets know the new tags.
- 72902ae: Liquid-familiar control flow. New directives `{% unless %}`, `{% case %}` / `{% when a, b %}`, `{% break %}`, `{% continue %}`, `{% comment %}` / `{% raw %}` blocks and `{% # note %}`; the `contains` operator (substring or array membership); `for` takes `offset:`, `reversed` and an `{% else %}` for an empty list; `forloop` gains `index0`, `rindex`, `rindex0`, `length` and `parentloop`. `{%-`, `-%}`, `{{-` and `-}}` are accepted and ignored so pasted Liquid parses. New diagnostics SN1110, SN1111, SN1112, SN2022 and SN9018 to SN9020. The prettier plugin, the language server and the VS Code grammar, snippets and completions know the new syntax.
- 6ac5fed: Translations with nested keys, plurals and variables. Locale files may nest (`"cart": { "empty": { "title": "..." } }` is `cart.empty.title`, up to 4 parts) and hold plural objects (`zero`, `one`, `two`, `few`, `many`, `other`; `other` required). `t` takes named arguments: `{{ 'items' | t: count: n }}` picks the plural form from `Intl.PluralRules` for the page language (Arabic has all six) and `{{ t('showing', shown: 12, total: 40) }}` fills `{{ shown }}` and `{{ total }}`; values are escaped and never read as template code. Flat files compile unchanged. SN3025 is replaced by SN3090 (not a JSON object), SN3091 (value is not text), SN3092 (plural without `other`), SN3093 (deeper than 4) and SN3094 (duplicate key). `LocaleOverrides` can override one plural form (`'items.one'`), and the `TranslationKeyExists` and `MatchingTranslations` checks understand nested and plural keys.
- ccd3a97: Media controls. New setting types `focal_point` (`{ x, y }` percentages, rendered as `object-position`), `image_pair` (`{ desktop, mobile }`, rendered as a `<picture>` with a mobile source) and `overlay` (a colour, a colour scheme with opacity, or a gradient that follows the reading direction), with `coerceFocal`, `coerceImagePair` and `coerceOverlay`. `hk-section` and `hk-container` take `background-image`, `background-focal`, `background-fit`, `background-overlay`, `background-video`, `background-poster` and `background-priority`, drawn as a real `<img>` layer behind the content. `hk-image` gains `mobile-src`, `focal`, `priority`, more `fit` values and any `W/H` aspect ratio, and writes `width` and `height` from the image so the page does not shift. `hk-video` gains `background` mode: muted, looping, no controls, poster only for visitors who prefer reduced motion. New `hk-illustration` draws theme-provided SVG through an allow-list sanitiser (`sanitizeSvg`) or an image file. New diagnostic SN3073 (a media setting default of the wrong shape); SN3072 now covers literal values on media tags. The default theme's hero and the arcade example's hero use them. New guide, Media controls.
- 93f4b88: Merchandising setting types. New setting types `product_list` (up to 50 products), `collection_list` (up to 25), `page`, `radio` (2 to 8 options) and `inline_richtext` (keeps only `b i em strong a br`). Every setting can carry `info`, `placeholder` (both `{ ar, en }`) and `unit`. New lookups `products(list)`, `collections(list)` and `page(handle)` read what the merchant picked, in order; `pageDependencies` lists the picked handles (and a new `pages`) so the host loads them with the page, and the render context takes an optional `pages` map. New diagnostics SN3075 (bad `info`, `placeholder`, `unit`) and SN3076 (bad `radio`, list or `page` setting). The dev server has sample pages. See the settings guide and the lookups table.
- 33b49b5: Theme blocks parity: `blocks.allowed: ["@theme"]` accepts any theme block (a schema with `"private": true` is left out), blocks nest four levels deep (was two), and static blocks (`staticBlocks` in the schema, `<hk-block static="id" />` in the template) let a template place a block the merchant edits but cannot move. New diagnostic SN3077.
- d70e9a6: Theme JavaScript. A theme can load ES module scripts from `assets/` with `<hk-script src="assets/x.js" load="defer|idle|interaction|visible" />`, or from remote hosts listed in `theme.json` `allowedScriptHosts` (https only, a wildcard only as the first label). Inline `<script>` and `on*` attributes stay errors.

  - `sneferu build`, `validate`, `push` and `dev` bundle and minify scripts with esbuild and report the gzip size. The compiler errors past 100 KB gzip in total; `scriptBudgetKb` lowers the budget and never raises it. New diagnostics SN3080 to SN3089.
  - `window.hekana` (API 1.0.0, types in `@hekana/sneferu-controllers/hekana`): `cart` (get, add, update, remove, change and added events), `product` (current product and variant, `variantchange`), read-only `events` for the customer events with personal data removed, `locale`, `direction`, `currency`, `formatMoney`, and `on`/`off` for `section:load` and `section:unload` so scripts re-init in the editor.
  - Isolation: each script loads inside a try/catch, one after another; a throw is logged with the script name and never reaches the runtime. `RenderContext.disableThemeScripts` (render time) and `CartHost.disableThemeScripts` (client) turn scripts off for checkout, safe mode and kill switches.
  - New guide chapter: Adding JavaScript to your theme.

### Patch Changes

- 0f4ac21: The invalid `pageSize` diagnostic in `theme.json` is SN3098. It was SN3095, which colour schemes already use.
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
- Updated dependencies [c51e93e]
- Updated dependencies [c6b32a2]
- Updated dependencies [08f94f5]
- Updated dependencies [29ec81d]
- Updated dependencies [33b49b5]
- Updated dependencies [d70e9a6]
  - @hekana/sneferu-core@0.14.0
  - @hekana/sneferu-templates-default@0.14.0

## 0.13.0

### Minor Changes

- 9fff043: Theme fixtures. A theme can ship sample products, collections, menus, pages and the store name and logo in a `fixtures/` folder (JSON or YAML, Arabic and English). The compiler validates them with clear errors (SN6xxx), `sneferu validate` reports them, `sneferu dev` renders them automatically, and `.sneferu-dev/data.json` still overrides them. `sneferu init` scaffolds a default set: 12 products with variants and local SVG images, 3 collections, header and footer menus, and the about, contact and FAQ pages.

### Patch Changes

- @hekana/sneferu-core@0.13.0
- @hekana/sneferu-templates-default@0.13.0

## 0.12.0

### Minor Changes

- acde716: App blocks. A closed registry (`APP_BLOCKS` in core) lists the apps and blocks a store can place, each with its framed path, page types, typed settings and Arabic/English names. New `<hk-app-block app block product settings>` prints a same-origin frame of the registered page and prints nothing for any pair that is not on the list. The `app-block` controller sizes the frame from the height the page reports and removes the block when the page says the app is not installed (both messages must come from the store's own origin and from that frame). `withDefaults` adds one theme-editor section per registry entry to every theme (a theme's own section of the same name wins), so existing themes can offer the block on its page types without being edited. `sneferu dev` serves a placeholder for the framed pages. `createPreviewRegistry()` gives an editor the same tags with a still box in place of the frame. A static `app`/`block` that is not on the list is refused when the theme is checked (SN2021).
- 8b7206b: Move the format-preserving CST parser into `@hekana/sneferu-compiler` (exports `parse`,
  `keywordOf`, `SneferuSyntaxError`, `Node`, `Root`, `Attr`). Parsing belongs with the compiler,
  and it lets `@hekana/sneferu-edit` depend only on the compiler — no prettier-plugin dependency
  (important for consumers that vendor the engine without the formatter/prettier). The prettier
  plugin re-exports the parser from the compiler, so its API and behaviour are unchanged.
- b9ea98b: Add `hk-custom-html`: merchant-written HTML and CSS. The HTML goes through a second, wider sanitiser profile (no script, no event handlers, no inline style, https images, YouTube/Vimeo embeds only); the CSS is parsed, allow-listed and rooted at the block so it cannot style the rest of the page. Every theme gets a `custom-html` editor section through `withDefaults`, on every page type except cart.
- aec6ac1: Full-width themes. `tokens.layout.contentWidth` now also accepts `"full"` (a `"<3-4 digits>px"` value works as before, and the default stays 1280px). Full emits `--hk-content-width:none` and `--hk-gutter:clamp(16px,3vw,56px)`; `hk-section` now pads its inner box with `var(--hk-gutter,16px)`, so themes can also set `--hk-gutter` themselves. The theme editor gets a new `token_container_fit` setting (`contained` or `full`, with Arabic and English labels) next to `token_container_width`; a width setting of `full` is also read as full. A `contentWidth` that is neither `full` nor a px width is now reported as warning SN3059 (it is still ignored). The VS Code theme schema allows `full`.
- b4cc75c: Theme authoring gaps:

  - `validate` warns (SN3058) when a `tokens.colors` key is not lower-case kebab-case, such as `sageSoft`, which was silently not emitted as a `--hk-color-*` variable. The message suggests the kebab-case name.
  - SN3002 now says which path segment failed and why (for example a folder starting with `_`); the rule is unchanged and documented.
  - `sneferu dev` shows images from the project: a relative file path in `.sneferu-dev/data.json` (next to the data file, or from the theme folder) is served under `/__dev-images/` in dev only. A sample-data image that `hk-image` would drop (`http://`, a missing file) now prints a warning naming it. `hk-image` and published themes are unchanged.
  - Font catalogue: Scheherazade New and Aref Ruqaa, two serif families with Arabic and Latin.
  - Default theme: the 404 page no longer overflows at 390 px (`.sf-empty` grid column, `.sf-skip` margin), vertical offsets use logical properties, and the scaffold copy (product note, footer text) is generic.

### Patch Changes

- Compiler: a `{{ }}` or `{% %}` directive written inside an attribute value is reported as SN2020 at the attribute's own line and column, now pinned by tests (#60). Starter: the 404 page's phone layout and the right-to-left skip link are pinned by tests (#59). Runtime: `RenderOptions.inspect` anchors are additive only; a render without `inspect` is byte-identical to before (#121).
- Updated dependencies [acde716]
- Updated dependencies [af4dd7d]
- Updated dependencies [aec6ac1]
- Updated dependencies [b9985aa]
- Updated dependencies [880c778]
- Updated dependencies
- Updated dependencies [b4cc75c]
- Updated dependencies [b28b7a1]
  - @hekana/sneferu-core@0.12.0
  - @hekana/sneferu-templates-default@0.12.0

## 0.11.0

### Patch Changes

- Updated dependencies [a31fdeb]
  - @hekana/sneferu-templates-default@0.11.0
  - @hekana/sneferu-core@0.11.0

## 0.10.2

### Patch Changes

- @hekana/sneferu-core@0.10.2
- @hekana/sneferu-templates-default@0.10.2

## 0.10.1

### Patch Changes

- @hekana/sneferu-core@0.10.1
- @hekana/sneferu-templates-default@0.10.1

## 0.10.0

### Patch Changes

- @hekana/sneferu-core@0.10.0
- @hekana/sneferu-templates-default@0.10.0

## 0.9.1

### Patch Changes

- @hekana/sneferu-core@0.9.1
- @hekana/sneferu-templates-default@0.9.1

## 0.9.0

0.8.0 was the reverted checkout-template release (#63, #67) and stays on npm under the `next` tag only; this release supersedes it.

### Minor Changes

- cee5d13: Checkout branding. `theme.json` takes an optional `checkout` block (colours, font, radius, button shape, logo, header and footer, a trust note) that brands Hekana's own checkout; there is no checkout template or tag. The compiler validates it, normalises colours, clamps the radius and drops what is invalid (warnings SN3049-SN3057); `settings.checkout` is reserved (SN3048). Core exports `CHECKOUT_SETTINGS`, `CHECKOUT_SETTING_IDS` and `checkoutDefaults(tokens)`. New guide page: Checkout branding. The unused `checkout` tag category is removed.

### Patch Changes

- Updated dependencies [cee5d13]
  - @hekana/sneferu-core@0.9.0
  - @hekana/sneferu-templates-default@0.9.0

## 0.7.0

### Minor Changes

- e598653: New error SN2020: a `{% if %}`, `{% for %}` or `{% render %}` inside an attribute value is refused. It used to pass `validate` and render as stray class names. The message says to print a value with `{{ }}` or to put the `{% if %}` around two versions of the element.

### Patch Changes

- Updated dependencies [72893bc]
- Updated dependencies [e598653]
- Updated dependencies [9e70ef1]
  - @hekana/sneferu-core@0.7.0
  - @hekana/sneferu-templates-default@0.7.0

## 0.6.0

### Minor Changes

- Version bump to stay in step with `@hekana/sneferu` 0.6.0. No code changes.

## 0.5.1

### Patch Changes

- Licensed under MIT. The source is public at https://github.com/hekanahq/sneferu. No code changes.
- Updated dependencies
  - @hekana/sneferu-core@0.5.1
  - @hekana/sneferu-templates-default@0.5.1

## 0.5.0

### Minor Changes

- `menu()` lookup and the `menu` setting type compile and validate; `pageDependencies().menus` lists the menu handles a page needs.
- SN9017: stored-IR argument validation for `collection`, `product` and `menu`.
- Default store header and footer menus are opt-in for saved trees; hash links are never marked active.
- Theme migrations: `migrations/*.json` is compiled and checked (SN3045, SN3046, SN3047); the artifact carries `migrations`, validated by `checkMigrationsShape`; `applyMigrations` is re-exported.
- Updated dependencies
  - @hekana/sneferu-core@0.5.0
  - @hekana/sneferu-templates-default@0.5.0

## 0.4.2

### Patch Changes

- Theme files end in `.snf`. `.sneferu` still works everywhere and a theme may mix the two; one name in both forms in one folder is SN3044. `sneferu init` writes `.snf`; `render 'name'` and section types resolve either; messages name the real file. The Prettier plugin registers `.snf`.
- Updated dependencies
  - @hekana/sneferu-core@0.4.2
  - @hekana/sneferu-templates-default@0.4.2

## 0.4.1

### Patch Changes

- SN3043 reserves `hk-` names; section groups only render from the layout; SN9016 load check; SN4013 and SN4014.
- The dev server serves a 404 page.
- Add-to-cart without a `url` links to the cart; `cart-items` links to `/cart` without JavaScript.

## 0.4.0

### Minor Changes

- Page type templates (SN3035), SN2016 for page objects used on the wrong template, `product(setting)`.
- Section groups: `<hk-section-group>` (SN2017-SN2019), `groups/<name>.json` (SN3036-SN3039), nested blocks and `block_order`.
- Section `templates` allow-list (SN3040, SN3041); SN3042 for `blocks.allowed` naming a missing block.
- The artifact gains `groups`, `localeKeys`, `defaults`, token settings in `manifest.settings` and the words of the tags a theme uses in `locales`.
- The default store fills in missing page templates and group defaults (`compileTheme` option `defaults`; `withDefaults()` for stored artifacts).
- SN3043: section, block and snippet file names starting with `hk-` are reserved for the default store.

## 0.3.0

### Minor Changes

- `collection(section.settings.x)` resolves a collection chosen in section settings; unresolved settings report SN2012.
- `collections()` lookup, and loop limits that can come from settings.
- `pageDependencies()` reports the collections, products and assets a page needs.
- Template default sections with blocks.
- `hk-part` slots with product-card badge and actions parts (SN2013, SN2014).
- Curated fonts in `tokens.fonts` (SN3032), money format in `theme.json` (SN3033) and asset checks (SN3034); responsive-image checks (SN2015).
- Localized text settings (`{ ar, en }`).
- SVG output keeps camelCase names.
- Documented `:where()` zero-specificity selectors in the language reference.

Compatibility: artifacts built with 0.2 render the same HTML and CSS under 0.3, with two exceptions. `hk-button` links that are store-relative gain the `/en` prefix on English pages, and SVG element and attribute names keep their camelCase (for example `viewBox`). Responsive images now carry `width` and `height` attributes taken from props, so image markup differs from 0.2.
