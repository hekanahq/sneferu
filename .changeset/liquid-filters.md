---
"@hekana/sneferu-core": minor
"@hekana/sneferu-runtime": minor
---

A Liquid-style filter library. Strings: `append`, `prepend`, `replace`, `replace_first`, `remove`, `remove_first`, `split`, `strip`, `lstrip`, `rstrip`, `strip_html`, `strip_newlines`, `newline_to_br`, `capitalize`, `url_encode`, `handleize`, `slice`, `truncatewords`, `pluralize`. Arrays: `map`, `where`, `sort`, `sort_natural`, `uniq`, `reverse`, `concat`, `compact`, `sum`. Math: `plus`, `minus`, `times`, `divided_by`, `modulo`, `round`, `ceil`, `floor`, `abs`, `at_least`, `at_most`. Money: `money_without_currency`, `money_with_currency`, `money_without_trailing_zeros`. `date` takes a strftime format (`'%d %B %Y'`, Arabic month names with Western digits) and `'now'` (pin the clock with `ctx.now`). Every filter is total (never throws, no `NaN` or `Infinity`) and capped (10 KB strings, 250 items, 250 split parts). `FILTER_REFERENCE` in core is the single source for the generated `docs/reference/filters.mdx` and `filters.json`, which also feed the VS Code completion and hover.
