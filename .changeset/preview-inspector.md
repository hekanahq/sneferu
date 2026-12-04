---
'@hekana/sneferu': minor
---

Visual preview inspector. `sneferu dev` now serves `/__inspector`: desktop and mobile views side by side (widths from `tokens.breakpoints`, else 390 and 1440), an Arabic and English switch, section and block boundaries with name and type, settings and the CSS tokens in effect on hover and click, and screenshot export. The toolbar lives in its own page, so it is never part of the theme output. New `sneferu preview` command, and `snf preview --screenshots out/` writes desktop and mobile PNGs in both languages. Screenshots use `playwright-core` as an optional peer dependency; without it the CLI prints how to install it.
