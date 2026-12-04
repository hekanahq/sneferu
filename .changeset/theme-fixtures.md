---
'@hekana/sneferu': minor
'@hekana/sneferu-compiler': minor
---

Theme fixtures. A theme can ship sample products, collections, menus, pages and the store name and logo in a `fixtures/` folder (JSON or YAML, Arabic and English). The compiler validates them with clear errors (SN6xxx), `sneferu validate` reports them, `sneferu dev` renders them automatically, and `.sneferu-dev/data.json` still overrides them. `sneferu init` scaffolds a default set: 12 products with variants and local SVG images, 3 collections, header and footer menus, and the about, contact and FAQ pages.
