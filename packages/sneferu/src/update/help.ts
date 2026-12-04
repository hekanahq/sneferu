/** The "keeping Sneferu current" block at the end of `--help`. */
export function updateHelpText(name: string): string {
  return `
Keeping Sneferu current:
  ${name} upgrade [--dry-run] [--yes] [--to <version>] [--tag <tag>] [--json]
      update every Sneferu package in this project to the newest version (alias: ${name} update)
  When a newer version is out, a one-line notice appears after a command (checked at most once a day).
  Turn it off with --no-update-check, or set SNEFERU_NO_UPDATE_CHECK=1 (NO_UPDATE_NOTIFIER=1 and CI also turn it off).
  For a one-off run without installing, use: npx sneferu <command>`;
}
