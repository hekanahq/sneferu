---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-runtime": minor
"@hekana/prettier-plugin-sneferu": minor
---

`{% assign name = expr %}` and `{% capture name %}...{% endcapture %}`. A variable is visible from where it is set, also after the `if` or `for` it was set in, and keeps its value from loop pass to loop pass. Each section has its own scope, and a snippet sees its caller's variables only when they are passed with `render`. Text values are cut at 10 KB, a scope holds at most 100 variables (SN4015), and captured output counts against the output budget. New diagnostics: SN1113 (malformed assign or capture), SN2023 (name the page provides, such as `section`, `block`, `product`, `settings`, `store`), SN2024 (read before assigned, warning), SN9021 (invalid name in the IR). The formatter, language server completion and snippets know the new tags.
