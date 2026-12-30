# Changelog

## 0.15.0

### Patch Changes

- @hekana/sneferu-compiler@0.15.0

## 0.14.2

### Patch Changes

- Updated dependencies [2f30234]
- Updated dependencies [ddd9c64]
  - @hekana/sneferu-compiler@0.14.2

## 0.14.1

### Patch Changes

- @hekana/sneferu-compiler@0.14.1

## 0.14.0

### Minor Changes

- 63cd68d: `{% assign name = expr %}` and `{% capture name %}...{% endcapture %}`. A variable is visible from where it is set, also after the `if` or `for` it was set in, and keeps its value from loop pass to loop pass. Each section has its own scope, and a snippet sees its caller's variables only when they are passed with `render`. Text values are cut at 10 KB, a scope holds at most 100 variables (SN4015), and captured output counts against the output budget. New diagnostics: SN1113 (malformed assign or capture), SN2023 (name the page provides, such as `section`, `block`, `product`, `settings`, `store`), SN2024 (read before assigned, warning), SN9021 (invalid name in the IR). The formatter, language server completion and snippets know the new tags.
- 72902ae: Liquid-familiar control flow. New directives `{% unless %}`, `{% case %}` / `{% when a, b %}`, `{% break %}`, `{% continue %}`, `{% comment %}` / `{% raw %}` blocks and `{% # note %}`; the `contains` operator (substring or array membership); `for` takes `offset:`, `reversed` and an `{% else %}` for an empty list; `forloop` gains `index0`, `rindex`, `rindex0`, `length` and `parentloop`. `{%-`, `-%}`, `{{-` and `-}}` are accepted and ignored so pasted Liquid parses. New diagnostics SN1110, SN1111, SN1112, SN2022 and SN9018 to SN9020. The prettier plugin, the language server and the VS Code grammar, snippets and completions know the new syntax.

### Patch Changes

- Updated dependencies [5301f09]
- Updated dependencies [45d3ff5]
- Updated dependencies [ae4d883]
- Updated dependencies [31c9012]
- Updated dependencies [27d338d]
- Updated dependencies [63cd68d]
- Updated dependencies [72902ae]
- Updated dependencies [6ac5fed]
- Updated dependencies [ccd3a97]
- Updated dependencies [93f4b88]
- Updated dependencies [0f4ac21]
- Updated dependencies [33b49b5]
- Updated dependencies [d70e9a6]
  - @hekana/sneferu-compiler@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [9fff043]
  - @hekana/sneferu-compiler@0.13.0

## 0.12.0

### Minor Changes

- 596287e: Add `@hekana/sneferu-edit` — a source-preserving mutation API (`mutate(source, ops)`) that
  turns structured edits (set-text, set-attr, set-schema, insert-node, remove-node) into
  surgical splices on the original `.snf` source, keeping comments, formatting, expressions,
  loops and conditionals byte-intact. This is the primitive behind visual-to-source editing in
  Hekana Studio. Also export the `Node`/`Root`/`Attr` CST types from the prettier plugin so the
  editor can address nodes.

### Patch Changes

- 8b7206b: Move the format-preserving CST parser into `@hekana/sneferu-compiler` (exports `parse`,
  `keywordOf`, `SneferuSyntaxError`, `Node`, `Root`, `Attr`). Parsing belongs with the compiler,
  and it lets `@hekana/sneferu-edit` depend only on the compiler — no prettier-plugin dependency
  (important for consumers that vendor the engine without the formatter/prettier). The prettier
  plugin re-exports the parser from the compiler, so its API and behaviour are unchanged.
- Updated dependencies [acde716]
- Updated dependencies [8b7206b]
- Updated dependencies [b9ea98b]
- Updated dependencies [aec6ac1]
- Updated dependencies
- Updated dependencies [b4cc75c]
  - @hekana/sneferu-compiler@0.12.0

## 0.11.0

### Patch Changes

- @hekana/sneferu-compiler@0.11.0

## 0.10.2

### Patch Changes

- @hekana/sneferu-compiler@0.10.2

## 0.10.1

### Patch Changes

- @hekana/sneferu-compiler@0.10.1

## 0.10.0

### Patch Changes

- @hekana/sneferu-compiler@0.10.0

## 0.9.1

### Patch Changes

- @hekana/sneferu-compiler@0.9.1

## 0.9.0

0.8.0 was the reverted checkout-template release (#63, #67) and stays on npm under the `next` tag only; this release supersedes it.

### Patch Changes

- Updated dependencies [cee5d13]
  - @hekana/sneferu-compiler@0.9.0

## 0.7.0

- Version aligned with the rest of the Sneferu group (the plugin is now in the changesets fixed group). No code changes since 0.6.1.

## 0.6.1

### Patch Changes

- Updated dependencies [e598653]
  - @hekana/sneferu-compiler@0.7.0

## 0.6.0

### Minor Changes

- Version bump to stay in step with `@hekana/sneferu` 0.6.0. No code changes.

## 0.5.1

### Patch Changes

- Licensed under MIT. The source is public at https://github.com/hekanahq/sneferu. No code changes.
- Updated dependencies
  - @hekana/sneferu-compiler@0.5.1

## 0.5.0

### Minor Changes

- No functional changes; versions follow the fixed group.
- Updated dependencies
  - @hekana/sneferu-compiler@0.5.0

## 0.4.2

### Patch Changes

- Theme files end in `.snf`. `.sneferu` still works everywhere and a theme may mix the two; one name in both forms in one folder is SN3044. `sneferu init` writes `.snf`; `render 'name'` and section types resolve either; messages name the real file. The Prettier plugin registers `.snf`.
- Updated dependencies
  - @hekana/sneferu-compiler@0.4.2

## 0.4.1

### Patch Changes

- Version aligned with 0.4.1; no functional changes.

## 0.4.0

### Minor Changes

- Version aligned with the other packages; no format changes.

## 0.3.0

### Minor Changes

- Version bump to keep the packages in lockstep with the 0.3 language changes; formatting handles the new `hk-*` tags and localized settings.

Compatibility: artifacts built with 0.2 render the same HTML and CSS under 0.3, with two exceptions. `hk-button` links that are store-relative gain the `/en` prefix on English pages, and SVG element and attribute names keep their camelCase (for example `viewBox`). Responsive images now carry `width` and `height` attributes taken from props, so image markup differs from 0.2.
