---
'@hekana/sneferu-core': minor
'@hekana/sneferu-compiler': minor
'@hekana/sneferu-runtime': minor
'@hekana/sneferu': minor
---

Theme blocks parity: `blocks.allowed: ["@theme"]` accepts any theme block (a schema with `"private": true` is left out), blocks nest four levels deep (was two), and static blocks (`staticBlocks` in the schema, `<hk-block static="id" />` in the template) let a template place a block the merchant edits but cannot move. New diagnostic SN3077.
