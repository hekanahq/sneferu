# Changelog

## 0.15.0

### Minor Changes

- 765146c: `hk-product-gallery` shows an optional product video (`product.video.url`) as its last slide and thumbnail: controls, no autoplay, the first image as poster, paused when the shopper moves on. A product without a video renders the same HTML as before. `sneferu dev` gives one sample product a short generated video.

  `hk-video` now plays `.mov` files.

## 0.14.2

### Patch Changes

- a7fb23c: The product gallery follows the variant and colour photo: picking a colour (or a full variant) with a photo brings it up, matching the same file under another size or origin, showing it as an extra slide when the gallery does not list it, scrolling to it in a stacked gallery, and applying the preselected variant on first load.
- 7d7fa8c: The gallery also follows a colour picked before the size: it shows the one photo every variant of that colour shares, even when the colour swatch itself carries no image.
- Register the `product-options` and `product-personalization` app blocks. A cart line shows its personalization and an Edit button.

## 0.14.1

## 0.14.0

### Minor Changes

- 7bcbf79: The customer object. Templates read `customer.logged_in` and `customer.first_name`, and only those. Because page HTML is shared between visitors, the server always renders them signed out and no host input can change that, so no name or email can reach a cached page. The new `hk-customer` tag (parts `out` and `in`) and `hk-customer-name` show the signed-in state in the browser: the `customer` controller asks the host's new optional `customer()` and swaps the parts, writing the first name as text. See The customer object in the language reference.
- 5cf00ff: Editor hooks for theme code. Templates read `request.design_mode` and `request.visual_preview_mode`, both false on every store page and true only when the host passes `designMode` / `visualPreviewMode` for the theme editor. In the editor's preview frame, `installEditorHooks` turns the editor's select and clear messages into the DOM events `hk:section-select`, `hk:section-deselect`, `hk:block-select` and `hk:block-deselect` (alongside the existing `hk:section-load`), and `window.hekana.on` gains `section:select`, `section:deselect`, `block:select` and `block:deselect`. `hk-carousel` shows the slide of a selected block and holds autoplay. See the Adding JavaScript guide.
- ae4d883: `hk-filters`: collection and search filters (price range, in stock, product options, tags). A plain GET form without JavaScript; with it, results update in place through the new optional host method `fetchPage(url, signal)`, and controllers inside swapped content start through the new `hk:content-replaced` event. New `facets` on the collection and search context (`ThemeFacets`) and a `pageSize` setting in `theme.json` (SN3090) so the theme chooses the page size.

  The controllers bundle budget goes from 18 KB to 20 KB gzip: the filters controller and the in-place content swap are the last piece of the interaction set (tabs, accordion, modal, sticky add to cart, quick view, wishlist, compare, predictive search, filters). Controllers start only for tags present on the page.

- 6bcd108: Interaction tags: `hk-tabs` (with `hk-tab`), `hk-accordion` (with `hk-accordion-item`, single-open option), `hk-modal`, `hk-sticky-atc`, `hk-quick-view`, `hk-wishlist` and `hk-wishlist-page`, `hk-compare` and `hk-compare-table`. They are accessible, keyboard-operable, right-to-left aware, honour reduced motion and keep 44px targets; each degrades to plain HTML without JavaScript. The controllers read new optional host members (`scope`, `products`, `quickView`, `wishlist`) and the bundle budget moves from 12 KB to 18 KB min+gzip.
- b663446: `hk-predictive-search`: a search box that suggests products, collections, pages and queries while typing, through the new optional host method `suggest(query, signal)`. ARIA combobox and listbox, keyboard and RTL support, results cached per page, and a plain search form without JavaScript. Matching and highlighting fold Arabic spelling variants (`أ إ آ` to `ا`, `ة` to `ه`, `ى` to `ي`, diacritics and tatweel removed); `normalizeSearch` and `matchRanges` are exported from the controllers package.
- c6b32a2: Section rendering for theme JavaScript: `hekana.sections.render(ids)` (at most 5 sections, server-rendered), `hekana.cart.summary()`, and the shared contract in core (`parseSectionRequest`, `extractSection`, `extractSections`, `SECTION_RENDER_MAX`).
- d70e9a6: Theme JavaScript. A theme can load ES module scripts from `assets/` with `<hk-script src="assets/x.js" load="defer|idle|interaction|visible" />`, or from remote hosts listed in `theme.json` `allowedScriptHosts` (https only, a wildcard only as the first label). Inline `<script>` and `on*` attributes stay errors.

  - `sneferu build`, `validate`, `push` and `dev` bundle and minify scripts with esbuild and report the gzip size. The compiler errors past 100 KB gzip in total; `scriptBudgetKb` lowers the budget and never raises it. New diagnostics SN3080 to SN3089.
  - `window.hekana` (API 1.0.0, types in `@hekana/sneferu-controllers/hekana`): `cart` (get, add, update, remove, change and added events), `product` (current product and variant, `variantchange`), read-only `events` for the customer events with personal data removed, `locale`, `direction`, `currency`, `formatMoney`, and `on`/`off` for `section:load` and `section:unload` so scripts re-init in the editor.
  - Isolation: each script loads inside a try/catch, one after another; a throw is logged with the script name and never reaches the runtime. `RenderContext.disableThemeScripts` (render time) and `CartHost.disableThemeScripts` (client) turn scripts off for checkout, safe mode and kill switches.
  - New guide chapter: Adding JavaScript to your theme.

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
