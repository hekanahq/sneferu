---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-runtime": minor
"@hekana/prettier-plugin-sneferu": minor
---

Liquid-familiar control flow. New directives `{% unless %}`, `{% case %}` / `{% when a, b %}`, `{% break %}`, `{% continue %}`, `{% comment %}` / `{% raw %}` blocks and `{% # note %}`; the `contains` operator (substring or array membership); `for` takes `offset:`, `reversed` and an `{% else %}` for an empty list; `forloop` gains `index0`, `rindex`, `rindex0`, `length` and `parentloop`. `{%-`, `-%}`, `{{-` and `-}}` are accepted and ignored so pasted Liquid parses. New diagnostics SN1110, SN1111, SN1112, SN2022 and SN9018 to SN9020. The prettier plugin, the language server and the VS Code grammar, snippets and completions know the new syntax.
