# Changelog

## 0.15.0

### Minor Changes

- 765146c: `hk-product-gallery` shows an optional product video (`product.video.url`) as its last slide and thumbnail: controls, no autoplay, the first image as poster, paused when the shopper moves on. A product without a video renders the same HTML as before. `sneferu dev` gives one sample product a short generated video.

  `hk-video` now plays `.mov` files.

## 0.14.2

### Patch Changes

- 2f30234: Add the merchant-only checkout background settings `background_image` (image), `background_mode` (`none`, `cover` or `side_panel`, default `none`) and `background_overlay` (0 to 90, step 5, default 55). They are in `CHECKOUT_SETTING_IDS`, the editor schema and the defaults, and a theme.json `checkout` block that sets them is dropped (SN3051), like `logo_image`.
- ddd9c64: Add the `shipping_estimate` checkout setting (`on` or `off`, default `on`): the platform's switch for the shipping line on the product page and the cart estimate. It is in `CHECKOUT_SETTING_IDS`, the editor schema, the defaults, and theme.json `checkout` validation, so the SDK and the platform list the same ids in the same order.
- Register the `product-options` and `product-personalization` app blocks. A cart line shows its personalization and an Edit button.

## 0.14.1

### Patch Changes

- 43d11d4: Fix the default starter and the example templates. The footer shows the payment methods once, from `hk-payment-icons`, cash on delivery first, and the old chips list is gone. Below the tablet breakpoint the header shows the logo, search, language, cart and a menu button that opens the full menu in `hk-menu-drawer`, so nothing overflows at 360 to 430 px. The Arabic sample copy in every template and in the dev fixtures is Modern Standard Arabic instead of Egyptian dialect. A fresh scaffold of every template passes `sneferu check` with no errors, warnings or infos (image dimensions, touch targets, presets). A new test scaffolds every template and asserts a clean check, one payment-methods group and no dialect markers in the Arabic locale, and the inspector browser test checks the header for horizontal overflow at 360, 390 and 430 px.

## 0.14.0

### Minor Changes

- 5301f09: Colour schemes and gradient backgrounds. `tokens.colorSchemes` in `theme.json` defines named schemes (background, text, accent, button, button text, border); a background can be a restricted `linear-gradient(...)`. A section picks one with a `color_scheme` setting (options and labels come from the theme) and `hk-section` and `hk-container` take a `scheme` prop that adds `hk-scheme-<id>`; the page carries one rule per scheme that sets `--hk-scheme-*` and remaps the `--hk-color-*` and `--hk-btn-*` variables. A `color_scheme_group` setting lets the merchant edit each scheme's colours. The compiler checks contrast: text on background (every colour of a gradient) and button text on button warn under 4.5:1 and fail under 3:1 (SN3096). New diagnostics SN3095 to SN3097. A theme.json warning no longer drops the whole manifest.
- 7bcbf79: The customer object. Templates read `customer.logged_in` and `customer.first_name`, and only those. Because page HTML is shared between visitors, the server always renders them signed out and no host input can change that, so no name or email can reach a cached page. The new `hk-customer` tag (parts `out` and `in`) and `hk-customer-name` show the signed-in state in the browser: the `customer` controller asks the host's new optional `customer()` and swaps the parts, writing the first name as text. See The customer object in the language reference.
- 45d3ff5: Design tokens. `theme.json` `tokens` now takes `spacing`, `typography` (`sizes`, `weights`, `lineHeights`), `shadows`, `borders` (`width`, `style`, `color`), `containers`, `breakpoints` (`mobile`, `tablet`, `desktop`), `buttons` (`primary`, `secondary`, `outline`, `link`: `padding`, `radius`, `weight`, `case`) and `cards` (`padding`, `radius`, `border`, `shadow`, `imageRatio`). Each has a default, is validated with an error that names the file and path (SN3060 to SN3063), compiles to a documented `--hk-*` custom property, and appears in the settings schema with Arabic and English labels. Templates read one with `{{ token('spacing.4') }}`, which gives `var(--hk-space-4,24px)`; length and colour props of the built-in tags accept it. The theme breakpoints are written into the media queries of the built-in tags at render time. A token left at its default writes no CSS, so existing themes render as before. The starter and the bento example use the tokens. See the new Design tokens guide.
- 5cf00ff: Editor hooks for theme code. Templates read `request.design_mode` and `request.visual_preview_mode`, both false on every store page and true only when the host passes `designMode` / `visualPreviewMode` for the theme editor. In the editor's preview frame, `installEditorHooks` turns the editor's select and clear messages into the DOM events `hk:section-select`, `hk:section-deselect`, `hk:block-select` and `hk:block-deselect` (alongside the existing `hk:section-load`), and `window.hekana.on` gains `section:select`, `section:deselect`, `block:select` and `block:deselect`. `hk-carousel` shows the slide of a selected block and holds autoplay. See the Adding JavaScript guide.
- ae4d883: `hk-filters`: collection and search filters (price range, in stock, product options, tags). A plain GET form without JavaScript; with it, results update in place through the new optional host method `fetchPage(url, signal)`, and controllers inside swapped content start through the new `hk:content-replaced` event. New `facets` on the collection and search context (`ThemeFacets`) and a `pageSize` setting in `theme.json` (SN3090) so the theme chooses the page size.

  The controllers bundle budget goes from 18 KB to 20 KB gzip: the filters controller and the in-place content swap are the last piece of the interaction set (tabs, accordion, modal, sticky add to cart, quick view, wishlist, compare, predictive search, filters). Controllers start only for tags present on the page.

