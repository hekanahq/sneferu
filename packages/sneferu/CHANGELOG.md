# Changelog

## 0.15.0

### Minor Changes

- 765146c: `hk-product-gallery` shows an optional product video (`product.video.url`) as its last slide and thumbnail: controls, no autoplay, the first image as poster, paused when the shopper moves on. A product without a video renders the same HTML as before. `sneferu dev` gives one sample product a short generated video.

  `hk-video` now plays `.mov` files.

### Patch Changes

- Updated dependencies [765146c]
  - @hekana/sneferu-core@0.15.0
  - @hekana/sneferu-components@0.15.0
  - @hekana/sneferu-controllers@0.15.0
  - @hekana/sneferu-check@0.15.0
  - @hekana/sneferu-compiler@0.15.0
  - @hekana/sneferu-runtime@0.15.0
  - @hekana/prettier-plugin-sneferu@0.15.0
  - @hekana/sneferu-templates-default@0.15.0

## 0.14.2

### Patch Changes

- 2f30234: Add the merchant-only checkout background settings `background_image` (image), `background_mode` (`none`, `cover` or `side_panel`, default `none`) and `background_overlay` (0 to 90, step 5, default 55). They are in `CHECKOUT_SETTING_IDS`, the editor schema and the defaults, and a theme.json `checkout` block that sets them is dropped (SN3051), like `logo_image`.
- ddd9c64: Add the `shipping_estimate` checkout setting (`on` or `off`, default `on`): the platform's switch for the shipping line on the product page and the cart estimate. It is in `CHECKOUT_SETTING_IDS`, the editor schema, the defaults, and theme.json `checkout` validation, so the SDK and the platform list the same ids in the same order.
- f346929: The AGENTS.md that `sneferu init` writes no longer says themes cannot ship JavaScript. It explains `<hk-script>`, the 100 KB gzipped budget and the pages where scripts never run, and lists the newsletter and contact form tags.
- Updated dependencies [2f30234]
- Updated dependencies [ddd9c64]
- Updated dependencies [a7fb23c]
- Updated dependencies [7d7fa8c]
- Updated dependencies
  - @hekana/sneferu-core@0.14.2
  - @hekana/sneferu-compiler@0.14.2
  - @hekana/sneferu-controllers@0.14.2
  - @hekana/sneferu-check@0.14.2
  - @hekana/sneferu-components@0.14.2
  - @hekana/sneferu-runtime@0.14.2
  - @hekana/sneferu-templates-default@0.14.2
  - @hekana/prettier-plugin-sneferu@0.14.2

## 0.14.1

### Patch Changes

- 43d11d4: Fix the default starter and the example templates. The footer shows the payment methods once, from `hk-payment-icons`, cash on delivery first, and the old chips list is gone. Below the tablet breakpoint the header shows the logo, search, language, cart and a menu button that opens the full menu in `hk-menu-drawer`, so nothing overflows at 360 to 430 px. The Arabic sample copy in every template and in the dev fixtures is Modern Standard Arabic instead of Egyptian dialect. A fresh scaffold of every template passes `sneferu check` with no errors, warnings or infos (image dimensions, touch targets, presets). A new test scaffolds every template and asserts a clean check, one payment-methods group and no dialect markers in the Arabic locale, and the inspector browser test checks the header for horizontal overflow at 360, 390 and 430 px.
- Updated dependencies [43d11d4]
  - @hekana/sneferu-templates-default@0.14.1
  - @hekana/sneferu-components@0.14.1
  - @hekana/sneferu-core@0.14.1
  - @hekana/sneferu-check@0.14.1
  - @hekana/sneferu-compiler@0.14.1
  - @hekana/sneferu-controllers@0.14.1
  - @hekana/sneferu-runtime@0.14.1
  - @hekana/prettier-plugin-sneferu@0.14.1

## 0.14.0

### Minor Changes

