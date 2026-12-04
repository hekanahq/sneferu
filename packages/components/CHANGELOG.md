# Changelog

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
