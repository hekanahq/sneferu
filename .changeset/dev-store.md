---
'@hekana/sneferu': minor
---

`sneferu dev --store <slug>` shows your dev store's real products, categories, menus and pages (read only, saved in `.sneferu-dev/` so it works offline afterwards). Saving a stylesheet now swaps it into the open page in place, in well under 300 ms, without a reload; saving a section, block, snippet, template, group or locale swaps the page content in place and keeps the scroll position (pages that run controller scripts, and any other file, reload and come back to the same scroll position).
