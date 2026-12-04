# Changelog

## 0.13.0

## 0.12.0

### Minor Changes

- acde716: App blocks. A closed registry (`APP_BLOCKS` in core) lists the apps and blocks a store can place, each with its framed path, page types, typed settings and Arabic/English names. New `<hk-app-block app block product settings>` prints a same-origin frame of the registered page and prints nothing for any pair that is not on the list. The `app-block` controller sizes the frame from the height the page reports and removes the block when the page says the app is not installed (both messages must come from the store's own origin and from that frame). `withDefaults` adds one theme-editor section per registry entry to every theme (a theme's own section of the same name wins), so existing themes can offer the block on its page types without being edited. `sneferu dev` serves a placeholder for the framed pages. `createPreviewRegistry()` gives an editor the same tags with a still box in place of the frame. A static `app`/`block` that is not on the list is refused when the theme is checked (SN2021).
- fb39a40: New `<hk-contact-form>`: labelled name, email, optional phone and order number, subject and message fields, a hidden spam trap and a button that stays disabled until the platform script runs. The `contact` controller checks every field against the limits of Hekana's store contact endpoint, marks wrong fields with `aria-invalid`, focuses the first, and calls the optional host method `sendContactMessage({ name, email, phone?, orderNumber?, subject, message })`. A host without it shows the failure text. `show-phone`, `show-order` and `show-subject` switch the optional fields; with the subject field off, the `subject` prop is sent.
- a92ba07: New `<hk-countdown>` and `<hk-carousel>` tags. `hk-countdown` counts down to an end time (a date, a local time or a time with an offset): the page prints labelled boxes and the `countdown` controller fills them every second, then shows the ended text or hides the countdown. `hk-carousel` makes its children a scroll-snap row of slides; the `carousel` controller adds previous and next buttons, one dot per slide and optional autoplay with a pause button, which holds on hover and focus and never starts under reduced motion. Both work right to left.
- b9985aa: New `<hk-combined-listing>` tag: links to the other products in a combined listing (colour or style siblings), read from `product.combined_listing`. `display="auto|swatches|buttons|select"`; auto shows photo tiles, colour dots or buttons depending on what each member has. Every member is a real link, the current one is marked `aria-current`, and unavailable ones are shown marked. Renders nothing when there is no group or fewer than two members. On desktop, hovering a member previews its image in the product gallery. New optional `product-combined-listing` block in the default theme.

  `ThemeProduct` gains an optional `combined_listing` field (`ThemeCombinedListing`) in `@hekana/sneferu-core`.

- 091c2fb: New `<hk-menu-drawer>`: a menu button and a modal drawer holding the tag's children, shown at tablet width and below by default, from the start or end edge. The `menu-drawer` controller opens it, keeps focus inside, closes on Escape, the backdrop, the close button or a followed link, and keeps `aria-expanded` in step. `<hk-product-gallery zoom="true">` makes each image a link to its full file and adds a full-screen view with previous and next, arrow keys (mirrored right to left), a count and a zoom toggle that lets the shopper pan; closing it leaves the gallery on the image last seen. The cart drawer, the menu drawer and the full-screen view now share one modal helper.
- c8f2cfd: New `<hk-newsletter-form>`: one email field and a button that stays disabled until the platform script runs. The `newsletter` controller checks the address and calls the optional host method `subscribeEmail(email)`, then shows the success or failure text. A host without `subscribeEmail` shows the failure text, so the form never claims a signup it did not make.

## 0.11.0

## 0.10.2

## 0.10.1

## 0.10.0

### Minor Changes

- cbf0f2d: `<hk-variant-picker display="swatches|auto">`: photo tiles and colour dots from the option's swatches and presentation. New `<hk-inline-checkout>`: the store's own checkout in a frame on a themed page (no fields from the theme), with the `inline-checkout` controller (`MSG_CHECKOUT_*`), and a placeholder in `sneferu dev`.

## 0.9.1

## 0.9.0

0.8.0 was the reverted checkout-template release (#63, #67) and stays on npm under the `next` tag only; this release supersedes it.

## 0.7.0

## 0.6.0

### Minor Changes

- Version bump to stay in step with `@hekana/sneferu` 0.6.0. No code changes.

## 0.5.1

### Patch Changes

- Licensed under MIT. The source is public at https://github.com/hekanahq/sneferu. No code changes.

## 0.5.0

### Minor Changes

- No functional changes; versions follow the fixed group.

## 0.4.2

## 0.4.1

### Patch Changes

- Cart controller honours `minQuantity` and `quantityStep` and uses the `increase`, `decrease` and `add_failed` text keys; raw errors are never shown.
- Host impact: `CartHost` `t()` must provide `increase`, `decrease` and `add_failed`.

## 0.4.0

### Minor Changes

- First release: variant picker, add to cart, cart count, cart items, cart summary, cart drawer and gallery controllers behind `startControllers(root, host)`.
- `CartLine.minQuantity` and `quantityStep` drive the cart steppers; host text keys `increase`, `decrease` and `add_failed` (a failed add never shows a raw error).
