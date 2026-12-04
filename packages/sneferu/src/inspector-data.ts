import type { Artifact } from '@hekana/sneferu-compiler';
import { resolveThemeSettings } from '@hekana/sneferu-runtime';
import type { LoadedFixtures } from './fixtures';

type Locale = 'ar' | 'en';
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = <T>(o: Record<string, T> | undefined, k: string): T | undefined => (o && Object.hasOwn(o, k) ? o[k] : undefined);

export const DEFAULT_MOBILE_WIDTH = 390;
export const DEFAULT_DESKTOP_WIDTH = 1440;

export interface InspectorSetting { key: string; label: string; type: string; value: unknown }
export interface InspectorBlock { id: string; type: string; name: string; settings: InspectorSetting[]; blocks: InspectorBlock[] }
export interface InspectorSection extends InspectorBlock { origin: 'template' | 'group'; group?: string; hidden: boolean }

export interface InspectorData {
  theme: { id: string; version: string; locales: string[]; defaultLocale: Locale };
  locale: Locale;
  dir: 'rtl' | 'ltr';
  template: string;
  widths: { mobile: number; desktop: number; mobileFrom: 'breakpoints' | 'default'; desktopFrom: 'breakpoints' | 'default' };
  /** every breakpoint the theme declares, name to pixels */
  breakpoints: Record<string, number>;
  sections: InspectorSection[];
  themeSettings: InspectorSetting[];
  sampleData: { source: 'fixtures' | 'built-in'; files: string[]; override: boolean; problems: string[] };
}

const px = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d+(\.\d+)?(px)?\s*$/.test(v) ? parseFloat(v) : NaN;
  return Number.isFinite(n) && n >= 200 && n <= 4000 ? Math.round(n) : undefined;
};

/** Reads `tokens.breakpoints` when the theme declares them; anything else falls back to 390 and 1440. */
export function previewWidths(manifest: { tokens?: unknown }): Pick<InspectorData, 'widths' | 'breakpoints'> {
  const t = isObj(manifest.tokens) ? manifest.tokens : {};
  const bp = isObj(t.breakpoints) ? t.breakpoints : {};
  const breakpoints: Record<string, number> = {};
  for (const [k, v] of Object.entries(bp)) { const n = px(v); if (n !== undefined && /^[a-z][a-z0-9-]{0,20}$/i.test(k)) breakpoints[k] = n; }
  const pick = (names: string[]): number | undefined => { for (const n of names) if (Object.hasOwn(breakpoints, n)) return breakpoints[n]; return undefined; };
  const mobile = pick(['mobile', 'phone']);
  const desktop = pick(['desktop', 'wide']);
  return {
    widths: { mobile: mobile ?? DEFAULT_MOBILE_WIDTH, desktop: desktop ?? DEFAULT_DESKTOP_WIDTH, mobileFrom: mobile ? 'breakpoints' : 'default', desktopFrom: desktop ? 'breakpoints' : 'default' },
    breakpoints,
  };
}

const text = (v: unknown, locale: Locale): string => (isObj(v) ? String(v[locale] ?? v.en ?? v.ar ?? '') : typeof v === 'string' ? v : '');

function settingsOf(schema: Record<string, { type: string; label?: unknown }> | undefined, props: unknown, locale: Locale): InspectorSetting[] {
  if (!schema) return [];
  const values = resolveThemeSettings(schema as never, isObj(props) ? props : {}, locale) as Record<string, unknown>;
  return Object.entries(schema).map(([key, f]) => ({ key, label: text(f.label, locale) || key, type: f.type, value: Object.hasOwn(values, key) ? values[key] : null }));
}

interface NodeLike { id?: unknown; type?: unknown; props?: unknown; settings?: unknown; children?: unknown; blocks?: unknown; hidden?: unknown }

function blockOf(artifact: Artifact, n: NodeLike, id: string, locale: Locale, depth: number): InspectorBlock | undefined {
  if (typeof n.type !== 'string') return undefined;
  const def = own(artifact.blocks, n.type);
  const kids = depth < 2 ? (Array.isArray(n.children) ? n.children : Array.isArray(n.blocks) ? n.blocks : []) : [];
  return {
    id, type: n.type, name: def ? text(def.schema.name, locale) || n.type : n.type,
    settings: settingsOf(def?.schema.settings as never, n.props ?? n.settings, locale),
    blocks: kids.filter(isObj).map((b, j) => blockOf(artifact, b as NodeLike, typeof (b as NodeLike).id === 'string' ? String((b as NodeLike).id) : `${id}-${j}`, locale, depth + 1)).filter((b): b is InspectorBlock => b !== undefined).slice(0, 100),
  };
}

function sectionOf(artifact: Artifact, n: NodeLike, id: string, locale: Locale, origin: InspectorSection['origin'], group?: string): InspectorSection | undefined {
  if (typeof n.type !== 'string') return undefined;
  const def = own(artifact.sections, n.type);
  const base = blockOf(artifact, n, id, locale, 0)!;
  return {
    ...base, name: def ? text(def.schema.name, locale) || n.type : n.type,
    settings: settingsOf(def?.schema.settings as never, n.props ?? n.settings, locale),
    origin, ...(group ? { group } : {}), hidden: n.hidden === true,
  };
}

/** What the inspector panel shows for one page: the sections the template and the layout groups render, with resolved settings. */
export function inspectorData(artifact: Artifact, o: { template: string; locale: Locale; themeSettings?: unknown; fixtures?: LoadedFixtures; override?: boolean }): InspectorData {
  const sections: InspectorSection[] = [];
  const seeds = own(artifact.templateSections, o.template) ?? [];
  seeds.forEach((s, i) => { const x = sectionOf(artifact, s as unknown as NodeLike, `default-${i}`, o.locale, 'template'); if (x) sections.push(x); });
  for (const [g, nodes] of Object.entries(artifact.groups ?? {})) {
    (Array.isArray(nodes) ? nodes : []).forEach((n, i) => { const x = sectionOf(artifact, n as unknown as NodeLike, typeof n.id === 'string' ? n.id : `${g}-${i}`, o.locale, 'group', g); if (x) sections.push(x); });
  }
  const m = artifact.manifest as unknown as { id: string; version: string; locales: string[]; defaultLocale: Locale; settings?: Record<string, { type: string; label?: unknown }>; tokens?: unknown };
  const fx = o.fixtures;
  return {
    theme: { id: m.id, version: m.version, locales: m.locales, defaultLocale: m.defaultLocale },
    locale: o.locale, dir: o.locale === 'ar' ? 'rtl' : 'ltr', template: o.template,
    ...previewWidths(m),
    sections,
    themeSettings: settingsOf(m.settings, o.themeSettings, o.locale),
    sampleData: { source: fx?.fixtures ? 'fixtures' : 'built-in', files: fx?.files ?? [], override: o.override === true, problems: fx?.issues.map((i) => i.text) ?? [] },
  };
}