- 1136224: New commands for your themes on Hekana, all with `--json`: `sneferu list` (versions and review status), `sneferu share` (a read-only preview link valid for 7 days), `sneferu open` (dev store, account page or a preview link) and `sneferu delete` (a version still in review). `list` uses the existing developer API; `share`, `open preview` and `delete` need the new Hekana endpoints described in `docs/internal/hekana-api-needs.md` and say so when the server does not have them.
- df2c85c: `sneferu dev --store <slug>` shows your dev store's real products, categories, menus and pages (read only, saved in `.sneferu-dev/` so it works offline afterwards). Saving a stylesheet now swaps it into the open page in place, in well under 300 ms, without a reload; saving a section, block, snippet, template, group or locale swaps the page content in place and keeps the scroll position (pages that run controller scripts, and any other file, reload and come back to the same scroll position).
- d131797: Docs truth pass. The language reference lists all 38 built-in tags and a test fails when the list drifts from the registry, guide 03 no longer says default sections cannot carry blocks, the parity note is refreshed, and the README lists `preview`.
- 93f4b88: Merchandising setting types. New setting types `product_list` (up to 50 products), `collection_list` (up to 25), `page`, `radio` (2 to 8 options) and `inline_richtext` (keeps only `b i em strong a br`). Every setting can carry `info`, `placeholder` (both `{ ar, en }`) and `unit`. New lookups `products(list)`, `collections(list)` and `page(handle)` read what the merchant picked, in order; `pageDependencies` lists the picked handles (and a new `pages`) so the host loads them with the page, and the render context takes an optional `pages` map. New diagnostics SN3075 (bad `info`, `placeholder`, `unit`) and SN3076 (bad `radio`, list or `page` setting). The dev server has sample pages. See the settings guide and the lookups table.
- 7991aff: `sneferu open --editor` opens the theme editor in the Hekana dashboard. `dev --store` now asks the menus endpoint for the `main` and `footer` menus by handle (the endpoint answers only for the handles it is given, so the menus were coming back empty).
- fd374f5: Visual preview inspector. `sneferu dev` now serves `/__inspector`: desktop and mobile views side by side (widths from `tokens.breakpoints`, else 390 and 1440), an Arabic and English switch, section and block boundaries with name and type, settings and the CSS tokens in effect on hover and click, and screenshot export. The toolbar lives in its own page, so it is never part of the theme output. New `sneferu preview` command, and `snf preview --screenshots out/` writes desktop and mobile PNGs in both languages. Screenshots use `playwright-core` as an optional peer dependency; without it the CLI prints how to install it.
- c51e93e: `sneferu check --publish-ready` is the Theme Store bar: the required checks at error level, a palette rule (no purple or pink), and Lighthouse (optional peer dependency) over the home, product and collection pages on phone and desktop, averaging at least 60 performance and 90 accessibility. The default theme now meets it (a hero preset, the missing `cart` string, the combined listing block allowed in the product section).
- 4cf1a6d: `sneferu check`: theme checks in the command line. The ten checks that only ran inside VS Code move to a new package, `@hekana/sneferu-check`, which the CLI and the language server now share, so both report the same findings. `snf check` prints text, `--json` or `--sarif` (GitHub code scanning), exits 1 on errors (`--fail-on warning` and `never` change that), and reads `.sneferu-check.json` to turn checks off or change their level, skip files by glob, set the asset budget and list colour token pairs. A comment in a template or CSS file (`sneferu-check-disable`, `-enable`, `-disable-next-line`) switches a check off for part of a file. Fourteen new checks: `HeadingOrder`, `ColorContrast`, `TouchTarget`, `ImgDimensions`, `MissingTemplate`, `MissingGroup`, `UnusedBlock`, `UnusedSection`, `PresetMissing`, `SettingWithoutDefault`, `UntranslatedKey`, `RemoteImageInCss`, `LoopWithoutLimit` and `DeprecatedTag`. `sneferu validate --checks` runs them after the compile. Guide 29 lists every check with its fix.
- 08f94f5: The store object. Templates read `store.email`, `store.phone`, `store.whatsapp`, `store.address`, `store.social` (`[{ network, url }]`), `store.policies` (`[{ handle, title, url }]`) and `store.payment_methods` (`[{ id, label }]`, cash on delivery first). The runtime builds `store.email_url`, `store.phone_url` and `store.whatsapp_url` from the plain values and checks every URL, so a theme cannot receive an unsafe link. The new `hk-payment-icons` tag prints the enabled payment methods, cash on delivery first, labelled in both languages. The default footer shows the store details, policies, social links and payment methods (setting `show_store_details`, on by default). The dev sample store carries all of them. See The store object in the language reference.
- 33b49b5: Theme blocks parity: `blocks.allowed: ["@theme"]` accepts any theme block (a schema with `"private": true` is left out), blocks nest four levels deep (was two), and static blocks (`staticBlocks` in the schema, `<hk-block static="id" />` in the template) let a template place a block the merchant edits but cannot move. New diagnostic SN3077.
- d70e9a6: Theme JavaScript. A theme can load ES module scripts from `assets/` with `<hk-script src="assets/x.js" load="defer|idle|interaction|visible" />`, or from remote hosts listed in `theme.json` `allowedScriptHosts` (https only, a wildcard only as the first label). Inline `<script>` and `on*` attributes stay errors.

  - `sneferu build`, `validate`, `push` and `dev` bundle and minify scripts with esbuild and report the gzip size. The compiler errors past 100 KB gzip in total; `scriptBudgetKb` lowers the budget and never raises it. New diagnostics SN3080 to SN3089.
  - `window.hekana` (API 1.0.0, types in `@hekana/sneferu-controllers/hekana`): `cart` (get, add, update, remove, change and added events), `product` (current product and variant, `variantchange`), read-only `events` for the customer events with personal data removed, `locale`, `direction`, `currency`, `formatMoney`, and `on`/`off` for `section:load` and `section:unload` so scripts re-init in the editor.
  - Isolation: each script loads inside a try/catch, one after another; a throw is logged with the script name and never reaches the runtime. `RenderContext.disableThemeScripts` (render time) and `CartHost.disableThemeScripts` (client) turn scripts off for checkout, safe mode and kill switches.
  - New guide chapter: Adding JavaScript to your theme.

