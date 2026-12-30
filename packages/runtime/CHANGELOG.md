# Changelog

## 0.15.0

### Patch Changes

- Updated dependencies [765146c]
  - @hekana/sneferu-core@0.15.0

## 0.14.2

### Patch Changes

- Updated dependencies [2f30234]
- Updated dependencies [ddd9c64]
- Updated dependencies
  - @hekana/sneferu-core@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [43d11d4]
  - @hekana/sneferu-core@0.14.1

## 0.14.0

### Minor Changes

- 5301f09: Colour schemes and gradient backgrounds. `tokens.colorSchemes` in `theme.json` defines named schemes (background, text, accent, button, button text, border); a background can be a restricted `linear-gradient(...)`. A section picks one with a `color_scheme` setting (options and labels come from the theme) and `hk-section` and `hk-container` take a `scheme` prop that adds `hk-scheme-<id>`; the page carries one rule per scheme that sets `--hk-scheme-*` and remaps the `--hk-color-*` and `--hk-btn-*` variables. A `color_scheme_group` setting lets the merchant edit each scheme's colours. The compiler checks contrast: text on background (every colour of a gradient) and button text on button warn under 4.5:1 and fail under 3:1 (SN3096). New diagnostics SN3095 to SN3097. A theme.json warning no longer drops the whole manifest.
- 7bcbf79: The customer object. Templates read `customer.logged_in` and `customer.first_name`, and only those. Because page HTML is shared between visitors, the server always renders them signed out and no host input can change that, so no name or email can reach a cached page. The new `hk-customer` tag (parts `out` and `in`) and `hk-customer-name` show the signed-in state in the browser: the `customer` controller asks the host's new optional `customer()` and swaps the parts, writing the first name as text. See The customer object in the language reference.
- 45d3ff5: Design tokens. `theme.json` `tokens` now takes `spacing`, `typography` (`sizes`, `weights`, `lineHeights`), `shadows`, `borders` (`width`, `style`, `color`), `containers`, `breakpoints` (`mobile`, `tablet`, `desktop`), `buttons` (`primary`, `secondary`, `outline`, `link`: `padding`, `radius`, `weight`, `case`) and `cards` (`padding`, `radius`, `border`, `shadow`, `imageRatio`). Each has a default, is validated with an error that names the file and path (SN3060 to SN3063), compiles to a documented `--hk-*` custom property, and appears in the settings schema with Arabic and English labels. Templates read one with `{{ token('spacing.4') }}`, which gives `var(--hk-space-4,24px)`; length and colour props of the built-in tags accept it. The theme breakpoints are written into the media queries of the built-in tags at render time. A token left at its default writes no CSS, so existing themes render as before. The starter and the bento example use the tokens. See the new Design tokens guide.
- 5cf00ff: Editor hooks for theme code. Templates read `request.design_mode` and `request.visual_preview_mode`, both false on every store page and true only when the host passes `designMode` / `visualPreviewMode` for the theme editor. In the editor's preview frame, `installEditorHooks` turns the editor's select and clear messages into the DOM events `hk:section-select`, `hk:section-deselect`, `hk:block-select` and `hk:block-deselect` (alongside the existing `hk:section-load`), and `window.hekana.on` gains `section:select`, `section:deselect`, `block:select` and `block:deselect`. `hk-carousel` shows the slide of a selected block and holds autoplay. See the Adding JavaScript guide.
- 31c9012: More flexible section and block schemas, all optional and backward compatible. `settingGroups` (in `<hk-schema>` and `theme.json`) fold settings into labelled, collapsible groups with an optional description. `stylePresets` in `theme.json` define named bundles of setting values; a section or block lists the ones it takes, gets a `style_preset` setting, and resolves default, then preset, then the merchant's saved value. Setting values can be responsive objects `{ base, tablet, desktop, mobile }` for number, range, select, spacing and the new alignment type; they compile to media-query CSS (`desktop` is `min-width`, using the theme breakpoints), and a responsive setting given to a tag's responsive prop now just works. New `spacing` controls store `{ top, end, bottom, start }` and `hk-section` and `hk-container` take them as `padding` and `margin`, written as logical properties so right-to-left is right. New `alignment` type: a block with `align` and `valign` settings is aligned by its wrapper, in logical terms. `visible_if` now takes `not_equals`, `in`, `not_in`, `token`, `and`, `or`, `not` and references to other settings and tokens, is evaluated by `evaluateVisibleIf` and exposed as `section.visible` and `block.visible`. The block nesting limit is now the exported `MAX_BLOCK_DEPTH`. New diagnostics SN3064 to SN3071. See the new Flexible sections guide.
- 63cd68d: `{% assign name = expr %}` and `{% capture name %}...{% endcapture %}`. A variable is visible from where it is set, also after the `if` or `for` it was set in, and keeps its value from loop pass to loop pass. Each section has its own scope, and a snippet sees its caller's variables only when they are passed with `render`. Text values are cut at 10 KB, a scope holds at most 100 variables (SN4015), and captured output counts against the output budget. New diagnostics: SN1113 (malformed assign or capture), SN2023 (name the page provides, such as `section`, `block`, `product`, `settings`, `store`), SN2024 (read before assigned, warning), SN9021 (invalid name in the IR). The formatter, language server completion and snippets know the new tags.
- 72902ae: Liquid-familiar control flow. New directives `{% unless %}`, `{% case %}` / `{% when a, b %}`, `{% break %}`, `{% continue %}`, `{% comment %}` / `{% raw %}` blocks and `{% # note %}`; the `contains` operator (substring or array membership); `for` takes `offset:`, `reversed` and an `{% else %}` for an empty list; `forloop` gains `index0`, `rindex`, `rindex0`, `length` and `parentloop`. `{%-`, `-%}`, `{{-` and `-}}` are accepted and ignored so pasted Liquid parses. New diagnostics SN1110, SN1111, SN1112, SN2022 and SN9018 to SN9020. The prettier plugin, the language server and the VS Code grammar, snippets and completions know the new syntax.
- 458f2fe: A Liquid-style filter library. Strings: `append`, `prepend`, `replace`, `replace_first`, `remove`, `remove_first`, `split`, `strip`, `lstrip`, `rstrip`, `strip_html`, `strip_newlines`, `newline_to_br`, `capitalize`, `url_encode`, `handleize`, `slice`, `truncatewords`, `pluralize`. Arrays: `map`, `where`, `sort`, `sort_natural`, `uniq`, `reverse`, `concat`, `compact`, `sum`. Math: `plus`, `minus`, `times`, `divided_by`, `modulo`, `round`, `ceil`, `floor`, `abs`, `at_least`, `at_most`. Money: `money_without_currency`, `money_with_currency`, `money_without_trailing_zeros`. `date` takes a strftime format (`'%d %B %Y'`, Arabic month names with Western digits) and `'now'` (pin the clock with `ctx.now`). Every filter is total (never throws, no `NaN` or `Infinity`) and capped (10 KB strings, 250 items, 250 split parts). `FILTER_REFERENCE` in core is the single source for the generated `docs/reference/filters.mdx` and `filters.json`, which also feed the VS Code completion and hover.
- 6ac5fed: Translations with nested keys, plurals and variables. Locale files may nest (`"cart": { "empty": { "title": "..." } }` is `cart.empty.title`, up to 4 parts) and hold plural objects (`zero`, `one`, `two`, `few`, `many`, `other`; `other` required). `t` takes named arguments: `{{ 'items' | t: count: n }}` picks the plural form from `Intl.PluralRules` for the page language (Arabic has all six) and `{{ t('showing', shown: 12, total: 40) }}` fills `{{ shown }}` and `{{ total }}`; values are escaped and never read as template code. Flat files compile unchanged. SN3025 is replaced by SN3090 (not a JSON object), SN3091 (value is not text), SN3092 (plural without `other`), SN3093 (deeper than 4) and SN3094 (duplicate key). `LocaleOverrides` can override one plural form (`'items.one'`), and the `TranslationKeyExists` and `MatchingTranslations` checks understand nested and plural keys.
- 93f4b88: Merchandising setting types. New setting types `product_list` (up to 50 products), `collection_list` (up to 25), `page`, `radio` (2 to 8 options) and `inline_richtext` (keeps only `b i em strong a br`). Every setting can carry `info`, `placeholder` (both `{ ar, en }`) and `unit`. New lookups `products(list)`, `collections(list)` and `page(handle)` read what the merchant picked, in order; `pageDependencies` lists the picked handles (and a new `pages`) so the host loads them with the page, and the render context takes an optional `pages` map. New diagnostics SN3075 (bad `info`, `placeholder`, `unit`) and SN3076 (bad `radio`, list or `page` setting). The dev server has sample pages. See the settings guide and the lookups table.
- 08f94f5: The store object. Templates read `store.email`, `store.phone`, `store.whatsapp`, `store.address`, `store.social` (`[{ network, url }]`), `store.policies` (`[{ handle, title, url }]`) and `store.payment_methods` (`[{ id, label }]`, cash on delivery first). The runtime builds `store.email_url`, `store.phone_url` and `store.whatsapp_url` from the plain values and checks every URL, so a theme cannot receive an unsafe link. The new `hk-payment-icons` tag prints the enabled payment methods, cash on delivery first, labelled in both languages. The default footer shows the store details, policies, social links and payment methods (setting `show_store_details`, on by default). The dev sample store carries all of them. See The store object in the language reference.
- 33b49b5: Theme blocks parity: `blocks.allowed: ["@theme"]` accepts any theme block (a schema with `"private": true` is left out), blocks nest four levels deep (was two), and static blocks (`staticBlocks` in the schema, `<hk-block static="id" />` in the template) let a template place a block the merchant edits but cannot move. New diagnostic SN3077.
- d70e9a6: Theme JavaScript. A theme can load ES module scripts from `assets/` with `<hk-script src="assets/x.js" load="defer|idle|interaction|visible" />`, or from remote hosts listed in `theme.json` `allowedScriptHosts` (https only, a wildcard only as the first label). Inline `<script>` and `on*` attributes stay errors.

  - `sneferu build`, `validate`, `push` and `dev` bundle and minify scripts with esbuild and report the gzip size. The compiler errors past 100 KB gzip in total; `scriptBudgetKb` lowers the budget and never raises it. New diagnostics SN3080 to SN3089.
  - `window.hekana` (API 1.0.0, types in `@hekana/sneferu-controllers/hekana`): `cart` (get, add, update, remove, change and added events), `product` (current product and variant, `variantchange`), read-only `events` for the customer events with personal data removed, `locale`, `direction`, `currency`, `formatMoney`, and `on`/`off` for `section:load` and `section:unload` so scripts re-init in the editor.
  - Isolation: each script loads inside a try/catch, one after another; a throw is logged with the script name and never reaches the runtime. `RenderContext.disableThemeScripts` (render time) and `CartHost.disableThemeScripts` (client) turn scripts off for checkout, safe mode and kill switches.
  - New guide chapter: Adding JavaScript to your theme.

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
- Updated dependencies [c6b32a2]
- Updated dependencies [08f94f5]
- Updated dependencies [33b49b5]
- Updated dependencies [d70e9a6]
  - @hekana/sneferu-core@0.14.0