- 31c9012: More flexible section and block schemas, all optional and backward compatible. `settingGroups` (in `<hk-schema>` and `theme.json`) fold settings into labelled, collapsible groups with an optional description. `stylePresets` in `theme.json` define named bundles of setting values; a section or block lists the ones it takes, gets a `style_preset` setting, and resolves default, then preset, then the merchant's saved value. Setting values can be responsive objects `{ base, tablet, desktop, mobile }` for number, range, select, spacing and the new alignment type; they compile to media-query CSS (`desktop` is `min-width`, using the theme breakpoints), and a responsive setting given to a tag's responsive prop now just works. New `spacing` controls store `{ top, end, bottom, start }` and `hk-section` and `hk-container` take them as `padding` and `margin`, written as logical properties so right-to-left is right. New `alignment` type: a block with `align` and `valign` settings is aligned by its wrapper, in logical terms. `visible_if` now takes `not_equals`, `in`, `not_in`, `token`, `and`, `or`, `not` and references to other settings and tokens, is evaluated by `evaluateVisibleIf` and exposed as `section.visible` and `block.visible`. The block nesting limit is now the exported `MAX_BLOCK_DEPTH`. New diagnostics SN3064 to SN3071. See the new Flexible sections guide.
- 27d338d: Layout primitives. New tags `hk-cluster` (a wrapping horizontal row), `hk-columns` (two to four columns with ratio presets, stack-on-mobile and reverse-on-mobile) and `hk-cell` (column and row spans inside `hk-grid`). `hk-stack` and `hk-grid` gain responsive `align` and `justify`, `hk-grid` gains `auto-fit`, and every `gap` takes a number, a `spacing.*` token or a `var(--hk-*)` token, per breakpoint. All of it compiles to CSS with logical properties only. A tag can now carry a `validate` hook that checks literal attribute values at compile time; the new tags use it and report SN3072. Existing markup renders as before, except that a `min-item` grid now never overflows a narrow screen. The default theme's footer social links use `hk-cluster`. New guide, Layout primitives.
- 63cd68d: `{% assign name = expr %}` and `{% capture name %}...{% endcapture %}`. A variable is visible from where it is set, also after the `if` or `for` it was set in, and keeps its value from loop pass to loop pass. Each section has its own scope, and a snippet sees its caller's variables only when they are passed with `render`. Text values are cut at 10 KB, a scope holds at most 100 variables (SN4015), and captured output counts against the output budget. New diagnostics: SN1113 (malformed assign or capture), SN2023 (name the page provides, such as `section`, `block`, `product`, `settings`, `store`), SN2024 (read before assigned, warning), SN9021 (invalid name in the IR). The formatter, language server completion and snippets know the new tags.
- 72902ae: Liquid-familiar control flow. New directives `{% unless %}`, `{% case %}` / `{% when a, b %}`, `{% break %}`, `{% continue %}`, `{% comment %}` / `{% raw %}` blocks and `{% # note %}`; the `contains` operator (substring or array membership); `for` takes `offset:`, `reversed` and an `{% else %}` for an empty list; `forloop` gains `index0`, `rindex`, `rindex0`, `length` and `parentloop`. `{%-`, `-%}`, `{{-` and `-}}` are accepted and ignored so pasted Liquid parses. New diagnostics SN1110, SN1111, SN1112, SN2022 and SN9018 to SN9020. The prettier plugin, the language server and the VS Code grammar, snippets and completions know the new syntax.
- 458f2fe: A Liquid-style filter library. Strings: `append`, `prepend`, `replace`, `replace_first`, `remove`, `remove_first`, `split`, `strip`, `lstrip`, `rstrip`, `strip_html`, `strip_newlines`, `newline_to_br`, `capitalize`, `url_encode`, `handleize`, `slice`, `truncatewords`, `pluralize`. Arrays: `map`, `where`, `sort`, `sort_natural`, `uniq`, `reverse`, `concat`, `compact`, `sum`. Math: `plus`, `minus`, `times`, `divided_by`, `modulo`, `round`, `ceil`, `floor`, `abs`, `at_least`, `at_most`. Money: `money_without_currency`, `money_with_currency`, `money_without_trailing_zeros`. `date` takes a strftime format (`'%d %B %Y'`, Arabic month names with Western digits) and `'now'` (pin the clock with `ctx.now`). Every filter is total (never throws, no `NaN` or `Infinity`) and capped (10 KB strings, 250 items, 250 split parts). `FILTER_REFERENCE` in core is the single source for the generated `docs/reference/filters.mdx` and `filters.json`, which also feed the VS Code completion and hover.
- 6ac5fed: Translations with nested keys, plurals and variables. Locale files may nest (`"cart": { "empty": { "title": "..." } }` is `cart.empty.title`, up to 4 parts) and hold plural objects (`zero`, `one`, `two`, `few`, `many`, `other`; `other` required). `t` takes named arguments: `{{ 'items' | t: count: n }}` picks the plural form from `Intl.PluralRules` for the page language (Arabic has all six) and `{{ t('showing', shown: 12, total: 40) }}` fills `{{ shown }}` and `{{ total }}`; values are escaped and never read as template code. Flat files compile unchanged. SN3025 is replaced by SN3090 (not a JSON object), SN3091 (value is not text), SN3092 (plural without `other`), SN3093 (deeper than 4) and SN3094 (duplicate key). `LocaleOverrides` can override one plural form (`'items.one'`), and the `TranslationKeyExists` and `MatchingTranslations` checks understand nested and plural keys.
- ccd3a97: Media controls. New setting types `focal_point` (`{ x, y }` percentages, rendered as `object-position`), `image_pair` (`{ desktop, mobile }`, rendered as a `<picture>` with a mobile source) and `overlay` (a colour, a colour scheme with opacity, or a gradient that follows the reading direction), with `coerceFocal`, `coerceImagePair` and `coerceOverlay`. `hk-section` and `hk-container` take `background-image`, `background-focal`, `background-fit`, `background-overlay`, `background-video`, `background-poster` and `background-priority`, drawn as a real `<img>` layer behind the content. `hk-image` gains `mobile-src`, `focal`, `priority`, more `fit` values and any `W/H` aspect ratio, and writes `width` and `height` from the image so the page does not shift. `hk-video` gains `background` mode: muted, looping, no controls, poster only for visitors who prefer reduced motion. New `hk-illustration` draws theme-provided SVG through an allow-list sanitiser (`sanitizeSvg`) or an image file. New diagnostic SN3073 (a media setting default of the wrong shape); SN3072 now covers literal values on media tags. The default theme's hero and the arcade example's hero use them. New guide, Media controls.
- 93f4b88: Merchandising setting types. New setting types `product_list` (up to 50 products), `collection_list` (up to 25), `page`, `radio` (2 to 8 options) and `inline_richtext` (keeps only `b i em strong a br`). Every setting can carry `info`, `placeholder` (both `{ ar, en }`) and `unit`. New lookups `products(list)`, `collections(list)` and `page(handle)` read what the merchant picked, in order; `pageDependencies` lists the picked handles (and a new `pages`) so the host loads them with the page, and the render context takes an optional `pages` map. New diagnostics SN3075 (bad `info`, `placeholder`, `unit`) and SN3076 (bad `radio`, list or `page` setting). The dev server has sample pages. See the settings guide and the lookups table.
- c6b32a2: Section rendering for theme JavaScript: `hekana.sections.render(ids)` (at most 5 sections, server-rendered), `hekana.cart.summary()`, and the shared contract in core (`parseSectionRequest`, `extractSection`, `extractSections`, `SECTION_RENDER_MAX`).
- 08f94f5: The store object. Templates read `store.email`, `store.phone`, `store.whatsapp`, `store.address`, `store.social` (`[{ network, url }]`), `store.policies` (`[{ handle, title, url }]`) and `store.payment_methods` (`[{ id, label }]`, cash on delivery first). The runtime builds `store.email_url`, `store.phone_url` and `store.whatsapp_url` from the plain values and checks every URL, so a theme cannot receive an unsafe link. The new `hk-payment-icons` tag prints the enabled payment methods, cash on delivery first, labelled in both languages. The default footer shows the store details, policies, social links and payment methods (setting `show_store_details`, on by default). The dev sample store carries all of them. See The store object in the language reference.
- 33b49b5: Theme blocks parity: `blocks.allowed: ["@theme"]` accepts any theme block (a schema with `"private": true` is left out), blocks nest four levels deep (was two), and static blocks (`staticBlocks` in the schema, `<hk-block static="id" />` in the template) let a template place a block the merchant edits but cannot move. New diagnostic SN3077.
- d70e9a6: Theme JavaScript. A theme can load ES module scripts from `assets/` with `<hk-script src="assets/x.js" load="defer|idle|interaction|visible" />`, or from remote hosts listed in `theme.json` `allowedScriptHosts` (https only, a wildcard only as the first label). Inline `<script>` and `on*` attributes stay errors.

  - `sneferu build`, `validate`, `push` and `dev` bundle and minify scripts with esbuild and report the gzip size. The compiler errors past 100 KB gzip in total; `scriptBudgetKb` lowers the budget and never raises it. New diagnostics SN3080 to SN3089.
  - `window.hekana` (API 1.0.0, types in `@hekana/sneferu-controllers/hekana`): `cart` (get, add, update, remove, change and added events), `product` (current product and variant, `variantchange`), read-only `events` for the customer events with personal data removed, `locale`, `direction`, `currency`, `formatMoney`, and `on`/`off` for `section:load` and `section:unload` so scripts re-init in the editor.
  - Isolation: each script loads inside a try/catch, one after another; a throw is logged with the script name and never reaches the runtime. `RenderContext.disableThemeScripts` (render time) and `CartHost.disableThemeScripts` (client) turn scripts off for checkout, safe mode and kill switches.
  - New guide chapter: Adding JavaScript to your theme.

