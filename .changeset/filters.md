---
"@hekana/sneferu-core": minor
"@hekana/sneferu-components": minor
"@hekana/sneferu-controllers": minor
"@hekana/sneferu-compiler": minor
---

`hk-filters`: collection and search filters (price range, in stock, product options, tags). A plain GET form without JavaScript; with it, results update in place through the new optional host method `fetchPage(url, signal)`, and controllers inside swapped content start through the new `hk:content-replaced` event. New `facets` on the collection and search context (`ThemeFacets`) and a `pageSize` setting in `theme.json` (SN3090) so the theme chooses the page size.

The controllers bundle budget goes from 18 KB to 20 KB gzip: the filters controller and the in-place content swap are the last piece of the interaction set (tabs, accordion, modal, sticky add to cart, quick view, wishlist, compare, predictive search, filters). Controllers start only for tags present on the page.