## 0.13.0

### Patch Changes

- @hekana/sneferu-core@0.13.0

## 0.12.0

### Minor Changes

- aec6ac1: Full-width themes. `tokens.layout.contentWidth` now also accepts `"full"` (a `"<3-4 digits>px"` value works as before, and the default stays 1280px). Full emits `--hk-content-width:none` and `--hk-gutter:clamp(16px,3vw,56px)`; `hk-section` now pads its inner box with `var(--hk-gutter,16px)`, so themes can also set `--hk-gutter` themselves. The theme editor gets a new `token_container_fit` setting (`contained` or `full`, with Arabic and English labels) next to `token_container_width`; a width setting of `full` is also read as full. A `contentWidth` that is neither `full` nor a px width is now reported as warning SN3059 (it is still ignored). The VS Code theme schema allows `full`.
- 880c778: Inline text editing anchors for theme-editor previews. With `renderPage(…, { inspect: true })` every text setting printed as-is gets a `data-hk-field="<setting>"` anchor: on the element when the setting is its whole content, on a `<span data-hk-inline>` wrapper when the setting sits inside other text, on the element of a tag whose whole text is a bound prop (`hk-heading text=…`), and through snippet arguments passed straight from a setting. Attribute bindings (`src`, `href`), filtered output, product data and locale keys are not anchored, so an anchor always holds exactly the setting's text. New `textFieldKeyOf()` in core. `inspect` is off by default and the production render is byte-identical (pinned by snapshot over the default store and three example themes). Also ships the editor/preview inspector protocol (`parseEditorMessage`, `fieldKeyOf`) from 33ccacc.

