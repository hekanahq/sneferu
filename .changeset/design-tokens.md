---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu-components": minor
"@hekana/sneferu-templates-default": minor
---

Design tokens. `theme.json` `tokens` now takes `spacing`, `typography` (`sizes`, `weights`, `lineHeights`), `shadows`, `borders` (`width`, `style`, `color`), `containers`, `breakpoints` (`mobile`, `tablet`, `desktop`), `buttons` (`primary`, `secondary`, `outline`, `link`: `padding`, `radius`, `weight`, `case`) and `cards` (`padding`, `radius`, `border`, `shadow`, `imageRatio`). Each has a default, is validated with an error that names the file and path (SN3060 to SN3063), compiles to a documented `--hk-*` custom property, and appears in the settings schema with Arabic and English labels. Templates read one with `{{ token('spacing.4') }}`, which gives `var(--hk-space-4,24px)`; length and colour props of the built-in tags accept it. The theme breakpoints are written into the media queries of the built-in tags at render time. A token left at its default writes no CSS, so existing themes render as before. The starter and the bento example use the tokens. See the new Design tokens guide.