### Patch Changes

- a03348f: `sneferu dev` waits until it is watching your files before it says it is ready, so a save made right after start is not missed.
- Updated dependencies [5301f09]
- Updated dependencies [7bcbf79]
- Updated dependencies [45d3ff5]
- Updated dependencies [5cf00ff]
- Updated dependencies [ae4d883]
- Updated dependencies [31c9012]
- Updated dependencies [6bcd108]
- Updated dependencies [27d338d]
- Updated dependencies [63cd68d]
- Updated dependencies [72902ae]
- Updated dependencies [458f2fe]
- Updated dependencies [6ac5fed]
- Updated dependencies [ccd3a97]
- Updated dependencies [93f4b88]
- Updated dependencies [0f4ac21]
- Updated dependencies [b663446]
- Updated dependencies [c51e93e]
- Updated dependencies [c6b32a2]
- Updated dependencies [4cf1a6d]
- Updated dependencies [08f94f5]
- Updated dependencies [29ec81d]
- Updated dependencies [33b49b5]
- Updated dependencies [d70e9a6]
  - @hekana/sneferu-core@0.14.0
  - @hekana/sneferu-compiler@0.14.0
  - @hekana/sneferu-runtime@0.14.0
  - @hekana/sneferu-components@0.14.0
  - @hekana/sneferu-controllers@0.14.0
  - @hekana/sneferu-templates-default@0.14.0
  - @hekana/prettier-plugin-sneferu@0.14.0
  - @hekana/sneferu-check@0.14.0

## 0.13.0

### Minor Changes

- 8433b22: `sneferu upgrade` (alias `sneferu update`) moves every Sneferu package in a theme project to the newest version: it reads the registry (honouring `.npmrc`), shows the packages and the release notes, asks before changing anything, keeps each package's `^`, `~` or exact range, installs with the package manager the lockfile points to, runs `sneferu validate`, and restores `package.json` and the lockfile if the install or the check fails. Options: `--to`, `--tag`, `--dry-run`, `--yes`, `--json`.

  The CLI now prints a one-line notice after a command when a newer version is out. It checks at most once every 24 hours with a 1.5 second limit, caches the answer in the user config folder, and stays quiet in CI, when output is not a terminal, with `--json`, with `--no-update-check`, or when `SNEFERU_NO_UPDATE_CHECK` or `NO_UPDATE_NOTIFIER` is set. The notice and the help use the command name you ran (`sneferu` or `snf`). `--version` now reads the installed package version.

- 9fff043: Theme fixtures. A theme can ship sample products, collections, menus, pages and the store name and logo in a `fixtures/` folder (JSON or YAML, Arabic and English). The compiler validates them with clear errors (SN6xxx), `sneferu validate` reports them, `sneferu dev` renders them automatically, and `.sneferu-dev/data.json` still overrides them. `sneferu init` scaffolds a default set: 12 products with variants and local SVG images, 3 collections, header and footer menus, and the about, contact and FAQ pages.

### Patch Changes

- Updated dependencies [9fff043]
  - @hekana/sneferu-compiler@0.13.0
  - @hekana/prettier-plugin-sneferu@0.13.0
  - @hekana/sneferu-components@0.13.0
  - @hekana/sneferu-controllers@0.13.0
  - @hekana/sneferu-core@0.13.0
  - @hekana/sneferu-runtime@0.13.0
  - @hekana/sneferu-templates-default@0.13.0

