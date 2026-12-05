---
'@hekana/sneferu': patch
'@hekana/sneferu-templates-default': patch
'@hekana/sneferu-components': patch
'@hekana/sneferu-core': patch
---

Fix the default starter and the example templates. The footer shows the payment methods once, from `hk-payment-icons`, cash on delivery first, and the old chips list is gone. Below the tablet breakpoint the header shows the logo, search, language, cart and a menu button that opens the full menu in `hk-menu-drawer`, so nothing overflows at 360 to 430 px. The Arabic sample copy in every template and in the dev fixtures is Modern Standard Arabic instead of Egyptian dialect. A fresh scaffold of every template passes `sneferu check` with no errors, warnings or infos (image dimensions, touch targets, presets). A new test scaffolds every template and asserts a clean check, one payment-methods group and no dialect markers in the Arabic locale, and the inspector browser test checks the header for horizontal overflow at 360, 390 and 430 px.
