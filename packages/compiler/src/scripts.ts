import { SCRIPT_BUDGET_GZIP_BYTES, SCRIPT_LOADS, err, localScriptPath, remoteScriptUrl, scriptHostAllowed, warn, type Diagnostic, type IRNode } from '@hekana/sneferu-core';
import type { ThemeFile } from './files';

declare const TextDecoder: new (label: string, opts: { fatal: boolean }) => { decode(b: Uint8Array): string };

export interface ThemeScriptsSummary {
  /** Local script files loaded by an `<hk-script>`, with raw and gzip size. */
  files: { path: string; size: number; gzip: number }[];
  /** Remote script URLs loaded by an `<hk-script>`. */
  remote: string[];
  /** Sum of the local files' gzip sizes. */
  gzipBytes: number;
  /** The budget that applied: 100 KB, or the lower `scriptBudgetKb` of the theme. */
  budgetBytes: number;
}

export interface ScriptSource { file: string; ir: IRNode[] }

/** Sync gzip size of a file, supplied by the host (node zlib). Without it the raw size is compared to four times the budget. */
export type GzipSize = (bytes: Uint8Array) => number;

function* walk(nodes: IRNode[]): Generator<IRNode> {
  for (const n of nodes) {
    yield n;
    if (n.k === 'el' || n.k === 'comp') yield* walk(n.children);
    else if (n.k === 'loop') yield* walk(n.body);
    else if (n.k === 'if') {
      for (const b of n.branches) yield* walk(b.body);
      if (n.else) yield* walk(n.else);
    }
  }
}

const KNOWN_LOADS: readonly string[] = SCRIPT_LOADS;
// Static `import x from '...'`, side-effect `import '...'`, `export ... from '...'` and `import('...')` with a string literal.
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)(["'`])([^"'`\n]{1,500})\1/g;

/** Specifiers a script imports, found by pattern. Minified code keeps them as string literals, which is all we need. */
export function scriptImports(code: string): string[] {
  const out: string[] = [];
  for (const m of code.matchAll(SPECIFIER)) out.push(m[2]!);
  return out;
}

export interface ValidateScriptsInput {
  files: ThemeFile[];
  sources: ScriptSource[];
  allowedScriptHosts: readonly string[];
  scriptBudgetKb?: number;
  gzipSize?: GzipSize;
}

/** Checks every `<hk-script>`, the script files and the budget. Returns what the theme loads, or undefined when it loads nothing. */
export function validateThemeScripts(input: ValidateScriptsInput, out: Diagnostic[]): ThemeScriptsSummary | undefined {
  const byPath = new Map(input.files.map((f) => [f.path, f]));
  const local = new Set<string>();
  const remote = new Set<string>();
  const hosts = input.allowedScriptHosts;

  for (const { file, ir } of input.sources) {
    for (const n of walk(ir)) {
      if (n.k !== 'comp' || n.tag !== 'hk-script') continue;
      const at = { file };
      const src = n.props.src;
      if (!src || src.k !== 'static' || typeof src.v !== 'string' || src.v.trim() === '') {
        out.push(err('SN3082', '<hk-script> src must be a literal path such as "assets/slider.js", not an expression', at));
        continue;
      }
      const load = n.props.load;
      if (load && (load.k !== 'static' || typeof load.v !== 'string' || !KNOWN_LOADS.includes(load.v))) out.push(err('SN3082', `<hk-script> load must be one of ${SCRIPT_LOADS.join(', ')}`, at));
      const raw = src.v.trim();
      if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//')) {
        const u = remoteScriptUrl(raw);
        if (!u) out.push(err('SN3083', `<hk-script> src ${JSON.stringify(raw.slice(0, 100))}: remote scripts must be https URLs with no port, credentials or fragment`, at));
        else if (!scriptHostAllowed(u.hostname, hosts)) out.push(err('SN3083', `<hk-script> src host ${u.hostname} is not in theme.json allowedScriptHosts`, at));
        else remote.add(u.href);
        continue;
      }
      const path = localScriptPath(raw);
      if (!path) out.push(err('SN3084', `<hk-script> src ${JSON.stringify(raw.slice(0, 100))} must be an .js file in assets/ (lower-case letters, digits, '.', '_' and '-')`, at));
      else if (!byPath.has(path)) out.push(err('SN3084', `<hk-script> src '${path}' does not exist in the theme`, at));
      else local.add(path);
    }
  }

  const dec = new TextDecoder('utf-8', { fatal: true });
  const sized: ThemeScriptsSummary['files'] = [];
  const budgetBytes = input.scriptBudgetKb !== undefined ? Math.min(SCRIPT_BUDGET_GZIP_BYTES, Math.floor(input.scriptBudgetKb * 1024)) : SCRIPT_BUDGET_GZIP_BYTES;
  for (const path of [...local].sort()) {
    const f = byPath.get(path)!;
    let code = '';
    try {
      code = dec.decode(f.bytes);
    } catch {
      out.push(err('SN3022', 'file is not valid UTF-8', { file: path }));
    }
    for (const spec of scriptImports(code)) {
      if (/^https?:\/\//i.test(spec) || spec.startsWith('//')) {
        const u = remoteScriptUrl(spec);
        if (!u) out.push(err('SN3083', `${path} imports ${JSON.stringify(spec.slice(0, 100))}: remote imports must be https URLs`, { file: path }));
        else if (!scriptHostAllowed(u.hostname, hosts)) out.push(err('SN3083', `${path} imports from ${u.hostname}, which is not in theme.json allowedScriptHosts`, { file: path }));
      } else if (/^(\.{0,2}\/|[a-z@])/.test(spec) && !/^(data|blob):/.test(spec)) {
        out.push(err('SN3085', `${path} still imports ${JSON.stringify(spec.slice(0, 100))}: bundle your script first (sneferu build or sneferu push does it), a theme script must be one self-contained file`, { file: path }));
      } else if (/^(data|blob):/.test(spec)) {
        out.push(err('SN3085', `${path} imports a ${spec.split(':')[0]}: URL, which is not allowed`, { file: path }));
      }
    }
    const gzip = input.gzipSize ? input.gzipSize(f.bytes) : f.bytes.byteLength;
    sized.push({ path, size: f.bytes.byteLength, gzip });
  }

  for (const f of input.files) {
    if (f.path.startsWith('assets/') && f.path.endsWith('.js') && !local.has(f.path)) out.push(warn('SN3088', `script '${f.path}' is not loaded by any <hk-script>, so it is never served`, { file: f.path }));
  }
  if (local.size === 0 && remote.size === 0) return undefined;
  const gzipBytes = sized.reduce((n, f) => n + f.gzip, 0);
  const limit = input.gzipSize ? budgetBytes : budgetBytes * 4;
  const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
  if (gzipBytes > limit) {
    out.push(err('SN3086', `theme scripts are ${kb(gzipBytes)}${input.gzipSize ? ' gzipped' : ' (raw, gzip size not measured)'}, over the ${kb(budgetBytes)} budget${input.scriptBudgetKb !== undefined ? ' set by scriptBudgetKb' : ''}; the budget can be lowered with scriptBudgetKb but never raised`));
  } else if (gzipBytes > limit * 0.8) {
    out.push(warn('SN3087', `theme scripts are ${kb(gzipBytes)}, over 80% of the ${kb(budgetBytes)} budget`));
  }
  return { files: sized, remote: [...remote].sort(), gzipBytes, budgetBytes };
}
