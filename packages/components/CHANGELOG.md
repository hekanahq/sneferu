# Changelog

## 0.15.0

### Minor Changes

- 765146c: `hk-product-gallery` shows an optional product video (`product.video.url`) as its last slide and thumbnail: controls, no autoplay, the first image as poster, paused when the shopper moves on. A product without a video renders the same HTML as before. `sneferu dev` gives one sample product a short generated video.

  `hk-video` now plays `.mov` files.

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

- 43d11d4: Fix the default starter and the example templates. The footer shows the payment methods once, from `hk-payment-icons`, cash on delivery first, and the old chips list is gone. Below the tablet breakpoint the header shows the logo, search, language, cart and a menu button that opens the full menu in `hk-menu-drawer`, so nothing overflows at 360 to 430 px. The Arabic sample copy in every template and in the dev fixtures is Modern Standard Arabic instead of Egyptian dialect. A fresh scaffold of every template passes `sneferu check` with no errors, warnings or infos (image dimensions, touch targets, presets). A new test scaffolds every template and asserts a clean check, one payment-methods group and no dialect markers in the Arabic locale, and the inspector browser test checks the header for horizontal overflow at 360, 390 and 430 px.
- Updated dependencies [43d11d4]
  - @hekana/sneferu-core@0.14.1

## 0.14.0

### Minor Changes

- 5301f09: Colour schemes and gradient backgrounds. `tokens.colorSchemes` in `theme.json` defines named schemes (background, text, accent, button, button text, border); a background can be a restricted `linear-gradient(...)`. A section picks one with a `color_scheme` setting (options and labels come from the theme) and `hk-section` and `hk-container` take a `scheme` prop that adds `hk-scheme-<id>`; the page carries one rule per scheme that sets `--hk-scheme-*` and remaps the `--hk-color-*` and `--hk-btn-*` variables. A `color_scheme_group` setting lets the merchant edit each scheme's colours. The compiler checks contrast: text on background (every colour of a gradient) and button text on button warn under 4.5:1 and fail under 3:1 (SN3096). New diagnostics SN3095 to SN3097. A theme.json warning no longer drops the whole manifest.
- 7bcbf79: The customer object. Templates read `customer.logged_in` and `customer.first_name`, and only those. Because page HTML is shared between visitors, the server always renders them signed out and no host input can change that, so no name or email can reach a cached page. The new `hk-customer` tag (parts `out` and `in`) and `hk-customer-name` show the signed-in state in the browser: the `customer` controller asks the host's new optional `customer()` and swaps the parts, writing the first name as text. See The customer object in the language reference.
- 45d3ff5: Design tokens. `theme.json` `tokens` now takes `spacing`, `typography` (`sizes`, `weights`, `lineHeights`), `shadows`, `borders` (`width`, `style`, `color`), `containers`, `breakpoints` (`mobile`, `tablet`, `desktop`), `buttons` (`primary`, `secondary`, `outline`, `link`: `padding`, `radius`, `weight`, `case`) and `cards` (`padding`, `radius`, `border`, `shadow`, `imageRatio`). Each has a default, is validated with an error that names the file and path (SN3060 to SN3063), compiles to a documented `--hk-*` custom property, and appears in the settings schema with Arabic and English labels. Templates read one with `{{ token('spacing.4') }}`, which gives `var(--hk-space-4,24px)`; length and colour props of the built-in tags accept it. The theme breakpoints are written into the media queries of the built-in tags at render time. A token left at its default writes no CSS, so existing themes render as before. The starter and the bento example use the tokens. See the new Design tokens guide.
- ae4d883: `hk-filters`: collection and search filters (price range, in stock, product options, tags). A plain GET form without JavaScript; with it, results update in place through the new optional host method `fetchPage(url, signal)`, and controllers inside swapped content start through the new `hk:content-replaced` event. New `facets` on the collection and search context (`ThemeFacets`) and a `pageSize` setting in `theme.json` (SN3090) so the theme chooses the page size.

  The controllers bundle budget goes from 18 KB to 20 KB gzip: the filters controller and the in-place content swap are the last piece of the interaction set (tabs, accordion, modal, sticky add to cart, quick view, wishlist, compare, predictive search, filters). Controllers start only for tags present on the page.

