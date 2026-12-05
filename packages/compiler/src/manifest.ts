import { closest } from './validate';
import { checkReservedSettings, validateCheckout } from './checkout';
import { ENGINE_VERSION, FONTS, MAX_SCRIPT_HOSTS, SCRIPT_BUDGET_GZIP_BYTES, parseScriptHost, validateDesignTokens, normalizeStylePresets, normalizeSettingGroups, TOKEN_SETTING_GROUPS, type StylePreset, type SettingGroup, err, isMoneyFormat, normalizeFieldLabels, normalizeLabel, warn, type Diagnostic, type FieldSchema, type ThemeCheckout } from '@hekana/sneferu-core';

const COLOR_KEY = /^[a-z][a-z0-9-]*$/;

export interface Manifest {
  id: string; name: { ar: string; en: string }; version: string; author: string;
  description: { ar: string; en: string }; category: string; engine: 'hk2'; engineCompatibility: string;
  defaultLocale: 'ar' | 'en'; locales: ('ar' | 'en')[]; settings: FieldSchema;
  tokens: { colors: Record<string, string>; fonts?: { heading?: string; body?: string; mono?: string }; radius?: Record<string, string>; layout?: { contentWidth?: string } };
  previews?: string[];
  /** Default money format for the `money` filter, `hk-price` and `hk-product-card`. */
  money?: { format?: 'decimal' | 'whole' };
  /** Products per page on the collection and search pages (the theme's choice; 4 to 96). */
  pageSize?: { collection?: number; search?: number };
  /** Checkout branding (theme.json `checkout`): only valid, normalised values; absent when empty. */
  checkout?: ThemeCheckout;
  /** Named bundles of setting values a section or block can apply (`stylePresets` in theme.json). */
  stylePresets?: Record<string, StylePreset>;
  /** The labelled, collapsible groups of the settings, the token groups included (`settingGroups` in theme.json). */
  settingGroups?: Record<string, SettingGroup>;
  /** Remote hosts theme scripts may load from: `https://cdn.example.com` or `https://*.example.com`. */
  allowedScriptHosts?: string[];
  /** Lowers the 100 KB gzip script budget; it cannot raise it. */
  scriptBudgetKb?: number;
}

export const PAGE_SIZE_MIN = 4;
export const PAGE_SIZE_MAX = 96;
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const FONT_ROLES = ['heading', 'body', 'mono'];
/** Case-insensitive "Did you mean" for a font family, answering with the canonical name. */
function fontSuggestion(x: string, families: string[]): string {
  const canon = new Map(families.map((f) => [f.toLowerCase(), f]));
  const best = closest(x.toLowerCase(), canon.keys());
  return best === undefined ? '' : ` Did you mean "${canon.get(best)}"?`;
}
const HEX = /^#[0-9a-fA-F]{6}$/;

/** `^2.0.0` → major 2, >= 2.0.0; `2.1.0` exact. */
export function satisfies(range: string, version: string): boolean {
  const v = SEMVER.exec(version)!.slice(1).map(Number);
  const caret = range.startsWith('^');
  const r = SEMVER.exec(caret ? range.slice(1) : range);
  if (!r) return false;
  const [M, m, p] = r.slice(1).map(Number) as [number, number, number];
  if (!caret) return v[0] === M && v[1] === m && v[2] === p;
  if (v[0] !== M) return false;
  return v[1]! > m || (v[1] === m && v[2]! >= p);
}

