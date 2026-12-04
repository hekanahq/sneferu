import { basename } from 'node:path';

export type CliName = 'sneferu' | 'snf';

/** The command name the user typed: `snf` or `sneferu` (anything else, such as a direct node run, reads as `sneferu`). */
export function cliName(argv1: string | undefined = process.argv[1]): CliName {
  if (!argv1) return 'sneferu';
  const base = basename(argv1).replace(/\.(cmd|exe|ps1|js|mjs|cjs)$/i, '').toLowerCase();
  return base === 'snf' ? 'snf' : 'sneferu';
}
