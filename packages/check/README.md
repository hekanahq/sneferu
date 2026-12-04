# @hekana/sneferu-check

The Sneferu theme checks: accessibility, structure, translations and performance rules that read a theme folder and report what a reviewer would. The CLI (`sneferu check`) and the VS Code language server both use this package, so they report the same findings.

```ts
import { checkTheme, formatSarif } from '@hekana/sneferu-check';

const report = checkTheme('./my-theme', { failOn: 'warning' });
console.log(report.counts, report.ok);
console.log(formatSarif(report));
```

`checkTheme(root, options)` reads `.sneferu-check.json` from the theme and returns `{ findings, counts, ok, … }`. `runChecks(index, options)` works on an indexed theme (`indexTheme(root, overlay)`), which is what an editor uses for unsaved files. Every check, its default level and its fix is in `CATALOG`.

See [guide 29](../../docs/guide/29-theme-checks.mdx) for the checks, the config file and the comments that switch a check off.