## 0.13.0

## 0.12.0

### Minor Changes

- acde716: App blocks. A closed registry (`APP_BLOCKS` in core) lists the apps and blocks a store can place, each with its framed path, page types, typed settings and Arabic/English names. New `<hk-app-block app block product settings>` prints a same-origin frame of the registered page and prints nothing for any pair that is not on the list. The `app-block` controller sizes the frame from the height the page reports and removes the block when the page says the app is not installed (both messages must come from the store's own origin and from that frame). `withDefaults` adds one theme-editor section per registry entry to every theme (a theme's own section of the same name wins), so existing themes can offer the block on its page types without being edited. `sneferu dev` serves a placeholder for the framed pages. `createPreviewRegistry()` gives an editor the same tags with a still box in place of the frame. A static `app`/`block` that is not on the list is refused when the theme is checked (SN2021).
- af4dd7d: Font catalogue: two new Arabic families, Changa (a bold display sans) and Markazi Text (an Arabic serif), both variable. Stores that used them on the old engine can keep their fonts.
- aec6ac1: Full-width themes. `tokens.layout.contentWidth` now also accepts `"full"` (a `"<3-4 digits>px"` value works as before, and the default stays 1280px). Full emits `--hk-content-width:none` and `--hk-gutter:clamp(16px,3vw,56px)`; `hk-section` now pads its inner box with `var(--hk-gutter,16px)`, so themes can also set `--hk-gutter` themselves. The theme editor gets a new `token_container_fit` setting (`contained` or `full`, with Arabic and English labels) next to `token_container_width`; a width setting of `full` is also read as full. A `contentWidth` that is neither `full` nor a px width is now reported as warning SN3059 (it is still ignored). The VS Code theme schema allows `full`.
- b9985aa: New `<hk-combined-listing>` tag: links to the other products in a combined listing (colour or style siblings), read from `product.combined_listing`. `display="auto|swatches|buttons|select"`; auto shows photo tiles, colour dots or buttons depending on what each member has. Every member is a real link, the current one is marked `aria-current`, and unavailable ones are shown marked. Renders nothing when there is no group or fewer than two members. On desktop, hovering a member previews its image in the product gallery. New optional `product-combined-listing` block in the default theme.

  `ThemeProduct` gains an optional `combined_listing` field (`ThemeCombinedListing`) in `@hekana/sneferu-core`.

