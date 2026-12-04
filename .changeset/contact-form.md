---
"@hekana/sneferu-components": minor
"@hekana/sneferu-controllers": minor
---

New `<hk-contact-form>`: labelled name, email, optional phone and order number, subject and message fields, a hidden spam trap and a button that stays disabled until the platform script runs. The `contact` controller checks every field against the limits of Hekana's store contact endpoint, marks wrong fields with `aria-invalid`, focuses the first, and calls the optional host method `sendContactMessage({ name, email, phone?, orderNumber?, subject, message })`. A host without it shows the failure text. `show-phone`, `show-order` and `show-subject` switch the optional fields; with the subject field off, the `subject` prop is sent.