## 0.12.0

### Minor Changes

- acde716: App blocks. A closed registry (`APP_BLOCKS` in core) lists the apps and blocks a store can place, each with its framed path, page types, typed settings and Arabic/English names. New `<hk-app-block app block product settings>` prints a same-origin frame of the registered page and prints nothing for any pair that is not on the list. The `app-block` controller sizes the frame from the height the page reports and removes the block when the page says the app is not installed (both messages must come from the store's own origin and from that frame). `withDefaults` adds one theme-editor section per registry entry to every theme (a theme's own section of the same name wins), so existing themes can offer the block on its page types without being edited. `sneferu dev` serves a placeholder for the framed pages. `createPreviewRegistry()` gives an editor the same tags with a still box in place of the frame. A static `app`/`block` that is not on the list is refused when the theme is checked (SN2021).
- aec6ac1: Full-width themes. `tokens.layout.contentWidth` now also accepts `"full"` (a `"<3-4 digits>px"` value works as before, and the default stays 1280px). Full emits `--hk-content-width:none` and `--hk-gutter:clamp(16px,3vw,56px)`; `hk-section` now pads its inner box with `var(--hk-gutter,16px)`, so themes can also set `--hk-gutter` themselves. The theme editor gets a new `token_container_fit` setting (`contained` or `full`, with Arabic and English labels) next to `token_container_width`; a width setting of `full` is also read as full. A `contentWidth` that is neither `full` nor a px width is now reported as warning SN3059 (it is still ignored). The VS Code theme schema allows `full`.
- b4cc75c: Theme authoring gaps:

  - `validate` warns (SN3058) when a `tokens.colors` key is not lower-case kebab-case, such as `sageSoft`, which was silently not emitted as a `--hk-color-*` variable. The message suggests the kebab-case name.
  - SN3002 now says which path segment failed and why (for example a folder starting with `_`); the rule is unchanged and documented.
  - `sneferu dev` shows images from the project: a relative file path in `.sneferu-dev/data.json` (next to the data file, or from the theme folder) is served under `/__dev-images/` in dev only. A sample-data image that `hk-image` would drop (`http://`, a missing file) now prints a warning naming it. `hk-image` and published themes are unchanged.
  - Font catalogue: Scheherazade New and Aref Ruqaa, two serif families with Arabic and Latin.
  - Default theme: the 404 page no longer overflows at 390 px (`.sf-empty` grid column, `.sf-skip` margin), vertical offsets use logical properties, and the scaffold copy (product note, footer text) is generic.

### Patch Changes

- Updated dependencies [acde716]
- Updated dependencies [fb39a40]
- Updated dependencies [a92ba07]
- Updated dependencies [8b7206b]
- Updated dependencies [b9ea98b]
- Updated dependencies [af4dd7d]
- Updated dependencies [aec6ac1]
- Updated dependencies [b9985aa]
- Updated dependencies [880c778]
- Updated dependencies [091c2fb]
- Updated dependencies [c8f2cfd]
- Updated dependencies
- Updated dependencies [596287e]
- Updated dependencies [b4cc75c]
- Updated dependencies [b28b7a1]
  - @hekana/sneferu-core@0.12.0
  - @hekana/sneferu-components@0.12.0
  - @hekana/sneferu-controllers@0.12.0
  - @hekana/sneferu-compiler@0.12.0
  - @hekana/prettier-plugin-sneferu@0.12.0
  - @hekana/sneferu-runtime@0.12.0
  - @hekana/sneferu-templates-default@0.12.0

## 0.11.0

### Patch Changes

- Updated dependencies [a31fdeb]
  - @hekana/sneferu-components@0.11.0
  - @hekana/sneferu-templates-default@0.11.0
  - @hekana/prettier-plugin-sneferu@0.11.0
  - @hekana/sneferu-compiler@0.11.0
  - @hekana/sneferu-controllers@0.11.0
  - @hekana/sneferu-core@0.11.0
  - @hekana/sneferu-runtime@0.11.0

## 0.10.2

### Patch Changes

- Updated dependencies [124763f]
  - @hekana/sneferu-components@0.10.2
  - @hekana/sneferu-compiler@0.10.2
  - @hekana/sneferu-controllers@0.10.2
  - @hekana/sneferu-core@0.10.2
  - @hekana/sneferu-runtime@0.10.2
  - @hekana/sneferu-templates-default@0.10.2
  - @hekana/prettier-plugin-sneferu@0.10.2

