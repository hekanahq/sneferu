---
"@hekana/sneferu-edit": minor
---

Add the reverse direction to `@hekana/sneferu-edit`: `toTree(source)` (an addressable node
tree with source ranges for the visual hierarchy), `locate(source, path)` (a visual selection
→ its source span), and `pathAt(source, offset)` (a code-editor cursor → the node to select).
Together with `mutate`, this closes the code↔visual round-trip: `locate ∘ pathAt` is identity
on node starts, so a selection made in either editor is directly applicable in the other.
