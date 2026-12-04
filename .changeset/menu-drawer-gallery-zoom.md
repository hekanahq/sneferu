---
"@hekana/sneferu-components": minor
"@hekana/sneferu-controllers": minor
---

New `<hk-menu-drawer>`: a menu button and a modal drawer holding the tag's children, shown at tablet width and below by default, from the start or end edge. The `menu-drawer` controller opens it, keeps focus inside, closes on Escape, the backdrop, the close button or a followed link, and keeps `aria-expanded` in step. `<hk-product-gallery zoom="true">` makes each image a link to its full file and adds a full-screen view with previous and next, arrow keys (mirrored right to left), a count and a zoom toggle that lets the shopper pan; closing it leaves the gallery on the image last seen. The cart drawer, the menu drawer and the full-screen view now share one modal helper.
