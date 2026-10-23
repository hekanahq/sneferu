---
"@hekana/sneferu-components": minor
"@hekana/sneferu-controllers": minor
---

New `<hk-newsletter-form>`: one email field and a button that stays disabled until the platform script runs. The `newsletter` controller checks the address and calls the optional host method `subscribeEmail(email)`, then shows the success or failure text. A host without `subscribeEmail` shows the failure text, so the form never claims a signup it did not make.
