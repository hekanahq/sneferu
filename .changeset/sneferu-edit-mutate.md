---
"@hekana/sneferu-edit": minor
"@hekana/prettier-plugin-sneferu": minor
---

Add `@hekana/sneferu-edit` — a source-preserving mutation API (`mutate(source, ops)`) that
turns structured edits (set-text, set-attr, set-schema, insert-node, remove-node) into
surgical splices on the original `.snf` source, keeping comments, formatting, expressions,
loops and conditionals byte-intact. This is the primitive behind visual-to-source editing in
Hekana Studio. Also export the `Node`/`Root`/`Attr` CST types from the prettier plugin so the
editor can address nodes.
