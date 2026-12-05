---
"@hekana/sneferu-core": minor
"@hekana/sneferu-compiler": minor
"@hekana/sneferu-components": minor
"@hekana/sneferu-templates-default": minor
---

Media controls. New setting types `focal_point` (`{ x, y }` percentages, rendered as `object-position`), `image_pair` (`{ desktop, mobile }`, rendered as a `<picture>` with a mobile source) and `overlay` (a colour, a colour scheme with opacity, or a gradient that follows the reading direction), with `coerceFocal`, `coerceImagePair` and `coerceOverlay`. `hk-section` and `hk-container` take `background-image`, `background-focal`, `background-fit`, `background-overlay`, `background-video`, `background-poster` and `background-priority`, drawn as a real `<img>` layer behind the content. `hk-image` gains `mobile-src`, `focal`, `priority`, more `fit` values and any `W/H` aspect ratio, and writes `width` and `height` from the image so the page does not shift. `hk-video` gains `background` mode: muted, looping, no controls, poster only for visitors who prefer reduced motion. New `hk-illustration` draws theme-provided SVG through an allow-list sanitiser (`sanitizeSvg`) or an image file. New diagnostic SN3073 (a media setting default of the wrong shape); SN3072 now covers literal values on media tags. The default theme's hero and the arcade example's hero use them. New guide, Media controls.
