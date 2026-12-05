import { CATALOG, type CheckName, type Severity } from './catalog';
import type { CheckThemeOptions, CheckReport, ReportFinding } from './run';
import { checkTheme } from './run';
import { indexTheme } from './theme-index';

/** The numbers a theme must reach to be listed: the average over the home, product and collection pages. */
export const LIGHTHOUSE_BAR = { performance: 60, accessibility: 90 } as const;

export interface Requirement {
  id: string;
  title: string;
  /** Checks that must have no finding. */
  checks: readonly CheckName[];
}

/** The automatable part of the Theme Store requirements. A rejection names one of these ids. */
export const REQUIREMENTS: readonly Requirement[] = [
  { id: 'templates', title: 'Every page type has a template', checks: ['MissingTemplate'] },
  { id: 'groups', title: 'Header, footer and announcement groups are placed', checks: ['MissingGroup'] },
  { id: 'locales', title: 'Arabic and English are complete', checks: ['MissingLocaleFile', 'MatchingTranslations', 'TranslationKeyExists', 'UntranslatedKey', 'SchemaLabelEnglish'] },
  { id: 'presets', title: 'Sections that take blocks have presets, and settings have defaults', checks: ['PresetMissing', 'SettingWithoutDefault'] },
  { id: 'accessibility', title: 'Images have alt text, headings are in order, text is readable, targets are large enough', checks: ['ImgAltText', 'HeadingOrder', 'ColorContrast', 'TouchTarget'] },
  { id: 'assets', title: 'Assets exist, are small, and nothing loads from another site', checks: ['MissingAsset', 'AssetSize', 'RemoteImageInCss'] },
  { id: 'hygiene', title: 'No unused or undefined settings, no unused blocks, no obsolete tags', checks: ['UnusedSetting', 'UndefinedSetting', 'UnusedBlock', 'DeprecatedTag'] },
];

export const PALETTE_ID = 'palette';
export const PALETTE_TITLE = 'No purple, violet, lavender or pink colours in tokens or colour settings';

/** Every check that belongs to a requirement is an error in a publish run, whatever its usual level. */
export const PUBLISH_ERROR_CHECKS: readonly CheckName[] = [...new Set(REQUIREMENTS.flatMap((r) => r.checks))];

export interface RequirementResult { id: string; title: string; ok: boolean; findings: ReportFinding[] }

export interface PublishReport {
  report: CheckReport;
  requirements: RequirementResult[];
  /** True when every requirement passes (Lighthouse is judged separately). */
  ok: boolean;
}

/** Hue in degrees, saturation and lightness (0 to 1) of #rgb or #rrggbb. */
export function hsl(hex: string): { h: number; s: number; l: number } | undefined {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex.trim());
  if (!m) return undefined;
  let h = m[1]!;
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (hue * 60 + 360) % 360, s, l };
}

/** Purple, violet, lavender, magenta and pink: hue 250 to 345 with some colour in it. Greys and near-white or near-black do not count. */
export function isPurpleOrPink(hex: string): boolean {
  const c = hsl(hex);
  return !!c && c.s >= 0.12 && c.l >= 0.08 && c.l <= 0.97 && c.h >= 250 && c.h <= 345;
}

function paletteFindings(root: string): ReportFinding[] {
  const theme = indexTheme(root);
  const text = theme.text('theme.json');
  const out: ReportFinding[] = [];
  if (!text) return out;
  let json: { tokens?: { colors?: Record<string, unknown> } } = {};
  try { json = JSON.parse(text); } catch { return out; }
  const at = (needle: string) => {
    const i = text.indexOf(needle);
    if (i < 0) return { line: 1, col: 1 };
    const before = text.slice(0, i);
    return { line: before.split('\n').length, col: i - before.lastIndexOf('\n') };
  };
  for (const [k, v] of Object.entries(json.tokens?.colors ?? {})) {
    if (typeof v === 'string' && isPurpleOrPink(v)) out.push({ check: 'Palette', severity: 'error', message: `colors.${k} is ${v}, a purple or pink`, file: 'theme.json', ...at(`"${k}"`) });
  }
  for (const f of theme.manifest.settings) {
    if (f.type === 'color' && typeof f.default === 'string' && isPurpleOrPink(f.default)) out.push({ check: 'Palette', severity: 'error', message: `setting "${f.key}" defaults to ${f.default}, a purple or pink`, file: 'theme.json', ...at(`"${f.key}"`) });
  }
  return out;
}

/** The checks at publish level, grouped by requirement. */
export function checkPublishReady(root: string, opts: CheckThemeOptions = {}): PublishReport {
  const checks = Object.fromEntries(PUBLISH_ERROR_CHECKS.map((n) => [n, 'error' as const])) as Partial<Record<CheckName, Severity>>;
  const report = checkTheme(root, { ...opts, failOn: 'error', checks: { ...opts.checks, ...checks }, errorOn: [...(opts.errorOn ?? []), ...PUBLISH_ERROR_CHECKS] });
  const requirements: RequirementResult[] = REQUIREMENTS.map((r) => {
    const findings = report.findings.filter((f) => (r.checks as readonly string[]).includes(f.check));
    return { id: r.id, title: r.title, ok: findings.length === 0, findings };
  });
  const palette = paletteFindings(root);
  requirements.push({ id: PALETTE_ID, title: PALETTE_TITLE, ok: palette.length === 0, findings: palette });
  return { report, requirements, ok: requirements.every((r) => r.ok) };
}

export const describeRequirementChecks = (r: Requirement) => r.checks.map((n) => `${n}: ${CATALOG[n].summary}`);
