# Changelog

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
