# Changelog

## 0.15.0

## 0.14.2

## 0.14.1

### Patch Changes

- 43d11d4: Fix the default starter and the example templates. The footer shows the payment methods once, from `hk-payment-icons`, cash on delivery first, and the old chips list is gone. Below the tablet breakpoint the header shows the logo, search, language, cart and a menu button that opens the full menu in `hk-menu-drawer`, so nothing overflows at 360 to 430 px. The Arabic sample copy in every template and in the dev fixtures is Modern Standard Arabic instead of Egyptian dialect. A fresh scaffold of every template passes `sneferu check` with no errors, warnings or infos (image dimensions, touch targets, presets). A new test scaffolds every template and asserts a clean check, one payment-methods group and no dialect markers in the Arabic locale, and the inspector browser test checks the header for horizontal overflow at 360, 390 and 430 px.

## 0.14.0

### Minor Changes

- 45d3ff5: Design tokens. `theme.json` `tokens` now takes `spacing`, `typography` (`sizes`, `weights`, `lineHeights`), `shadows`, `borders` (`width`, `style`, `color`), `containers`, `breakpoints` (`mobile`, `tablet`, `desktop`), `buttons` (`primary`, `secondary`, `outline`, `link`: `padding`, `radius`, `weight`, `case`) and `cards` (`padding`, `radius`, `border`, `shadow`, `imageRatio`). Each has a default, is validated with an error that names the file and path (SN3060 to SN3063), compiles to a documented `--hk-*` custom property, and appears in the settings schema with Arabic and English labels. Templates read one with `{{ token('spacing.4') }}`, which gives `var(--hk-space-4,24px)`; length and colour props of the built-in tags accept it. The theme breakpoints are written into the media queries of the built-in tags at render time. A token left at its default writes no CSS, so existing themes render as before. The starter and the bento example use the tokens. See the new Design tokens guide.
- 27d338d: Layout primitives. New tags `hk-cluster` (a wrapping horizontal row), `hk-columns` (two to four columns with ratio presets, stack-on-mobile and reverse-on-mobile) and `hk-cell` (column and row spans inside `hk-grid`). `hk-stack` and `hk-grid` gain responsive `align` and `justify`, `hk-grid` gains `auto-fit`, and every `gap` takes a number, a `spacing.*` token or a `var(--hk-*)` token, per breakpoint. All of it compiles to CSS with logical properties only. A tag can now carry a `validate` hook that checks literal attribute values at compile time; the new tags use it and report SN3072. Existing markup renders as before, except that a `min-item` grid now never overflows a narrow screen. The default theme's footer social links use `hk-cluster`. New guide, Layout primitives.
- ccd3a97: Media controls. New setting types `focal_point` (`{ x, y }` percentages, rendered as `object-position`), `image_pair` (`{ desktop, mobile }`, rendered as a `<picture>` with a mobile source) and `overlay` (a colour, a colour scheme with opacity, or a gradient that follows the reading direction), with `coerceFocal`, `coerceImagePair` and `coerceOverlay`. `hk-section` and `hk-container` take `background-image`, `background-focal`, `background-fit`, `background-overlay`, `background-video`, `background-poster` and `background-priority`, drawn as a real `<img>` layer behind the content. `hk-image` gains `mobile-src`, `focal`, `priority`, more `fit` values and any `W/H` aspect ratio, and writes `width` and `height` from the image so the page does not shift. `hk-video` gains `background` mode: muted, looping, no controls, poster only for visitors who prefer reduced motion. New `hk-illustration` draws theme-provided SVG through an allow-list sanitiser (`sanitizeSvg`) or an image file. New diagnostic SN3073 (a media setting default of the wrong shape); SN3072 now covers literal values on media tags. The default theme's hero and the arcade example's hero use them. New guide, Media controls.
- c51e93e: `sneferu check --publish-ready` is the Theme Store bar: the required checks at error level, a palette rule (no purple or pink), and Lighthouse (optional peer dependency) over the home, product and collection pages on phone and desktop, averaging at least 60 performance and 90 accessibility. The default theme now meets it (a hero preset, the missing `cart` string, the combined listing block allowed in the product section).
- 08f94f5: The store object. Templates read `store.email`, `store.phone`, `store.whatsapp`, `store.address`, `store.social` (`[{ network, url }]`), `store.policies` (`[{ handle, title, url }]`) and `store.payment_methods` (`[{ id, label }]`, cash on delivery first). The runtime builds `store.email_url`, `store.phone_url` and `store.whatsapp_url` from the plain values and checks every URL, so a theme cannot receive an unsafe link. The new `hk-payment-icons` tag prints the enabled payment methods, cash on delivery first, labelled in both languages. The default footer shows the store details, policies, social links and payment methods (setting `show_store_details`, on by default). The dev sample store carries all of them. See The store object in the language reference.
- 29ec81d: The default theme declares light, dark and accent colour schemes and a spotlight style preset; its featured products section uses a colour scheme, grouped settings and a conditional link. The bento example theme uses colour schemes, a style preset, responsive spacing, grouped settings and a conditional button.

