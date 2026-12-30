# @hekana/sneferu-edit

## 0.15.0

### Patch Changes

- Updated dependencies [765146c]
  - @hekana/sneferu-core@0.15.0
  - @hekana/sneferu-compiler@0.15.0

## 0.14.2

### Patch Changes

- Updated dependencies [2f30234]
- Updated dependencies [ddd9c64]
- Updated dependencies
  - @hekana/sneferu-core@0.14.2
  - @hekana/sneferu-compiler@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [43d11d4]
  - @hekana/sneferu-core@0.14.1
  - @hekana/sneferu-compiler@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [5301f09]
- Updated dependencies [7bcbf79]
- Updated dependencies [45d3ff5]
- Updated dependencies [5cf00ff]
- Updated dependencies [ae4d883]
- Updated dependencies [31c9012]
- Updated dependencies [27d338d]
- Updated dependencies [63cd68d]
- Updated dependencies [72902ae]
- Updated dependencies [458f2fe]
- Updated dependencies [6ac5fed]
- Updated dependencies [ccd3a97]
- Updated dependencies [93f4b88]
- Updated dependencies [0f4ac21]
- Updated dependencies [c6b32a2]
- Updated dependencies [08f94f5]
- Updated dependencies [33b49b5]
- Updated dependencies [d70e9a6]
  - @hekana/sneferu-core@0.14.0
  - @hekana/sneferu-compiler@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [9fff043]
  - @hekana/sneferu-compiler@0.13.0
  - @hekana/sneferu-core@0.13.0

## 0.12.0

### Minor Changes

- 596287e: Add `@hekana/sneferu-edit` — a source-preserving mutation API (`mutate(source, ops)`) that
  turns structured edits (set-text, set-attr, set-schema, insert-node, remove-node) into
  surgical splices on the original `.snf` source, keeping comments, formatting, expressions,
  loops and conditionals byte-intact. This is the primitive behind visual-to-source editing in
  Hekana Studio. Also export the `Node`/`Root`/`Attr` CST types from the prettier plugin so the
  editor can address nodes.
- 7e10412: Add the reverse direction to `@hekana/sneferu-edit`: `toTree(source)` (an addressable node
  tree with source ranges for the visual hierarchy), `locate(source, path)` (a visual selection
  → its source span), and `pathAt(source, offset)` (a code-editor cursor → the node to select).
  Together with `mutate`, this closes the code↔visual round-trip: `locate ∘ pathAt` is identity
  on node starts, so a selection made in either editor is directly applicable in the other.

### Patch Changes

- 8b7206b: Move the format-preserving CST parser into `@hekana/sneferu-compiler` (exports `parse`,
  `keywordOf`, `SneferuSyntaxError`, `Node`, `Root`, `Attr`). Parsing belongs with the compiler,
  and it lets `@hekana/sneferu-edit` depend only on the compiler — no prettier-plugin dependency
  (important for consumers that vendor the engine without the formatter/prettier). The prettier
  plugin re-exports the parser from the compiler, so its API and behaviour are unchanged.
- Updated dependencies [acde716]
- Updated dependencies [8b7206b]
- Updated dependencies [b9ea98b]
- Updated dependencies [af4dd7d]
- Updated dependencies [aec6ac1]
- Updated dependencies [b9985aa]
- Updated dependencies [880c778]
- Updated dependencies
- Updated dependencies [b4cc75c]
- Updated dependencies [b28b7a1]
  - @hekana/sneferu-core@0.12.0
  - @hekana/sneferu-compiler@0.12.0