- 880c778: Inline text editing anchors for theme-editor previews. With `renderPage(…, { inspect: true })` every text setting printed as-is gets a `data-hk-field="<setting>"` anchor: on the element when the setting is its whole content, on a `<span data-hk-inline>` wrapper when the setting sits inside other text, on the element of a tag whose whole text is a bound prop (`hk-heading text=…`), and through snippet arguments passed straight from a setting. Attribute bindings (`src`, `href`), filtered output, product data and locale keys are not anchored, so an anchor always holds exactly the setting's text. New `textFieldKeyOf()` in core. `inspect` is off by default and the production render is byte-identical (pinned by snapshot over the default store and three example themes). Also ships the editor/preview inspector protocol (`parseEditorMessage`, `fieldKeyOf`) from 33ccacc.
- b4cc75c: Theme authoring gaps:

  - `validate` warns (SN3058) when a `tokens.colors` key is not lower-case kebab-case, such as `sageSoft`, which was silently not emitted as a `--hk-color-*` variable. The message suggests the kebab-case name.
  - SN3002 now says which path segment failed and why (for example a folder starting with `_`); the rule is unchanged and documented.
  - `sneferu dev` shows images from the project: a relative file path in `.sneferu-dev/data.json` (next to the data file, or from the theme folder) is served under `/__dev-images/` in dev only. A sample-data image that `hk-image` would drop (`http://`, a missing file) now prints a warning naming it. `hk-image` and published themes are unchanged.
  - Font catalogue: Scheherazade New and Aref Ruqaa, two serif families with Arabic and Latin.
  - Default theme: the 404 page no longer overflows at 390 px (`.sf-empty` grid column, `.sf-skip` margin), vertical offsets use logical properties, and the scaffold copy (product note, footer text) is generic.

