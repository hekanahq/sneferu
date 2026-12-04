---
"@hekana/sneferu-core": minor
"@hekana/sneferu-runtime": minor
---

Inline text editing anchors for theme-editor previews. With `renderPage(…, { inspect: true })` every text setting printed as-is gets a `data-hk-field="<setting>"` anchor: on the element when the setting is its whole content, on a `<span data-hk-inline>` wrapper when the setting sits inside other text, on the element of a tag whose whole text is a bound prop (`hk-heading text=…`), and through snippet arguments passed straight from a setting. Attribute bindings (`src`, `href`), filtered output, product data and locale keys are not anchored, so an anchor always holds exactly the setting's text. New `textFieldKeyOf()` in core. `inspect` is off by default and the production render is byte-identical (pinned by snapshot over the default store and three example themes). Also ships the editor/preview inspector protocol (`parseEditorMessage`, `fieldKeyOf`) from 33ccacc.