- 31c9012: More flexible section and block schemas, all optional and backward compatible. `settingGroups` (in `<hk-schema>` and `theme.json`) fold settings into labelled, collapsible groups with an optional description. `stylePresets` in `theme.json` define named bundles of setting values; a section or block lists the ones it takes, gets a `style_preset` setting, and resolves default, then preset, then the merchant's saved value. Setting values can be responsive objects `{ base, tablet, desktop, mobile }` for number, range, select, spacing and the new alignment type; they compile to media-query CSS (`desktop` is `min-width`, using the theme breakpoints), and a responsive setting given to a tag's responsive prop now just works. New `spacing` controls store `{ top, end, bottom, start }` and `hk-section` and `hk-container` take them as `padding` and `margin`, written as logical properties so right-to-left is right. New `alignment` type: a block with `align` and `valign` settings is aligned by its wrapper, in logical terms. `visible_if` now takes `not_equals`, `in`, `not_in`, `token`, `and`, `or`, `not` and references to other settings and tokens, is evaluated by `evaluateVisibleIf` and exposed as `section.visible` and `block.visible`. The block nesting limit is now the exported `MAX_BLOCK_DEPTH`. New diagnostics SN3064 to SN3071. See the new Flexible sections guide.
- 6bcd108: Interaction tags: `hk-tabs` (with `hk-tab`), `hk-accordion` (with `hk-accordion-item`, single-open option), `hk-modal`, `hk-sticky-atc`, `hk-quick-view`, `hk-wishlist` and `hk-wishlist-page`, `hk-compare` and `hk-compare-table`. They are accessible, keyboard-operable, right-to-left aware, honour reduced motion and keep 44px targets; each degrades to plain HTML without JavaScript. The controllers read new optional host members (`scope`, `products`, `quickView`, `wishlist`) and the bundle budget moves from 12 KB to 18 KB min+gzip.
- 27d338d: Layout primitives. New tags `hk-cluster` (a wrapping horizontal row), `hk-columns` (two to four columns with ratio presets, stack-on-mobile and reverse-on-mobile) and `hk-cell` (column and row spans inside `hk-grid`). `hk-stack` and `hk-grid` gain responsive `align` and `justify`, `hk-grid` gains `auto-fit`, and every `gap` takes a number, a `spacing.*` token or a `var(--hk-*)` token, per breakpoint. All of it compiles to CSS with logical properties only. A tag can now carry a `validate` hook that checks literal attribute values at compile time; the new tags use it and report SN3072. Existing markup renders as before, except that a `min-item` grid now never overflows a narrow screen. The default theme's footer social links use `hk-cluster`. New guide, Layout primitives.
- ccd3a97: Media controls. New setting types `focal_point` (`{ x, y }` percentages, rendered as `object-position`), `image_pair` (`{ desktop, mobile }`, rendered as a `<picture>` with a mobile source) and `overlay` (a colour, a colour scheme with opacity, or a gradient that follows the reading direction), with `coerceFocal`, `coerceImagePair` and `coerceOverlay`. `hk-section` and `hk-container` take `background-image`, `background-focal`, `background-fit`, `background-overlay`, `background-video`, `background-poster` and `background-priority`, drawn as a real `<img>` layer behind the content. `hk-image` gains `mobile-src`, `focal`, `priority`, more `fit` values and any `W/H` aspect ratio, and writes `width` and `height` from the image so the page does not shift. `hk-video` gains `background` mode: muted, looping, no controls, poster only for visitors who prefer reduced motion. New `hk-illustration` draws theme-provided SVG through an allow-list sanitiser (`sanitizeSvg`) or an image file. New diagnostic SN3073 (a media setting default of the wrong shape); SN3072 now covers literal values on media tags. The default theme's hero and the arcade example's hero use them. New guide, Media controls.
- b663446: `hk-predictive-search`: a search box that suggests products, collections, pages and queries while typing, through the new optional host method `suggest(query, signal)`. ARIA combobox and listbox, keyboard and RTL support, results cached per page, and a plain search form without JavaScript. Matching and highlighting fold Arabic spelling variants (`أ إ آ` to `ا`, `ة` to `ه`, `ى` to `ي`, diacritics and tatweel removed); `normalizeSearch` and `matchRanges` are exported from the controllers package.
- 08f94f5: The store object. Templates read `store.email`, `store.phone`, `store.whatsapp`, `store.address`, `store.social` (`[{ network, url }]`), `store.policies` (`[{ handle, title, url }]`) and `store.payment_methods` (`[{ id, label }]`, cash on delivery first). The runtime builds `store.email_url`, `store.phone_url` and `store.whatsapp_url` from the plain values and checks every URL, so a theme cannot receive an unsafe link. The new `hk-payment-icons` tag prints the enabled payment methods, cash on delivery first, labelled in both languages. The default footer shows the store details, policies, social links and payment methods (setting `show_store_details`, on by default). The dev sample store carries all of them. See The store object in the language reference.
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

