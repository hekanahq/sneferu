---
'@hekana/sneferu': minor
'@hekana/sneferu-check': minor
---

`sneferu check`: theme checks in the command line. The ten checks that only ran inside VS Code move to a new package, `@hekana/sneferu-check`, which the CLI and the language server now share, so both report the same findings. `snf check` prints text, `--json` or `--sarif` (GitHub code scanning), exits 1 on errors (`--fail-on warning` and `never` change that), and reads `.sneferu-check.json` to turn checks off or change their level, skip files by glob, set the asset budget and list colour token pairs. A comment in a template or CSS file (`sneferu-check-disable`, `-enable`, `-disable-next-line`) switches a check off for part of a file. Fourteen new checks: `HeadingOrder`, `ColorContrast`, `TouchTarget`, `ImgDimensions`, `MissingTemplate`, `MissingGroup`, `UnusedBlock`, `UnusedSection`, `PresetMissing`, `SettingWithoutDefault`, `UntranslatedKey`, `RemoteImageInCss`, `LoopWithoutLimit` and `DeprecatedTag`. `sneferu validate --checks` runs them after the compile. Guide 29 lists every check with its fix.
