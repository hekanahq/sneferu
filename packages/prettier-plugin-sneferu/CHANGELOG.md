# Changelog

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
