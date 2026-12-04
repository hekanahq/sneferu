import { CATALOG, CHECK_NAMES } from './catalog';
import type { CheckReport } from './run';

const LEVEL = { error: 'error', warning: 'warning', info: 'info', hint: 'hint' } as const;

export function formatText(r: CheckReport): string {
  const lines: string[] = [];
  for (const p of r.configProblems) lines.push(`.sneferu-check.json: ${p}`);
  for (const f of r.findings) lines.push(`${f.file}:${f.line}:${f.col}  ${LEVEL[f.severity]}  ${f.check}  ${f.message}`);
  const { error, warning, info, hint } = r.counts;
  const parts = [`${error} error${error === 1 ? '' : 's'}`, `${warning} warning${warning === 1 ? '' : 's'}`];
  if (info) parts.push(`${info} info`);
  if (hint) parts.push(`${hint} hint${hint === 1 ? '' : 's'}`);
  lines.push(r.findings.length === 0 ? `✔ no findings${r.theme ? ` in ${r.theme}` : ''}` : `${r.ok ? '✔' : '✖'} ${parts.join(', ')}`);
  return lines.join('\n');
}

export function formatJson(r: CheckReport): string {
  const { root: _root, ...rest } = r;
  void _root;
  return JSON.stringify(rest, null, 2);
}

const SARIF_LEVEL = { error: 'error', warning: 'warning', info: 'note', hint: 'note' } as const;

/** SARIF 2.1.0, the format GitHub code scanning reads. */
export function formatSarif(r: CheckReport, toolVersion = '0.0.0'): string {
  const used = new Set(r.findings.map((f) => f.check));
  const sarif = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: {
        driver: {
          name: 'sneferu-check',
          version: toolVersion,
          informationUri: 'https://github.com/hekanahq/sneferu',
          rules: CHECK_NAMES.filter((n) => used.has(n)).map((n) => ({
            id: n,
            shortDescription: { text: CATALOG[n].summary },
            help: { text: CATALOG[n].fix },
            defaultConfiguration: { level: SARIF_LEVEL[CATALOG[n].severity] },
            properties: { tags: [CATALOG[n].area] },
          })),
        },
      },
      results: r.findings.map((f) => ({
        ruleId: f.check,
        level: SARIF_LEVEL[f.severity],
        message: { text: f.message },
        locations: [{ physicalLocation: { artifactLocation: { uri: f.file, uriBaseId: '%SRCROOT%' }, region: { startLine: f.line, startColumn: f.col } } }],
      })),
    }],
  };
  return JSON.stringify(sarif, null, 2);
}
