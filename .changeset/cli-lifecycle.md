---
'@hekana/sneferu': minor
---

New commands for your themes on Hekana, all with `--json`: `sneferu list` (versions and review status), `sneferu share` (a read-only preview link valid for 7 days), `sneferu open` (dev store, account page or a preview link) and `sneferu delete` (a version still in review). `list` uses the existing developer API; `share`, `open preview` and `delete` need the new Hekana endpoints described in `docs/internal/hekana-api-needs.md` and say so when the server does not have them.
