---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-components": minor
"@hekana/sneferu-templates-default": minor
---

Layout primitives. New tags `hk-cluster` (a wrapping horizontal row), `hk-columns` (two to four columns with ratio presets, stack-on-mobile and reverse-on-mobile) and `hk-cell` (column and row spans inside `hk-grid`). `hk-stack` and `hk-grid` gain responsive `align` and `justify`, `hk-grid` gains `auto-fit`, and every `gap` takes a number, a `spacing.*` token or a `var(--hk-*)` token, per breakpoint. All of it compiles to CSS with logical properties only. A tag can now carry a `validate` hook that checks literal attribute values at compile time; the new tags use it and report SN3072. Existing markup renders as before, except that a `min-item` grid now never overflows a narrow screen. The default theme's footer social links use `hk-cluster`. New guide, Layout primitives.
