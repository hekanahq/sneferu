---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu": minor
---

Merchandising setting types. New setting types `product_list` (up to 50 products), `collection_list` (up to 25), `page`, `radio` (2 to 8 options) and `inline_richtext` (keeps only `b i em strong a br`). Every setting can carry `info`, `placeholder` (both `{ ar, en }`) and `unit`. New lookups `products(list)`, `collections(list)` and `page(handle)` read what the merchant picked, in order; `pageDependencies` lists the picked handles (and a new `pages`) so the host loads them with the page, and the render context takes an optional `pages` map. New diagnostics SN3075 (bad `info`, `placeholder`, `unit`) and SN3076 (bad `radio`, list or `page` setting). The dev server has sample pages. See the settings guide and the lookups table.
