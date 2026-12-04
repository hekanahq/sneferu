# Sneferu and Shopify Liquid themes: parity status

Refreshed 2026-12-05 from a row-by-row audit of 164 features (the earlier version of this file, from
2026-10-12, predated section groups, fixtures, the inspector, `upgrade` and design tokens). This is an
internal planning note, not a promise.

Legend: done, partial, in progress, missing. "By design" means Sneferu chooses not to have it.

## Counts

| Area | Done | Partial | In progress | Missing |
| - | - | - | - | - |
| Template language | 11 | 15 | 1 | 10 |
| Architecture | 9 | 4 | 0 | 5 |
| Settings | 18 | 4 | 5 | 11 |
| Data and objects | 12 | 6 | 0 | 6 |
| Storefront APIs for themes | 0 | 2 | 1 | 3 |
| Internationalisation and markets | 4 | 1 | 0 | 2 |
| Editor, apps, pixels, checkout | 2 | 3 | 0 | 3 |
| Tooling | 9 | 9 | 0 | 8 |
| **Total** | **65** | **44** | **7** | **48** |

Five of the missing rows are by design: `{% liquid %}` and `echo`, raw `<form>` controls, a free-form
`liquid` setting, and customer account templates.

## Where Sneferu is ahead

- Themes are HTML with `hk-*` components: no template code can reach the network, the filesystem or
  other stores, and the platform enforces limits (see the security guide).
- Arabic and English are first-class (labels, `dir`, RTL checks), and the editor writes both.
- Every diagnostic has a code, a page in `diagnostics.mdx` and a fix.
- A theme compiles to one hashed artifact, so a review sees exactly what runs.

## Where Shopify is ahead

- A larger Liquid language: more tags (`unless`, `case`, `capture`, loops with `offset`, `break`), a filter
  library of about 100 filters, and interpolated and plural translations.
- Section Rendering API, predictive search, customer and metafield objects, colour schemes.
- Tooling: `theme check` with 91 checks, `theme pull`, `theme console`, `theme profile`, hot reload with
  real store data, a published Theme Store bar.

## Open work, in order

1. Docs truth pass (this change).
2. `sneferu check`: theme checks in the CLI and the language server, with JSON and SARIF output.
3. CLI lifecycle: `list`, `share`, `open`, `delete`.
4. `dev --store`: real store data and hot CSS.
5. Theme Store requirements: `check --publish-ready` with Lighthouse.
6. Language: control-flow tags, filters, translations with interpolation (in a separate branch).
7. Publishing the VS Code extension and a standalone language server.

When one of these lands, update the counts above and the tooling table in the guides.
