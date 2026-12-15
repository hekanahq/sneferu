---
'@hekana/sneferu': patch
'@hekana/sneferu-core': patch
'@hekana/sneferu-compiler': patch
---

Add the merchant-only checkout background settings `background_image` (image), `background_mode` (`none`, `cover` or `side_panel`, default `none`) and `background_overlay` (0 to 90, step 5, default 55). They are in `CHECKOUT_SETTING_IDS`, the editor schema and the defaults, and a theme.json `checkout` block that sets them is dropped (SN3051), like `logo_image`.