### Patch Changes

- Compiler: a `{{ }}` or `{% %}` directive written inside an attribute value is reported as SN2020 at the attribute's own line and column, now pinned by tests (#60). Starter: the 404 page's phone layout and the right-to-left skip link are pinned by tests (#59). Runtime: `RenderOptions.inspect` anchors are additive only; a render without `inspect` is byte-identical to before (#121).
- Updated dependencies [acde716]
- Updated dependencies [af4dd7d]
- Updated dependencies [aec6ac1]
- Updated dependencies [b9985aa]
- Updated dependencies [880c778]
- Updated dependencies [b4cc75c]
- Updated dependencies [b28b7a1]
  - @hekana/sneferu-core@0.12.0

## 0.11.0

### Patch Changes

- @hekana/sneferu-core@0.11.0

## 0.10.2

### Patch Changes

- @hekana/sneferu-core@0.10.2

## 0.10.1

### Patch Changes

- 0f32b3d: `renderPage` takes a `cartFallback` option. When it is on and the page rendered no `hk-cart-drawer` (the theme's header was removed, hidden or customised without one), the runtime appends the standard cart drawer, and a small cart link in the theme's colours when the page has no cart opener either, so add to cart, the drawer and checkout keep working on every theme. Off by default; Hekana turns it on for store pages.
  - @hekana/sneferu-core@0.10.1

## 0.10.0

### Patch Changes

- @hekana/sneferu-core@0.10.0

## 0.9.1

### Patch Changes

- @hekana/sneferu-core@0.9.1

## 0.9.0

0.8.0 was the reverted checkout-template release (#63, #67) and stays on npm under the `next` tag only; this release supersedes it.

### Patch Changes

- Updated dependencies [cee5d13]
  - @hekana/sneferu-core@0.9.0

## 0.7.0

### Minor Changes

- 9e70ef1: New `tag_values` filter: `{{ product.tags | tag_values: 'top' }}` returns the values of the tags written `top:Bergamot`, so a template can build structured content (fragrance notes, materials) from plain product tags.

### Patch Changes

- e598653: A template's default sections now keep blocks nested inside blocks (for example the checklist lines of a plan), so they render on a new store and their collections and products are fetched.
- Updated dependencies [72893bc]
- Updated dependencies [9e70ef1]
  - @hekana/sneferu-core@0.7.0

## 0.6.0

### Minor Changes

- Version bump to stay in step with `@hekana/sneferu` 0.6.0. No code changes.

## 0.5.1

### Patch Changes

- Licensed under MIT. The source is public at https://github.com/hekanahq/sneferu. No code changes.
- Updated dependencies
  - @hekana/sneferu-core@0.5.1

## 0.5.0

### Minor Changes

- `menu()` lookup renders menus from `RenderContext.menus`; `pageDependencies().menus` reports the menus a page uses; hash links are never active; `request.path` stays in the same URL space as menu links.
- Host impact: provide `RenderContext.menus`, and apply migrations when a theme is updated (`applyMigrations`).
- Updated dependencies
  - @hekana/sneferu-core@0.5.0

## 0.4.2

### Patch Changes

- Updated dependencies
  - @hekana/sneferu-core@0.4.2

## 0.4.1

### Patch Changes

- Cart lines honour `minQuantity` and `quantityStep`; new text keys `increase`, `decrease`, `add_failed`; raw errors are never shown.
- `onColor` chooses the higher-contrast text colour, and a theme `on-primary`/`on-accent` token wins.
- Host impact: `CartHost` `t()` must provide `increase`, `decrease` and `add_failed`; `CartLine` may carry `minQuantity` and `quantityStep`.

## 0.4.0

### Minor Changes

- `renderPage` options `groups`, `locale_overrides`, `fontBase`, `request`, `localization`; per-page-type scope; nested blocks (`block.blocks`).
- `RenderResult.tokenCss` and `fontCss`; `themeTokenCss` and `themeFontCss` take the resolved theme settings; the default store's CSS is added when its sections render.
- `pageDependencies` reports `products` and reads groups; `resolveThemeSettings` exported.
- `<hk-section-group>` renders only from the layout (SN4013 elsewhere) and an artifact placing it anywhere else is rejected at load (SN9016); group sections honour the section's `templates` list (SN4014).

## 0.3.0

### Minor Changes

- `themeFontCss` emits `@font-face` and font stacks for curated fonts; Arabic falls back to Cairo.
- `url()` helper, locale-aware, so store-relative links gain `/en` on English pages.
- Money filter accepts `'whole'` and `'major'` formats and honours `money.format` from `theme.json`.
- `collection(section.settings.x)`, `collections()` lookup and loop limits taken from settings.
- `pageDependencies()` for a rendered page.
- Localized `{ ar, en }` text settings resolve by locale.
- Asset handling: images served, `asset_url` normalisation.
- Responsive images: `pickVariant` selects a variant by width and `srcset` is built from available variants.
- `hk-rich-text` output passes through the sanitiser.

Compatibility: artifacts built with 0.2 render the same HTML and CSS under 0.3, with two exceptions. `hk-button` links that are store-relative gain the `/en` prefix on English pages, and SVG element and attribute names keep their camelCase (for example `viewBox`). Responsive images now carry `width` and `height` attributes taken from props, so image markup differs from 0.2.
