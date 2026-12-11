---
'@hekana/sneferu': patch
'@hekana/sneferu-core': patch
'@hekana/sneferu-compiler': patch
---

Add the `shipping_estimate` checkout setting (`on` or `off`, default `on`): the platform's switch for the shipping line on the product page and the cart estimate. It is in `CHECKOUT_SETTING_IDS`, the editor schema, the defaults, and theme.json `checkout` validation, so the SDK and the platform list the same ids in the same order.