- acde716: App blocks. A closed registry (`APP_BLOCKS` in core) lists the apps and blocks a store can place, each with its framed path, page types, typed settings and Arabic/English names. New `<hk-app-block app block product settings>` prints a same-origin frame of the registered page and prints nothing for any pair that is not on the list. The `app-block` controller sizes the frame from the height the page reports and removes the block when the page says the app is not installed (both messages must come from the store's own origin and from that frame). `withDefaults` adds one theme-editor section per registry entry to every theme (a theme's own section of the same name wins), so existing themes can offer the block on its page types without being edited. `sneferu dev` serves a placeholder for the framed pages. `createPreviewRegistry()` gives an editor the same tags with a still box in place of the frame. A static `app`/`block` that is not on the list is refused when the theme is checked (SN2021).
- fb39a40: New `<hk-contact-form>`: labelled name, email, optional phone and order number, subject and message fields, a hidden spam trap and a button that stays disabled until the platform script runs. The `contact` controller checks every field against the limits of Hekana's store contact endpoint, marks wrong fields with `aria-invalid`, focuses the first, and calls the optional host method `sendContactMessage({ name, email, phone?, orderNumber?, subject, message })`. A host without it shows the failure text. `show-phone`, `show-order` and `show-subject` switch the optional fields; with the subject field off, the `subject` prop is sent.
- a92ba07: New `<hk-countdown>` and `<hk-carousel>` tags. `hk-countdown` counts down to an end time (a date, a local time or a time with an offset): the page prints labelled boxes and the `countdown` controller fills them every second, then shows the ended text or hides the countdown. `hk-carousel` makes its children a scroll-snap row of slides; the `carousel` controller adds previous and next buttons, one dot per slide and optional autoplay with a pause button, which holds on hover and focus and never starts under reduced motion. Both work right to left.
- b9ea98b: Add `hk-custom-html`: merchant-written HTML and CSS. The HTML goes through a second, wider sanitiser profile (no script, no event handlers, no inline style, https images, YouTube/Vimeo embeds only); the CSS is parsed, allow-listed and rooted at the block so it cannot style the rest of the page. Every theme gets a `custom-html` editor section through `withDefaults`, on every page type except cart.
- aec6ac1: Full-width themes. `tokens.layout.contentWidth` now also accepts `"full"` (a `"<3-4 digits>px"` value works as before, and the default stays 1280px). Full emits `--hk-content-width:none` and `--hk-gutter:clamp(16px,3vw,56px)`; `hk-section` now pads its inner box with `var(--hk-gutter,16px)`, so themes can also set `--hk-gutter` themselves. The theme editor gets a new `token_container_fit` setting (`contained` or `full`, with Arabic and English labels) next to `token_container_width`; a width setting of `full` is also read as full. A `contentWidth` that is neither `full` nor a px width is now reported as warning SN3059 (it is still ignored). The VS Code theme schema allows `full`.
- b9985aa: New `<hk-combined-listing>` tag: links to the other products in a combined listing (colour or style siblings), read from `product.combined_listing`. `display="auto|swatches|buttons|select"`; auto shows photo tiles, colour dots or buttons depending on what each member has. Every member is a real link, the current one is marked `aria-current`, and unavailable ones are shown marked. Renders nothing when there is no group or fewer than two members. On desktop, hovering a member previews its image in the product gallery. New optional `product-combined-listing` block in the default theme.

  `ThemeProduct` gains an optional `combined_listing` field (`ThemeCombinedListing`) in `@hekana/sneferu-core`.

