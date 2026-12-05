---
"@hekana/sneferu-core": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu-components": minor
"@hekana/sneferu-templates-default": minor
"@hekana/sneferu": minor
---

The store object. Templates read `store.email`, `store.phone`, `store.whatsapp`, `store.address`, `store.social` (`[{ network, url }]`), `store.policies` (`[{ handle, title, url }]`) and `store.payment_methods` (`[{ id, label }]`, cash on delivery first). The runtime builds `store.email_url`, `store.phone_url` and `store.whatsapp_url` from the plain values and checks every URL, so a theme cannot receive an unsafe link. The new `hk-payment-icons` tag prints the enabled payment methods, cash on delivery first, labelled in both languages. The default footer shows the store details, policies, social links and payment methods (setting `show_store_details`, on by default). The dev sample store carries all of them. See The store object in the language reference.