## 0.10.1

### Patch Changes

- Updated dependencies [0f32b3d]
  - @hekana/sneferu-runtime@0.10.1
  - @hekana/sneferu-compiler@0.10.1
  - @hekana/sneferu-components@0.10.1
  - @hekana/sneferu-controllers@0.10.1
  - @hekana/sneferu-core@0.10.1
  - @hekana/sneferu-templates-default@0.10.1
  - @hekana/prettier-plugin-sneferu@0.10.1

## 0.10.0

### Minor Changes

- cbf0f2d: `<hk-variant-picker display="swatches|auto">`: photo tiles and colour dots from the option's swatches and presentation. New `<hk-inline-checkout>`: the store's own checkout in a frame on a themed page (no fields from the theme), with the `inline-checkout` controller (`MSG_CHECKOUT_*`), and a placeholder in `sneferu dev`.

### Patch Changes

- Updated dependencies [e317d94]
- Updated dependencies [cbf0f2d]
  - @hekana/sneferu-components@0.10.0
  - @hekana/sneferu-controllers@0.10.0
  - @hekana/prettier-plugin-sneferu@0.10.0
  - @hekana/sneferu-compiler@0.10.0
  - @hekana/sneferu-core@0.10.0
  - @hekana/sneferu-runtime@0.10.0
  - @hekana/sneferu-templates-default@0.10.0

## 0.9.1

### Patch Changes

- 0926a44: `sneferu login` now sends you to hekana.dev/device to approve (the address comes from the API). The developer portal moved to hekana.dev: `login`, `logout` and `whoami` point at hekana.dev/account for keys and the dev store, and the docs (Get an API key, Push and publish, README) say so. Older CLIs keep working: the old partners.hekana.com/developers/device link redirects to hekana.dev/device with the code.
  - @hekana/sneferu-compiler@0.9.1
  - @hekana/sneferu-components@0.9.1
  - @hekana/sneferu-controllers@0.9.1
  - @hekana/sneferu-core@0.9.1
  - @hekana/sneferu-runtime@0.9.1
  - @hekana/sneferu-templates-default@0.9.1
  - @hekana/prettier-plugin-sneferu@0.9.1

## 0.9.0