## 0.13.0

## 0.12.0

### Minor Changes

- b9985aa: New `<hk-combined-listing>` tag: links to the other products in a combined listing (colour or style siblings), read from `product.combined_listing`. `display="auto|swatches|buttons|select"`; auto shows photo tiles, colour dots or buttons depending on what each member has. Every member is a real link, the current one is marked `aria-current`, and unavailable ones are shown marked. Renders nothing when there is no group or fewer than two members. On desktop, hovering a member previews its image in the product gallery. New optional `product-combined-listing` block in the default theme.

  `ThemeProduct` gains an optional `combined_listing` field (`ThemeCombinedListing`) in `@hekana/sneferu-core`.

### Patch Changes

- Compiler: a `{{ }}` or `{% %}` directive written inside an attribute value is reported as SN2020 at the attribute's own line and column, now pinned by tests (#60). Starter: the 404 page's phone layout and the right-to-left skip link are pinned by tests (#59). Runtime: `RenderOptions.inspect` anchors are additive only; a render without `inspect` is byte-identical to before (#121).
- b4cc75c: Theme authoring gaps:

  - `validate` warns (SN3058) when a `tokens.colors` key is not lower-case kebab-case, such as `sageSoft`, which was silently not emitted as a `--hk-color-*` variable. The message suggests the kebab-case name.
  - SN3002 now says which path segment failed and why (for example a folder starting with `_`); the rule is unchanged and documented.
  - `sneferu dev` shows images from the project: a relative file path in `.sneferu-dev/data.json` (next to the data file, or from the theme folder) is served under `/__dev-images/` in dev only. A sample-data image that `hk-image` would drop (`http://`, a missing file) now prints a warning naming it. `hk-image` and published themes are unchanged.
  - Font catalogue: Scheherazade New and Aref Ruqaa, two serif families with Arabic and Latin.
  - Default theme: the 404 page no longer overflows at 390 px (`.sf-empty` grid column, `.sf-skip` margin), vertical offsets use logical properties, and the scaffold copy (product note, footer text) is generic.

## 0.11.0

### Minor Changes

- a31fdeb: `<hk-variant-picker>` defaults to `display="auto"`: photo tiles when an option's values have images, colour dots when they have colours, plain buttons otherwise (an option set to buttons or dropdown stays that way). The default theme's variant-picker block and every example theme offer auto, swatches, buttons and select, with auto as the default.

## 0.10.2

## 0.10.1

## 0.10.0

## 0.9.1

## 0.9.0

0.8.0 was the reverted checkout-template release (#63, #67) and stays on npm under the `next` tag only; this release supersedes it.

## 0.7.0

### Patch Changes

- e598653: Starter: the skip link is hidden with a clip pattern that works in both directions (it was parked 10,000 px off screen on Arabic pages), the header search panel stays inside a 390 px screen, and the hero and product note read as real copy from `locales/ar.json` and `locales/en.json`. The five example themes get the same skip link fix.

## 0.6.0

### Minor Changes

- Version bump to stay in step with `@hekana/sneferu` 0.6.0. No code changes.

## 0.5.1

### Patch Changes

- Licensed under MIT. The source is public at https://github.com/hekanahq/sneferu. No code changes.

## 0.5.0

### Minor Changes

- The default store header and footer render menus (three levels in the header), opt-in for saved trees.
- Example themes 1.3.0 use menus in their headers and footers.

## 0.4.2

### Patch Changes

- Theme files end in `.snf`. `.sneferu` still works everywhere and a theme may mix the two; one name in both forms in one folder is SN3044. `sneferu init` writes `.snf`; `render 'name'` and section types resolve either; messages name the real file. The Prettier plugin registers `.snf`.

## 0.4.1

### Patch Changes

- Default store cart line layout and token-coloured search.
- Section groups placed in the layout only.

## 0.4.0

### Minor Changes

- First release: the default store (templates for every page type, header, footer, announcement bar, product page blocks, snippets, tokens, locales, CSS) that the compiler borrows from and `sneferu init` scaffolds.
