import { Command } from 'commander';
import { formatTemplateList, runInit } from './commands/init';
import { runValidate } from './commands/validate';
import { runPublishReady } from './commands/publish-ready';
import { runCheck } from './commands/check';
import { runBuild } from './commands/build';
import { runDev } from './commands/dev';
import { runPreview } from './commands/preview';
import { runPush } from './commands/push';
import { runLogin } from './commands/login';
import { runLogout } from './commands/logout';
import { runWhoami } from './commands/whoami';
import { runFormat } from './commands/format';
import { runUpgrade } from './commands/upgrade';
import { runDelete, runList, runOpen, runShare } from './commands/themes';
import { cliName } from './update/cli-name';
import { startUpdateCheck } from './update/notifier';
import { updateHelpText } from './update/help';
import { cliVersion } from './update/version';

const NAME = cliName();
const VERSION = cliVersion();
const finishUpdateCheck = startUpdateCheck({ currentVersion: VERSION });
const program = new Command().name(NAME).description('Build Hekana themes with Sneferu').version(VERSION)
  .option('--no-update-check', 'do not check for a newer Sneferu version')
  .addHelpText('after', updateHelpText(NAME));
program.command('init').argument('[dir]', 'folder to create', 'my-theme').option('--force', 'write into a non-empty folder')
  .option('--template <name>', 'what to scaffold: starter (default), arcade, console, esports, creator, license, bento', 'starter')
  .option('--list', 'list the templates and exit')
  .action((dir: string, o: { force?: boolean; template?: string; list?: boolean }) => {
    try {
      if (o.list) { console.log(`Templates for sneferu init --template <name>:\n${formatTemplateList()}`); return; }
      runInit(dir, o);
      console.log(`✔ created ${dir} from the ${o.template ?? 'starter'} template — next: cd ${dir} && npx sneferu dev`);
    } catch (e) { console.error(`✖ ${(e as Error).message}`); process.exitCode = 2; }
  });
program.command('validate').argument('[dir]', 'theme folder', '.')
  .option('--checks', 'also run the theme checks (see sneferu check); their errors fail the command')
  .action((dir: string, o: { checks?: boolean }) => { const r = runValidate(dir, { checks: o.checks === true }); console.log(r.output); process.exitCode = r.ok ? 0 : 1; });
program.command('check').argument('[dir]', 'theme folder', '.')
  .description('theme checks: accessibility, structure, translations and performance (config: .sneferu-check.json)')
  .option('--json', 'print the report as JSON')
  .option('--sarif', 'print the report as SARIF 2.1.0 (GitHub code scanning)')
  .option('--output <file>', 'write the report to a file')
  .option('--config <file>', 'config file (default: .sneferu-check.json in the theme folder)')
  .option('--fail-on <level>', 'exit 1 at this level: error (default), warning or never')
  .option('--only <checks>', 'run only these checks (comma separated)')
  .option('--disable <checks>', 'skip these checks (comma separated)')
  .option('--list', 'list the checks and exit')
  .option('--publish-ready', 'the Theme Store bar: required checks at error level plus Lighthouse on home, product and collection')
  .option('--skip-lighthouse', 'with --publish-ready: do not run Lighthouse')
  .action(async (dir: string, o: { json?: boolean; sarif?: boolean; output?: string; config?: string; failOn?: string; only?: string; disable?: string; list?: boolean; publishReady?: boolean; skipLighthouse?: boolean }) => {
    if (o.publishReady) { const p = await runPublishReady(dir, { json: o.json === true, ...(o.config ? { config: o.config } : {}), skipLighthouse: o.skipLighthouse === true }); console.log(p.output); process.exitCode = p.exitCode; return; }
    const r = runCheck(dir, o); if (r.output) console.log(r.output); process.exitCode = r.exitCode;
  });
program.command('build').argument('[dir]', 'theme folder', '.').option('--out <dir>', 'output folder', 'dist')
  .action((dir: string, o: { out: string }) => { const r = runBuild(dir, o.out); console.log(r.output); process.exitCode = r.ok ? 0 : 1; });
program.command('format').argument('[dir]', 'theme folder', '.').option('--check', 'only check; exit 1 if a file is not formatted (for CI)')
  .description('format .snf (and .sneferu) files, theme.json and locales with Prettier and the Sneferu plugin')
  .action(async (dir: string, o: { check?: boolean }) => { const r = await runFormat(dir, { check: o.check === true }); (r.ok ? console.log : console.error)(r.output); process.exitCode = r.ok ? 0 : 1; });
program.command('dev').argument('[dir]', 'theme folder', '.').option('--port <n>', 'port', '4100')
  .option('--data <file>', 'sample data JSON (default: .sneferu-dev/data.json when it exists)')
  .option('--store <slug>', 'use the products, menus and pages of your dev store (read only; needs sneferu login)')
  .action(async (dir: string, o: { port: string; data?: string; store?: string }) => { await runDev(dir, Number(o.port), { data: o.data, ...(o.store ? { store: o.store } : {}) }); });