- 091c2fb: New `<hk-menu-drawer>`: a menu button and a modal drawer holding the tag's children, shown at tablet width and below by default, from the start or end edge. The `menu-drawer` controller opens it, keeps focus inside, closes on Escape, the backdrop, the close button or a followed link, and keeps `aria-expanded` in step. `<hk-product-gallery zoom="true">` makes each image a link to its full file and adds a full-screen view with previous and next, arrow keys (mirrored right to left), a count and a zoom toggle that lets the shopper pan; closing it leaves the gallery on the image last seen. The cart drawer, the menu drawer and the full-screen view now share one modal helper.
- c8f2cfd: New `<hk-newsletter-form>`: one email field and a button that stays disabled until the platform script runs. The `newsletter` controller checks the address and calls the optional host method `subscribeEmail(email)`, then shows the success or failure text. A host without `subscribeEmail` shows the failure text, so the form never claims a signup it did not make.
- b28b7a1: New `<hk-video>` and `<hk-map>` tags. `hk-video` plays a YouTube link (through youtube-nocookie.com), a Vimeo link (with do-not-track) or a video file, in a lazy frame with a fixed aspect ratio; only the provider's id is read and the player address is rebuilt from it. `hk-map` shows one point from OpenStreetMap with no API key, a marker, an optional address and an "open in maps" link. Core exports `parseVideoUrl` and `MEDIA_EMBED_HOSTS` (the hosts a storefront CSP needs in `frame-src`).

### Patch Changes

- Updated dependencies [acde716]
- Updated dependencies [af4dd7d]
- Updated dependencies [aec6ac1]
- Updated dependencies [b9985aa]
- Updated dependencies [880c778]
- Updated dependencies [b4cc75c]
- Updated dependencies [b28b7a1]
  - @hekana/sneferu-core@0.12.0

## 0.11.0

### Minor Changes

- a31fdeb: `<hk-variant-picker>` defaults to `display="auto"`: photo tiles when an option's values have images, colour dots when they have colours, plain buttons otherwise (an option set to buttons or dropdown stays that way). The default theme's variant-picker block and every example theme offer auto, swatches, buttons and select, with auto as the default.

### Patch Changes

- @hekana/sneferu-core@0.11.0

## 0.10.2

### Patch Changes

- 124763f: hk-add-to-cart: on a product's own page, never render the "Choose options" link (it pointed at the page itself and left no way to buy). A product flagged `has_variants` with no variants left now gets the add-to-cart form there, sold as a plain product; list cards keep the link.
  - @hekana/sneferu-core@0.10.2

## 0.10.1

### Patch Changes

- @hekana/sneferu-core@0.10.1

## 0.10.0

### Minor Changes

- e317d94: `<hk-add-to-cart>` on a list card for a product with variants and no selected variant now renders a link to the product page (new `choose-label` prop, default "Choose options" / «اختر») instead of a button that cannot add.
- cbf0f2d: `<hk-variant-picker display="swatches|auto">`: photo tiles and colour dots from the option's swatches and presentation. New `<hk-inline-checkout>`: the store's own checkout in a frame on a themed page (no fields from the theme), with the `inline-checkout` controller (`MSG_CHECKOUT_*`), and a placeholder in `sneferu dev`.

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

### Patch Changes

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

- `menu()` lookup and the `menu` setting type are understood by the component layer.
- Updated dependencies
  - @hekana/sneferu-core@0.5.0

## 0.4.2

### Patch Changes

- Updated dependencies
  - @hekana/sneferu-core@0.4.2

## 0.4.1

### Patch Changes

- Add-to-cart without a `url` links to the cart; `cart-items` links to `/cart` without JavaScript.
- Variant labels fall back to 'Option N'.
- `CartLine` minQuantity/quantityStep support.

## 0.4.0

### Minor Changes

- Tags: `hk-product-gallery`, `hk-pagination`, `hk-locale-switch`, `hk-variant-picker`, `hk-add-to-cart`, `hk-cart-count`, `hk-cart-items`, `hk-cart-summary`, `hk-cart-drawer`, `hk-section-group`; `hk-price` follows the picked variant.
- `hk-add-to-cart` without a safe product url links to the cart page; untitled variants show as "Option N"; the `hk-cart-items` no-JS link goes to the cart page.

## 0.3.0

### Minor Changes

- New tags: `hk-icon` (71 Lucide icons, ISC licence, shipped as `LICENSE-lucide`), `hk-search-form`, `hk-rich-text` (sanitised) and `hk-part`.
- `hk-button` supports icons and builds store-relative links with the locale prefix.
- Product card exposes badge and actions parts.
- `hk-image` and product cards emit `srcset` plus `width` and `height` attributes from props.
- Image variants served by the asset contract.

Compatibility: artifacts built with 0.2 render the same HTML and CSS under 0.3, with two exceptions. `hk-button` links that are store-relative gain the `/en` prefix on English pages, and SVG element and attribute names keep their camelCase (for example `viewBox`). Responsive images now carry `width` and `height` attributes taken from props, so image markup differs from 0.2.
