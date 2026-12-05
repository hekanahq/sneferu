---
'@hekana/sneferu': minor
---

`sneferu open --editor` opens the theme editor in the Hekana dashboard. `dev --store` now asks the menus endpoint for the `main` and `footer` menus by handle (the endpoint answers only for the handles it is given, so the menus were coming back empty).
