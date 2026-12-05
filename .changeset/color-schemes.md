---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu-components": minor
---

Colour schemes and gradient backgrounds. `tokens.colorSchemes` in `theme.json` defines named schemes (background, text, accent, button, button text, border); a background can be a restricted `linear-gradient(...)`. A section picks one with a `color_scheme` setting (options and labels come from the theme) and `hk-section` and `hk-container` take a `scheme` prop that adds `hk-scheme-<id>`; the page carries one rule per scheme that sets `--hk-scheme-*` and remaps the `--hk-color-*` and `--hk-btn-*` variables. A `color_scheme_group` setting lets the merchant edit each scheme's colours. The compiler checks contrast: text on background (every colour of a gradient) and button text on button warn under 4.5:1 and fail under 3:1 (SN3096). New diagnostics SN3095 to SN3097. A theme.json warning no longer drops the whole manifest.