program.command('preview').argument('[dir]', 'theme folder', '.').option('--port <n>', 'port', '4100')
  .option('--data <file>', 'sample data JSON (default: .sneferu-dev/data.json when it exists)')
  .option('--screenshots <dir>', 'write desktop and mobile PNGs in Arabic and English to this folder, then exit')
  .option('--path <path>', 'page to capture with --screenshots', '/')
  .description('dev server with the visual inspector at /__inspector; --screenshots needs the optional playwright-core')
  .action(async (dir: string, o: { port: string; data?: string; screenshots?: string; path: string }) => {
    try { await runPreview(dir, { port: Number(o.port), ...(o.data ? { data: o.data } : {}), ...(o.screenshots ? { screenshots: o.screenshots } : {}), path: o.path }); } catch (e) { console.error(`error ${(e as Error).message}`); process.exitCode = 1; }
  });
program.command('push').argument('[dir]', 'theme folder', '.')
  .requiredOption('--package <slug>', 'theme package on Hekana (must equal theme.json id)')
  .option('--dev-store', 'then install and publish the version on your dev store (developer key only)')
  .description('upload the theme source to Hekana (auth: sneferu login, or env HEKANA_TOKEN; env HEKANA_API_URL)')
  .action(async (dir: string, o: { package: string; devStore?: boolean }) => {
    const r = await runPush(dir, {
      pkg: o.package,
      devStore: o.devStore === true,
      ...(process.env.HEKANA_API_URL ? { apiUrl: process.env.HEKANA_API_URL } : {}),
      ...(process.env.HEKANA_TOKEN ? { token: process.env.HEKANA_TOKEN } : {}),
    });
    console.log(r.output);
    process.exitCode = r.ok ? 0 : 1;
  });
program.command('login').option('--api-url <url>', 'Hekana API URL (default: HEKANA_API_URL or https://api.hekana.com/api/v1)')
  .description('sign in with your Hekana account in the browser and save a developer key')
  .action(async (o: { apiUrl?: string }) => {
    const r = await runLogin(o.apiUrl ? { apiUrl: o.apiUrl } : {});
    (r.ok ? console.log : console.error)(r.output);
    process.exitCode = r.ok ? 0 : 1;
  });
program.command('logout').description('revoke the saved developer key and delete it')
  .action(async () => { const r = await runLogout(); console.log(r.output); process.exitCode = r.ok ? 0 : 1; });
program.command('whoami').description('show the account, key and dev store the CLI uses')
  .action(async () => { const r = await runWhoami(); (r.ok ? console.log : console.error)(r.output); process.exitCode = r.ok ? 0 : 1; });

const printResult = (r: { ok: boolean; output: string }) => { if (r.output) (r.ok ? console.log : console.error)(r.output); process.exitCode = r.ok ? 0 : 1; };
program.command('list').alias('ls').argument('[theme]', 'only this theme').option('--json', 'print JSON')
  .description('your themes on Hekana, their versions and review status (developer key)')
  .action(async (theme: string | undefined, o: { json?: boolean }) => printResult(await runList({ ...(theme ? { slug: theme } : {}), json: o.json === true })));
program.command('share').argument('<theme>', 'theme package').argument('[version]', 'version (default: the newest)').option('--json', 'print JSON')
  .description('a signed, read-only preview link for a version, valid for 7 days')
  .action(async (theme: string, version: string | undefined, o: { json?: boolean }) => printResult(await runShare(theme, { ...(version ? { version } : {}), json: o.json === true })));
program.command('open').argument('[target]', 'store (default), account, editor or preview', 'store').argument('[theme]', 'theme, for preview').argument('[version]', 'version, for preview')
  .option('--editor', 'open the theme editor in the dashboard (same as the editor target)').option('--print', 'print the address, do not open the browser').option('--json', 'print JSON (does not open the browser)')
  .description('open your dev store, your account page, the theme editor or a preview link in the browser')
  .action(async (target: string, theme: string | undefined, version: string | undefined, o: { editor?: boolean; print?: boolean; json?: boolean }) => printResult(await runOpen(o.editor ? 'editor' : target, { ...(theme ? { slug: theme } : {}), ...(version ? { version } : {}), print: o.print === true, json: o.json === true })));
program.command('delete').argument('<theme>', 'theme package').argument('<version>', 'version or version id').option('--yes', 'do not ask for confirmation').option('--json', 'print JSON')
  .description('delete a version that is still in review')
  .action(async (theme: string, version: string, o: { yes?: boolean; json?: boolean }) => printResult(await runDelete(theme, version, { yes: o.yes === true, json: o.json === true })));
program.command('upgrade').alias('update').argument('[dir]', 'theme project folder', '.')
  .description('update Sneferu in this project to the newest version')
  .option('--to <version>', 'upgrade to this exact version')
  .option('--tag <tag>', 'use this npm dist-tag instead of latest (for example next)')
  .option('--dry-run', 'show what would change, change nothing')
  .option('--yes', 'do not ask for confirmation')
  .option('--json', 'print the result as JSON')
  .action(async (dir: string, o: { to?: string; tag?: string; dryRun?: boolean; yes?: boolean; json?: boolean }) => {
    const r = await runUpgrade({ dir, ...o }, { cliName: NAME });
    if (o.json) console.log(r.output);
    process.exitCode = r.exitCode;
  });

try {
  await program.parseAsync(process.argv);
  const notice = await finishUpdateCheck();
  if (notice) console.error(notice);
} catch (e) {
  console.error(`✖ ${(e as Error)?.message ?? String(e)}`);
  process.exitCode = 2;
}
