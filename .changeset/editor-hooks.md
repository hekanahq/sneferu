---
"@hekana/sneferu-core": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu-controllers": minor
---

Editor hooks for theme code. Templates read `request.design_mode` and `request.visual_preview_mode`, both false on every store page and true only when the host passes `designMode` / `visualPreviewMode` for the theme editor. In the editor's preview frame, `installEditorHooks` turns the editor's select and clear messages into the DOM events `hk:section-select`, `hk:section-deselect`, `hk:block-select` and `hk:block-deselect` (alongside the existing `hk:section-load`), and `window.hekana.on` gains `section:select`, `section:deselect`, `block:select` and `block:deselect`. `hk-carousel` shows the slide of a selected block and holds autoplay. See the Adding JavaScript guide.