0.8.0 was the reverted checkout-template release (#63, #67) and stays on npm under the `next` tag only; this release supersedes it.

### Minor Changes

- cee5d13: Checkout branding. `theme.json` takes an optional `checkout` block (colours, font, radius, button shape, logo, header and footer, a trust note) that brands Hekana's own checkout; there is no checkout template or tag. The compiler validates it, normalises colours, clamps the radius and drops what is invalid (warnings SN3049-SN3057); `settings.checkout` is reserved (SN3048). Core exports `CHECKOUT_SETTINGS`, `CHECKOUT_SETTING_IDS` and `checkoutDefaults(tokens)`. New guide page: Checkout branding. The unused `checkout` tag category is removed.

### Patch Changes

- fb1122f: Document `collection('related')` (the product page's related products: same category, the product itself left out, at most 8) and serve it from `sneferu dev` on product routes.
- Updated dependencies [cee5d13]
  - @hekana/sneferu-core@0.9.0
  - @hekana/sneferu-compiler@0.9.0
  - @hekana/sneferu-components@0.9.0
  - @hekana/sneferu-runtime@0.9.0
  - @hekana/prettier-plugin-sneferu@0.9.0
  - @hekana/sneferu-controllers@0.9.0
  - @hekana/sneferu-templates-default@0.9.0

## 0.7.0

### Minor Changes

- bd5c8d7: `sneferu init` writes an `AGENTS.md` (and a `CLAUDE.md` that imports it) into every new theme, so an AI coding agent opened in the folder knows the commands, the files and the rules. `validate`, `build`, `push`, `format` and the VS Code extension skip `AGENTS.md` and `CLAUDE.md` at the top of a theme, like `README.md`: the compiled theme is unchanged.

### Patch Changes

- e598653: Starter: the skip link is hidden with a clip pattern that works in both directions (it was parked 10,000 px off screen on Arabic pages), the header search panel stays inside a 390 px screen, and the hero and product note read as real copy from `locales/ar.json` and `locales/en.json`. The five example themes get the same skip link fix.
- Updated dependencies [72893bc]
- Updated dependencies [e598653]
- Updated dependencies [e598653]
- Updated dependencies [e598653]
- Updated dependencies [9e70ef1]
  - @hekana/sneferu-core@0.7.0
  - @hekana/sneferu-runtime@0.7.0
  - @hekana/sneferu-compiler@0.7.0
  - @hekana/sneferu-templates-default@0.7.0
  - @hekana/sneferu-components@0.7.0
  - @hekana/prettier-plugin-sneferu@0.6.1
  - @hekana/sneferu-controllers@0.7.0

## 0.6.0

### Minor Changes

- `sneferu init --template <name>` starts a project from a complete example store: arcade, console, esports, creator, license or bento (default: starter). `sneferu init --list` shows the catalogue. The templates are bundled in the package.
- The six example themes are now complete stores (2.0.0): their own templates for every page type and editable announcement, header and footer groups.
- Updated dependencies
  - @hekana/sneferu-core@0.6.0
  - @hekana/sneferu-compiler@0.6.0
  - @hekana/sneferu-runtime@0.6.0
  - @hekana/sneferu-components@0.6.0
  - @hekana/sneferu-controllers@0.6.0
  - @hekana/sneferu-templates-default@0.6.0
  - @hekana/prettier-plugin-sneferu@0.6.0

## 0.5.1

### Patch Changes

- Licensed under MIT. The source is public at https://github.com/hekanahq/sneferu. No code changes.
- Updated dependencies
  - @hekana/sneferu-core@0.5.1
  - @hekana/sneferu-compiler@0.5.1
  - @hekana/sneferu-runtime@0.5.1
  - @hekana/sneferu-components@0.5.1
  - @hekana/sneferu-controllers@0.5.1
  - @hekana/sneferu-templates-default@0.5.1
  - @hekana/prettier-plugin-sneferu@0.5.1

## 0.5.0

### Minor Changes

- `menu()` lookups, the `menu` setting type and `pageDependencies().menus`; sample data includes menus for `dev`.
- Theme migrations: `migrations/*.json` (SN3045, SN3046, SN3047) are built into the artifact (`artifact.migrations`).
- Default store: header and footer menus, three levels, opt-in for saved trees; hash links never active. Example themes 1.3.0.
- Host impact: `RenderContext.menus`; `request.path` is in the same URL space as menu links; apply migrations on theme update.
- Updated dependencies
  - @hekana/sneferu-core@0.5.0
  - @hekana/sneferu-compiler@0.5.0
  - @hekana/sneferu-runtime@0.5.0
  - @hekana/sneferu-components@0.5.0
  - @hekana/prettier-plugin-sneferu@0.5.0
  - @hekana/sneferu-templates-default@0.5.0

## 0.4.2

### Patch Changes

- Theme files end in `.snf`. `.sneferu` still works everywhere and a theme may mix the two; one name in both forms in one folder is SN3044. `sneferu init` writes `.snf`; `render 'name'` and section types resolve either; messages name the real file. The Prettier plugin registers `.snf`.
- Updated dependencies
  - @hekana/sneferu-core@0.4.2
  - @hekana/sneferu-compiler@0.4.2
  - @hekana/prettier-plugin-sneferu@0.4.2
  - @hekana/sneferu-templates-default@0.4.2
  - @hekana/sneferu-components@0.4.2
  - @hekana/sneferu-controllers@0.4.2
  - @hekana/sneferu-runtime@0.4.2

## 0.4.1

### Patch Changes

- CLI reports 0.4.1; picks up the compiler, runtime and dev 404 page changes.
- Example themes are now 1.2.0 with every page type.

## 0.4.0

### Minor Changes

- `init` scaffolds the complete default store; `init --template starter`. `dev` serves every page type (`/products/<handle>`, `/category/<handle>`, `/search`, `/cart`, `/pages/<handle>`, 404, `/en` and `/ar` prefixes). `format` also formats `groups/*.json`.

## 0.3.0

### Minor Changes

- `sneferu init` takes the theme name from the target folder.
- Dev server sample data includes category collections; assets and images are served.
- `build` and `validate` report the new diagnostics (SN2012 to SN2015, SN3032 to SN3034).
- Starter theme updated for the 0.3 contract.

Compatibility: artifacts built with 0.2 render the same HTML and CSS under 0.3, with two exceptions. `hk-button` links that are store-relative gain the `/en` prefix on English pages, and SVG element and attribute names keep their camelCase (for example `viewBox`). Responsive images now carry `width` and `height` attributes taken from props, so image markup differs from 0.2.
