---
'@hekana/sneferu': minor
---

`sneferu upgrade` (alias `sneferu update`) moves every Sneferu package in a theme project to the newest version: it reads the registry (honouring `.npmrc`), shows the packages and the release notes, asks before changing anything, keeps each package's `^`, `~` or exact range, installs with the package manager the lockfile points to, runs `sneferu validate`, and restores `package.json` and the lockfile if the install or the check fails. Options: `--to`, `--tag`, `--dry-run`, `--yes`, `--json`.

The CLI now prints a one-line notice after a command when a newer version is out. It checks at most once every 24 hours with a 1.5 second limit, caches the answer in the user config folder, and stays quiet in CI, when output is not a terminal, with `--json`, with `--no-update-check`, or when `SNEFERU_NO_UPDATE_CHECK` or `NO_UPDATE_NOTIFIER` is set. The notice and the help use the command name you ran (`sneferu` or `snf`). `--version` now reads the installed package version.