export function validateManifest(json: unknown): { manifest?: Manifest; diagnostics: Diagnostic[] } {
  const out: Diagnostic[] = [];
  const at = { file: 'theme.json' };
  const m = json as Partial<Manifest>;
  if (typeof m !== 'object' || m === null) return { diagnostics: [err('SN3009', 'theme.json must be an object', at)] };
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(String(m.id))) out.push(err('SN3012', 'id must be 3–41 lowercase letters, digits or dashes', at));
  // name, description and setting labels may be "Text", { en } or { ar, en };
  // the manifest always carries { ar, en }, with en standing in for a missing ar
  const name = normalizeLabel(m.name);
  if (!name) out.push(err('SN3013', 'name must be a string or { en } (ar is optional)', at));
  if (!SEMVER.test(String(m.version))) out.push(err('SN3014', 'version must be semver x.y.z', at));
  if (typeof m.author !== 'string' || !m.author) out.push(err('SN3015', 'author is required', at));
  const description = normalizeLabel(m.description);
  if (!description) out.push(err('SN3016', 'description must be a string or { en } (ar is optional)', at));
  if (typeof m.category !== 'string' || !m.category) out.push(err('SN3017', 'category is required', at));
  if (m.engine !== 'hk2') out.push(err('SN3010', `engine must be "hk2" (got ${JSON.stringify(m.engine)})`, at));
  else if (typeof m.engineCompatibility !== 'string' || !satisfies(m.engineCompatibility, ENGINE_VERSION)) out.push(err('SN3011', `engineCompatibility ${JSON.stringify(m.engineCompatibility)} does not include engine ${ENGINE_VERSION}`, at));
  if (m.defaultLocale !== 'ar' && m.defaultLocale !== 'en') out.push(err('SN3018', 'defaultLocale must be ar or en', at));
  if (!Array.isArray(m.locales) || !m.locales.includes(m.defaultLocale as 'ar')) out.push(err('SN3018', 'locales must include defaultLocale', at));
  else if (m.locales.some((l) => l !== 'ar' && l !== 'en')) out.push(err('SN3018', 'locales may only contain ar and en', at));
  const c = m.tokens?.colors ?? {};
  for (const k of ['primary', 'secondary', 'accent', 'background', 'text']) if (!HEX.test(String(c[k]))) out.push(err('SN3019', `tokens.colors.${k} must be a #RRGGBB colour`, at));
  for (const k of Object.keys(c)) {
    if (!COLOR_KEY.test(k)) out.push(warn('SN3058', `tokens.colors.${k.slice(0, 40)}: colour keys are lower-case letters, digits and dashes, so this one is not emitted as a --hk-color-* variable${/[A-Z_]/.test(k) ? ` (rename it to ${JSON.stringify(k.slice(0, 40).replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/_/g, '-').toLowerCase())})` : ''}`, at));
  }
  const cwv = (m.tokens as { layout?: { contentWidth?: unknown } } | undefined)?.layout?.contentWidth;
  if (cwv !== undefined && !(typeof cwv === 'string' && /^(\d{3,4}px|full)$/.test(cwv))) out.push(warn('SN3059', `tokens.layout.contentWidth ${typeof cwv === 'string' ? JSON.stringify(cwv.slice(0, 40)) : 'must be a string'} is ignored; use "full" or a width such as "1200px" (3-4 digits)`, at));
  const fonts = (m.tokens as { fonts?: unknown } | undefined)?.fonts;
  if (fonts !== undefined) {
    if (typeof fonts !== 'object' || fonts === null || Array.isArray(fonts)) out.push(err('SN3032', 'tokens.fonts must be an object with optional heading, body and mono', at));
    else {
      const families = Object.keys(FONTS);
      for (const [role, name] of Object.entries(fonts)) {
        if (!FONT_ROLES.includes(role)) out.push(err('SN3032', `tokens.fonts.${role.slice(0, 40)} is not a font role; use heading, body or mono`, at));
        else if (typeof name !== 'string' || !Object.hasOwn(FONTS, name)) {
          const shown = typeof name === 'string' ? JSON.stringify(name.slice(0, 60)) : 'a non-string';
          out.push(err('SN3032', `tokens.fonts.${role}: ${shown} is not in the font catalogue (${families.join(', ')}).${typeof name === 'string' ? fontSuggestion(name.slice(0, 60), families) : ''}`, at));
        }
      }
    }
  }
  out.push(...validateDesignTokens(m.tokens, at));
  const sp = normalizeStylePresets((m as { stylePresets?: unknown }).stylePresets, at);
  out.push(...sp.diagnostics);
  const sg = normalizeSettingGroups((m as { settingGroups?: unknown }).settingGroups, at);
  out.push(...sg.diagnostics);

  const money = (m as { money?: unknown }).money;
  if (money !== undefined) {
    const ok = typeof money === 'object' && money !== null && !Array.isArray(money)
      && Object.keys(money).every((k) => k === 'format') && ((money as { format?: unknown }).format === undefined || isMoneyFormat((money as { format?: unknown }).format));
    if (!ok) out.push(err('SN3033', 'money must be { "format": "decimal" } or { "format": "whole" }', at));
  }
  const pageSize = (m as { pageSize?: unknown }).pageSize;
  if (pageSize !== undefined) {
    const isSize = (v: unknown) => v === undefined || (typeof v === 'number' && Number.isInteger(v) && v >= PAGE_SIZE_MIN && v <= PAGE_SIZE_MAX);
    const ok = typeof pageSize === 'object' && pageSize !== null && !Array.isArray(pageSize)
      && Object.keys(pageSize).every((k) => k === 'collection' || k === 'search')
      && isSize((pageSize as { collection?: unknown }).collection) && isSize((pageSize as { search?: unknown }).search);
    if (!ok) out.push(err('SN3098', `pageSize must be { "collection": n, "search": n } with whole numbers from ${PAGE_SIZE_MIN} to ${PAGE_SIZE_MAX}`, at));
  }
  const hosts = (m as { allowedScriptHosts?: unknown }).allowedScriptHosts;
  if (hosts !== undefined) {
    if (!Array.isArray(hosts) || hosts.length > MAX_SCRIPT_HOSTS) out.push(err('SN3080', `allowedScriptHosts must be a list of at most ${MAX_SCRIPT_HOSTS} https hosts`, at));
    else {
      for (const h of hosts) {
        const p = parseScriptHost(h);
        if (typeof p === 'string') out.push(err('SN3080', `allowedScriptHosts: ${p}`, at));
      }
      if (new Set(hosts).size !== hosts.length) out.push(err('SN3080', 'allowedScriptHosts has a duplicate entry', at));
    }
  }
  const budgetKb = (m as { scriptBudgetKb?: unknown }).scriptBudgetKb;
  if (budgetKb !== undefined && !(typeof budgetKb === 'number' && Number.isFinite(budgetKb) && budgetKb >= 1 && budgetKb <= SCRIPT_BUDGET_GZIP_BYTES / 1024)) out.push(err('SN3081', `scriptBudgetKb must be a number from 1 to ${SCRIPT_BUDGET_GZIP_BYTES / 1024}: a theme can lower the script budget, never raise it`, at));
  if (typeof m.settings !== 'object' || m.settings === null) out.push(err('SN3021', 'settings must be an object', at));
  else out.push(...checkReservedSettings(m.settings));
  if (out.some((d) => d.severity === 'error')) return { diagnostics: out };
  const co = validateCheckout((m as { checkout?: unknown }).checkout);
  out.push(...co.diagnostics);
  const settings = normalizeFieldLabels(m.settings);
  for (const k of settings.bad) out.push(warn('SN3031', `settings.${k}: label must be a string or { en } (ar is optional)`, at));
  const { checkout: _raw, stylePresets: _sp, settingGroups: _sg, ...rest } = m as Manifest;
  const groups = { ...TOKEN_SETTING_GROUPS, ...sg.groups };
  return { manifest: { ...rest, name: name!, description: description!, settings: settings.schema, ...(co.checkout ? { checkout: co.checkout } : {}), ...(Object.keys(sp.presets).length ? { stylePresets: sp.presets } : {}), settingGroups: groups }, diagnostics: out };
}