- b28b7a1: New `<hk-video>` and `<hk-map>` tags. `hk-video` plays a YouTube link (through youtube-nocookie.com), a Vimeo link (with do-not-track) or a video file, in a lazy frame with a fixed aspect ratio; only the provider's id is read and the player address is rebuilt from it. `hk-map` shows one point from OpenStreetMap with no API key, a marker, an optional address and an "open in maps" link. Core exports `parseVideoUrl` and `MEDIA_EMBED_HOSTS` (the hosts a storefront CSP needs in `frame-src`).

## 0.11.0

## 0.10.2

## 0.10.1

## 0.10.0

## 0.9.1

## 0.9.0

0.8.0 was the reverted checkout-template release (#63, #67) and stays on npm under the `next` tag only; this release supersedes it.

### Minor Changes

- cee5d13: Checkout branding. `theme.json` takes an optional `checkout` block (colours, font, radius, button shape, logo, header and footer, a trust note) that brands Hekana's own checkout; there is no checkout template or tag. The compiler validates it, normalises colours, clamps the radius and drops what is invalid (warnings SN3049-SN3057); `settings.checkout` is reserved (SN3048). Core exports `CHECKOUT_SETTINGS`, `CHECKOUT_SETTING_IDS` and `checkoutDefaults(tokens)`. New guide page: Checkout branding. The unused `checkout` tag category is removed.

## 0.7.0

### Minor Changes

- 72893bc: Font catalogue: 14 new families. Latin serif (Playfair Display, Cormorant Garamond, Fraunces), condensed display (Oswald, Bebas Neue), rounded (Nunito, Fredoka), modern sans (DM Sans, Manrope), Arabic serif (Amiri, Noto Naskh Arabic) and Arabic display (El Messiri, Reem Kufi, Lalezar). Serif families get a `serif` generic fallback. Hekana must host the new files before a theme uses them.
- 9e70ef1: New `tag_values` filter: `{{ product.tags | tag_values: 'top' }}` returns the values of the tags written `top:Bergamot`, so a template can build structured content (fragrance notes, materials) from plain product tags.

## 0.6.0

### Minor Changes

- Version bump to stay in step with `@hekana/sneferu` 0.6.0. No code changes.

## 0.5.1

### Patch Changes

- Licensed under MIT. The source is public at https://github.com/hekanahq/sneferu. No code changes.

## 0.5.0

### Minor Changes

- `menu()` lookup (added to `LOOKUPS`) and the `menu` setting field type.
- SN9017: stored-IR argument validation for `collection`, `product` and `menu` lookups.
- Theme migrations: `migrations/*.json` files are described by `checkMigrationsShape` and applied with the pure `applyMigrations` helper; `RenderContext` gains `menus`.

## 0.4.2

### Patch Changes

- Theme files end in `.snf`. `.sneferu` still works everywhere and a theme may mix the two; one name in both forms in one folder is SN3044. `sneferu init` writes `.snf`; `render 'name'` and section types resolve either; messages name the real file. The Prettier plugin registers `.snf`.

## 0.4.1

### Patch Changes

- Diagnostics SN3043 (names starting with `hk-` are reserved), SN9016 (load check), SN4013 and SN4014.
- `CartLine` may carry `minQuantity` and `quantityStep`.
- Section groups only render from the layout.
- Host impact: `CartHost` `t()` must provide the keys `increase`, `decrease` and `add_failed`.

## 0.4.0

### Minor Changes

- Page types (`PAGE_TYPES`, `parseTemplateName`, `pageKeyOf`), the shared groups (`GROUP_NAMES`), `sectionAllowedOn`, `buildPaginate`, and the context types hosts pass or store: `ThemeProduct`, `ThemePaginate`, `ThemeCollectionPage`, `PageNode`, `SectionGroups`, `LocaleOverrides`.
- `tokenSettings()`: the standard theme settings for colours, fonts, radius, spacing, button style and width. `FIELD_INSPECTORS` describes every field type for the builder; new field type `data`; `Field.group`.
- `HkTag.strings`: the words a tag prints itself.

## 0.3.0

### Minor Changes

- Diagnostic codes SN2012 (collection setting does not resolve), SN2013 and SN2014 (`hk-part` misuse), SN2015 (image dimensions) and SN3032 to SN3034 (curated fonts, money format, asset contract).
- Field schema accepts localized text settings as `{ ar, en }` objects.
- Theme contract: `tokens.fonts` (curated font list), `money.format` in `theme.json`, `pageDependencies()` shape, and the `hk-rich-text` sanitiser.
- SVG output keeps camelCase element and attribute names.

Compatibility: artifacts built with 0.2 render the same HTML and CSS under 0.3, with two exceptions. `hk-button` links that are store-relative gain the `/en` prefix on English pages, and SVG element and attribute names keep their camelCase (for example `viewBox`). Responsive images now carry `width` and `height` attributes taken from props, so image markup differs from 0.2.
