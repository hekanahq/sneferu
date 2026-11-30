---
"@hekana/sneferu-compiler": minor
"@hekana/prettier-plugin-sneferu": patch
"@hekana/sneferu-edit": patch
---

Move the format-preserving CST parser into `@hekana/sneferu-compiler` (exports `parse`,
`keywordOf`, `SneferuSyntaxError`, `Node`, `Root`, `Attr`). Parsing belongs with the compiler,
and it lets `@hekana/sneferu-edit` depend only on the compiler — no prettier-plugin dependency
(important for consumers that vendor the engine without the formatter/prettier). The prettier
plugin re-exports the parser from the compiler, so its API and behaviour are unchanged.
